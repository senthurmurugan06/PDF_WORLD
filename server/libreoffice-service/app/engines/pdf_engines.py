"""PDF -> Office engine adapters (Phase 52).

Licence posture (see LICENSES.md):
- ``pdf2docx`` (PDF->DOCX): pdf2docx is MIT but depends on PyMuPDF
  (AGPL-3.0 / Artifex Commercial) -> behind the ENABLE_AGPL_ENGINES gate.
- ``pptx-visual``: pypdfium2 (BSD-3/Apache-2.0) page rendering +
  python-pptx (MIT).  Licence-clean, NOT gated.  PyMuPDF is
  deliberately not used for rendering.
- ``pptx-editable``: pdfplumber/pdfminer.six (MIT) character/span
  extraction + python-pptx (MIT).  Licence-clean, NOT gated.
- ``pdfplumber-excel``: pdfplumber + openpyxl (MIT).  Licence-clean.
- ``ocr`` pre-processor: OCRmyPDF (MPL-2.0) if importable, else
  Tesseract (Apache-2.0) on pypdfium2-rendered pages.  Licence-clean.

No silent fallback: unavailable engines, scanned PDFs without OCR,
missing tables and invalid output all raise structured EngineErrors.
"""

from __future__ import annotations

import importlib
import io
import os
import re
import shutil
import subprocess
import tempfile
import zipfile
from collections import Counter
from functools import lru_cache
from pathlib import Path
from typing import Optional

from .base import (
    ENGINE_DISABLED_LICENCE,
    ENGINE_UNAVAILABLE,
    INVALID_FILE,
    NO_TABLES_FOUND,
    OUTPUT_VALIDATION_FAILED,
    SCANNED_PDF_OCR_UNAVAILABLE,
    ConversionResult,
    EngineError,
    EngineHealth,
    EngineInfo,
)
from .licence import agpl_engines_enabled

DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

EMU_PER_PT = 12700
MAX_SLIDE_EMU = 56 * 914400  # PowerPoint maximum slide dimension (56 in)


# --------------------------------------------------------------------------
# Probes / helpers
# --------------------------------------------------------------------------

@lru_cache(maxsize=None)
def _probe_import(module: str) -> tuple[bool, str]:
    try:
        mod = importlib.import_module(module)
        version = getattr(mod, "__version__", "") or ""
        return True, f"{module} {version}".strip()
    except Exception as exc:  # ImportError and native-lib failures
        return False, f"{module} not importable: {exc}"


def _probe_modules(modules: tuple[str, ...]) -> tuple[bool, str]:
    details = []
    for module in modules:
        ok, detail = _probe_import(module)
        details.append(detail)
        if not ok:
            return False, "; ".join(details)
    return True, "; ".join(details)


def _output_name(file_name: str, extension: str) -> str:
    stem = Path(file_name or "document").stem or "document"
    return f"{stem}.{extension}"


def _tokens(text: str) -> Counter:
    return Counter(re.findall(r"[a-z0-9]+", text.lower()))


def _token_overlap_pct(source_text: str, output_text: str) -> float:
    src, dst = _tokens(source_text), _tokens(output_text)
    total = sum(src.values())
    if not total:
        return 0.0
    return round(100.0 * sum((src & dst).values()) / total, 1)


def _scanned_threshold() -> float:
    try:
        return float(os.getenv("SCANNED_TEXT_THRESHOLD_CHARS_PER_PAGE", "20"))
    except ValueError:
        return 20.0


class _PdfInfo:
    """Page count, sizes and extractable text via pdfplumber (MIT)."""

    def __init__(self, content: bytes) -> None:
        if not content.startswith(b"%PDF"):
            raise EngineError(INVALID_FILE, "File is not a valid PDF (bad header).", 400)
        ok, detail = _probe_modules(("pdfplumber",))
        if not ok:
            raise EngineError(ENGINE_UNAVAILABLE, f"pdfplumber unavailable: {detail}", 503)
        import pdfplumber

        try:
            with pdfplumber.open(io.BytesIO(content)) as pdf:
                self.page_count = len(pdf.pages)
                self.page_sizes_pt: list[tuple[float, float]] = [
                    (float(p.width), float(p.height)) for p in pdf.pages
                ]
                self.page_texts: list[str] = [
                    (p.extract_text() or "") for p in pdf.pages
                ]
        except EngineError:
            raise
        except Exception as exc:
            raise EngineError(
                INVALID_FILE, f"Could not parse PDF: {exc}", 400
            ) from exc
        if self.page_count == 0:
            raise EngineError(INVALID_FILE, "PDF has no pages.", 400)

    @property
    def text(self) -> str:
        return "\n".join(self.page_texts)

    @property
    def is_scanned(self) -> bool:
        chars = sum(len(t.strip()) for t in self.page_texts)
        return chars < _scanned_threshold() * self.page_count


# --------------------------------------------------------------------------
# OCR pre-processor
# --------------------------------------------------------------------------

def tesseract_path() -> Optional[str]:
    return shutil.which(os.getenv("TESSERACT_PATH", "tesseract"))


def ocr_health() -> EngineHealth:
    tess = tesseract_path()
    ocrmypdf_ok, ocrmypdf_detail = _probe_import("ocrmypdf")
    if tess:
        detail = f"tesseract at {tess}"
        detail += "; ocrmypdf available" if ocrmypdf_ok else "; ocrmypdf not installed (direct tesseract path)"
        return EngineHealth(True, "Apache-2.0 (Tesseract) / MPL-2.0 (OCRmyPDF)", False, detail)
    return EngineHealth(
        False,
        "Apache-2.0 (Tesseract) / MPL-2.0 (OCRmyPDF)",
        False,
        "tesseract binary not found on PATH; scanned PDFs will return "
        "SCANNED_PDF_OCR_UNAVAILABLE. Install tesseract-ocr (and "
        "optionally ocrmypdf) in the service image to enable OCR.",
    )


def _ocr_with_ocrmypdf(content: bytes) -> bytes:
    """Produce a searchable PDF via OCRmyPDF. Raises on any failure."""
    import ocrmypdf  # type: ignore[import-not-found]

    with tempfile.TemporaryDirectory(prefix="pdfworld_ocr_") as tmp:
        src = os.path.join(tmp, "input.pdf")
        dst = os.path.join(tmp, "output.pdf")
        Path(src).write_bytes(content)
        ocrmypdf.ocr(src, dst, skip_text=True, progress_bar=False)
        return Path(dst).read_bytes()


def _ocr_text_pages(content: bytes, page_count: int) -> list[str]:
    """Render pages with pypdfium2 and OCR each with Tesseract."""
    tess = tesseract_path()
    if not tess:
        raise EngineError(
            SCANNED_PDF_OCR_UNAVAILABLE,
            "This PDF appears to be scanned (little or no extractable "
            "text) and OCR is not available on this server (tesseract "
            "not installed), so it cannot be converted honestly. "
            "Install tesseract-ocr in the conversion service image, or "
            "upload a born-digital PDF.",
            422,
        )
    import pypdfium2 as pdfium

    texts: list[str] = []
    pdf = pdfium.PdfDocument(content)
    try:
        for index in range(len(pdf)):
            page = pdf[index]
            bitmap = page.render(scale=300 / 72)
            image = bitmap.to_pil()
            buf = io.BytesIO()
            image.save(buf, format="PNG")
            try:
                proc = subprocess.run(
                    [tess, "stdin", "stdout", "--psm", "6"],
                    input=buf.getvalue(),
                    capture_output=True,
                    timeout=120,
                )
            except subprocess.TimeoutExpired as exc:
                raise EngineError(
                    SCANNED_PDF_OCR_UNAVAILABLE,
                    f"OCR timed out on page {index + 1}.",
                    503,
                    transient=True,
                ) from exc
            if proc.returncode != 0:
                raise EngineError(
                    SCANNED_PDF_OCR_UNAVAILABLE,
                    f"Tesseract failed on page {index + 1}: "
                    f"{proc.stderr.decode(errors='replace')[:300]}",
                    503,
                    transient=True,
                )
            texts.append(proc.stdout.decode(errors="replace"))
    finally:
        pdf.close()
    while len(texts) < page_count:
        texts.append("")
    return texts


def _prepare_for_text_engine(
    content: bytes, info: _PdfInfo
) -> tuple[bytes, _PdfInfo, Optional[list[str]], list[str]]:
    """Scanned-PDF handling for text-dependent engines.

    Returns (content, info, ocr_text_pages_or_None, warnings).  When
    OCR text pages are returned, the caller builds output directly
    from OCR text (basic layout, warned).  When OCRmyPDF succeeds,
    the returned content is a searchable PDF and conversion proceeds
    normally.  Without OCR this raises SCANNED_PDF_OCR_UNAVAILABLE.
    """
    if not info.is_scanned:
        return content, info, None, []
    warnings = [
        "Input PDF appears scanned (little extractable text); OCR was applied."
    ]
    ocrmypdf_ok, _ = _probe_import("ocrmypdf")
    if ocrmypdf_ok and tesseract_path():
        try:
            searchable = _ocr_with_ocrmypdf(content)
            new_info = _PdfInfo(searchable)
            if not new_info.is_scanned:
                return searchable, new_info, None, warnings
            warnings.append("OCRmyPDF output still had little text; using direct Tesseract OCR.")
        except Exception as exc:
            warnings.append(f"OCRmyPDF failed ({exc}); using direct Tesseract OCR.")
    ocr_pages = _ocr_text_pages(content, info.page_count)  # raises if no tesseract
    if not any(t.strip() for t in ocr_pages):
        raise EngineError(
            SCANNED_PDF_OCR_UNAVAILABLE,
            "OCR ran but recognised no text in this scanned PDF.",
            422,
        )
    warnings.append(
        "Output was rebuilt from OCR text only: original layout, tables "
        "and formatting are approximate."
    )
    return content, info, ocr_pages, warnings


# --------------------------------------------------------------------------
# Output validation (before success is reported)
# --------------------------------------------------------------------------

def _validate_docx(data: bytes) -> str:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            names = zf.namelist()
            if "word/document.xml" not in names:
                raise EngineError(
                    OUTPUT_VALIDATION_FAILED,
                    "Generated DOCX is missing word/document.xml.",
                    422,
                )
        from docx import Document

        doc = Document(io.BytesIO(data))
        parts = [p.text for p in doc.paragraphs]
        for table in doc.tables:
            for row in table.rows:
                parts.extend(cell.text for cell in row.cells)
        return "\n".join(parts)
    except EngineError:
        raise
    except Exception as exc:
        raise EngineError(
            OUTPUT_VALIDATION_FAILED, f"Generated DOCX did not parse: {exc}", 422
        ) from exc


def _validate_pptx(data: bytes, expected_slides: int) -> str:
    try:
        from pptx import Presentation

        prs = Presentation(io.BytesIO(data))
        slides = list(prs.slides)
        if len(slides) != expected_slides:
            raise EngineError(
                OUTPUT_VALIDATION_FAILED,
                f"Generated PPTX has {len(slides)} slides, expected {expected_slides}.",
                422,
            )
        if not prs.slide_width or not prs.slide_height:
            raise EngineError(
                OUTPUT_VALIDATION_FAILED, "Generated PPTX has invalid slide dimensions.", 422
            )
        texts = []
        for slide in slides:
            for shape in slide.shapes:
                if shape.has_text_frame:
                    texts.append(shape.text_frame.text)
        return "\n".join(texts)
    except EngineError:
        raise
    except Exception as exc:
        raise EngineError(
            OUTPUT_VALIDATION_FAILED, f"Generated PPTX did not parse: {exc}", 422
        ) from exc


def _validate_xlsx(data: bytes) -> tuple[list[str], int]:
    try:
        from openpyxl import load_workbook

        wb = load_workbook(io.BytesIO(data), read_only=True)
        values: list[str] = []
        for ws in wb.worksheets:
            for row in ws.iter_rows(values_only=True):
                values.extend(str(v) for v in row if v is not None and str(v).strip())
        return values, len(wb.sheetnames)
    except Exception as exc:
        raise EngineError(
            OUTPUT_VALIDATION_FAILED, f"Generated XLSX did not parse: {exc}", 422
        ) from exc


def _slide_size_emu(width_pt: float, height_pt: float) -> tuple[int, int, float]:
    """Slide size matching page aspect, capped at PowerPoint's maximum."""
    scale = min(1.0, MAX_SLIDE_EMU / (width_pt * EMU_PER_PT),
                MAX_SLIDE_EMU / (height_pt * EMU_PER_PT))
    return (
        int(width_pt * EMU_PER_PT * scale),
        int(height_pt * EMU_PER_PT * scale),
        scale,
    )


# --------------------------------------------------------------------------
# pdf2docx engine (AGPL-gated)
# --------------------------------------------------------------------------

class Pdf2DocxEngine:
    info = EngineInfo(
        name="pdf2docx",
        licence="MIT (pdf2docx) + AGPL-3.0/Artifex Commercial (PyMuPDF dependency)",
        gated=True,
        description="PDF -> DOCX via pdf2docx (depends on PyMuPDF).",
        default_timeout_seconds=180.0,
    )

    def health(self) -> EngineHealth:
        if not agpl_engines_enabled():
            # Do not even import pdf2docx/PyMuPDF while gated off.
            return EngineHealth(
                False, self.info.licence, True,
                "Disabled by ENABLE_AGPL_ENGINES=false pending the owner's "
                "recorded AGPL-vs-commercial-licence decision (LICENSES.md).",
            )
        ok, detail = _probe_modules(("pdf2docx", "fitz"))
        return EngineHealth(ok, self.info.licence, True, detail)

    def convert(self, content: bytes, file_name: str) -> ConversionResult:
        if not agpl_engines_enabled():
            raise EngineError(
                ENGINE_DISABLED_LICENCE,
                "PDF->Word is disabled on this server: its engine "
                "(pdf2docx/PyMuPDF) is AGPL/commercial dual-licensed and "
                "ENABLE_AGPL_ENGINES=false pending the owner's recorded "
                "licensing decision. No fallback was used. See LICENSES.md.",
                503,
            )
        ok, detail = _probe_modules(("pdf2docx", "fitz"))
        if not ok:
            raise EngineError(ENGINE_UNAVAILABLE, f"pdf2docx engine unavailable: {detail}", 503)

        info = _PdfInfo(content)
        content, info, ocr_pages, warnings = _prepare_for_text_engine(content, info)

        if ocr_pages is not None:
            data = _docx_from_text_pages(ocr_pages)
            source_text = "\n".join(ocr_pages)
        else:
            from pdf2docx import Converter

            with tempfile.TemporaryDirectory(prefix="pdfworld_docx_") as tmp:
                src = os.path.join(tmp, "input.pdf")
                dst = os.path.join(tmp, "output.docx")
                Path(src).write_bytes(content)
                converter = Converter(src)
                try:
                    converter.convert(dst)
                except Exception as exc:
                    raise EngineError(
                        "CONVERSION_FAILED", f"pdf2docx failed: {exc}", 422
                    ) from exc
                finally:
                    converter.close()
                if not os.path.exists(dst):
                    raise EngineError(
                        OUTPUT_VALIDATION_FAILED, "pdf2docx produced no output file.", 422
                    )
                data = Path(dst).read_bytes()
            source_text = info.text

        output_text = _validate_docx(data)
        if source_text.strip() and not output_text.strip():
            raise EngineError(
                OUTPUT_VALIDATION_FAILED,
                "Generated DOCX contains no text although the PDF had text.",
                422,
            )
        return ConversionResult(
            file_bytes=data,
            file_name=_output_name(file_name, "docx"),
            mime_type=DOCX_MIME,
            page_count=info.page_count,
            quality_score=_token_overlap_pct(source_text, output_text),
            engine=self.info.name,
            warnings=warnings,
        )


def _docx_from_text_pages(pages: list[str]) -> bytes:
    from docx import Document

    doc = Document()
    for index, text in enumerate(pages):
        if index:
            doc.add_page_break()
        for line in text.splitlines():
            doc.add_paragraph(line)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


# --------------------------------------------------------------------------
# PPTX visual engine (licence-clean: pypdfium2 + python-pptx)
# --------------------------------------------------------------------------

class PptxVisualEngine:
    info = EngineInfo(
        name="pptx-visual",
        licence="BSD-3/Apache-2.0 (pypdfium2) + MIT (python-pptx)",
        gated=False,
        description="PDF -> PPTX, one rendered page image per slide (pixel-faithful, not editable).",
        default_timeout_seconds=180.0,
    )

    def health(self) -> EngineHealth:
        ok, detail = _probe_modules(("pypdfium2", "pptx"))
        return EngineHealth(ok, self.info.licence, False, detail)

    def convert(self, content: bytes, file_name: str) -> ConversionResult:
        ok, detail = _probe_modules(("pypdfium2", "pptx"))
        if not ok:
            raise EngineError(ENGINE_UNAVAILABLE, f"pptx-visual engine unavailable: {detail}", 503)
        info = _PdfInfo(content)
        warnings = [
            "Visual mode: each slide is a rendered page image. "
            "Text is not editable or searchable; use editable mode for text."
        ]
        if info.is_scanned:
            warnings.append("Input appears scanned; visual mode renders pages as images, so no OCR was needed.")

        try:
            dpi = int(os.getenv("PPTX_VISUAL_DPI", "200"))
        except ValueError:
            dpi = 200
        dpi = max(72, min(dpi, 400))

        import pypdfium2 as pdfium
        from pptx import Presentation
        from pptx.util import Emu

        first_w, first_h = info.page_sizes_pt[0]
        slide_w, slide_h, _ = _slide_size_emu(first_w, first_h)
        prs = Presentation()
        prs.slide_width = Emu(slide_w)
        prs.slide_height = Emu(slide_h)
        blank = prs.slide_layouts[6]

        pdf = pdfium.PdfDocument(content)
        try:
            for index in range(len(pdf)):
                page = pdf[index]
                page_w, page_h = page.get_size()
                bitmap = page.render(scale=dpi / 72)
                image = bitmap.to_pil()
                buf = io.BytesIO()
                image.save(buf, format="PNG")
                buf.seek(0)
                # Fit page into the slide preserving aspect (letterbox
                # if a later page has a different aspect ratio).
                fit = min(slide_w / page_w, slide_h / page_h)
                pic_w, pic_h = int(page_w * fit), int(page_h * fit)
                left, top = (slide_w - pic_w) // 2, (slide_h - pic_h) // 2
                if abs(page_w / page_h - first_w / first_h) > 0.01:
                    warnings.append(
                        f"Page {index + 1} has a different aspect ratio and was letterboxed."
                    )
                slide = prs.slides.add_slide(blank)
                slide.shapes.add_picture(buf, Emu(left), Emu(top), Emu(pic_w), Emu(pic_h))
        finally:
            pdf.close()

        out = io.BytesIO()
        prs.save(out)
        data = out.getvalue()
        _validate_pptx(data, info.page_count)
        return ConversionResult(
            file_bytes=data,
            file_name=_output_name(file_name, "pptx"),
            mime_type=PPTX_MIME,
            page_count=info.page_count,
            quality_score=100.0,
            engine=self.info.name,
            warnings=warnings,
        )


# --------------------------------------------------------------------------
# PPTX editable engine (licence-clean: pdfplumber spans + python-pptx)
# --------------------------------------------------------------------------

class PptxEditableEngine:
    info = EngineInfo(
        name="pptx-editable",
        licence="MIT (pdfplumber/pdfminer.six + python-pptx)",
        gated=False,
        description="PDF -> PPTX with editable text boxes from pdfplumber character spans.",
        default_timeout_seconds=180.0,
    )

    def health(self) -> EngineHealth:
        ok, detail = _probe_modules(("pdfplumber", "pptx"))
        return EngineHealth(ok, self.info.licence, False, detail)

    def convert(self, content: bytes, file_name: str) -> ConversionResult:
        ok, detail = _probe_modules(("pdfplumber", "pptx"))
        if not ok:
            raise EngineError(ENGINE_UNAVAILABLE, f"pptx-editable engine unavailable: {detail}", 503)
        info = _PdfInfo(content)
        content, info, ocr_pages, warnings = _prepare_for_text_engine(content, info)
        warnings.append(
            "Editable mode is approximate: text, position, size, bold/italic "
            "and colour are recovered; images, shapes, backgrounds and "
            "table structure are not reproduced."
        )

        from pptx import Presentation
        from pptx.util import Emu

        first_w, first_h = info.page_sizes_pt[0]
        slide_w, slide_h, scale = _slide_size_emu(first_w, first_h)
        prs = Presentation()
        prs.slide_width = Emu(slide_w)
        prs.slide_height = Emu(slide_h)
        blank = prs.slide_layouts[6]
        pt_to_emu = EMU_PER_PT * scale

        if ocr_pages is not None:
            for text in ocr_pages:
                slide = prs.slides.add_slide(blank)
                box = slide.shapes.add_textbox(
                    Emu(int(36 * pt_to_emu)), Emu(int(36 * pt_to_emu)),
                    Emu(max(slide_w - int(72 * pt_to_emu), 1)),
                    Emu(max(slide_h - int(72 * pt_to_emu), 1)),
                )
                box.text_frame.word_wrap = True
                box.text_frame.text = text.strip()
            source_text = "\n".join(ocr_pages)
        else:
            import pdfplumber

            with pdfplumber.open(io.BytesIO(content)) as pdf:
                for page in pdf.pages:
                    slide = prs.slides.add_slide(blank)
                    lines = _group_chars_into_lines(page.chars or [])
                    if not lines and (page.extract_text() or "").strip():
                        box = slide.shapes.add_textbox(
                            Emu(int(36 * pt_to_emu)), Emu(int(36 * pt_to_emu)),
                            Emu(max(slide_w - int(72 * pt_to_emu), 1)),
                            Emu(max(slide_h - int(72 * pt_to_emu), 1)),
                        )
                        box.text_frame.word_wrap = True
                        box.text_frame.text = (page.extract_text() or "").strip()
                        continue
                    for line in lines:
                        _add_line_textbox(slide, line, pt_to_emu)
            source_text = info.text

        out = io.BytesIO()
        prs.save(out)
        data = out.getvalue()
        output_text = _validate_pptx(data, info.page_count)
        if source_text.strip() and not output_text.strip():
            raise EngineError(
                OUTPUT_VALIDATION_FAILED,
                "Generated PPTX contains no text although the PDF had text.",
                422,
            )
        return ConversionResult(
            file_bytes=data,
            file_name=_output_name(file_name, "pptx"),
            mime_type=PPTX_MIME,
            page_count=info.page_count,
            quality_score=_token_overlap_pct(source_text, output_text),
            engine=self.info.name,
            warnings=warnings,
        )


def _group_chars_into_lines(chars: list[dict]) -> list[list[dict]]:
    """Group pdfplumber chars into visual lines (top-origin coords)."""
    ordered = sorted(chars, key=lambda c: (round(float(c["top"]), 1), float(c["x0"])))
    lines: list[list[dict]] = []
    for char in ordered:
        top = float(char["top"])
        size = float(char.get("size") or 10)
        if lines:
            line_top = float(lines[-1][0]["top"])
            if abs(top - line_top) <= max(2.0, size * 0.4):
                lines[-1].append(char)
                continue
        lines.append([char])
    for line in lines:
        line.sort(key=lambda c: float(c["x0"]))
    return lines


def _add_line_textbox(slide, line: list[dict], pt_to_emu: float) -> None:
    from pptx.dml.color import RGBColor
    from pptx.util import Emu, Pt

    x0 = min(float(c["x0"]) for c in line)
    x1 = max(float(c["x1"]) for c in line)
    top = min(float(c["top"]) for c in line)
    bottom = max(float(c["bottom"]) for c in line)
    max_size = max(float(c.get("size") or 10) for c in line)
    width = max(x1 - x0, max_size) * 1.05  # small slack against wrapping
    height = max(bottom - top, max_size * 1.2)

    box = slide.shapes.add_textbox(
        Emu(int(x0 * pt_to_emu)), Emu(int(top * pt_to_emu)),
        Emu(int(width * pt_to_emu)), Emu(int(height * pt_to_emu)),
    )
    frame = box.text_frame
    frame.word_wrap = False
    paragraph = frame.paragraphs[0]

    # Build runs grouped by font/size/colour; insert spaces on x gaps.
    runs: list[tuple[tuple, str]] = []
    prev: Optional[dict] = None
    for char in line:
        fontname = str(char.get("fontname") or "")
        size = round(float(char.get("size") or 10), 1)
        color = char.get("non_stroking_color")
        key = (fontname, size, str(color))
        text = str(char.get("text") or "")
        if prev is not None:
            gap = float(char["x0"]) - float(prev["x1"])
            if gap > size * 0.25 and text != " ":
                text = " " + text
        if runs and runs[-1][0] == key:
            runs[-1] = (key, runs[-1][1] + text)
        else:
            runs.append((key, text))
        prev = char

    for (fontname, size, color_key), text in runs:
        if not text:
            continue
        run = paragraph.add_run()
        run.text = text
        font = run.font
        font.size = Pt(max(size, 1.0))
        lower = fontname.lower()
        font.bold = "bold" in lower or "-bd" in lower or "black" in lower
        font.italic = "italic" in lower or "oblique" in lower
        base_font = re.sub(r"^[A-Z]{6}\+", "", fontname).split("-")[0].split(",")[0]
        if base_font:
            font.name = base_font
        # pdfplumber colour: tuple of floats 0..1 (gray/RGB/CMYK).
        color = next(
            (c.get("non_stroking_color") for c in line
             if str(c.get("non_stroking_color")) == color_key),
            None,
        )
        rgb = _color_to_rgb(color)
        if rgb is not None:
            font.color.rgb = RGBColor(*rgb)


def _color_to_rgb(color: object) -> Optional[tuple[int, int, int]]:
    try:
        if isinstance(color, (int, float)):
            v = int(max(0.0, min(1.0, float(color))) * 255)
            return v, v, v
        if isinstance(color, (tuple, list)):
            vals = [float(v) for v in color]
            if len(vals) == 1:
                v = int(max(0.0, min(1.0, vals[0])) * 255)
                return v, v, v
            if len(vals) == 3:
                return tuple(int(max(0.0, min(1.0, v)) * 255) for v in vals)  # type: ignore[return-value]
            if len(vals) == 4:  # CMYK -> RGB approximation
                c, m, y, k = [max(0.0, min(1.0, v)) for v in vals]
                return (
                    int(255 * (1 - c) * (1 - k)),
                    int(255 * (1 - m) * (1 - k)),
                    int(255 * (1 - y) * (1 - k)),
                )
    except (TypeError, ValueError):
        return None
    return None


# --------------------------------------------------------------------------
# Excel engine (licence-clean: pdfplumber + openpyxl)
# --------------------------------------------------------------------------

_NUMERIC_RE = re.compile(r"-?(0|[1-9]\d*)(\.\d+)?$")


def _cell_value(value: object) -> object:
    if value is None:
        return None
    text = str(value).strip()
    if _NUMERIC_RE.match(text):
        return float(text) if "." in text else int(text)
    return text if text else None


class PdfPlumberExcelEngine:
    info = EngineInfo(
        name="pdfplumber-excel",
        licence="MIT (pdfplumber/pdfminer.six + openpyxl)",
        gated=False,
        description="PDF -> XLSX via pdfplumber table extraction + openpyxl.",
        default_timeout_seconds=180.0,
    )

    def health(self) -> EngineHealth:
        ok, detail = _probe_modules(("pdfplumber", "openpyxl"))
        return EngineHealth(ok, self.info.licence, False, detail)

    def convert(self, content: bytes, file_name: str) -> ConversionResult:
        ok, detail = _probe_modules(("pdfplumber", "openpyxl"))
        if not ok:
            raise EngineError(ENGINE_UNAVAILABLE, f"pdfplumber-excel engine unavailable: {detail}", 503)
        info = _PdfInfo(content)
        content, info, ocr_pages, warnings = _prepare_for_text_engine(content, info)
        warnings.append(
            "Excel output contains extracted tables only (one sheet per "
            "page with tables); non-table text, formatting and formulas "
            "are not reproduced. Borderless tables may be missed."
        )

        from openpyxl import Workbook

        wb = Workbook()
        wb.remove(wb.active)
        tables_found = 0

        if ocr_pages is not None:
            for index, text in enumerate(ocr_pages, 1):
                rows = [
                    re.split(r"\t| {2,}", line.strip())
                    for line in text.splitlines() if line.strip()
                ]
                if not rows:
                    continue
                tables_found += 1
                ws = wb.create_sheet(f"page{index}")
                for r, row in enumerate(rows, 1):
                    for c, value in enumerate(row, 1):
                        ws.cell(row=r, column=c, value=_cell_value(value))
            source_text = "\n".join(ocr_pages)
        else:
            import pdfplumber

            with pdfplumber.open(io.BytesIO(content)) as pdf:
                for index, page in enumerate(pdf.pages, 1):
                    tables = page.extract_tables() or []
                    tables = [
                        t for t in tables
                        if any(cell and str(cell).strip() for row in t for cell in row)
                    ]
                    if not tables:
                        continue
                    ws = wb.create_sheet(f"page{index}")
                    row_cursor = 1
                    for table in tables:
                        tables_found += 1
                        for row in table:
                            for c, value in enumerate(row, 1):
                                ws.cell(row=row_cursor, column=c, value=_cell_value(value))
                            row_cursor += 1
                        row_cursor += 1  # blank separator between tables
            source_text = info.text

        if tables_found == 0 or not wb.sheetnames:
            raise EngineError(
                NO_TABLES_FOUND,
                "No tables could be extracted from this PDF, so no "
                "spreadsheet was produced (instead of an empty file). "
                "Borderless tables are a known limitation.",
                422,
            )

        out = io.BytesIO()
        wb.save(out)
        data = out.getvalue()
        values, _sheets = _validate_xlsx(data)
        if not values:
            raise EngineError(
                OUTPUT_VALIDATION_FAILED, "Generated XLSX contains no cell values.", 422
            )
        warnings.append(f"Extracted {tables_found} table(s), {len(values)} non-empty cells.")
        return ConversionResult(
            file_bytes=data,
            file_name=_output_name(file_name, "xlsx"),
            mime_type=XLSX_MIME,
            page_count=info.page_count,
            quality_score=_token_overlap_pct(source_text, "\n".join(values)),
            engine=self.info.name,
            warnings=warnings,
        )

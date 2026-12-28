# PDFWorld Conversion Service (multi-engine)

FastAPI service behind `GET /api/health` and `POST /api/convert`
(frontend contract), plus the versioned `/api/v1/*` job API.
Run: `uvicorn app.main:app --host 0.0.0.0 --port 8000`

## Engines (central registry: `app/engines/registry.py`)

| Engine | Route | Licence | Gated |
|---|---|---|---|
| `libreoffice` | Office → PDF | MPL-2.0 | No |
| `pdf2docx` | PDF → `docx` | MIT + AGPL/commercial PyMuPDF | **Yes** |
| `pptx-visual` | PDF → `pptx-visual` (pypdfium2 render) | BSD/Apache + MIT | No |
| `pptx-editable` | PDF → `pptx-editable` (pdfplumber spans) | MIT | No |
| `pdfplumber-excel` | PDF → `xlsx` | MIT | No |
| `ocr` | scanned-PDF pre-processor (Tesseract/OCRmyPDF) | Apache-2.0/MPL-2.0 | No |

`POST /api/convert` takes `{file: base64, fileName, mimeType,
targetFormat?}` where `targetFormat` is `pdf` (default), `docx`,
`pptx-visual`, `pptx-editable` or `xlsx`. Success returns the file
base64 with `fileName`, `mimeType`, `pageCount`, `qualityScore`,
`validationStatus`, `warnings`, `errors`, `duration`, `engine`,
`fallback: false` (PDF target also returns legacy `pdf`/`blankPages`).
Errors are HTTP 400/422/503 with `{success: false, errors, errorCode}`.
**No silent fallback** — unavailable/gated/failed engines return
structured errors (`ENGINE_UNAVAILABLE`, `ENGINE_DISABLED_LICENCE`,
`SCANNED_PDF_OCR_UNAVAILABLE`, `CONVERSION_TIMEOUT`,
`OUTPUT_VALIDATION_FAILED`, `NO_TABLES_FOUND`, `INVALID_FILE`,
`UNSUPPORTED_CONVERSION`, `CONVERSION_FAILED`).

## Licence gate

`ENABLE_AGPL_ENGINES` defaults to `true` for local/dev (loud startup
and health warnings). The production Dockerfile sets it `false`:
PDF→Word stays disabled until the owner records the AGPL-vs-Artifex
commercial decision. See `LICENSES.md` at the repo root.

## OCR / scanned PDFs

Text-based targets detect scanned PDFs (extractable text below
`SCANNED_TEXT_THRESHOLD_CHARS_PER_PAGE`, default 20 chars/page).
With Tesseract installed, OCR runs (OCRmyPDF if importable, else
direct Tesseract on rendered pages) and output is rebuilt with an
explicit approximate-layout warning. Without Tesseract the request
fails with `SCANNED_PDF_OCR_UNAVAILABLE`. Visual PPT needs no OCR.
The Docker image does **not** yet include `tesseract-ocr` (noted in
the Dockerfile; add + build-test to enable).

## Other env vars

`ENGINE_TIMEOUT_SECONDS` / `<ENGINE>_TIMEOUT_SECONDS` (per-engine
timeout, default 180), `PPTX_VISUAL_DPI` (default 200),
`TESSERACT_PATH`, plus the existing LibreOffice/storage settings.

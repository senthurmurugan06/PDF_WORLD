# PDFWorld — Third-Party Licences and the PyMuPDF Decision

> This is a plain-language engineering summary, **not legal advice**.
> It exists so the licensing decision below is made deliberately and
> recorded, not discovered after launch.

## The decision that must be recorded before commercial SaaS deployment

**PyMuPDF** (the PDF library underneath the PDF→Word engine) is
**dual-licensed: GNU AGPL-3.0 OR an Artifex Commercial License**
(package metadata, verbatim: "Dual Licensed – GNU AFFERO GPL 3.0 or
Artifex Commercial License").

**pdf2docx** itself is MIT-licensed, but it **requires PyMuPDF**, so
the MIT label does not clear the stack. Any PDFWorld feature built on
pdf2docx/PyMuPDF — currently **PDF→Word** — therefore has exactly two
lawful routes for a commercial, closed-source SaaS/API deployment:

1. **AGPL-3.0 compliance.** The AGPL's network-use clause (section 13)
   means that if users interact with the software over a network, they
   must be offered the **corresponding source code** of the whole
   combined work under the AGPL. For a proprietary SaaS product this
   is usually incompatible with keeping the product closed-source.
2. **Artifex commercial licence.** Buy a commercial licence from
   Artifex for PyMuPDF. Pricing is quote-based (not published); no
   purchase has been authorised or made as of this writing.

There is no third route of "just use it and don't mention it".

**Required owner action:** before deploying PDF→Word (or any
PyMuPDF-based feature) in a commercial SaaS, the owner must record
which route was chosen (AGPL compliance, Artifex commercial licence,
or removing/replacing the engine), with the date. Until that decision
is recorded, the production Docker image ships with the gated engine
**disabled** (`ENABLE_AGPL_ENGINES=false`).

## The licence gate in code

- Environment variable **`ENABLE_AGPL_ENGINES`**:
  - Default `"true"` for **local/development** use. When enabled, the
    service logs a loud licence warning at startup and `/api/health`
    carries the same warning in `warnings`.
  - `"false"` disables every AGPL-gated engine. Gated engines report
    `available: false` in `/api/health`, are **not even imported**,
    and conversion requests return a structured
    `ENGINE_DISABLED_LICENCE` error. There is **no silent fallback**
    to a lower-quality engine.
- The production `server/libreoffice-service/Dockerfile` sets
  `ENABLE_AGPL_ENGINES=false`. Flip it only after recording the
  decision above.

## Engines and their licences

| Engine | Direction | Components | Licence | Gated? |
|---|---|---|---|---|
| `libreoffice` | Office → PDF | LibreOffice (subprocess) | MPL-2.0 | No |
| `pdf2docx` | PDF → DOCX | pdf2docx + **PyMuPDF** | MIT + **AGPL-3.0 / Artifex Commercial** | **Yes** |
| `pptx-visual` | PDF → PPTX (page images) | pypdfium2 + python-pptx | BSD-3/Apache-2.0 + MIT | No |
| `pptx-editable` | PDF → PPTX (editable text) | pdfplumber/pdfminer.six + python-pptx | MIT | No |
| `pdfplumber-excel` | PDF → XLSX | pdfplumber + openpyxl | MIT | No |
| `ocr` (pre-processor) | scanned PDF → text | Tesseract; OCRmyPDF if installed | Apache-2.0; MPL-2.0 | No |
| Browser OCR (OCR PDF tool) | scanned PDF → searchable PDF | tesseract.js + tesseract.js-core (bundled worker/WASM) + English traineddata (`public/tesseract/eng.traineddata.gz`, from `@tesseract.js-data/eng` 4.0.0_best_int, sha256 RbTLNGckrBd08cNvQvGCuIe82yjr5j5v/5CsQfP8/5E=) | Apache-2.0; data package MIT | No |

Notes:

- Visual PPT rendering deliberately uses **pypdfium2, not PyMuPDF**,
  and editable PPT uses **pdfplumber span extraction, not PyMuPDF**,
  so both PPT modes and Excel are licence-clean today.
- `python-docx` (MIT) is used to validate generated DOCX output.
- OCRmyPDF (MPL-2.0) normally invokes Ghostscript (AGPL) as a
  separate subprocess; if OCRmyPDF is ever added to the image, review
  that combination at the same time. OCRmyPDF is **not** currently a
  pinned dependency; the OCR path uses Tesseract directly.
- Transitive dependencies of pdf2docx (e.g. opencv-python-headless,
  Apache-2.0; onnxruntime, MIT) inherit the gate in practice because
  they are only exercised by the gated engine.
- The frontend's existing browser libraries (pdf.js, pdf-lib, etc.)
  are outside this document's scope; audit them separately before a
  commercial launch.

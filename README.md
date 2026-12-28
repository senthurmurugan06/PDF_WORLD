# PDFWorld

PDFWorld is a web app for PDF and Office document tools: convert
Word/Excel/PowerPoint to PDF, merge/split/organise PDFs, compress,
protect/unlock, OCR, sign, and more.

## Stack

- **Frontend:** React + TypeScript + Vite (`src/`)
- **Backend:** Django + Celery (`backend/`) — accounts, billing, usage,
  conversion history. It records conversion jobs; it does not convert files.
- **Conversion service:** LibreOffice headless, two interchangeable
  implementations of the same HTTP contract (see below).

## How Office conversion works

Word/Excel/PowerPoint → PDF goes through the frontend conversion
pipeline (`src/lib/conversionPipeline/ConversionPipeline.ts`):

1. It checks `GET /api/health` on the conversion server
   (`VITE_LIBREOFFICE_SERVER_URL`, default `http://localhost:8181`).
2. If healthy, it sends the file as base64 JSON to `POST /api/convert`
   and receives a base64 PDF back. This is the high-fidelity path.
3. If the server is unreachable, it falls back to an in-browser
   converter (mammoth → HTML → pdf-lib). This works offline but loses
   some formatting (run colours, exact layout), so it is a safety net,
   not the main path.

Both conversion servers implement the same `/api/health` +
`/api/convert` contract:

- **Local dev helper:** `src/lib/conversionPipeline/LibreOfficeServer.ts`
  (port 8181), auto-started by `npm run dev` via
  `vite-plugin-libreoffice.ts`.
- **Production service:** `server/libreoffice-service/` (FastAPI,
  port 8000, Docker). It also exposes a versioned job API under
  `/api/v1/` (multipart upload, job status, download).

## Local development

Prerequisites: Node.js, and **LibreOffice installed**
(https://www.libreoffice.org/download/) — the dev helper shells out
to `soffice` for conversions.

```bash
npm install
npm run dev
```

`npm run dev` starts Vite and auto-starts the LibreOffice helper on
port 8181. You should see `[PDFWorld] LibreOffice server is ready
and healthy` in the terminal. If you instead see a warning that it
did not become ready, conversions will use the browser fallback —
check that LibreOffice is installed and on the default path.

## Production deployment

1. Deploy the conversion service:

   ```bash
   cd server/libreoffice-service
   docker compose up -d --build
   ```

   It listens on port 8000 (`API_PORT` to change). Verify:
   `curl https://your-service.example.com/api/health`
   should return `{"status":"healthy", ...}`.

2. Build the frontend with the service origin set (see
   `.env.example`):

   ```bash
   VITE_LIBREOFFICE_SERVER_URL=https://your-service.example.com npm run build
   ```

   On Vercel/hosting dashboards, set `VITE_LIBREOFFICE_SERVER_URL`
   as a build-time environment variable instead. **Without this the
   deployed site points at `localhost:8181`, which does not exist
   for visitors, and every Office conversion silently falls back
   to the low-fidelity browser converter.**

3. Deploy the Django backend (`backend/`, see `backend/README.md`)
   and point the frontend API configuration at it.

## Security notes

- Never commit `.env` files. `backend/.env` was previously committed
  and the repository was made public, so any secrets that were in it
  must be rotated; removing the file does not remove it from git
  history.

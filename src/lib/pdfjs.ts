import * as pdfjsLib from "pdfjs-dist"
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url"

if (typeof window !== "undefined") {
  ;(pdfjsLib.GlobalWorkerOptions as { workerSrc?: string }).workerSrc = pdfWorker
}

export { pdfjsLib }

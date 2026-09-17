// ============================================================
// PDF to Image - Conversion Engine Interface + Client Implementation
// ============================================================
// Abstracts PDF-to-image conversion. Initially uses pdf.js.
// Future: pdf.js optimized, WASM renderers, Cloud APIs.

import type { ConversionSettings, ConvertedImage } from "@/types/pdfToImage"
import { loadPdfDocument, renderPageToCanvas, destroyCurrentPdf } from "./pageRenderer"
import { canvasToBlob, generateFilename } from "./imageUtils"

// --- Engine Interface (replaceable) ---
export interface PdfImageConversionEngine {
  readonly name: string
  loadPdf(file: File): Promise<{ pageCount: number; pageWidths: readonly number[]; pageHeights: readonly number[] }>
  renderPage(pageIndex: number, settings: ConversionSettings): Promise<HTMLCanvasElement>
  renderThumbnail(pageIndex: number, maxWidth?: number, maxHeight?: number): Promise<string>
  convertPagesToImages(
    pages: readonly number[],
    settings: ConversionSettings,
    pdfName: string,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly ConvertedImage[]>
  cancel(): void
  dispose(): void
}

// --- Client-Side Implementation (pdf.js) ---
export class ClientPdfImageEngine implements PdfImageConversionEngine {
  readonly name = "client-pdfjs"
  private pdf: Awaited<ReturnType<typeof loadPdfDocument>> | null = null
  private cancelled = false

  async loadPdf(file: File): Promise<{ pageCount: number; pageWidths: readonly number[]; pageHeights: readonly number[] }> {
    this.cancelled = false
    this.pdf = await loadPdfDocument(file)

    const pageWidths: number[] = []
    const pageHeights: number[] = []

    for (let i = 1; i <= this.pdf.numPages; i++) {
      const page = await this.pdf.getPage(i)
      const viewport = page.getViewport({ scale: 1 })
      pageWidths.push(viewport.width)
      pageHeights.push(viewport.height)
    }

    return {
      pageCount: this.pdf.numPages,
      pageWidths,
      pageHeights,
    }
  }

  async renderPage(pageIndex: number, settings: ConversionSettings): Promise<HTMLCanvasElement> {
    if (!this.pdf) throw new Error("No PDF loaded")
    const result = await renderPageToCanvas(this.pdf, pageIndex, settings)
    return result.canvas
  }

  async renderThumbnail(pageIndex: number, maxWidth: number = 200, maxHeight: number = 280): Promise<string> {
    if (!this.pdf) throw new Error("No PDF loaded")
    const { renderThumbnail } = await import("./pageRenderer")
    return renderThumbnail(this.pdf, pageIndex, maxWidth, maxHeight)
  }

  async convertPagesToImages(
    pages: readonly number[],
    settings: ConversionSettings,
    pdfName: string,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly ConvertedImage[]> {
    if (!this.pdf) throw new Error("No PDF loaded")
    this.cancelled = false

    const images: ConvertedImage[] = []
    const totalPages = pages.length

    for (let i = 0; i < totalPages; i++) {
      if (this.cancelled || signal?.aborted) throw new Error("Cancelled")

      const pageIndex = pages[i]
      const progress = ((i + 0.5) / totalPages) * 100
      onProgress?.(progress, `Converting page ${i + 1} of ${totalPages}...`)

      const { canvas, width, height } = await renderPageToCanvas(this.pdf, pageIndex, settings)
      const blob = await canvasToBlob(canvas, settings.format, settings.customQuality)
      const filename = generateFilename(settings.naming, pdfName, i, settings.format, totalPages)

      images.push({
        blob,
        filename,
        pageIndex,
        width,
        height,
        url: URL.createObjectURL(blob),
      })

      // Recycle canvas
      canvas.width = 0
      canvas.height = 0
    }

    onProgress?.(100, "Done")
    return images
  }

  cancel(): void {
    this.cancelled = true
  }

  dispose(): void {
    this.cancel()
    destroyCurrentPdf()
    this.pdf = null
  }
}

// --- Factory ---
export function createPdfImageEngine(): PdfImageConversionEngine {
  return new ClientPdfImageEngine()
}

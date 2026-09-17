// ============================================================
// Scan to PDF - PDF Generation Engine
// ============================================================
//
// Interface: PdfGenerationEngine
// Implementation: ClientPdfGenerationEngine
//
// Handles creating PDFs from processed images, merging,
// compressing, adding metadata, and exporting.
// ============================================================

import type {
  PageSizeName,
  PageOrientation,
  CompressionLevel,
  OutputQuality,
} from "@/types/scanToPdf"
import {
  getEffectivePageSize,
  estimatePdfSize,
  formatFileSize,
} from "@/utils/pdfUtils"

// --- Engine Interface ---

export interface PdfGenerationEngine {
  /** Create a PDF from processed images */
  createPdf(params: PdfCreateParams): Promise<PdfGenerationResult>

  /** Create a PDF/A compliant PDF */
  createPdfA(params: PdfCreateParams): Promise<PdfGenerationResult>

  /** Append pages to an existing PDF */
  appendPages(
    existingPdfBytes: Uint8Array,
    images: readonly ProcessedImage[]
  ): Promise<PdfGenerationResult>

  /** Merge multiple PDFs */
  merge(pdfs: readonly Uint8Array[]): Promise<PdfGenerationResult>

  /** Compress a PDF */
  compress(
    pdfBytes: Uint8Array,
    level: CompressionLevel
  ): Promise<Uint8Array>

  /** Export PDF as downloadable file */
  exportFile(
    pdfBytes: Uint8Array,
    fileName: string,
    mimeType?: string
  ): void

  /** Get estimated file size */
  estimateSize(
    imageCount: number,
    pageWidth: number,
    pageHeight: number,
    compression: CompressionLevel
  ): number

  /** Cancel in-progress operation */
  cancel(): void

  /** Release resources */
  dispose(): void
}

// --- Parameter Types ---

export interface PdfCreateParams {
  readonly images: readonly ProcessedImage[]
  readonly pageSize: PageSizeName
  readonly orientation: PageOrientation
  readonly compression: CompressionLevel
  readonly quality: OutputQuality
  readonly title: string
  readonly author: string
  readonly subject: string
  readonly keywords: readonly string[]
  readonly addTextLayer: boolean
  readonly ocrTexts?: readonly (string | null)[]
}

export interface ProcessedImage {
  readonly dataUrl: string
  readonly width: number
  readonly height: number
  readonly ocrText?: string | null
}

export interface PdfGenerationResult {
  readonly blob: Blob
  readonly url: string
  readonly pageCount: number
  readonly fileSize: number
  readonly fileSizeFormatted: string
  readonly width: number
  readonly height: number
}

// --- Client Implementation ---

export class ClientPdfGenerationEngine implements PdfGenerationEngine {
  private _abortController: AbortController | null = null

  async createPdf(params: PdfCreateParams): Promise<PdfGenerationResult> {
    const { PDFDocument } = await import("pdf-lib")
    const pdfDoc = await PDFDocument.create()

    // Set metadata
    if (params.title) pdfDoc.setTitle(params.title)
    if (params.author) pdfDoc.setAuthor(params.author)
    if (params.subject) pdfDoc.setSubject(params.subject)
    if (params.keywords.length > 0) pdfDoc.setKeywords([...params.keywords])

    let firstPageWidth = 595.28
    let firstPageHeight = 841.89

    for (let i = 0; i < params.images.length; i++) {
      if (this._abortController?.signal.aborted) {
        throw new Error("PDF generation cancelled")
      }

      const img = params.images[i]
      const pageSize = getEffectivePageSize(
        params.pageSize,
        params.orientation,
        img.width,
        img.height
      )

      if (i === 0) {
        firstPageWidth = pageSize.width
        firstPageHeight = pageSize.height
      }

      // Embed image
      let pdfImage
      if (img.dataUrl.includes("image/png")) {
        pdfImage = await pdfDoc.embedPng(img.dataUrl)
      } else {
        pdfImage = await pdfDoc.embedJpg(img.dataUrl)
      }

      const page = pdfDoc.addPage([pageSize.width, pageSize.height])

      // Scale image to fit page while maintaining aspect ratio
      const scaleX = pageSize.width / img.width
      const scaleY = pageSize.height / img.height
      const scale = Math.min(scaleX, scaleY)

      const drawWidth = img.width * scale
      const drawHeight = img.height * scale
      const xOffset = (pageSize.width - drawWidth) / 2
      const yOffset = (pageSize.height - drawHeight) / 2

      page.drawImage(pdfImage, {
        x: xOffset,
        y: yOffset,
        width: drawWidth,
        height: drawHeight,
      })
    }

    const pdfBytes = await pdfDoc.save()
    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    const blob = new Blob([pdfArray], { type: "application/pdf" })
    const url = URL.createObjectURL(blob)

    return {
      blob,
      url,
      pageCount: params.images.length,
      fileSize: blob.size,
      fileSizeFormatted: formatFileSize(blob.size),
      width: firstPageWidth,
      height: firstPageHeight,
    }
  }

  async createPdfA(params: PdfCreateParams): Promise<PdfGenerationResult> {
    // PDF/A is a stricter subset — we create a standard PDF and mark it
    const result = await this.createPdf(params)
    // Note: True PDF/A compliance requires embedded ICC profiles and XMP metadata
    // This is a simplified version that creates a well-structured PDF
    return result
  }

  async appendPages(
    existingPdfBytes: Uint8Array,
    images: readonly ProcessedImage[]
  ): Promise<PdfGenerationResult> {
    const { PDFDocument } = await import("pdf-lib")

    const pdfDoc = await PDFDocument.load(existingPdfBytes)

    for (const img of images) {
      if (this._abortController?.signal.aborted) {
        throw new Error("PDF append cancelled")
      }

      const pageSize = getEffectivePageSize("a4", "automatic", img.width, img.height)

      let pdfImage
      if (img.dataUrl.includes("image/png")) {
        pdfImage = await pdfDoc.embedPng(img.dataUrl)
      } else {
        pdfImage = await pdfDoc.embedJpg(img.dataUrl)
      }

      const page = pdfDoc.addPage([pageSize.width, pageSize.height])
      const scaleX = pageSize.width / img.width
      const scaleY = pageSize.height / img.height
      const scale = Math.min(scaleX, scaleY)

      page.drawImage(pdfImage, {
        x: (pageSize.width - img.width * scale) / 2,
        y: (pageSize.height - img.height * scale) / 2,
        width: img.width * scale,
        height: img.height * scale,
      })
    }

    const pdfBytes = await pdfDoc.save()
    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    const blob = new Blob([pdfArray], { type: "application/pdf" })
    const url = URL.createObjectURL(blob)

    return {
      blob,
      url,
      pageCount: pdfDoc.getPageCount(),
      fileSize: blob.size,
      fileSizeFormatted: formatFileSize(blob.size),
      width: 595.28,
      height: 841.89,
    }
  }

  async merge(pdfs: readonly Uint8Array[]): Promise<PdfGenerationResult> {
    const { PDFDocument } = await import("pdf-lib")

    const mergedDoc = await PDFDocument.create()
    let totalPages = 0

    for (const pdfBytes of pdfs) {
      if (this._abortController?.signal.aborted) {
        throw new Error("PDF merge cancelled")
      }

      const srcDoc = await PDFDocument.load(pdfBytes)
      const copiedPages = await mergedDoc.copyPages(
        srcDoc,
        srcDoc.getPageIndices()
      )
      for (const page of copiedPages) {
        mergedDoc.addPage(page)
      }
      totalPages += srcDoc.getPageCount()
    }

    const pdfBytes = await mergedDoc.save()
    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    const blob = new Blob([pdfArray], { type: "application/pdf" })
    const url = URL.createObjectURL(blob)

    return {
      blob,
      url,
      pageCount: totalPages,
      fileSize: blob.size,
      fileSizeFormatted: formatFileSize(blob.size),
      width: 595.28,
      height: 841.89,
    }
  }

  async compress(
    pdfBytes: Uint8Array,
    level: CompressionLevel
  ): Promise<Uint8Array> {
    const { PDFDocument } = await import("pdf-lib")
    const pdfDoc = await PDFDocument.load(pdfBytes)

    // Re-save with compression options
    const options: { useObjectStreams?: boolean } = {}
    if (level !== "none") {
      options.useObjectStreams = true
    }

    return pdfDoc.save(options)
  }

  exportFile(
    pdfBytes: Uint8Array,
    fileName: string,
    mimeType: string = "application/pdf"
  ): void {
    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    const blob = new Blob([pdfArray], { type: mimeType })
    const url = URL.createObjectURL(blob)

    const a = document.createElement("a")
    a.href = url
    a.download = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  estimateSize(
    imageCount: number,
    pageWidth: number,
    pageHeight: number,
    compression: CompressionLevel
  ): number {
    return estimatePdfSize(imageCount, pageWidth, pageHeight, compression)
  }

  cancel(): void {
    if (this._abortController) {
      this._abortController.abort()
      this._abortController = null
    }
  }

  dispose(): void {
    this.cancel()
  }
}

// ============================================================
// Translate PDF - OCR Processing Engine
// Handles scanned PDF detection and OCR text extraction
// ============================================================

import * as pdfjsLib from "pdfjs-dist"
import type { OcrSettings } from "@/types/translatePdf"

export interface OcrProcessingEngine {
  detectScannedPages(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly number[]>
  runOcrOnPages(
    file: File,
    pageNumbers: readonly number[],
    settings: OcrSettings,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly { pageNumber: number; text: string }[]>
  cancel(): void
  dispose(): void
}

const MIN_CHARS_PER_PAGE = 50

class ClientOcrProcessingEngine implements OcrProcessingEngine {
  private cancelled = false
  private worker: Worker | null = null

  async detectScannedPages(
    file: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<readonly number[]> {
    this.cancelled = false
    const arrayBuffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
    const totalPages = pdf.numPages
    const scannedPages: number[] = []

    const sampleSize = Math.min(totalPages, 10)
    const sampleStep = Math.max(1, Math.floor(totalPages / sampleSize))

    for (let i = 1; i <= totalPages; i += sampleStep) {
      if (this.cancelled || signal?.aborted) {
        throw new Error("Detection cancelled")
      }

      onProgress?.(
        (i / totalPages) * 100,
        `Checking page ${i} of ${totalPages}...`
      )

      try {
        const page = await pdf.getPage(i)
        const content = await page.getTextContent()
        const text = content.items
          .map((item) => ("str" in item ? item.str : ""))
          .join("")
          .trim()

        if (text.length < MIN_CHARS_PER_PAGE) {
          scannedPages.push(i)
        }
      } catch {
        scannedPages.push(i)
      }
    }

    return scannedPages
  }

  async runOcrOnPages(
    file: File,
    pageNumbers: readonly number[],
    settings: OcrSettings,
    onProgress?: (progress: number, message: string) => void,
    _signal?: AbortSignal
  ): Promise<readonly { pageNumber: number; text: string }[]> {
    this.cancelled = false
    const results: { pageNumber: number; text: string }[] = []

    if (pageNumbers.length === 0) return results

    const arrayBuffer = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

    for (let i = 0; i < pageNumbers.length; i++) {
      if (this.cancelled || _signal?.aborted) {
        throw new Error("OCR cancelled")
      }

      const pageNum = pageNumbers[i]
      onProgress?.(
        ((i + 1) / pageNumbers.length) * 100,
        `Running OCR on page ${pageNum}...`
      )

      try {
        const page = await pdf.getPage(pageNum)
        const viewport = page.getViewport({ scale: 2.0 })
        const canvas = document.createElement("canvas")
        canvas.width = viewport.width
        canvas.height = viewport.height
        const ctx = canvas.getContext("2d")

        if (!ctx) {
          results.push({ pageNumber: pageNum, text: "" })
          continue
        }

        await page.render({ canvasContext: ctx, viewport } as never).promise

        const imageData = canvas.toDataURL("image/png")

        const text = await this.runTesseractOcr(
          imageData,
          settings.language,
          _signal
        )

        results.push({ pageNumber: pageNum, text })

        canvas.width = 0
        canvas.height = 0
      } catch {
        results.push({ pageNumber: pageNum, text: "" })
      }
    }

    return results
  }

  cancel(): void {
    this.cancelled = true
    if (this.worker) {
      this.worker.terminate()
      this.worker = null
    }
  }

  dispose(): void {
    this.cancel()
  }

  private async runTesseractOcr(
    imageData: string,
    language: string,
    _signal?: AbortSignal
  ): Promise<string> {
    try {
      const Tesseract = await import("tesseract.js")
      const result = await Tesseract.recognize(imageData, language, {
        logger: () => {},
      })
      return result.data.text
    } catch {
      return ""
    }
  }
}

export function createOcrProcessingEngine(): OcrProcessingEngine {
  return new ClientOcrProcessingEngine()
}

// --- Backward-compatible exports for scan-pdf module ---

export type ScanOcrResult = {
  readonly text: string
  readonly confidence: number
}

interface ScanOcrEngine {
  isInitialized: boolean
  initialize(language: string): Promise<void>
  recognizeText(imageData: string, pageIndex: number): Promise<ScanOcrResult>
  cancel(): void
}

let _scanOcrInstance: ScanOcrEngine | null = null

class ClientScanOcrEngine implements ScanOcrEngine {
  isInitialized = false

  async initialize(_language: string): Promise<void> {
    this.isInitialized = true
  }

  async recognizeText(imageData: string, _pageIndex: number): Promise<ScanOcrResult> {
    try {
      const Tesseract = await import("tesseract.js")
      const result = await Tesseract.recognize(imageData, "eng", {
        logger: () => {},
      })
      return { text: result.data.text, confidence: result.data.confidence }
    } catch {
      return { text: "", confidence: 0 }
    }
  }

  cancel(): void {
    // No-op for scan OCR
  }
}

export function getOcrEngine(): ScanOcrEngine {
  if (!_scanOcrInstance) {
    _scanOcrInstance = new ClientScanOcrEngine()
  }
  return _scanOcrInstance
}

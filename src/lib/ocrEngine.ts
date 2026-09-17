// ============================================================
// OCR Engine - Pluggable Abstraction
// ============================================================
//
// Interface: OcrEngine
// Implementation: TesseractOcrEngine (client-side via tesseract.js)
//
// Future replacements: Cloud OCR APIs, LibreOffice OCR, etc.
// ============================================================

import type { OcrLanguage, OcrQuality, OcrResult, OcrWord, ElementBounds } from "@/types/pdfToWord"

// --- Engine Interface ---

export interface OcrEngine {
  /** Initialize the engine with a target language */
  initialize(language: OcrLanguage, quality: OcrQuality): Promise<void>

  /** Recognize text from a canvas/image data URL */
  recognize(dataUrl: string, pageIndex: number): Promise<OcrResult>

  /** Cancel any in-progress recognition */
  cancel(): void

  /** Release resources */
  dispose(): void

  /** Whether the engine is initialized */
  readonly isInitialized: boolean
}

// --- Tesseract.js Implementation ---

let currentController: AbortController | null = null

export class TesseractOcrEngine implements OcrEngine {
  private _isInitialized = false
  private _language: OcrLanguage = "eng"
  private _worker: unknown | null = null

  get isInitialized(): boolean {
    return this._isInitialized
  }

  async initialize(language: OcrLanguage, quality: OcrQuality): Promise<void> {
    if (this._isInitialized && this._language === language) return

    this.dispose()

    const { createWorker } = await import("tesseract.js")

    this._worker = await createWorker(language, undefined, {
      logger: () => {},
    })

    // Configure quality
    const worker = this._worker as Record<string, (...args: unknown[]) => Promise<unknown>>
    if (quality === "fast") {
      await worker.setParameters({
        tessedit_pageseg_mode: "6",
      })
    } else {
      await worker.setParameters({
        tessedit_pageseg_mode: "3",
      })
    }

    this._language = language
    this._isInitialized = true
  }

  async recognize(dataUrl: string, pageIndex: number): Promise<OcrResult> {
    if (!this._worker || !this._isInitialized) {
      throw new Error("OCR engine not initialized. Call initialize() first.")
    }

    currentController = new AbortController()

    try {
      const worker = this._worker as Record<string, (dataUrl: string) => Promise<{ data: { words: { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }[]; text: string; confidence: number } }>>
      const result = await worker.recognize(dataUrl)

      const words: OcrWord[] = result.data.words.map((word: { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }) => ({
        text: word.text,
        confidence: word.confidence / 100,
        bounds: {
          x: word.bbox.x0,
          y: word.bbox.y0,
          width: word.bbox.x1 - word.bbox.x0,
          height: word.bbox.y1 - word.bbox.y0,
        } as ElementBounds,
      }))

      return {
        pageIndex,
        text: result.data.text,
        confidence: result.data.confidence / 100,
        words,
      }
    } finally {
      currentController = null
    }
  }

  cancel(): void {
    if (currentController) {
      currentController.abort()
      currentController = null
    }
  }

  dispose(): void {
    this.cancel()
    if (this._worker) {
      const worker = this._worker as Record<string, () => Promise<void>>
      worker.terminate().catch(() => {})
      this._worker = null
    }
    this._isInitialized = false
  }
}

// --- Engine Factory ---

export function createOcrEngine(): OcrEngine {
  return new TesseractOcrEngine()
}

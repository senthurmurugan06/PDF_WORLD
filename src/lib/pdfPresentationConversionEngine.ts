// ============================================================
// PDF to PowerPoint Conversion Engine - Main Orchestrator
// ============================================================
//
// Interface: PdfPresentationConversionEngine
// Implementation: ClientPdfPresentationConversionEngine
//
// This is the primary engine that the UI interacts with.
// It coordinates the document analyzer, OCR engine, and presentation exporter.
//
// Future replacement: Swap createPdfPresentationConversionEngine() to
// return a LibreOffice, Aspose, or Cloud-based implementation.
// ============================================================

import type {
  ConversionSettings,
  ConversionResult,
  DocumentAnalysis,
} from "@/types/pdfToPpt"
import {
  PdfJsDocumentAnalyzer,
  type DocumentAnalyzer,
} from "@/lib/documentAnalyzer"
import {
  createOcrEngine,
  type OcrEngine,
} from "@/lib/ocrEngine"
import {
  createPresentationExporter,
  type PresentationExporter,
} from "./presentationExporter"

// --- Engine Interface ---

export interface PdfPresentationConversionEngine {
  /** Load a PDF file into the engine */
  loadPdf(file: File, password?: string): Promise<{ pageCount: number; pageWidths: number[]; pageHeights: number[] }>

  /** Analyze all specified pages */
  analyzeDocument(
    file: File,
    pageIndices: readonly number[],
    password?: string
  ): Promise<readonly DocumentAnalysis[]>

  /** Convert analyzed pages to a PowerPoint presentation */
  convertToPresentation(
    file: File,
    pageIndices: readonly number[],
    settings: ConversionSettings,
    fileName: string,
    password?: string,
    onProgress?: (progress: number, message: string) => void
  ): Promise<ConversionResult>

  /** Cancel ongoing conversion */
  cancel(): void

  /** Release all resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientPdfPresentationConversionEngine implements PdfPresentationConversionEngine {
  private analyzer: DocumentAnalyzer
  private ocr: OcrEngine
  private exporter: PresentationExporter
  private _abortController: AbortController | null = null

  constructor() {
    this.analyzer = new PdfJsDocumentAnalyzer()
    this.ocr = createOcrEngine()
    this.exporter = createPresentationExporter()
  }

  async loadPdf(file: File, password?: string): Promise<{ pageCount: number; pageWidths: number[]; pageHeights: number[] }> {
    await this.analyzer.loadPdf(file, password)

    const pageCount = this.analyzer.getPageCount()
    const pageWidths: number[] = []
    const pageHeights: number[] = []

    for (let i = 0; i < pageCount; i++) {
      const dims = this.analyzer.getPageDimensions(i)
      pageWidths.push(dims.width)
      pageHeights.push(dims.height)
    }

    return { pageCount, pageWidths, pageHeights }
  }

  async analyzeDocument(
    file: File,
    pageIndices: readonly number[],
    password?: string
  ): Promise<readonly DocumentAnalysis[]> {
    await this.analyzer.loadPdf(file, password)
    return (await this.analyzer.analyzePages(pageIndices)) as readonly DocumentAnalysis[]
  }

  async convertToPresentation(
    file: File,
    pageIndices: readonly number[],
    settings: ConversionSettings,
    fileName: string,
    password?: string,
    onProgress?: (progress: number, message: string) => void
  ): Promise<ConversionResult> {
    this._abortController = new AbortController()
    const signal = this._abortController.signal

    try {
      onProgress?.(0, "Loading PDF...")
      await this.analyzer.loadPdf(file, password)

      // Analyze pages
      onProgress?.(5, "Analyzing document structure...")
      const analyses: DocumentAnalysis[] = []

      for (let i = 0; i < pageIndices.length; i++) {
        if (signal.aborted) throw new Error("Conversion cancelled")

        const progress = 5 + ((i + 1) / pageIndices.length) * 35
        onProgress?.(progress, `Analyzing page ${pageIndices[i] + 1}...`)

        const analysis = await this.analyzer.analyzePage(pageIndices[i])
        analyses.push(analysis as DocumentAnalysis)
      }

      // OCR if needed
      if (settings.conversionMode === "ocr") {
        onProgress?.(40, "Initializing OCR engine...")
        await this.ocr.initialize(settings.ocrLanguage, settings.ocrQuality)

        for (let i = 0; i < analyses.length; i++) {
          if (signal.aborted) throw new Error("Conversion cancelled")

          const analysis = analyses[i]
          if (analysis.isScanned || analysis.textContent.trim().length < 10) {
            const progress = 40 + ((i + 1) / analyses.length) * 30
            onProgress?.(progress, `Running OCR on page ${pageIndices[i] + 1}...`)

            try {
              const dataUrl = await this.analyzer.renderPage(pageIndices[i], 2)
              const ocrResult = await this.ocr.recognize(dataUrl, pageIndices[i])

              if (ocrResult.text.trim().length > analysis.textContent.trim().length) {
                analyses[i] = {
                  ...analysis,
                  textContent: ocrResult.text,
                  isScanned: false,
                  confidence: ocrResult.confidence,
                }
              }
            } catch {
              if (signal.aborted) throw new Error("Conversion cancelled")
            }
          }
        }
      }

      // Generate presentation
      onProgress?.(75, "Generating PowerPoint slides...")

      const result = await this.exporter.generatePresentation(
        analyses,
        settings,
        fileName
      )

      onProgress?.(100, "Conversion complete!")
      return result
    } catch (err) {
      if (signal.aborted) throw new Error("Conversion cancelled")
      throw err
    } finally {
      this._abortController = null
    }
  }

  cancel(): void {
    if (this._abortController) {
      this._abortController.abort()
      this._abortController = null
    }
    this.ocr.cancel()
  }

  dispose(): void {
    this.cancel()
    this.analyzer.dispose()
    this.ocr.dispose()
    this.exporter.dispose()
  }
}

// --- Engine Factory ---

export function createPdfPresentationConversionEngine(): PdfPresentationConversionEngine {
  return new ClientPdfPresentationConversionEngine()
}

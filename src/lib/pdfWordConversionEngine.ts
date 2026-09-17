// ============================================================
// PDF to Word Conversion Engine - Main Orchestrator
// ============================================================
//
// Interface: PdfWordConversionEngine
// Implementation: ClientPdfWordConversionEngine
//
// This is the primary engine that the UI interacts with.
// It coordinates the document analyzer, OCR engine, and word exporter.
//
// Future replacement: Swap createPdfWordConversionEngine() to
// return a LibreOffice, Aspose, or Cloud-based implementation.
// ============================================================

import type {
  ConversionSettings,
  ConversionResult,
  DocumentAnalysis,
  EngineDocumentData,
  EngineMetadata,
} from "@/types/pdfToWord"
import {
  createDocumentAnalyzer,
  type DocumentAnalyzer,
} from "./documentAnalyzer"
import {
  createOcrEngine,
  type OcrEngine,
} from "./ocrEngine"
import {
  createWordExporter,
  type WordExporter,
} from "./wordExporter"

// --- Engine Interface ---

export interface PdfWordConversionEngine {
  /** Load a PDF file into the engine */
  loadPdf(file: File, password?: string): Promise<EngineDocumentData>

  /** Analyze all specified pages */
  analyzeDocument(
    file: File,
    pageIndices: readonly number[],
    password?: string
  ): Promise<readonly DocumentAnalysis[]>

  /** Convert analyzed pages to a Word document */
  convertToWord(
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

export class ClientPdfWordConversionEngine implements PdfWordConversionEngine {
  private analyzer: DocumentAnalyzer
  private ocr: OcrEngine
  private exporter: WordExporter
  private _abortController: AbortController | null = null

  constructor() {
    this.analyzer = createDocumentAnalyzer()
    this.ocr = createOcrEngine()
    this.exporter = createWordExporter()
  }

  async loadPdf(file: File, password?: string): Promise<EngineDocumentData> {
    await this.analyzer.loadPdf(file, password)

    const pageCount = this.analyzer.getPageCount()
    const pageWidths: number[] = []
    const pageHeights: number[] = []

    for (let i = 0; i < pageCount; i++) {
      const dims = this.analyzer.getPageDimensions(i)
      pageWidths.push(dims.width)
      pageHeights.push(dims.height)
    }

    return {
      pageCount,
      pageWidths,
      pageHeights,
      metadata: {
        title: file.name.replace(/\.pdf$/i, ""),
        author: null,
        subject: null,
        keywords: [],
        creationDate: null,
        modificationDate: null,
      },
      password: password || null,
    }
  }

  async analyzeDocument(
    file: File,
    pageIndices: readonly number[],
    password?: string
  ): Promise<readonly DocumentAnalysis[]> {
    // Ensure the document is loaded
    await this.analyzer.loadPdf(file, password)
    return this.analyzer.analyzePages(pageIndices)
  }

  async convertToWord(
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
        analyses.push(analysis)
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

              // Merge OCR results into analysis
              if (ocrResult.text.trim().length > analysis.textContent.trim().length) {
                analyses[i] = {
                  ...analysis,
                  textContent: ocrResult.text,
                  isScanned: false,
                  confidence: ocrResult.confidence,
                }
              }
            } catch (err) {
              if (signal.aborted) throw err
              // OCR failed for this page, continue with existing analysis
            }
          }
        }
      }

      // Generate Word document
      onProgress?.(75, "Generating Word document...")

      // Get metadata
      const metadata: EngineMetadata = {
        title: file.name.replace(/\.pdf$/i, ""),
        author: null,
        subject: null,
        keywords: [],
        creationDate: null,
        modificationDate: null,
      }

      const result = await this.exporter.generateDocument(
        analyses,
        metadata,
        settings,
        fileName
      )

      onProgress?.(100, "Conversion complete!")
      return result
    } catch (err) {
      if (signal.aborted) {
        throw new Error("Conversion cancelled")
      }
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

export function createPdfWordConversionEngine(): PdfWordConversionEngine {
  return new ClientPdfWordConversionEngine()
}

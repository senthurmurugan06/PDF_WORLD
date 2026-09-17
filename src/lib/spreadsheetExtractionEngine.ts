// ============================================================
// Spreadsheet Extraction Engine - Main Orchestrator
// ============================================================
//
// Interface: SpreadsheetExtractionEngine
// Implementation: ClientSpreadsheetExtractionEngine
//
// This is the primary engine that the UI interacts with.
// It coordinates the document analyzer, OCR engine, table detector,
// and spreadsheet exporter.
//
// Future replacement: Swap createSpreadsheetExtractionEngine() to
// return a LibreOffice, Aspose, MS Graph, or Cloud-based implementation.
// ============================================================

import type {
  ConversionSettings,
  ConversionResult,
  WorksheetData,
  ExtractedTable,
} from "@/types/pdfToExcel"
import {
  PdfJsDocumentAnalyzer,
  type DocumentAnalyzer,
} from "@/lib/documentAnalyzer"
import {
  createOcrEngine,
  type OcrEngine,
} from "@/lib/ocrEngine"
import { pdfjsLib } from "@/lib/pdfjs"
import {
  createTableDetector,
  type TableDetector,
  type TextItem,
} from "./tableDetector"
import {
  createSpreadsheetExporter,
  type SpreadsheetExporter,
} from "./excelExporter"

// --- Engine Interface ---

export interface SpreadsheetExtractionEngine {
  /** Load a PDF file into the engine */
  loadPdf(file: File, password?: string): Promise<{ pageCount: number; pageWidths: number[]; pageHeights: number[] }>

  /** Analyze document and extract tables from specified pages */
  extractTables(
    file: File,
    pageIndices: readonly number[],
    settings: ConversionSettings,
    password?: string,
    onProgress?: (progress: number, message: string) => void
  ): Promise<readonly WorksheetData[]>

  /** Convert to spreadsheet file */
  convertToSpreadsheet(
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

export class ClientSpreadsheetExtractionEngine implements SpreadsheetExtractionEngine {
  private analyzer: DocumentAnalyzer
  private ocr: OcrEngine
  private detector: TableDetector
  private exporter: SpreadsheetExporter
  private _abortController: AbortController | null = null
  private _currentPdfDoc: pdfjsLib.PDFDocumentProxy | null = null

  constructor() {
    this.analyzer = new PdfJsDocumentAnalyzer()
    this.ocr = createOcrEngine()
    this.detector = createTableDetector()
    this.exporter = createSpreadsheetExporter()
  }

  async loadPdf(file: File, password?: string): Promise<{ pageCount: number; pageWidths: number[]; pageHeights: number[] }> {
    await this.analyzer.loadPdf(file, password)

    // Also load directly with pdf.js for raw text items
    const arrayBuffer = await file.arrayBuffer()
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer, password: password || undefined })
    this._currentPdfDoc = await loadingTask.promise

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

  async extractTables(
    file: File,
    pageIndices: readonly number[],
    settings: ConversionSettings,
    password?: string,
    onProgress?: (progress: number, message: string) => void
  ): Promise<readonly WorksheetData[]> {
    this._abortController = new AbortController()
    const signal = this._abortController.signal

    try {
      onProgress?.(0, "Loading PDF...")
      await this.analyzer.loadPdf(file, password)

      // Load raw pdf.js doc for text items
      if (!this._currentPdfDoc) {
        const arrayBuffer = await file.arrayBuffer()
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer, password: password || undefined })
        this._currentPdfDoc = await loadingTask.promise
      }

      // Analyze pages
      onProgress?.(5, "Analyzing document structure...")
      const allTables: ExtractedTable[] = []

      for (let i = 0; i < pageIndices.length; i++) {
        if (signal.aborted) throw new Error("Conversion cancelled")

        const progress = 5 + ((i + 1) / pageIndices.length) * 35
        onProgress?.(progress, `Analyzing page ${pageIndices[i] + 1}...`)

        const textContent = await this.analyzer.getTextContent(pageIndices[i])
        const dims = this.analyzer.getPageDimensions(pageIndices[i])

        // Get raw text items from pdf.js for table detection
        const rawItems = await this.getRawTextItems(pageIndices[i])

        const tables = this.detector.detectTables(
          pageIndices[i],
          textContent,
          rawItems,
          dims.width,
          dims.height,
          settings.tableDetectionMode
        )

        allTables.push(...tables)
      }

      // OCR if needed
      if (settings.conversionMode === "ocr") {
        onProgress?.(40, "Initializing OCR engine...")
        await this.ocr.initialize(settings.ocrLanguage, settings.ocrQuality)

        for (let i = 0; i < pageIndices.length; i++) {
          if (signal.aborted) throw new Error("Conversion cancelled")

          const progress = 40 + ((i + 1) / pageIndices.length) * 30
          onProgress?.(progress, `Running OCR on page ${pageIndices[i] + 1}...`)

          try {
            const dataUrl = await this.analyzer.renderPage(pageIndices[i], 2)
            const ocrResult = await this.ocr.recognize(dataUrl, pageIndices[i])

            if (ocrResult.text.trim().length > 0) {
              const dims = this.analyzer.getPageDimensions(pageIndices[i])
              const ocrItems = this.ocrResultToTextItems(ocrResult)
              const tables = this.detector.detectTables(
                pageIndices[i],
                ocrResult.text,
                ocrItems,
                dims.width,
                dims.height,
                settings.tableDetectionMode
              )
              if (tables.length > 0) allTables.push(...tables)
            }
          } catch {
            if (signal.aborted) throw new Error("Conversion cancelled")
          }
        }
      }

      // Group into worksheets based on mode
      onProgress?.(75, "Building worksheets...")
      const worksheets = this.buildWorksheets(allTables, settings)

      onProgress?.(100, "Extraction complete!")
      return worksheets
    } catch (err) {
      if (signal.aborted) throw new Error("Conversion cancelled")
      throw err
    } finally {
      this._abortController = null
    }
  }

  async convertToSpreadsheet(
    file: File,
    pageIndices: readonly number[],
    settings: ConversionSettings,
    fileName: string,
    password?: string,
    onProgress?: (progress: number, message: string) => void
  ): Promise<ConversionResult> {
    const worksheets = await this.extractTables(file, pageIndices, settings, password, onProgress)

    onProgress?.(90, "Generating spreadsheet...")
    const result = await this.exporter.generateWorkbook(worksheets, settings, fileName)

    onProgress?.(100, "Conversion complete!")
    return result
  }

  private async getRawTextItems(pageIndex: number): Promise<TextItem[]> {
    try {
      if (!this._currentPdfDoc) return []

      const page = await this._currentPdfDoc.getPage(pageIndex + 1)
      const tc = await page.getTextContent()
      return (tc.items as TextItem[])
        .filter((item) => 'str' in item)
        .map((item) => ({
          str: item.str,
          dir: item.dir,
          transform: item.transform as readonly number[],
          width: item.width,
          height: item.height,
          fontName: item.fontName,
          hasEOL: item.hasEOL,
        }))
    } catch {
      return []
    }
  }

  private ocrResultToTextItems(ocrResult: { words: readonly { text: string; bounds: { x: number; y: number; width: number; height: number } }[] }): TextItem[] {
    return ocrResult.words.map((word) => ({
      str: word.text,
      dir: "ltr",
      transform: [1, 0, 0, 1, word.bounds.x, word.bounds.y + word.bounds.height] as unknown as readonly number[],
      width: word.bounds.width,
      height: word.bounds.height,
      fontName: "OCR",
      hasEOL: false,
    }))
  }

  private buildWorksheets(tables: ExtractedTable[], settings: ConversionSettings): WorksheetData[] {
    if (tables.length === 0) {
      return [{ name: "Sheet1", tables: [], rows: [], columnWidths: [] }]
    }

    switch (settings.worksheetMode) {
      case "onePerPdf":
        return [{
          name: "Sheet1",
          tables,
          rows: tables.flatMap((t) => t.rows),
          columnWidths: [],
        }]

      case "onePerPage": {
        const byPage = new Map<number, ExtractedTable[]>()
        for (const table of tables) {
          const existing = byPage.get(table.pageIndex) || []
          existing.push(table)
          byPage.set(table.pageIndex, existing)
        }
        return Array.from(byPage.entries()).map(([pageIndex, pageTables]) => ({
          name: `Page ${pageIndex + 1}`,
          tables: pageTables,
          rows: pageTables.flatMap((t) => t.rows),
          columnWidths: [],
        }))
      }

      case "onePerTable":
        return tables.map((table, i) => ({
          name: `Table ${i + 1}`,
          tables: [table],
          rows: table.rows,
          columnWidths: [],
        }))

      case "mergeAll":
      default:
        return [{
          name: "All Tables",
          tables,
          rows: tables.flatMap((t) => t.rows),
          columnWidths: [],
        }]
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
    this.detector.dispose()
    this.exporter.dispose()
    if (this._currentPdfDoc) {
      if (typeof (this._currentPdfDoc as any).destroy === 'function') {
        (this._currentPdfDoc as any).destroy().catch(() => {})
      }
      this._currentPdfDoc = null
    }
  }
}

// --- Engine Factory ---

export function createSpreadsheetExtractionEngine(): SpreadsheetExtractionEngine {
  return new ClientSpreadsheetExtractionEngine()
}

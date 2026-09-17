// ============================================================
// Excel to PDF - Spreadsheet Conversion Engine
// ============================================================
// Abstraction layer for spreadsheet-to-PDF conversion.
// Uses native PDF text rendering for selectable/searchable text output.

import type { SheetData } from "./excelUtils"
import { parseWorkbookData } from "./excelUtils"
import type { ConversionSettings, WorksheetInfo } from "@/types/excel"
import { renderWorksheetToCanvas } from "./worksheetRenderer"
import { renderWorksheetToPdf, renderWorkbookToPdf } from "./nativePdfRenderer"

// --- Engine Interface (replaceable) ---
export interface SpreadsheetConversionEngine {
  readonly name: string
  loadWorkbook(file: File): Promise<WorkbookData>
  getWorksheetList(): readonly WorksheetInfo[]
  generateWorksheetPreview(sheetIndex: number, maxWidth?: number, maxHeight?: number): Promise<string>
  convertWorksheetToPDF(sheetIndex: number, settings: ConversionSettings, onProgress?: (progress: number, message: string) => void, signal?: AbortSignal): Promise<Blob>
  convertWorkbookToPDF(sheetIndices: readonly number[], settings: ConversionSettings, onProgress?: (progress: number, message: string) => void, signal?: AbortSignal): Promise<Blob>
  cancel(): void
  dispose(): void
}

// --- Workbook Data (engine-agnostic) ---
export interface WorkbookData {
  readonly fileName: string
  readonly sheetCount: number
  readonly worksheets: readonly WorksheetInfo[]
  readonly sheets: readonly SheetData[]
  readonly metadata: WorkbookMetadata
}

export interface WorkbookMetadata {
  readonly title: string
  readonly author: string
  readonly subject: string
  readonly creator: string
}

// --- Client-Side Implementation (SheetJS-based) ---
import * as XLSX from "xlsx"

export class ClientSpreadsheetEngine implements SpreadsheetConversionEngine {
  readonly name = "client-sheetjs"
  private workbook: XLSX.WorkBook | null = null
  private sheets: readonly SheetData[] = []
  private originalFile: File | null = null
  private cancelled = false

  async loadWorkbook(file: File): Promise<WorkbookData> {
    this.cancelled = false
    this.originalFile = file

    const ext = file.name.split(".").pop()?.toLowerCase()
    let workbook: XLSX.WorkBook

    try {
      if (ext === "csv") {
        const text = await file.text()
        workbook = XLSX.read(text, { type: "string", raw: true })
      } else {
        const arrayBuffer = await file.arrayBuffer()
        workbook = XLSX.read(arrayBuffer, { type: "array", cellStyles: true, cellDates: true })
      }
    } catch {
      throw new Error(
        `Could not read this file. Please ensure it is a valid ${ext?.toUpperCase() || "spreadsheet"} file.`
      )
    }

    this.workbook = workbook
    this.sheets = parseWorkbookData(workbook)

    const worksheets: WorksheetInfo[] = this.sheets.map((sheet, i) => ({
      index: i,
      name: sheet.name,
      hidden: sheet.hidden,
      selected: i === 0,
      rowCount: sheet.rowCount,
      colCount: sheet.colCount,
      preview: null,
    }))

    return {
      fileName: file.name,
      sheetCount: worksheets.length,
      worksheets,
      sheets: this.sheets,
      metadata: {
        title: file.name.replace(/\.[^.]+$/, ""),
        author: "",
        subject: "",
        creator: "PDFWorld",
      },
    }
  }

  getWorksheetList(): readonly WorksheetInfo[] {
    if (!this.workbook) return []
    return this.sheets.map((sheet, i) => ({
      index: i,
      name: sheet.name,
      hidden: sheet.hidden,
      selected: true,
      rowCount: sheet.rowCount,
      colCount: sheet.colCount,
      preview: null,
    }))
  }

  async generateWorksheetPreview(sheetIndex: number, maxWidth: number = 800, maxHeight: number = 600): Promise<string> {
    if (!this.workbook || sheetIndex >= this.sheets.length) {
      return this.createBlankThumbnail(maxWidth, maxHeight)
    }

    const sheet = this.sheets[sheetIndex]
    const canvas = await renderWorksheetToCanvas(sheet, {
      pageSize: "auto",
      customPageSize: { width: 595.28, height: 841.89 },
      orientation: "landscape",
      margins: { preset: "none", customTop: 0, customRight: 0, customBottom: 0, customLeft: 0 },
      scaling: "fitSheet",
      customScalePercent: 100,
      printOptions: {
        respectPrintArea: true,
        showGridlines: true,
        printRowHeaders: false,
        printColumnHeaders: false,
        repeatHeaderRow: false,
        repeatFirstColumn: false,
        printComments: false,
        includeHiddenSheets: false,
      },
      preserveOptions: {
        hyperlinks: true,
        charts: true,
        images: true,
        cellColors: true,
        conditionalFormatting: true,
        mergedCells: true,
      },
      advancedOptions: {
        ignoreBlankPages: true,
        compressImages: false,
        optimizePdfSize: false,
        highQuality: true,
        embedFonts: false,
        passwordProtect: false,
        outputPassword: "",
        watermark: "",
      },
      outputMode: "singlePdf",
      metadata: { title: "", author: "", subject: "", keywords: "", creator: "" },
    })

    const scale = Math.min(maxWidth / canvas.width, maxHeight / canvas.height, 1)
    const outCanvas = document.createElement("canvas")
    outCanvas.width = Math.round(canvas.width * scale)
    outCanvas.height = Math.round(canvas.height * scale)
    const outCtx = outCanvas.getContext("2d")!
    outCtx.drawImage(canvas, 0, 0, outCanvas.width, outCanvas.height)
    return outCanvas.toDataURL("image/png", 0.7)
  }

  async convertWorksheetToPDF(
    sheetIndex: number,
    settings: ConversionSettings,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<Blob> {
    if (!this.workbook || sheetIndex >= this.sheets.length) {
      throw new Error("No workbook loaded or invalid sheet index")
    }

    const sheet = this.sheets[sheetIndex]
    onProgress?.(10, `Rendering ${sheet.name}...`)

    // Use native PDF renderer for selectable text output
    const pdfDoc = await renderWorksheetToPdf(sheet, settings, undefined, this.originalFile || undefined)

    if (signal?.aborted || this.cancelled) throw new Error("Conversion cancelled")

    onProgress?.(90, "Finalizing...")

    const pdfBytes = await pdfDoc.save()
    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    return new Blob([pdfArray], { type: "application/pdf" })
  }

  async convertWorkbookToPDF(
    sheetIndices: readonly number[],
    settings: ConversionSettings,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<Blob> {
    if (!this.workbook) throw new Error("No workbook loaded")

    const sheetsToRender = sheetIndices
      .map((idx) => this.sheets[idx])
      .filter((sheet): sheet is SheetData => sheet !== undefined)

    onProgress?.(10, "Converting workbook...")

    // Use native PDF renderer for selectable text output
    const pdfDoc = await renderWorkbookToPdf(sheetsToRender, settings, this.originalFile || undefined)

    if (signal?.aborted || this.cancelled) throw new Error("Conversion cancelled")

    onProgress?.(90, "Finalizing...")

    const pdfBytes = await pdfDoc.save()
    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    return new Blob([pdfArray], { type: "application/pdf" })
  }

  cancel(): void {
    this.cancelled = true
  }

  dispose(): void {
    this.cancel()
    this.workbook = null
    this.sheets = []
  }

  private createBlankThumbnail(width: number, height: number): string {
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext("2d")
    if (!ctx) return ""
    ctx.fillStyle = "#f3f4f6"
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = "#9ca3af"
    ctx.font = "14px sans-serif"
    ctx.textAlign = "center"
    ctx.fillText("Preview", width / 2, height / 2)
    return canvas.toDataURL("image/jpeg", 0.6)
  }
}

// --- Factory ---
export function createSpreadsheetEngine(): SpreadsheetConversionEngine {
  return new ClientSpreadsheetEngine()
}

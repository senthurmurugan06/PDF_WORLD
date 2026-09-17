// ============================================================
// Spreadsheet Exporter - Pluggable Abstraction
// ============================================================
//
// Interface: SpreadsheetExporter
// Implementation: SheetJsExporter (client-side via SheetJS)
//
// Future replacements: LibreOffice UNO API, Aspose.Cells, etc.
// ============================================================

import type {
  ConversionSettings,
  ConversionResult,
  WorksheetData,
  CellData,
} from "@/types/pdfToExcel"

// --- Engine Interface ---

export interface SpreadsheetExporter {
  /** Generate a spreadsheet from worksheet data */
  generateWorkbook(
    worksheets: readonly WorksheetData[],
    settings: ConversionSettings,
    fileName: string
  ): Promise<ConversionResult>

  /** Release resources */
  dispose(): void
}

// --- SheetJS Implementation ---

interface SheetJsWorkbook {
  SheetNames: string[]
  Sheets: Record<string, SheetJsSheet>
}

interface SheetJsSheet {
  [key: string]: SheetJsCell | string | Array<{ wch: number }> | Array<{ hpt: number }> | Array<{ s: { r: number; c: number }; e: { r: number; c: number } }> | undefined
  "!ref"?: string
  "!cols"?: Array<{ wch: number }>
  "!rows"?: Array<{ hpt: number }>
  "!merges"?: Array<{ s: { r: number; c: number }; e: { r: number; c: number } }>
}

interface SheetJsCell {
  v: string | number | boolean
  t: string
  s?: Record<string, unknown>
  f?: string
  z?: string
}

function cellRef(row: number, col: number): string {
  let colStr = ""
  let c = col
  while (c >= 0) {
    colStr = String.fromCharCode(65 + (c % 26)) + colStr
    c = Math.floor(c / 26) - 1
  }
  return `${colStr}${row + 1}`
}

function buildCell(value: string, dataType: string): SheetJsCell {
  if (dataType === "number") {
    const num = parseFloat(value.replace(/,/g, ""))
    if (!isNaN(num)) return { v: num, t: "n" }
  }
  if (dataType === "boolean") {
    const lower = value.toLowerCase()
    return { v: lower === "true" || lower === "yes", t: "b" }
  }
  if (dataType === "date") {
    const date = new Date(value)
    if (!isNaN(date.getTime())) return { v: date.toISOString(), t: "d" }
  }
  return { v: value, t: "s" }
}

function applyStyle(cell: SheetJsCell, cellData: CellData, _preserveColors: boolean, _preserveFonts: boolean): void {
  const style: Record<string, unknown> = {}

  if (cellData.bold) style.font = { ...(style.font as Record<string, unknown> || {}), bold: true }
  if (cellData.italic) style.font = { ...(style.font as Record<string, unknown> || {}), italic: true }
  if (cellData.fontFamily && cellData.fontFamily !== "Arial") {
    style.font = { ...(style.font as Record<string, unknown> || {}), name: cellData.fontFamily }
  }
  if (cellData.fontSize && cellData.fontSize !== 10) {
    style.font = { ...(style.font as Record<string, unknown> || {}), sz: cellData.fontSize }
  }

  const alignment: Record<string, string> = {}
  if (cellData.alignment) alignment.horizontal = cellData.alignment
  if (Object.keys(alignment).length > 0) style.alignment = alignment

  if (cellData.backgroundColor && cellData.backgroundColor !== "#ffffff" && cellData.backgroundColor !== "#FFFFFF") {
    style.fill = { fgColor: { rgb: cellData.backgroundColor.replace("#", "") } }
  }
  if (cellData.color && cellData.color !== "#000000") {
    style.font = { ...(style.font as Record<string, unknown> || {}), color: { rgb: cellData.color.replace("#", "") } }
  }

  if (cellData.borders) {
    const border: Record<string, Record<string, unknown>> = {}
    if (cellData.borders.top) border.top = { style: "thin", color: { rgb: cellData.borders.color.replace("#", "") } }
    if (cellData.borders.bottom) border.bottom = { style: "thin", color: { rgb: cellData.borders.color.replace("#", "") } }
    if (cellData.borders.left) border.left = { style: "thin", color: { rgb: cellData.borders.color.replace("#", "") } }
    if (cellData.borders.right) border.right = { style: "thin", color: { rgb: cellData.borders.color.replace("#", "") } }
    if (Object.keys(border).length > 0) style.border = border
  }

  if (cellData.numberFormat) style.z = cellData.numberFormat

  if (Object.keys(style).length > 0) {
    cell.s = style
  }
}

function buildSheetFromWorksheet(worksheet: WorksheetData, settings: ConversionSettings): SheetJsSheet {
  const sheet: SheetJsSheet = {}

  const rows = worksheet.rows.length > 0
    ? worksheet.rows
    : worksheet.tables.flatMap((t) => t.rows)

  if (rows.length === 0) {
    sheet["!ref"] = "A1"
    return sheet
  }

  const maxCols = Math.max(...rows.map((r) => r.cells.length), 1)

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]
    for (let c = 0; c < row.cells.length; c++) {
      const cellData = row.cells[c]
      const ref = cellRef(r, c)
      const cell = buildCell(cellData.value, cellData.dataType)
      applyStyle(cell, cellData, settings.preserveColors, settings.preserveFonts)
      sheet[ref] = cell
    }
  }

  sheet["!ref"] = cellRef(0, 0) + ":" + cellRef(rows.length - 1, maxCols - 1)

  if (settings.columnOptions.autoFitColumns) {
    sheet["!cols"] = Array.from({ length: maxCols }, (_, c) => {
      const maxLen = rows.reduce((max, row) => {
        const cell = row.cells[c]
        return Math.max(max, cell?.value?.length || 0)
      }, 8)
      return { wch: Math.min(maxLen + 2, 50) }
    })
  } else if (settings.columnOptions.customColumnWidth) {
    sheet["!cols"] = Array.from({ length: maxCols }, () => ({ wch: settings.columnOptions.customColumnWidth || 10 }))
  }

  if (settings.columnOptions.autoRowHeight === false) {
    sheet["!rows"] = rows.map((_r) => ({ hpt: 20 }))
  }

  // Build merges for tables with rowspan/colspan
  if (settings.preserveMergedCells) {
    const merges: Array<{ s: { r: number; c: number }; e: { r: number; c: number } }> = []
    for (const table of worksheet.tables) {
      for (let r = 0; r < table.rows.length; r++) {
        for (let c = 0; c < table.rows[r].cells.length; c++) {
          const cell = table.rows[r].cells[c]
          if (cell.value === "" && r > 0 && c > 0) {
            // Skip merged cells
          }
        }
      }
    }
    if (merges.length > 0) sheet["!merges"] = merges
  }

  return sheet
}

export class SheetJsExporter implements SpreadsheetExporter {
  async generateWorkbook(
    worksheets: readonly WorksheetData[],
    settings: ConversionSettings,
    fileName: string
  ): Promise<ConversionResult> {
    const XLSX = await import("xlsx")

    const workbook: SheetJsWorkbook = { SheetNames: [], Sheets: {} }

    for (const worksheet of worksheets) {
      const sheet = buildSheetFromWorksheet(worksheet, settings)
      workbook.SheetNames.push(worksheet.name)
      workbook.Sheets[worksheet.name] = sheet
    }

    let mimeType: string
    let extension: string

    switch (settings.outputFormat) {
      case "csv":
        mimeType = "text/csv"
        extension = ".csv"
        break
      case "ods":
        mimeType = "application/vnd.oasis.opendocument.spreadsheet"
        extension = ".ods"
        break
      default:
        mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        extension = ".xlsx"
    }

    const buffer = XLSX.write(workbook, { bookType: settings.outputFormat === "csv" ? "csv" : settings.outputFormat, type: "array" })
    const blob = new Blob([buffer], { type: mimeType })

    const resultFilename = `${fileName.replace(/\.pdf$/i, "")}${extension}`

    let totalTables = 0
    let totalRows = 0
    for (const ws of worksheets) {
      totalTables += ws.tables.length
      totalRows += ws.rows.length || ws.tables.reduce((sum, t) => sum + t.rows.length, 0)
    }

    return {
      blob,
      filename: resultFilename,
      format: settings.outputFormat,
      pageCount: worksheets.length,
      tableCount: totalTables,
      rowCount: totalRows,
      url: URL.createObjectURL(blob),
    }
  }

  dispose(): void {
    // Nothing to clean up
  }
}

// --- Engine Factory ---

export function createSpreadsheetExporter(): SpreadsheetExporter {
  return new SheetJsExporter()
}

// ============================================================
// Excel to PDF - Enterprise Enhancement Layer
// Adds chart rendering, conditional formatting, print area,
// repeated headers, border styles, and Excel page margins
// ============================================================

import { rgb } from "pdf-lib"
import type { SheetData, CellData, CellMerge } from "./excelUtils"
import { getCellDisplayValue } from "./excelUtils"
import type { ConversionSettings } from "@/types/excel"
import { renderChartToImage, type ChartData } from "./chartRenderer"
import {
  evaluateConditionalRule,
  parseCellRange,
  type ConditionalFormatRule,
} from "./conditionalFormattingRenderer"

// ============================================================
// PRINT AREA SUPPORT
// ============================================================

export interface PrintArea {
  readonly startRow: number
  readonly startCol: number
  readonly endRow: number
  readonly endCol: number
}

/**
 * Parse print area from Excel worksheet definition
 */
export function parsePrintArea(printAreaStr: string | undefined): PrintArea | null {
  if (!printAreaStr) return null

  // Handle ranges like "A1:Z100" or "Sheet1!A1:Z100"
  const rangeMatch = printAreaStr.match(/!?\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)/)
  if (!rangeMatch) return null

  const parseCol = (col: string): number => {
    let result = 0
    for (let i = 0; i < col.length; i++) {
      result = result * 26 + (col.charCodeAt(i) - 64)
    }
    return result - 1
  }

  return {
    startRow: parseInt(rangeMatch[2]) - 1,
    startCol: parseCol(rangeMatch[1]),
    endRow: parseInt(rangeMatch[4]) - 1,
    endCol: parseCol(rangeMatch[3]),
  }
}

/**
 * Get effective print area considering settings
 */
export function getEffectivePrintArea(
  sheet: SheetData,
  settings: ConversionSettings
): PrintArea | null {
  // Check if print area is enabled
  if (!settings.printOptions?.respectPrintArea) {
    return null
  }

  // Try to get print area from sheet metadata
  const sheetAny = sheet as unknown as Record<string, unknown>
  const printArea = sheetAny["!printArea"] as string | undefined

  if (!printArea) return null

  return parsePrintArea(printArea)
}

// ============================================================
// REPEATED HEADERS/Footers
// ============================================================

export interface RepeatedHeaders {
  readonly headerRows: number[]
  readonly headerCols: number[]
}

/**
 * Get rows/columns that should repeat on each page
 */
export function getRepeatedHeaders(
  sheet: SheetData,
  settings: ConversionSettings
): RepeatedHeaders {
  const headerRows: number[] = []
  const headerCols: number[] = []

  if (settings.printOptions?.repeatHeaderRow) {
    // First row repeats
    headerRows.push(0)
  }

  if (settings.printOptions?.repeatFirstColumn) {
    // First column repeats
    headerCols.push(0)
  }

  // Check for print titles (rows/columns to repeat)
  const sheetAny = sheet as unknown as Record<string, unknown>
  const printTitles = sheetAny["!printTitles"] as string | undefined

  if (printTitles) {
    // Parse print titles like "$1:$2" or "$A:$A"
    const parts = printTitles.split(",")
    for (const part of parts) {
      const rowMatch = part.match(/\$(\d+):$(\d+)/)
      if (rowMatch) {
        const start = parseInt(rowMatch[1]) - 1
        const end = parseInt(rowMatch[2]) - 1
        for (let i = start; i <= end; i++) {
          if (!headerRows.includes(i)) headerRows.push(i)
        }
      }

      const colMatch = part.match(/\$([A-Z]+):$([A-Z]+)/)
      if (colMatch) {
        const start = parseColumnLetter(colMatch[1])
        const end = parseColumnLetter(colMatch[2])
        for (let i = start; i <= end; i++) {
          if (!headerCols.includes(i)) headerCols.push(i)
        }
      }
    }
  }

  return { headerRows, headerCols }
}

function parseColumnLetter(col: string): number {
  let result = 0
  for (let i = 0; i < col.length; i++) {
    result = result * 26 + (col.charCodeAt(i) - 64)
  }
  return result - 1
}

// ============================================================
// BORDER STYLES
// ============================================================

export interface BorderStyle {
  readonly color: string
  readonly style: "thin" | "medium" | "thick" | "dashed" | "dotted" | "double"
  readonly width: number
}

/**
 * Get border width based on style
 */
export function getBorderWidth(style: BorderStyle["style"]): number {
  switch (style) {
    case "thin": return 0.5
    case "medium": return 1.5
    case "thick": return 2.25
    case "dashed": return 0.5
    case "dotted": return 0.5
    case "double": return 2
    default: return 1
  }
}

/**
 * Parse border color from Excel
 */
export function parseBorderColor(color: string | undefined): ReturnType<typeof rgb> {
  if (!color) return rgb(0, 0, 0)

  // Handle theme colors
  if (color.startsWith("theme")) {
    const themeIndex = parseInt(color.replace("theme", ""))
    const themeColors = [
      rgb(0, 0, 0),       // 0: Black
      rgb(0.25, 0.25, 0.25), // 1: Dark Gray
      rgb(0.5, 0.5, 0.5),  // 2: Gray
      rgb(0.75, 0.75, 0.75), // 3: Light Gray
      rgb(1, 1, 1),        // 4: White
      rgb(0.5, 0, 0),      // 5: Dark Red
      rgb(0, 0.5, 0),      // 6: Dark Green
      rgb(0, 0, 0.5),      // 7: Dark Blue
      rgb(0.5, 0.5, 0),    // 8: Dark Yellow
      rgb(0.5, 0, 0.5),    // 9: Dark Purple
      rgb(0, 0.5, 0.5),    // 10: Dark Cyan
    ]
    return themeColors[themeIndex % themeColors.length]
  }

  // Handle indexed colors
  if (color.startsWith("indexed")) {
    return rgb(0, 0, 0) // Default to black for indexed colors
  }

  // Handle hex colors
  const hex = color.replace("#", "")
  if (hex.length === 6) {
    const r = parseInt(hex.substring(0, 2), 16) / 255
    const g = parseInt(hex.substring(2, 4), 16) / 255
    const b = parseInt(hex.substring(4, 6), 16) / 255
    return rgb(r, g, b)
  }

  return rgb(0, 0, 0)
}

/**
 * Get border style from cell border definition
 */
export function getBorderStyle(border: string | undefined): BorderStyle {
  if (!border) {
    return { color: "#000000", style: "thin", width: 0.5 }
  }

  // Parse border style
  const parts = border.split(" ")
  let style: BorderStyle["style"] = "thin"
  let color = "#000000"

  for (const part of parts) {
    if (part === "thin" || part === "medium" || part === "thick" ||
        part === "dashed" || part === "dotted" || part === "double") {
      style = part as BorderStyle["style"]
    } else if (part.startsWith("#") || part.startsWith("rgb")) {
      color = part
    }
  }

  return {
    color,
    style,
    width: getBorderWidth(style),
  }
}

// ============================================================
// CONDITIONAL FORMATTING
// ============================================================

/**
 * Extract conditional formatting rules from worksheet
 */
export function extractConditionalFormattingRules(
  sheet: SheetData
): ConditionalFormatRule[] {
  const rules: ConditionalFormatRule[] = []

  // Check for conditional formatting in sheet metadata
  const sheetAny = sheet as unknown as Record<string, unknown>
  const cfRules = sheetAny["!conditionalFormatting"] as Array<{
    range: string
    type: string
    operator?: string
    value1?: string | number
    value2?: string | number
    format?: {
      fontColor?: string
      backgroundColor?: string
      bold?: boolean
      italic?: boolean
    }
  }> | undefined

  if (cfRules) {
    for (const rule of cfRules) {
      rules.push({
        type: rule.type as ConditionalFormatRule["type"],
        range: rule.range,
        operator: rule.operator as ConditionalFormatRule["operator"],
        value1: rule.value1,
        value2: rule.value2,
        format: rule.format,
      })
    }
  }

  return rules
}

/**
 * Apply conditional formatting to a cell
 */
export function applyConditionalFormatting(
  cell: CellData,
  row: number,
  col: number,
  rules: ConditionalFormatRule[],
  allCells?: Map<string, CellData>
): { backgroundColor?: string; fontColor?: string; bold?: boolean; italic?: boolean } | null {
  for (const rule of rules) {
    // Check if cell is in rule range
    const range = parseCellRange(rule.range)
    if (row >= range.startRow && row <= range.endRow &&
        col >= range.startCol && col <= range.endCol) {
      if (evaluateConditionalRule(rule, cell, allCells)) {
        return rule.format || null
      }
    }
  }
  return null
}

// ============================================================
// EXCEL PAGE MARGINS
// ============================================================

export interface ExcelMargins {
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly left: number
  readonly header: number
  readonly footer: number
}

/**
 * Parse margins from Excel worksheet definition
 */
export function parseExcelMargins(sheet: SheetData): ExcelMargins | null {
  const sheetAny = sheet as unknown as Record<string, unknown>
  const margins = sheetAny["!margins"] as {
    left?: number
    right?: number
    top?: number
    bottom?: number
    header?: number
    footer?: number
  } | undefined

  if (!margins) return null

  // Excel margins are in inches, convert to points (72 points = 1 inch)
  return {
    top: (margins.top || 0.75) * 72,
    right: (margins.right || 0.75) * 72,
    bottom: (margins.bottom || 0.75) * 72,
    left: (margins.left || 0.75) * 72,
    header: (margins.header || 0.3) * 72,
    footer: (margins.footer || 0.3) * 72,
  }
}

// ============================================================
// CHART INTEGRATION
// ============================================================

/**
 * Extract chart data from worksheet cells
 * This is a simplified version - in production, you would parse
 * Excel chart definitions from the workbook XML
 */
export function extractChartsFromSheet(sheet: SheetData): ChartData[] {
  const charts: ChartData[] = []

  // Look for chart-like data patterns
  // This is a heuristic - real implementation would parse xlsx chart XML
  const headerRow = sheet.rows[0]
  if (!headerRow) return charts

  // Check if first row looks like headers
  const hasHeaders = headerRow.cells.some(cell => cell && cell.type === "string")
  if (!hasHeaders) return charts

  // Check if subsequent rows have numeric data
  let hasNumericData = false
  for (let r = 1; r < Math.min(sheet.rows.length, 10); r++) {
    const row = sheet.rows[r]
    for (const cell of row.cells) {
      if (cell && typeof cell.value === "number") {
        hasNumericData = true
        break
      }
    }
    if (hasNumericData) break
  }

  // If we have headers and numeric data, create a simple chart
  if (hasHeaders && hasNumericData) {
    // This is a placeholder - real implementation would need to parse chart definitions
    // For now, we'll create a simple bar chart if the data looks like it could be charted
    const categories: string[] = []
    const series: Array<{ name: string; data: number[] }> = []

    // Extract categories from first column
    for (let r = 1; r < sheet.rows.length; r++) {
      const cell = sheet.rows[r]?.cells[0]
      if (cell) {
        categories.push(getCellDisplayValue(cell) || "")
      }
    }

    // Extract series from subsequent columns
    for (let c = 1; c < sheet.colCount; c++) {
      const headerCell = headerRow.cells[c]
      if (headerCell) {
        const seriesName = getCellDisplayValue(headerCell) || `Series ${c}`
        const seriesData: number[] = []

        for (let r = 1; r < sheet.rows.length; r++) {
          const cell = sheet.rows[r]?.cells[c]
          if (cell && typeof cell.value === "number") {
            seriesData.push(cell.value)
          }
        }

        if (seriesData.length > 0) {
          series.push({ name: seriesName, data: seriesData })
        }
      }
    }

    if (categories.length > 0 && series.length > 0) {
      charts.push({
        type: "bar",
        title: sheet.name,
        series,
        categories,
        width: 400,
        height: 300,
      })
    }
  }

  return charts
}

/**
 * Render chart to image data URL
 */
export function renderChart(chartData: ChartData): string {
  return renderChartToImage(chartData, chartData.width || 400, chartData.height || 300)
}

// ============================================================
// MERGED CELL BORDER HANDLING
// ============================================================

/**
 * Get merged cell outer borders
 */
export function getMergedCellBorders(
  merge: CellMerge,
  row: number,
  col: number,
  cell: CellData | null
): {
  borderTop: boolean
  borderBottom: boolean
  borderLeft: boolean
  borderRight: boolean
} {
  const isTopEdge = row === merge.startRow
  const isBottomEdge = row === merge.endRow
  const isLeftEdge = col === merge.startCol
  const isRightEdge = col === merge.endCol

  return {
    borderTop: isTopEdge ? (cell?.borderTop || false) : false,
    borderBottom: isBottomEdge ? (cell?.borderBottom || false) : false,
    borderLeft: isLeftEdge ? (cell?.borderLeft || false) : false,
    borderRight: isRightEdge ? (cell?.borderRight || false) : false,
  }
}

// ============================================================
// PAGE FOOTER WITH PAGE NUMBERS
// ============================================================

/**
 * Draw page footer with sheet name and page number
 */
export function drawPageFooter(
  page: any,
  sheetName: string,
  pageNumber: number,
  totalPages: number,
  pageWidth: number,
  marginBottom: number,
  font: any
): void {
  // Draw sheet name on left
  page.drawText(sheetName, {
    x: 36,
    y: marginBottom / 2,
    size: 8,
    font,
    color: rgb(0.5, 0.5, 0.5),
  })

  // Draw page number on right
  const pageText = `Page ${pageNumber} of ${totalPages}`
  const pageTextWidth = font.widthOfTextAtSize(pageText, 8)
  page.drawText(pageText, {
    x: pageWidth - 36 - pageTextWidth,
    y: marginBottom / 2,
    size: 8,
    font,
    color: rgb(0.5, 0.5, 0.5),
  })

  // Draw centered date
  const date = new Date().toLocaleDateString()
  const dateWidth = font.widthOfTextAtSize(date, 8)
  page.drawText(date, {
    x: (pageWidth - dateWidth) / 2,
    y: marginBottom / 2,
    size: 8,
    font,
    color: rgb(0.5, 0.5, 0.5),
  })
}

/**
 * Draw page header with company name and document title
 */
export function drawPageHeader(
  page: any,
  title: string,
  pageWidth: number,
  marginTop: number,
  font: any
): void {
  // Draw title on left
  page.drawText(title, {
    x: 36,
    y: marginTop / 2,
    size: 9,
    font,
    color: rgb(0.3, 0.3, 0.3),
  })

  // Draw company on right
  page.drawText("PDFWorld", {
    x: pageWidth - 36 - font.widthOfTextAtSize("PDFWorld", 9),
    y: marginTop / 2,
    size: 9,
    font,
    color: rgb(0.3, 0.3, 0.3),
  })
}

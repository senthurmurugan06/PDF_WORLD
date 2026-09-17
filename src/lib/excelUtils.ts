// ============================================================
// Excel to PDF - Excel Utilities (Improved)
// ============================================================

import * as XLSX from "xlsx"

export interface CellData {
  readonly value: string | number | boolean | null
  readonly formula?: string
  readonly type: "string" | "number" | "boolean" | "empty" | "error"
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly strikethrough?: boolean
  readonly fontSize?: number
  readonly fontFamily?: string
  readonly fontColor?: string
  readonly bgColor?: string
  readonly align?: "left" | "center" | "right"
  readonly verticalAlign?: "top" | "middle" | "bottom"
  readonly border?: boolean
  readonly borderTop?: boolean
  readonly borderBottom?: boolean
  readonly borderLeft?: boolean
  readonly borderRight?: boolean
  readonly wrap?: boolean
  readonly numFmt?: string
  readonly displayValue?: string
}

export interface RowData {
  readonly cells: readonly (CellData | null)[]
  readonly height?: number
}

export interface SheetData {
  readonly name: string
  readonly rows: readonly RowData[]
  readonly colCount: number
  readonly rowCount: number
  readonly merges: readonly CellMerge[]
  readonly colWidths: readonly number[]
  readonly hidden: boolean
}

export interface CellMerge {
  readonly startRow: number
  readonly startCol: number
  readonly endRow: number
  readonly endCol: number
}

// Excel color theme mapping (common colors)
const THEME_COLORS: Record<number, string> = {
  0: "#ffffff", // Background 1
  1: "#000000", // Text 1
  2: "#e7e6e6", // Background 2
  3: "#44546a", // Text 2
  4: "#4472c4", // Accent 1
  5: "#ed7d31", // Accent 2
  6: "#a5a5a5", // Accent 3
  7: "#ffc000", // Accent 4
  8: "#5b9bd5", // Accent 5
  9: "#70ad47", // Accent 6
}

function parseXlsxColor(color: unknown): string | undefined {
  if (!color || typeof color !== "object") return undefined
  const c = color as Record<string, unknown>

  // RGB color
  if (c.rgb && typeof c.rgb === "string") {
    const hex = c.rgb.length === 6 ? c.rgb : c.rgb.substring(2)
    return `#${hex}`
  }

  // Theme color with tint
  if (c.theme !== undefined && typeof c.theme === "number") {
    const base = THEME_COLORS[c.theme]
    if (base) {
      const tint = typeof c.tint === "number" ? c.tint : 0
      return applyTint(base, tint)
    }
  }

  // Indexed color
  if (c.indexed !== undefined && typeof c.indexed === "number") {
    return getIndexedColor(c.indexed)
  }

  return undefined
}

function applyTint(hex: string, tint: number): string {
  const r = parseInt(hex.substring(1, 3), 16)
  const g = parseInt(hex.substring(3, 5), 16)
  const b = parseInt(hex.substring(5, 7), 16)

  let newR: number, newG: number, newB: number
  if (tint < 0) {
    newR = Math.round(r * (1 + tint))
    newG = Math.round(g * (1 + tint))
    newB = Math.round(b * (1 + tint))
  } else {
    newR = Math.round(r + (255 - r) * tint)
    newG = Math.round(g + (255 - g) * tint)
    newB = Math.round(b + (255 - b) * tint)
  }

  return `#${newR.toString(16).padStart(2, "0")}${newG.toString(16).padStart(2, "0")}${newB.toString(16).padStart(2, "0")}`
}

function getIndexedColor(index: number): string {
  // Standard Excel indexed colors (first 64)
  const indexedColors = [
    "#000000", "#ffffff", "#ff0000", "#00ff00", "#0000ff", "#ffff00", "#ff00ff", "#00ffff",
    "#000000", "#ffffff", "#ff0000", "#00ff00", "#0000ff", "#ffff00", "#ff00ff", "#00ffff",
    "#800000", "#008000", "#000080", "#808000", "#800080", "#008080", "#c0c0c0", "#808080",
    "#9999ff", "#993366", "#ffffcc", "#ccffff", "#660066", "#ff8080", "#0066cc", "#ccccff",
    "#000080", "#ff00ff", "#ffff00", "#00ffff", "#800080", "#800000", "#008080", "#0000ff",
    "#00ccff", "#ccffff", "#ccffcc", "#ffff99", "#99ccff", "#ff99cc", "#cc99ff", "#ffcc99",
    "#3366ff", "#33cccc", "#99cc00", "#ffcc00", "#ff9900", "#ff6600", "#666699", "#969696",
    "#003366", "#339966", "#003300", "#333300", "#993300", "#993366", "#333399", "#333333",
  ]
  return indexedColors[index] || "#000000"
}

export function parseWorkbookData(workbook: XLSX.WorkBook): readonly SheetData[] {
  return workbook.SheetNames.map((name) => {
    const sheet = workbook.Sheets[name]
    if (!sheet) {
      return {
        name,
        rows: [],
        colCount: 0,
        rowCount: 0,
        merges: [],
        colWidths: [],
        hidden: false,
      }
    }

    const range = XLSX.utils.decode_range(sheet["!ref"] || "A1")
    const merges: CellMerge[] = (sheet["!merges"] || []).map((m) => ({
      startRow: m.s.r,
      startCol: m.s.c,
      endRow: m.e.r,
      endCol: m.e.c,
    }))

    // Extract column widths (in characters, convert to pixels)
    const colWidths: number[] = []
    const wscols = sheet["!cols"]
    if (wscols) {
      for (let c = range.s.c; c <= range.e.c; c++) {
        const col = wscols[c]
        if (col && col.wch) {
          // Excel column width is in characters, approximate pixels
          colWidths.push(Math.max(20, col.wch * 7 + 5))
        } else {
          colWidths.push(64) // Default column width
        }
      }
    } else {
      for (let c = range.s.c; c <= range.e.c; c++) {
        colWidths.push(64)
      }
    }

    // Extract row heights
    const wsrows = sheet["!rows"]

    const rows: RowData[] = []
    let maxCol = 0

    for (let r = range.s.r; r <= range.e.r; r++) {
      const cells: (CellData | null)[] = []
      const rowDef = wsrows?.[r]
      const rowHeight = rowDef?.hpt ? rowDef.hpt * (96 / 72) : undefined // Convert points to pixels

      for (let c = range.s.c; c <= range.e.c; c++) {
        const addr = XLSX.utils.encode_cell({ r, c })
        const cell = sheet[addr]
        if (cell) {
          cells.push(extractCellData(cell, workbook))
          if (c > maxCol) maxCol = c
        } else {
          cells.push(null)
        }
      }
      rows.push({ cells, height: rowHeight })
    }

    return {
      name,
      rows,
      colCount: maxCol + 1,
      rowCount: rows.length,
      merges,
      colWidths,
      hidden: false,
    }
  })
}

function extractCellData(
  cell: XLSX.CellObject & { s?: Record<string, unknown> },
  _workbook: XLSX.WorkBook
): CellData {
  let value: string | number | boolean | null
  if (cell.t === "s") {
    value = String(cell.v || "")
  } else if (cell.t === "n") {
    value = Number(cell.v)
  } else if (cell.t === "b") {
    value = Boolean(cell.v)
  } else if (cell.t === "z") {
    value = null // formula cell
  } else {
    value = null
  }

  const style = cell.s as Record<string, unknown> | undefined
  const font = style?.font as Record<string, unknown> | undefined
  const alignment = style?.alignment as Record<string, unknown> | undefined
  const fill = style?.fill as Record<string, unknown> | undefined
  const border = style?.border as Record<string, unknown> | undefined
  const numFmt = style?.numFmt as string | undefined

  // Extract font color
  let fontColor: string | undefined
  if (font?.color) {
    fontColor = parseXlsxColor(font.color)
  }

  // Extract background/fill color
  let bgColor: string | undefined
  if (fill) {
    const fgColor = fill.fgColor || fill.bgColor
    if (fgColor) {
      bgColor = parseXlsxColor(fgColor)
    }
    // Pattern fill
    if (fill.patternType === "solid" && fill.fgColor) {
      bgColor = parseXlsxColor(fill.fgColor)
    }
  }

  // Extract border info
  let borderTop = false
  let borderBottom = false
  let borderLeft = false
  let borderRight = false
  if (border) {
    borderTop = Boolean(border.top)
    borderBottom = Boolean(border.bottom)
    borderLeft = Boolean(border.left)
    borderRight = Boolean(border.right)
  }

  // Format display value
  let displayValue: string | undefined
  if (value !== null && numFmt) {
    displayValue = formatNumber(value, numFmt)
  }

  return {
    value,
    formula: cell.f || undefined,
    type: (cell.t as CellData["type"]) || "empty",
    bold: Boolean(font?.bold),
    italic: Boolean(font?.italic),
    underline: Boolean(font?.underline),
    strikethrough: Boolean(font?.strike),
    fontSize: typeof font?.sz === "number" ? font.sz : undefined,
    fontFamily: typeof font?.name === "string" ? font.name : undefined,
    fontColor,
    bgColor,
    align: (alignment?.horizontal as CellData["align"]) || undefined,
    verticalAlign: (alignment?.vertical as CellData["verticalAlign"]) || undefined,
    border: borderTop || borderBottom || borderLeft || borderRight,
    borderTop,
    borderBottom,
    borderLeft,
    borderRight,
    wrap: Boolean(alignment?.wrapText),
    numFmt,
    displayValue,
  }
}

function formatNumber(value: string | number | boolean | null, fmt: string): string | undefined {
  if (value === null || typeof value !== "number") return undefined

  // Common Excel format codes
  switch (fmt) {
    case "0":
      return Math.round(value).toString()
    case "0.0":
      return value.toFixed(1)
    case "0.00":
      return value.toFixed(2)
    case "0.000":
      return value.toFixed(3)
    case "#,##0":
      return value.toLocaleString("en-US", { maximumFractionDigits: 0 })
    case "#,##0.0":
      return value.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    case "#,##0.00":
      return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    case "0%":
      return `${Math.round(value * 100)}%`
    case "0.0%":
      return `${(value * 100).toFixed(1)}%`
    case "0.00%":
      return `${(value * 100).toFixed(2)}%`
    case "$#,##0":
      return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
    case "$#,##0.00":
      return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    case "yyyy-mm-dd":
      return new Date((value - 25569) * 86400 * 1000).toISOString().split("T")[0]
    case "mm/dd/yyyy":
      return new Date((value - 25569) * 86400 * 1000).toLocaleDateString("en-US")
    default:
      // Custom format - try to handle basic patterns
      if (fmt.includes("#,##0")) {
        return value.toLocaleString("en-US", {
          minimumFractionDigits: (fmt.split(".")[1] || "").replace(/[^0]/g, "").length,
          maximumFractionDigits: (fmt.split(".")[1] || "").replace(/[^0]/g, "").length,
        })
      }
      return value.toFixed(2)
  }
}

export function getCellDisplayValue(cell: CellData | null): string {
  if (!cell) return ""

  // Use pre-formatted display value if available
  if (cell.displayValue !== undefined) return cell.displayValue

  if (cell.value === null || cell.value === undefined) return ""
  if (typeof cell.value === "boolean") return cell.value ? "TRUE" : "FALSE"
  if (typeof cell.value === "number") {
    // Check for common formatting patterns
    if (Number.isInteger(cell.value)) return cell.value.toString()
    return cell.value.toFixed(2)
  }
  return String(cell.value)
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

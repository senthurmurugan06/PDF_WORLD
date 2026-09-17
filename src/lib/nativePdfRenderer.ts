// ============================================================
// Excel to PDF - Enhanced Native PDF Renderer
// High-fidelity rendering with embedded fonts, images, and charts
// ============================================================

import {
  PDFDocument,
  PDFPage,
  rgb,
  StandardFonts,
} from "pdf-lib"
import type { SheetData, CellData, CellMerge } from "./excelUtils"
import { getCellDisplayValue } from "./excelUtils"
import type { ConversionSettings } from "@/types/excel"
import { formatExcelNumber } from "./numberFormatParser"
import { extractExcelImages, type ExcelImage } from "./excelImageExtractor"
import { FontEngine, createFontEngine } from "./fontEngine"
import { applyPageBreaks, getPageDimensions, type PageSetup } from "./pageBreakHandler"

// ============================================================
// FONT ENGINE - Enhanced with embedded font support
// ============================================================

// Font metrics for standard PDF fonts (units per 1000)
const FONT_METRICS: Record<string, Record<string, number>> = {
  Helvetica: {
    " ": 278, "!": 278, "#": 556, "$": 556, "%": 889, "&": 667,
    "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333,
    ".": 278, "/": 278, "0": 556, "1": 556, "2": 556, "3": 556, "4": 556,
    "5": 556, "6": 556, "7": 556, "8": 556, "9": 556, ":": 278, ";": 278,
    "<": 584, "=": 584, ">": 584, "?": 556, "@": 833, A: 667, B: 667,
    C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500,
    K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722,
    S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
    a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556,
    i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556,
    q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500,
    y: 500, z: 500,
  },
  "Helvetica-Bold": {
    " ": 278, "!": 333, "#": 556, "$": 556, "%": 889, "&": 722,
    "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333,
    ".": 278, "/": 278, "0": 611, "1": 611, "2": 611, "3": 611, "4": 611,
    "5": 611, "6": 611, "7": 611, "8": 611, "9": 611, ":": 333, ";": 333,
    "<": 584, "=": 584, ">": 584, "?": 611, "@": 975, A: 722, B: 722,
    C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 556,
    K: 722, L: 611, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722,
    S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
    a: 556, b: 611, c: 556, d: 611, e: 556, f: 278, g: 611, h: 611,
    i: 278, j: 278, k: 556, l: 278, m: 889, n: 611, o: 611, p: 611,
    q: 611, r: 389, s: 556, t: 333, u: 611, v: 556, w: 778, x: 556,
    y: 556, z: 500,
  },
  "Times-Roman": {
    " ": 250, "!": 333, "#": 500, "$": 500, "%": 833, "&": 778,
    "(": 333, ")": 333, "*": 500, "+": 564, ",": 250, "-": 333,
    ".": 250, "/": 333, "0": 500, "1": 500, "2": 500, "3": 500, "4": 500,
    "5": 500, "6": 500, "7": 500, "8": 500, "9": 500, ":": 333, ";": 333,
    "<": 564, "=": 564, ">": 564, "?": 500, "@": 933, A: 722, B: 667,
    C: 722, D: 722, E: 611, F: 556, G: 722, H: 722, I: 333, J: 389,
    K: 722, L: 611, M: 889, N: 722, O: 722, P: 667, Q: 778, R: 722,
    S: 556, T: 667, U: 722, V: 722, W: 944, X: 722, Y: 722, Z: 611,
    a: 444, b: 500, c: 444, d: 500, e: 444, f: 333, g: 500, h: 500,
    i: 278, j: 278, k: 500, l: 278, m: 722, n: 500, o: 500, p: 500,
    q: 500, r: 333, s: 389, t: 278, u: 500, v: 444, w: 722, x: 500,
    y: 444, z: 389,
  },
  Courier: {
    " ": 600, "!": 600, "#": 600, "$": 600, "%": 600, "&": 600,
    "(": 600, ")": 600, "*": 600, "+": 600, ",": 600, "-": 600,
    ".": 600, "/": 600, "0": 600, "1": 600, "2": 600, "3": 600, "4": 600,
    "5": 600, "6": 600, "7": 600, "8": 600, "9": 600, ":": 600, ";": 600,
    "<": 600, "=": 600, ">": 600, "?": 600, "@": 600, A: 600, B: 600,
    C: 600, D: 600, E: 600, F: 600, G: 600, H: 600, I: 600, J: 600,
    K: 600, L: 600, M: 600, N: 600, O: 600, P: 600, Q: 600, R: 600,
    S: 600, T: 600, U: 600, V: 600, W: 600, X: 600, Y: 600, Z: 600,
    a: 600, b: 600, c: 600, d: 600, e: 600, f: 600, g: 600, h: 600,
    i: 600, j: 600, k: 600, l: 600, m: 600, n: 600, o: 600, p: 600,
    q: 600, r: 600, s: 600, t: 600, u: 600, v: 600, w: 600, x: 600,
    y: 600, z: 600,
  },
}

// Font family to PDF font mapping with fallbacks
const FONT_FAMILY_MAP: Record<string, { primary: string; fallback: string }> = {
  "Arial": { primary: "Helvetica", fallback: "Helvetica" },
  "Arial Black": { primary: "Helvetica-Bold", fallback: "Helvetica-Bold" },
  "Calibri": { primary: "Helvetica", fallback: "Helvetica" },
  "Helvetica": { primary: "Helvetica", fallback: "Helvetica" },
  "Times New Roman": { primary: "Times-Roman", fallback: "Times-Roman" },
  "Times": { primary: "Times-Roman", fallback: "Times-Roman" },
  "Courier New": { primary: "Courier", fallback: "Courier" },
  "Courier": { primary: "Courier", fallback: "Courier" },
  "Verdana": { primary: "Helvetica", fallback: "Helvetica" },
  "Tahoma": { primary: "Helvetica", fallback: "Helvetica" },
  "Trebuchet MS": { primary: "Helvetica", fallback: "Helvetica" },
  "Georgia": { primary: "Times-Roman", fallback: "Times-Roman" },
  "Comic Sans MS": { primary: "Helvetica", fallback: "Helvetica" },
  "Impact": { primary: "Helvetica-Bold", fallback: "Helvetica-Bold" },
  "Lucida Console": { primary: "Courier", fallback: "Courier" },
  "Microsoft Sans Serif": { primary: "Helvetica", fallback: "Helvetica" },
  "Segoe UI": { primary: "Helvetica", fallback: "Helvetica" },
  "Cambria": { primary: "Times-Roman", fallback: "Times-Roman" },
  "Consolas": { primary: "Courier", fallback: "Courier" },
  "Monaco": { primary: "Courier", fallback: "Courier" },
}

interface RenderContext {
  pdfDoc: PDFDocument
  page: PDFPage
  pageWidth: number
  pageHeight: number
  marginTop: number
  marginBottom: number
  marginLeft: number
  marginRight: number
  contentWidth: number
  contentHeight: number
  currentY: number
  fonts: Map<string, any>
  images: Map<string, any>
  excelImages: ExcelImage[]
  settings: ConversionSettings
  fontEngine?: FontEngine
}

function getStandardFont(family: string): string {
  const mapped = FONT_FAMILY_MAP[family]
  return mapped?.primary || "Helvetica"
}

function getFontName(family: string, bold: boolean, italic: boolean): string {
  const base = getStandardFont(family)
  if (bold && italic) {
    if (base === "Helvetica") return "Helvetica-BoldOblique"
    if (base === "Times-Roman") return "Times-BoldItalic"
    if (base === "Courier") return "Courier-BoldOblique"
  }
  if (bold) {
    if (base === "Helvetica") return "Helvetica-Bold"
    if (base === "Times-Roman") return "Times-Bold"
    if (base === "Courier") return "Courier-Bold"
  }
  if (italic) {
    if (base === "Helvetica") return "Helvetica-Oblique"
    if (base === "Times-Roman") return "Times-Italic"
    if (base === "Courier") return "Courier-Oblique"
  }
  return base
}

function measureTextWidth(
  text: string,
  fontFamily: string,
  fontSize: number,
  bold: boolean,
  ctx?: RenderContext
): number {
  // Use Font Engine metrics if available
  if (ctx?.fontEngine) {
    try {
      return ctx.fontEngine.measureTextWidth(text, fontFamily, fontSize, bold)
    } catch {
      // Fallback to built-in metrics
    }
  }

  // Fallback to built-in metrics
  const fontKey = getStandardFont(fontFamily)
  const metrics = FONT_METRICS[fontKey] || FONT_METRICS["Helvetica"]
  const scale = fontSize / 1000

  let width = 0
  for (const char of text) {
    width += metrics[char] || metrics[" "] || 278
  }
  return width * scale
}

function parseColor(colorStr: string | undefined): ReturnType<typeof rgb> {
  if (!colorStr) return rgb(0, 0, 0)

  // Handle named colors
  const namedColors: Record<string, [number, number, number]> = {
    black: [0, 0, 0],
    white: [1, 1, 1],
    red: [1, 0, 0],
    green: [0, 0.5, 0],
    blue: [0, 0, 1],
    yellow: [1, 1, 0],
    cyan: [0, 1, 1],
    magenta: [1, 0, 1],
    orange: [1, 0.65, 0],
    purple: [0.5, 0, 0.5],
    gray: [0.5, 0.5, 0.5],
    grey: [0.5, 0.5, 0.5],
  }

  const lower = colorStr.toLowerCase()
  if (namedColors[lower]) {
    const [r, g, b] = namedColors[lower]
    return rgb(r, g, b)
  }

  // Handle hex colors
  let hex = colorStr.replace("#", "")
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2]
  }
  if (hex.length === 6) {
    const r = parseInt(hex.substring(0, 2), 16) / 255
    const g = parseInt(hex.substring(2, 4), 16) / 255
    const b = parseInt(hex.substring(4, 6), 16) / 255
    return rgb(r, g, b)
  }

  return rgb(0, 0, 0)
}

function getCellAlignment(cell: CellData): "left" | "center" | "right" {
  if (cell.align) return cell.align
  // Default: numbers right, text left
  if (cell.type === "number") return "right"
  return "left"
}

function wrapText(
  text: string,
  fontFamily: string,
  fontSize: number,
  bold: boolean,
  maxWidth: number,
  ctx?: RenderContext
): string[] {
  if (!text) return [""]

  const words = text.split(" ")
  const lines: string[] = []
  let currentLine = ""

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word
    const width = measureTextWidth(testLine, fontFamily, fontSize, bold, ctx)
    if (width > maxWidth && currentLine) {
      lines.push(currentLine)
      currentLine = word
    } else {
      currentLine = testLine
    }
  }

  if (currentLine) {
    lines.push(currentLine)
  }

  return lines.length > 0 ? lines : [""]
}

// ============================================================
// CELL RENDERING - Enhanced with better styling
// ============================================================

function drawCellBackground(
  ctx: RenderContext,
  x: number,
  y: number,
  w: number,
  h: number,
  cell: CellData | null,
  isAlternatingRow: boolean
): void {
  // Cell background takes priority
  if (cell?.bgColor) {
    try {
      const color = parseColor(cell.bgColor)
      ctx.page.drawRectangle({
        x: ctx.marginLeft + x,
        y: ctx.pageHeight - ctx.marginTop - y - h,
        width: w,
        height: h,
        color,
      })
    } catch {
      // Skip invalid colors
    }
  } else if (isAlternatingRow) {
    // Subtle alternating row color for better readability
    ctx.page.drawRectangle({
      x: ctx.marginLeft + x,
      y: ctx.pageHeight - ctx.marginTop - y - h,
      width: w,
      height: h,
      color: rgb(0.98, 0.98, 0.98),
    })
  }
}

function drawCellBorders(
  ctx: RenderContext,
  x: number,
  y: number,
  w: number,
  h: number,
  cell: CellData | null,
  showGridlines: boolean
): void {
  const gridlineColor = rgb(0.85, 0.85, 0.85)
  const gridlineWidth = 0.5

  if (!cell?.border) {
    // Draw default gridlines
    if (showGridlines) {
      ctx.page.drawRectangle({
        x: ctx.marginLeft + x,
        y: ctx.pageHeight - ctx.marginTop - y - h,
        width: w,
        height: h,
        borderColor: gridlineColor,
        borderWidth: gridlineWidth,
      })
    }
    return
  }

  const borderColor = rgb(0, 0, 0)
  const borderWidth = 1

  if (cell.borderTop) {
    ctx.page.drawLine({
      start: { x: ctx.marginLeft + x, y: ctx.pageHeight - ctx.marginTop - y },
      end: { x: ctx.marginLeft + x + w, y: ctx.pageHeight - ctx.marginTop - y },
      color: borderColor,
      thickness: borderWidth,
    })
  }
  if (cell.borderBottom) {
    ctx.page.drawLine({
      start: { x: ctx.marginLeft + x, y: ctx.pageHeight - ctx.marginTop - y - h },
      end: { x: ctx.marginLeft + x + w, y: ctx.pageHeight - ctx.marginTop - y - h },
      color: borderColor,
      thickness: borderWidth,
    })
  }
  if (cell.borderLeft) {
    ctx.page.drawLine({
      start: { x: ctx.marginLeft + x, y: ctx.pageHeight - ctx.marginTop - y },
      end: { x: ctx.marginLeft + x, y: ctx.pageHeight - ctx.marginTop - y - h },
      color: borderColor,
      thickness: borderWidth,
    })
  }
  if (cell.borderRight) {
    ctx.page.drawLine({
      start: { x: ctx.marginLeft + x + w, y: ctx.pageHeight - ctx.marginTop - y },
      end: { x: ctx.marginLeft + x + w, y: ctx.pageHeight - ctx.marginTop - y - h },
      color: borderColor,
      thickness: borderWidth,
    })
  }
}

function drawCellText(
  ctx: RenderContext,
  cell: CellData | null,
  x: number,
  y: number,
  w: number,
  h: number,
  baseFontSize: number
): void {
  if (!cell) return

  let text = getCellDisplayValue(cell)
  if (!text) return

  // Apply number formatting
  if (cell.numFmt && cell.value !== null && typeof cell.value === "number") {
    text = formatExcelNumber(cell.value, cell.numFmt)
  } else if (cell.type === "number" && cell.value !== null && typeof cell.value === "number") {
    // Default number formatting
    if (Number.isInteger(cell.value)) {
      text = cell.value.toLocaleString("en-US")
    } else {
      text = cell.value.toLocaleString("en-US", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })
    }
  }

  const fontSize = cell.fontSize || baseFontSize
  const fontFamily = cell.fontFamily || "Calibri"
  const bold = cell.bold || false
  const italic = cell.italic || false

  // Get or create font using Font Engine for optimal quality
  const fontKey = getFontName(fontFamily, bold, italic)
  let font = ctx.fonts.get(fontKey)
  if (!font) {
    try {
      // Try Font Engine first for better quality
      if (ctx.fontEngine) {
        font = ctx.fontEngine.getFont(fontFamily, bold, italic)
      }
      
      // Fallback to manual font embedding
      if (!font) {
        // Map to StandardFonts
        let standardFont: keyof typeof StandardFonts = "Helvetica"
        if (fontKey.includes("Bold") && (fontKey.includes("Oblique") || fontKey.includes("Italic"))) {
          standardFont = "HelveticaBoldOblique"
        } else if (fontKey.includes("Bold") && fontKey.includes("Times")) {
          standardFont = "TimesRomanBoldItalic"
        } else if (fontKey.includes("Bold") && fontKey.includes("Courier")) {
          standardFont = "CourierBoldOblique"
        } else if (fontKey.includes("Bold")) {
          standardFont = "HelveticaBold"
        } else if ((fontKey.includes("Oblique") || fontKey.includes("Italic")) && fontKey.includes("Times")) {
          standardFont = "TimesRomanItalic"
        } else if (fontKey.includes("Oblique") || fontKey.includes("Italic")) {
          standardFont = "HelveticaOblique"
        } else if (fontKey.includes("Times")) {
          standardFont = "TimesRoman"
        } else if (fontKey.includes("Courier")) {
          standardFont = "Courier"
        }
        font = ctx.pdfDoc.embedFont(StandardFonts[standardFont])
      }
      ctx.fonts.set(fontKey, font)
    } catch {
      // Fallback to Helvetica
      try {
        font = ctx.pdfDoc.embedFont(StandardFonts.Helvetica)
        ctx.fonts.set(fontKey, font)
      } catch {
        return
      }
    }
  }

  // Calculate text alignment
  const alignment = getCellAlignment(cell)
  const textWidth = measureTextWidth(text, fontFamily, fontSize, bold)
  const padding = 4

  let textX: number
  if (alignment === "center") {
    textX = x + (w - textWidth) / 2
  } else if (alignment === "right") {
    textX = x + w - textWidth - padding
  } else {
    textX = x + padding
  }

  // Handle text wrapping
  const maxLineWidth = w - padding * 2
  let textY: number

  if (cell.wrap && textWidth > maxLineWidth) {
    const lines = wrapText(text, fontFamily, fontSize, bold, maxLineWidth, ctx)
    const lineHeight = fontSize * 1.2
    const totalTextHeight = lines.length * lineHeight

    // Vertical alignment
    if (cell.verticalAlign === "top") {
      textY = y + padding + fontSize
    } else if (cell.verticalAlign === "bottom") {
      textY = y + h - padding - totalTextHeight + fontSize
    } else {
      // Middle (default)
      textY = y + (h + totalTextHeight) / 2 - lineHeight + fontSize
    }

    // Draw each line
    for (const line of lines) {
      const lineWidth = measureTextWidth(line, fontFamily, fontSize, bold, ctx)
      let lineX: number
      if (alignment === "center") {
        lineX = x + (w - lineWidth) / 2
      } else if (alignment === "right") {
        lineX = x + w - lineWidth - padding
      } else {
        lineX = x + padding
      }

      ctx.page.drawText(line, {
        x: ctx.marginLeft + lineX,
        y: ctx.pageHeight - ctx.marginTop - textY,
        size: fontSize,
        font,
        color: parseColor(cell.fontColor),
      })

      textY += lineHeight
    }

    // Underline
    if (cell.underline) {
      const underlineY = textY - 2
      for (const line of lines) {
        const lineWidth = measureTextWidth(line, fontFamily, fontSize, bold, ctx)
        let lineX: number
        if (alignment === "center") {
          lineX = x + (w - lineWidth) / 2
        } else if (alignment === "right") {
          lineX = x + w - lineWidth - padding
        } else {
          lineX = x + padding
        }

        ctx.page.drawLine({
          start: { x: ctx.marginLeft + lineX, y: ctx.pageHeight - ctx.marginTop - underlineY },
          end: { x: ctx.marginLeft + lineX + lineWidth, y: ctx.pageHeight - ctx.marginTop - underlineY },
          color: parseColor(cell.fontColor),
          thickness: 0.5,
        })
      }
    }
  } else {
    // Single line text
    // Vertical alignment
    if (cell.verticalAlign === "top") {
      textY = y + padding + fontSize
    } else if (cell.verticalAlign === "bottom") {
      textY = y + h - padding
    } else {
      // Middle (default)
      textY = y + h / 2 + fontSize / 3
    }

    ctx.page.drawText(text, {
      x: ctx.marginLeft + textX,
      y: ctx.pageHeight - ctx.marginTop - textY,
      size: fontSize,
      font,
      color: parseColor(cell.fontColor),
    })

    // Underline
    if (cell.underline) {
      const underlineY = textY + 2
      ctx.page.drawLine({
        start: { x: ctx.marginLeft + textX, y: ctx.pageHeight - ctx.marginTop - underlineY },
        end: { x: ctx.marginLeft + textX + textWidth, y: ctx.pageHeight - ctx.marginTop - underlineY },
        color: parseColor(cell.fontColor),
        thickness: 0.5,
      })
    }

    // Strikethrough
    if (cell.strikethrough) {
      const strikeY = textY - fontSize / 3
      ctx.page.drawLine({
        start: { x: ctx.marginLeft + textX, y: ctx.pageHeight - ctx.marginTop - strikeY },
        end: { x: ctx.marginLeft + textX + textWidth, y: ctx.pageHeight - ctx.marginTop - strikeY },
        color: parseColor(cell.fontColor),
        thickness: 0.5,
      })
    }
  }
}

// ============================================================
// HEADER/FOOTER RENDERING
// ============================================================

function drawColumnHeaders(
  ctx: RenderContext,
  colWidths: number[],
  colCount: number
): void {
  const headerHeight = 20
  const headerBg = rgb(0.94, 0.94, 0.94)

  // Draw header background
  ctx.page.drawRectangle({
    x: ctx.marginLeft,
    y: ctx.pageHeight - ctx.marginTop - headerHeight,
    width: colWidths.reduce((a, b) => a + b, 0),
    height: headerHeight,
    color: headerBg,
  })

  // Draw header border
  ctx.page.drawRectangle({
    x: ctx.marginLeft,
    y: ctx.pageHeight - ctx.marginTop - headerHeight,
    width: colWidths.reduce((a, b) => a + b, 0),
    height: headerHeight,
    borderColor: rgb(0.75, 0.75, 0.75),
    borderWidth: 0.5,
  })

  // Draw column labels
  const font = ctx.fonts.get("Helvetica") || ctx.fonts.values().next().value
  if (!font) return

  let x = 0
  for (let c = 0; c < colCount; c++) {
    const label = getColLabel(c)
    const labelWidth = measureTextWidth(label, "Helvetica", 9, false)
    const labelX = ctx.marginLeft + x + (colWidths[c] - labelWidth) / 2
    const labelY = ctx.pageHeight - ctx.marginTop - headerHeight + 5

    ctx.page.drawText(label, {
      x: labelX,
      y: labelY,
      size: 9,
      font,
      color: rgb(0.33, 0.33, 0.33),
    })

    // Draw vertical separator
    if (c < colCount - 1) {
      ctx.page.drawLine({
        start: {
          x: ctx.marginLeft + x + colWidths[c],
          y: ctx.pageHeight - ctx.marginTop - headerHeight,
        },
        end: {
          x: ctx.marginLeft + x + colWidths[c],
          y: ctx.pageHeight - ctx.marginTop,
        },
        color: rgb(0.75, 0.75, 0.75),
        thickness: 0.5,
      })
    }

    x += colWidths[c]
  }
}

function drawRowNumbers(
  ctx: RenderContext,
  rowHeights: number[],
  rowCount: number,
  contentOffsetY: number
): void {
  const rowNumberWidth = 35
  const rowNumberBg = rgb(0.94, 0.94, 0.94)

  // Draw row number background
  ctx.page.drawRectangle({
    x: ctx.marginLeft,
    y: ctx.pageHeight - ctx.marginTop - contentOffsetY,
    width: rowNumberWidth,
    height: rowHeights.reduce((a, b) => a + b, 0),
    color: rowNumberBg,
  })

  // Draw row number border
  ctx.page.drawRectangle({
    x: ctx.marginLeft,
    y: ctx.pageHeight - ctx.marginTop - contentOffsetY,
    width: rowNumberWidth,
    height: rowHeights.reduce((a, b) => a + b, 0),
    borderColor: rgb(0.75, 0.75, 0.75),
    borderWidth: 0.5,
  })

  // Draw row numbers
  const font = ctx.fonts.get("Helvetica") || ctx.fonts.values().next().value
  if (!font) return

  let y = 0
  for (let r = 0; r < rowCount; r++) {
    const label = String(r + 1)
    const labelWidth = measureTextWidth(label, "Helvetica", 9, false)
    const labelX = ctx.marginLeft + (rowNumberWidth - labelWidth) / 2
    const labelY = ctx.pageHeight - ctx.marginTop - contentOffsetY - y - rowHeights[r] / 2 - 3

    ctx.page.drawText(label, {
      x: labelX,
      y: labelY,
      size: 9,
      font,
      color: rgb(0.33, 0.33, 0.33),
    })

    // Draw horizontal separator
    if (r < rowCount - 1) {
      ctx.page.drawLine({
        start: {
          x: ctx.marginLeft,
          y: ctx.pageHeight - ctx.marginTop - contentOffsetY - y - rowHeights[r],
        },
        end: {
          x: ctx.marginLeft + rowNumberWidth,
          y: ctx.pageHeight - ctx.marginTop - contentOffsetY - y - rowHeights[r],
        },
        color: rgb(0.75, 0.75, 0.75),
        thickness: 0.5,
      })
    }

    y += rowHeights[r]
  }
}

function getColLabel(col: number): string {
  let label = ""
  let c = col
  while (c >= 0) {
    label = String.fromCharCode((c % 26) + 65) + label
    c = Math.floor(c / 26) - 1
  }
  return label
}

function findMergeForCell(merges: readonly CellMerge[], row: number, col: number): CellMerge | null {
  return merges.find(
    (m) => row >= m.startRow && row <= m.endRow && col >= m.startCol && col <= m.endCol
  ) || null
}

function isMergeStart(merges: readonly CellMerge[], row: number, col: number): boolean {
  return merges.some((m) => m.startRow === row && m.startCol === col)
}

function getMergedCellWidth(merge: CellMerge, colWidths: number[], startCol: number): number {
  let width = 0
  for (let c = startCol; c <= merge.endCol; c++) {
    width += colWidths[c] || 64
  }
  return width
}

function getMergedCellHeight(merge: CellMerge, rowHeights: number[], startRow: number): number {
  let height = 0
  for (let r = startRow; r <= merge.endRow; r++) {
    height += rowHeights[r] || 20
  }
  return height
}

/**
 * Embeds an image into the PDF document
 */
async function embedImage(
  ctx: RenderContext,
  imageDataUrl: string,
  x: number,
  y: number,
  width: number,
  height: number
): Promise<void> {
  try {
    // Check if image is already embedded
    if (ctx.images.has(imageDataUrl)) {
      const image = ctx.images.get(imageDataUrl)
      ctx.page.drawImage(image, {
        x: ctx.marginLeft + x,
        y: ctx.pageHeight - ctx.marginTop - y - height,
        width,
        height,
      })
      return
    }

    // Convert data URL to Uint8Array
    const base64 = imageDataUrl.split(",")[1]
    if (!base64) return

    const binaryString = atob(base64)
    const bytes = new Uint8Array(binaryString.length)
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i)
    }

    // Determine image type and embed
    let image: any
    if (imageDataUrl.includes("image/png")) {
      image = await ctx.pdfDoc.embedPng(bytes)
    } else if (imageDataUrl.includes("image/jpeg") || imageDataUrl.includes("image/jpg")) {
      image = await ctx.pdfDoc.embedJpg(bytes)
    } else {
      // Default to PNG
      image = await ctx.pdfDoc.embedPng(bytes)
    }

    // Cache the embedded image
    ctx.images.set(imageDataUrl, image)

    // Draw the image
    ctx.page.drawImage(image, {
      x: ctx.marginLeft + x,
      y: ctx.pageHeight - ctx.marginTop - y - height,
      width,
      height,
    })
  } catch (error) {
    console.warn("Failed to embed image:", error)
  }
}

/**
 * Draws Excel images at their positions
 */
function drawExcelImages(
  ctx: RenderContext,
  colWidths: number[],
  rowHeights: number[],
  contentOffsetX: number,
  contentOffsetY: number,
  scale: number
): void {
  for (const img of ctx.excelImages) {
    // Calculate position based on row/col
    let x = contentOffsetX
    for (let c = 0; c < img.col; c++) {
      x += colWidths[c] || 64
    }

    let y = contentOffsetY
    for (let r = 0; r < img.row; r++) {
      y += rowHeights[r] || 20
    }

    // Scale dimensions
    const imgWidth = img.width * scale
    const imgHeight = img.height * scale

    // Embed and draw the image
    embedImage(ctx, img.dataUrl, x, y, imgWidth, imgHeight)
  }
}

// ============================================================
// MAIN RENDER FUNCTION
// ============================================================

/**
 * Enhanced worksheet renderer with better styling and layout
 */
export async function renderWorksheetToPdf(
  sheet: SheetData,
  settings: ConversionSettings,
  existingDoc?: PDFDocument,
  file?: File
): Promise<PDFDocument> {
  const pdfDoc = existingDoc || await PDFDocument.create()

  // Initialize Font Engine for high-quality font handling
  const fontEngine = createFontEngine(pdfDoc)

  // Determine page dimensions (in points, 72 DPI)
  let pageWidth: number
  let pageHeight: number

  const sizeMap: Record<string, { width: number; height: number }> = {
    a3: { width: 841.89, height: 1190.55 },
    a4: { width: 595.28, height: 841.89 },
    a5: { width: 419.53, height: 595.28 },
    letter: { width: 612, height: 792 },
    legal: { width: 612, height: 1008 },
    tabloid: { width: 792, height: 1224 },
  }

  if (settings.pageSize === "auto") {
    // Auto-size: calculate from content
    const contentWidth = sheet.colWidths.reduce((a, b) => a + b, 0) + 60
    const contentHeight = sheet.rowCount * 20 + 60
    pageWidth = Math.max(595, contentWidth)
    pageHeight = Math.max(400, contentHeight)
  } else {
    const size = sizeMap[settings.pageSize] || sizeMap.a4
    pageWidth = size.width
    pageHeight = size.height

    if (settings.orientation === "landscape" && pageWidth < pageHeight) {
      ;[pageWidth, pageHeight] = [pageHeight, pageWidth]
    } else if (settings.orientation === "portrait" && pageWidth > pageHeight) {
      ;[pageWidth, pageHeight] = [pageHeight, pageWidth]
    }
  }

  // Margins
  const margin =
    settings.margins.preset === "custom"
      ? {
          top: settings.margins.customTop,
          right: settings.margins.customRight,
          bottom: settings.margins.customBottom,
          left: settings.margins.customLeft,
        }
      : settings.margins.preset === "none"
        ? { top: 0, right: 0, bottom: 0, left: 0 }
        : settings.margins.preset === "narrow"
          ? { top: 18, right: 18, bottom: 18, left: 18 }
          : settings.margins.preset === "wide"
            ? { top: 72, right: 72, bottom: 72, left: 72 }
            : { top: 36, right: 36, bottom: 36, left: 36 }

  const contentWidth = pageWidth - margin.left - margin.right
  const contentHeight = pageHeight - margin.top - margin.bottom

  // Calculate column widths and row heights
  const colWidths = sheet.colWidths.map((w) => Math.max(30, Math.min(300, w)))
  const defaultRowHeight = 18
  const rowHeights = sheet.rows.map((row) =>
    row.height && row.height > 0 ? Math.max(defaultRowHeight, row.height) : defaultRowHeight
  )

  const totalContentWidth = colWidths.reduce((a, b) => a + b, 0)
  const totalContentHeight = rowHeights.reduce((a, b) => a + b, 0)

  // Scale to fit
  let scale = 1
  switch (settings.scaling) {
    case "fitSheet":
      scale = Math.min(contentWidth / totalContentWidth, contentHeight / totalContentHeight, 1)
      break
    case "fitColumns":
      scale = Math.min(contentWidth / totalContentWidth, 1)
      break
    case "fitRows":
      scale = Math.min(contentHeight / totalContentHeight, 1)
      break
    case "customPercent":
      scale = settings.customScalePercent / 100
      break
    case "actualSize":
    case "maintainAspect":
    default:
      scale = Math.min(contentWidth / totalContentWidth, contentHeight / totalContentHeight, 1)
      break
  }

  // Apply scale to column widths and row heights
  const scaledColWidths = colWidths.map((w) => w * scale)
  const scaledRowHeights = rowHeights.map((h) => h * scale)

  // Extract images from Excel (if file provided)
  let excelImages: ExcelImage[] = []
  if (file) {
    try {
      const extractedImages = await extractExcelImages(file)
      excelImages = [...extractedImages]
    } catch (error) {
      console.warn("Failed to extract Excel images:", error)
    }
  }

  // Embed fonts using Font Engine for optimal quality
  const fonts = new Map()
  try {
    // Standard fonts
    fonts.set("Helvetica", await pdfDoc.embedFont(StandardFonts.Helvetica))
    fonts.set("Helvetica-Bold", await pdfDoc.embedFont(StandardFonts.HelveticaBold))
    fonts.set("Helvetica-Oblique", await pdfDoc.embedFont(StandardFonts.HelveticaOblique))
    fonts.set("Helvetica-BoldOblique", await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique))
    fonts.set("Times-Roman", await pdfDoc.embedFont(StandardFonts.TimesRoman))
    fonts.set("Times-Bold", await pdfDoc.embedFont(StandardFonts.TimesRomanBold))
    fonts.set("Times-Italic", await pdfDoc.embedFont(StandardFonts.TimesRomanItalic))
    fonts.set("Times-BoldItalic", await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic))
    fonts.set("Courier", await pdfDoc.embedFont(StandardFonts.Courier))
    fonts.set("Courier-Bold", await pdfDoc.embedFont(StandardFonts.CourierBold))
    fonts.set("Courier-Oblique", await pdfDoc.embedFont(StandardFonts.CourierOblique))
    fonts.set("Courier-BoldOblique", await pdfDoc.embedFont(StandardFonts.CourierBoldOblique))
  } catch {
    // Use at least Helvetica
    try {
      fonts.set("Helvetica", await pdfDoc.embedFont(StandardFonts.Helvetica))
    } catch {
      // Skip
    }
  }

  // Create render context
  const ctx: RenderContext = {
    pdfDoc,
    page: pdfDoc.addPage([pageWidth, pageHeight]),
    pageWidth,
    pageHeight,
    marginTop: margin.top,
    marginBottom: margin.bottom,
    marginLeft: margin.left,
    marginRight: margin.right,
    contentWidth,
    contentHeight,
    currentY: 0,
    fonts,
    images: new Map(),
    excelImages,
    settings,
    fontEngine,
  }

  // Draw white background
  ctx.page.drawRectangle({
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
    color: rgb(1, 1, 1),
  })

  // Apply page breaks
  const pageSetup: PageSetup = {
    rowBreaks: settings.printOptions?.rowBreaks as number[] | undefined,
    columnBreaks: settings.printOptions?.columnBreaks as number[] | undefined,
  }

  const { rowPages, colPages } = applyPageBreaks(
    scaledRowHeights,
    scaledColWidths,
    contentHeight,
    contentWidth,
    pageSetup
  )

  // Draw cells with page breaks
  const contentOffsetX = settings.printOptions?.printRowHeaders !== false ? 35 : 0
  const contentOffsetY = settings.printOptions?.printColumnHeaders !== false ? 20 : 0

  // Calculate total pages needed
  let pageIndex = 0

  for (let rowPageIndex = 0; rowPageIndex < rowPages.length; rowPageIndex++) {
    for (let colPageIndex = 0; colPageIndex < colPages.length; colPageIndex++) {
      // Create new page for pages after the first
      if (pageIndex > 0) {
        ctx.page = pdfDoc.addPage([pageWidth, pageHeight])
        ctx.currentY = 0

        // Draw white background for new page
        ctx.page.drawRectangle({
          x: 0,
          y: 0,
          width: pageWidth,
          height: pageHeight,
          color: rgb(1, 1, 1),
        })
      }

      // Get page dimensions
      const pageInfo = getPageDimensions(
        pageIndex,
        rowPages,
        colPages,
        scaledRowHeights,
        scaledColWidths,
        0,
        0
      )

      // Draw column headers
      if (settings.printOptions?.printColumnHeaders !== false) {
        drawColumnHeaders(ctx, scaledColWidths.slice(pageInfo.startCol, pageInfo.endCol), pageInfo.endCol - pageInfo.startCol)
      }

      // Draw row numbers
      if (settings.printOptions?.printRowHeaders !== false) {
        drawRowNumbers(ctx, scaledRowHeights.slice(pageInfo.startRow, pageInfo.endRow), pageInfo.endRow - pageInfo.startRow, 0)
      }

      // Draw cells for this page
      let y = contentOffsetY
      for (let r = pageInfo.startRow; r < pageInfo.endRow; r++) {
        const row = sheet.rows[r]
        if (!row) continue

        let x = contentOffsetX

        for (let c = pageInfo.startCol; c < pageInfo.endCol; c++) {
          const cell = row.cells[c] || null

          // Check if this cell is part of a merge
          const merge = findMergeForCell(sheet.merges, r, c)
          if (merge && !isMergeStart(sheet.merges, r, c)) {
            x += scaledColWidths[c] || 64
            continue
          }

          let cellW = scaledColWidths[c] || 64
          let cellH = scaledRowHeights[r] || 20

          // Expand for merged cells
          if (merge) {
            cellW = getMergedCellWidth(merge, scaledColWidths, c)
            cellH = getMergedCellHeight(merge, scaledRowHeights, r)
          }

          // Draw cell background
          drawCellBackground(ctx, x, y, cellW, cellH, cell, r % 2 === 1)

          // Draw cell borders
          if (settings.printOptions?.showGridlines !== false) {
            drawCellBorders(ctx, x, y, cellW, cellH, cell, true)
          }

          // Draw cell text
          drawCellText(ctx, cell, x, y, cellW, cellH, 11)

          x += scaledColWidths[c] || 64
        }
        y += scaledRowHeights[r] || 20
      }

      // Draw Excel images (if any) for this page
      if (ctx.excelImages.length > 0) {
        const pageImages = ctx.excelImages.filter(
          (img) =>
            img.row >= pageInfo.startRow &&
            img.row < pageInfo.endRow &&
            img.col >= pageInfo.startCol &&
            img.col < pageInfo.endCol
        )
        if (pageImages.length > 0) {
          drawExcelImages(ctx, scaledColWidths.slice(pageInfo.startCol, pageInfo.endCol), scaledRowHeights.slice(pageInfo.startRow, pageInfo.endRow), contentOffsetX, contentOffsetY, scale)
        }
      }

      // Draw sheet name footer
      const footerFont = ctx.fonts.get("Helvetica") || ctx.fonts.values().next().value
      if (footerFont) {
        ctx.page.drawText(sheet.name, {
          x: pageWidth / 2 - measureTextWidth(sheet.name, "Helvetica", 8, false) / 2,
          y: margin.bottom / 2,
          size: 8,
          font: footerFont,
          color: rgb(0.6, 0.6, 0.6),
        })
      }

      pageIndex++
    }
  }

  return pdfDoc
}

/**
 * Renders a worksheet to a PDF document with all pages
 */
export async function renderWorkbookToPdf(
  sheets: readonly SheetData[],
  settings: ConversionSettings,
  file?: File
): Promise<PDFDocument> {
  const pdfDoc = await PDFDocument.create()

  // Set metadata
  if (settings.metadata) {
    pdfDoc.setTitle(settings.metadata.title || "Excel Document")
    pdfDoc.setAuthor(settings.metadata.author || "")
    pdfDoc.setSubject(settings.metadata.subject || "")
    const keywords = settings.metadata.keywords
      ? (typeof settings.metadata.keywords === "string"
          ? settings.metadata.keywords.split(",").map((k) => k.trim())
          : settings.metadata.keywords)
      : []
    pdfDoc.setKeywords(keywords)
    pdfDoc.setCreator(settings.metadata.creator || "PDFWorld")
  }

  // Render each sheet
  for (const sheet of sheets) {
    if (!sheet.hidden) {
      await renderWorksheetToPdf(sheet, settings, pdfDoc, file)
    }
  }

  return pdfDoc
}

// ============================================================
// Excel to PDF - Worksheet Renderer (Improved)
// ============================================================
// High-quality canvas rendering for Excel worksheets.

import type { SheetData, CellData, CellMerge } from "./excelUtils"
import { getCellDisplayValue } from "./excelUtils"
import type { ConversionSettings } from "@/types/excel"

const GRID_COLOR = "#e0e0e0"
const HEADER_BG = "#f0f0f0"
const HEADER_BORDER = "#c0c0c0"

interface RenderOptions {
  readonly showRowNumbers?: boolean
  readonly showColLetters?: boolean
  readonly headerHeight?: number
  readonly rowNumberWidth?: number
  readonly minRowHeight?: number
  readonly maxRowHeight?: number
  readonly fontSize?: number
}

function getFontFamily(cell: CellData | null): string {
  const family = cell?.fontFamily || "Calibri"
  return `${family}, Arial, Helvetica, sans-serif`
}

function getCellFont(cell: CellData | null, baseFontSize: number = 11): string {
  const fontSize = cell?.fontSize || baseFontSize
  const bold = cell?.bold ? "bold " : ""
  const italic = cell?.italic ? "italic " : ""
  const family = getFontFamily(cell)
  return `${italic}${bold}${fontSize}px ${family}`
}

function measureTextWidth(ctx: CanvasRenderingContext2D, text: string, font: string): number {
  ctx.save()
  ctx.font = font
  const width = ctx.measureText(text).width
  ctx.restore()
  return width
}

function calculateColumnWidths(
  sheet: SheetData,
  ctx: CanvasRenderingContext2D,
  baseFontSize: number
): number[] {
  const widths: number[] = []
  const MIN_WIDTH = 30
  const MAX_WIDTH = 300
  const PADDING = 10 // 5px each side

  // If sheet has explicit column widths, use them as baseline
  const hasExplicitWidths = sheet.colWidths.some((w) => w > 20)

  for (let c = 0; c < sheet.colCount; c++) {
    if (hasExplicitWidths && sheet.colWidths[c] > 20) {
      // Use Excel's width as starting point, but expand if content is wider
      let maxContentWidth = 0
      for (const row of sheet.rows) {
        const cell = row.cells[c]
        if (cell) {
          const text = getCellDisplayValue(cell)
          if (text) {
            const font = getCellFont(cell, baseFontSize)
            const w = measureTextWidth(ctx, text, font)
            maxContentWidth = Math.max(maxContentWidth, w)
          }
        }
      }
      // Excel width is in characters; convert to approximate pixels
      const excelWidth = sheet.colWidths[c]
      const contentWidth = maxContentWidth + PADDING
      widths.push(Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.max(excelWidth, contentWidth))))
    } else {
      // Auto-calculate from content
      let maxContentWidth = 0
      for (const row of sheet.rows) {
        const cell = row.cells[c]
        if (cell) {
          const text = getCellDisplayValue(cell)
          if (text) {
            const font = getCellFont(cell, baseFontSize)
            const w = measureTextWidth(ctx, text, font)
            maxContentWidth = Math.max(maxContentWidth, w)
          }
        }
      }
      widths.push(Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, maxContentWidth + PADDING)))
    }
  }

  return widths
}

function calculateRowHeights(sheet: SheetData, baseFontSize: number): number[] {
  const defaultHeight = Math.max(15, baseFontSize + 5)

  return sheet.rows.map((row) => {
    if (row.height && row.height > 0) {
      return Math.max(defaultHeight, row.height)
    }

    // Check if any cell has wrap text - if so, might need taller row
    let needsWrap = false
    for (const cell of row.cells) {
      if (cell?.wrap && cell.value && String(cell.value).length > 20) {
        needsWrap = true
        break
      }
    }

    return needsWrap ? defaultHeight * 1.5 : defaultHeight
  })
}

function findMergeForCell(merges: readonly CellMerge[], row: number, col: number): CellMerge | null {
  return (
    merges.find(
      (m) => row >= m.startRow && row <= m.endRow && col >= m.startCol && col <= m.endCol
    ) || null
  )
}

function isMergeStart(merges: readonly CellMerge[], row: number, col: number): boolean {
  return merges.some((m) => m.startRow === row && m.startCol === col)
}

function getMergedCellWidth(
  merge: CellMerge,
  colWidths: readonly number[],
  startCol: number
): number {
  let width = 0
  for (let c = startCol; c <= merge.endCol; c++) {
    width += colWidths[c] || 64
  }
  return width
}

function getMergedCellHeight(
  merge: CellMerge,
  rowHeights: readonly number[],
  startRow: number
): number {
  let height = 0
  for (let r = startRow; r <= merge.endRow; r++) {
    height += rowHeights[r] || 20
  }
  return height
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): readonly string[] {
  const words = text.split(" ")
  const lines: string[] = []
  let currentLine = ""

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine)
      currentLine = word
    } else {
      currentLine = testLine
    }
  }
  if (currentLine) lines.push(currentLine)

  return lines.length > 0 ? lines : [""]
}

function drawCellBackground(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cell: CellData | null,
  isAlternatingRow: boolean
): void {
  // Cell background takes priority
  if (cell?.bgColor) {
    ctx.fillStyle = cell.bgColor
    ctx.fillRect(x, y, w, h)
  } else if (isAlternatingRow) {
    // Subtle alternating row color
    ctx.fillStyle = "#fafafa"
    ctx.fillRect(x, y, w, h)
  }
}

function drawCellBorders(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cell: CellData | null
): void {
  const borderWidth = 0.5

  // Default thin border if no explicit borders
  if (!cell?.border) {
    ctx.strokeStyle = GRID_COLOR
    ctx.lineWidth = borderWidth
    ctx.strokeRect(x + 0.25, y + 0.25, w - 0.5, h - 0.5)
    return
  }

  // Draw explicit borders
  ctx.strokeStyle = "#000000"
  ctx.lineWidth = 1

  if (cell.borderTop) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + w, y)
    ctx.stroke()
  }
  if (cell.borderBottom) {
    ctx.beginPath()
    ctx.moveTo(x, y + h)
    ctx.lineTo(x + w, y + h)
    ctx.stroke()
  }
  if (cell.borderLeft) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x, y + h)
    ctx.stroke()
  }
  if (cell.borderRight) {
    ctx.beginPath()
    ctx.moveTo(x + w, y)
    ctx.lineTo(x + w, y + h)
    ctx.stroke()
  }
}

function drawCellContent(
  ctx: CanvasRenderingContext2D,
  cell: CellData | null,
  x: number,
  y: number,
  w: number,
  h: number,
  baseFontSize: number
): void {
  if (!cell) return

  const text = getCellDisplayValue(cell)
  if (!text) return

  const fontSize = cell.fontSize || baseFontSize
  const font = getCellFont(cell, baseFontSize)
  const padding = 4

  ctx.save()
  ctx.font = font
  ctx.textBaseline = "middle"

  // Set font color
  ctx.fillStyle = cell.fontColor || "#000000"

  // Handle text wrapping
  if (cell.wrap) {
    const maxLineWidth = w - padding * 2
    const lines = wrapText(ctx, text, maxLineWidth)
    const lineHeight = fontSize + 2

    // Vertical alignment
    let startY: number
    if (cell.verticalAlign === "top") {
      startY = y + padding + fontSize / 2
    } else if (cell.verticalAlign === "bottom") {
      startY = y + h - padding - (lines.length - 1) * lineHeight - fontSize / 2
    } else {
      // Middle (default)
      startY = y + h / 2 - (lines.length - 1) * lineHeight / 2
    }

    // Horizontal alignment
    const textAlign = cell.align || "left"
    ctx.textAlign = textAlign

    for (let i = 0; i < lines.length; i++) {
      let textX: number
      if (textAlign === "center") {
        textX = x + w / 2
      } else if (textAlign === "right") {
        textX = x + w - padding
      } else {
        textX = x + padding
      }
      ctx.fillText(lines[i], textX, startY + i * lineHeight)
    }

    // Underline
    if (cell.underline) {
      for (let i = 0; i < lines.length; i++) {
        const lineW = ctx.measureText(lines[i]).width
        let lineX: number
        if (textAlign === "center") {
          lineX = x + w / 2 - lineW / 2
        } else if (textAlign === "right") {
          lineX = x + w - padding - lineW
        } else {
          lineX = x + padding
        }
        ctx.beginPath()
        ctx.moveTo(lineX, startY + i * lineHeight + fontSize / 2 + 1)
        ctx.lineTo(lineX + lineW, startY + i * lineHeight + fontSize / 2 + 1)
        ctx.strokeStyle = cell.fontColor || "#000000"
        ctx.lineWidth = 0.5
        ctx.stroke()
      }
    }
  } else {
    // Single line text
    const textAlign = cell.align || "left"
    ctx.textAlign = textAlign

    let textX: number
    if (textAlign === "center") {
      textX = x + w / 2
    } else if (textAlign === "right") {
      textX = x + w - padding
    } else {
      textX = x + padding
    }

    // Vertical center
    const textY = y + h / 2
    ctx.fillText(text, textX, textY)

    // Underline
    if (cell.underline) {
      const lineW = ctx.measureText(text).width
      let lineX: number
      if (textAlign === "center") {
        lineX = x + w / 2 - lineW / 2
      } else if (textAlign === "right") {
        lineX = x + w - padding - lineW
      } else {
        lineX = x + padding
      }
      ctx.beginPath()
      ctx.moveTo(lineX, textY + fontSize / 2 + 1)
      ctx.lineTo(lineX + lineW, textY + fontSize / 2 + 1)
      ctx.strokeStyle = cell.fontColor || "#000000"
      ctx.lineWidth = 0.5
      ctx.stroke()
    }

    // Strikethrough
    if (cell.strikethrough) {
      const lineW = ctx.measureText(text).width
      let lineX: number
      if (textAlign === "center") {
        lineX = x + w / 2 - lineW / 2
      } else if (textAlign === "right") {
        lineX = x + w - padding - lineW
      } else {
        lineX = x + padding
      }
      ctx.beginPath()
      ctx.moveTo(lineX, textY)
      ctx.lineTo(lineX + lineW, textY)
      ctx.strokeStyle = cell.fontColor || "#000000"
      ctx.lineWidth = 0.5
      ctx.stroke()
    }
  }

  ctx.restore()
}

function drawColumnHeaders(
  ctx: CanvasRenderingContext2D,
  colWidths: readonly number[],
  offsetX: number,
  offsetY: number,
  colCount: number,
  headerHeight: number
): void {
  // Header background
  ctx.fillStyle = HEADER_BG
  ctx.fillRect(offsetX, offsetY, colWidths.reduce((a, b) => a + b, 0), headerHeight)

  // Header bottom border
  ctx.strokeStyle = HEADER_BORDER
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(offsetX, offsetY + headerHeight)
  ctx.lineTo(offsetX + colWidths.reduce((a, b) => a + b, 0), offsetY + headerHeight)
  ctx.stroke()

  // Column labels
  ctx.font = "11px Calibri, Arial, sans-serif"
  ctx.fillStyle = "#333333"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"

  let x = offsetX
  for (let c = 0; c < colCount; c++) {
    const label = getColLabel(c)

    // Vertical line between headers
    ctx.strokeStyle = HEADER_BORDER
    ctx.lineWidth = 0.5
    ctx.beginPath()
    ctx.moveTo(x + colWidths[c], offsetY)
    ctx.lineTo(x + colWidths[c], offsetY + headerHeight)
    ctx.stroke()

    ctx.fillText(label, x + colWidths[c] / 2, offsetY + headerHeight / 2)
    x += colWidths[c]
  }
}

function drawRowNumbers(
  ctx: CanvasRenderingContext2D,
  rowHeights: readonly number[],
  offsetX: number,
  offsetY: number,
  rowCount: number,
  rowNumberWidth: number
): void {
  // Row number background
  ctx.fillStyle = HEADER_BG
  ctx.fillRect(offsetX, offsetY, rowNumberWidth, rowHeights.reduce((a, b) => a + b, 0))

  // Right border
  ctx.strokeStyle = HEADER_BORDER
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(offsetX + rowNumberWidth, offsetY)
  ctx.lineTo(offsetX + rowNumberWidth, offsetY + rowHeights.reduce((a, b) => a + b, 0))
  ctx.stroke()

  // Row numbers
  ctx.font = "11px Calibri, Arial, sans-serif"
  ctx.fillStyle = "#333333"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"

  let y = offsetY
  for (let r = 0; r < rowCount; r++) {
    // Horizontal line between row numbers
    ctx.strokeStyle = HEADER_BORDER
    ctx.lineWidth = 0.5
    ctx.beginPath()
    ctx.moveTo(offsetX, y + rowHeights[r])
    ctx.lineTo(offsetX + rowNumberWidth, y + rowHeights[r])
    ctx.stroke()

    ctx.fillText(String(r + 1), offsetX + rowNumberWidth / 2, y + rowHeights[r] / 2)
    y += rowHeights[r]
  }
}

function drawGridlines(
  ctx: CanvasRenderingContext2D,
  sheet: SheetData,
  colWidths: readonly number[],
  rowHeights: readonly number[],
  offsetX: number,
  offsetY: number
): void {
  ctx.strokeStyle = GRID_COLOR
  ctx.lineWidth = 0.5

  // Vertical lines
  let x = offsetX
  for (let c = 0; c <= sheet.colCount; c++) {
    ctx.beginPath()
    ctx.moveTo(x, offsetY)
    ctx.lineTo(x, offsetY + rowHeights.reduce((a, b) => a + b, 0))
    ctx.stroke()
    if (c < sheet.colCount) x += colWidths[c]
  }

  // Horizontal lines
  let y = offsetY
  for (let r = 0; r <= sheet.rowCount; r++) {
    ctx.beginPath()
    ctx.moveTo(offsetX, y)
    ctx.lineTo(offsetX + colWidths.reduce((a, b) => a + b, 0), y)
    ctx.stroke()
    if (r < sheet.rowCount) y += rowHeights[r]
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

export async function renderWorksheetToCanvas(
  sheet: SheetData,
  settings: ConversionSettings,
  options: RenderOptions = {}
): Promise<HTMLCanvasElement> {
  const {
    showRowNumbers = settings.printOptions?.printRowHeaders ?? true,
    showColLetters = settings.printOptions?.printColumnHeaders ?? true,
    headerHeight = 22,
    rowNumberWidth = 35,
    minRowHeight = 15,
    maxRowHeight = 80,
    fontSize = 11,
  } = options

  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")!

  // Determine page dimensions
  let pageW: number
  let pageH: number

  if (settings.pageSize === "auto") {
    // Auto-size: calculate from content
    const colWidths = calculateColumnWidths(sheet, ctx, fontSize)
    const rowHeights = calculateRowHeights(sheet, fontSize)
    const totalContentW = colWidths.reduce((a, b) => a + b, 0)
    const totalContentH = rowHeights.reduce((a, b) => a + b, 0)
    pageW = Math.max(595, totalContentW + 60)
    pageH = Math.max(400, totalContentH + 60)
  } else {
    const sizeMap: Record<string, { width: number; height: number }> = {
      a3: { width: 841.89, height: 1190.55 },
      a4: { width: 595.28, height: 841.89 },
      a5: { width: 419.53, height: 595.28 },
      letter: { width: 612, height: 792 },
      legal: { width: 612, height: 1008 },
      tabloid: { width: 792, height: 1224 },
    }
    const size = sizeMap[settings.pageSize] || sizeMap.a4
    pageW = size.width
    pageH = size.height

    if (settings.orientation === "landscape" && pageW < pageH) {
      ;[pageW, pageH] = [pageH, pageW]
    } else if (settings.orientation === "portrait" && pageW > pageH) {
      ;[pageW, pageH] = [pageH, pageW]
    }
  }

  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(pageW * dpr)
  canvas.height = Math.round(pageH * dpr)
  canvas.style.width = `${pageW}px`
  canvas.style.height = `${pageH}px`
  ctx.scale(dpr, dpr)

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

  const availW = pageW - margin.left - margin.right
  const availH = pageH - margin.top - margin.bottom

  // White background
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, pageW, pageH)

  if (sheet.rows.length === 0 || sheet.colCount === 0) {
    ctx.fillStyle = "#666666"
    ctx.font = "14px Calibri, Arial, sans-serif"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText("Empty Worksheet", pageW / 2, pageH / 2)
    return canvas
  }

  // Calculate dimensions
  const colWidths = calculateColumnWidths(sheet, ctx, fontSize)
  const rowHeights = calculateRowHeights(sheet, fontSize).map((h) =>
    Math.max(minRowHeight, Math.min(maxRowHeight, h))
  )

  const totalContentW = colWidths.reduce((a, b) => a + b, 0)
  const totalContentH = rowHeights.reduce((a, b) => a + b, 0)

  // Scale to fit
  let scale = 1
  switch (settings.scaling) {
    case "fitSheet":
      scale = Math.min(availW / totalContentW, availH / totalContentH, 1)
      break
    case "fitColumns":
      scale = Math.min(availW / totalContentW, 1)
      break
    case "fitRows":
      scale = Math.min(availH / totalContentH, 1)
      break
    case "customPercent":
      scale = settings.customScalePercent / 100
      break
    case "actualSize":
    case "maintainAspect":
    default:
      scale = Math.min(availW / totalContentW, availH / totalContentH, 1)
      break
  }

  // Calculate content offset
  const contentOffsetX = showColLetters ? rowNumberWidth : 0
  const contentOffsetY = showRowNumbers ? headerHeight : 0

  const offsetX = margin.left + (availW - (totalContentW + contentOffsetX) * scale) / 2
  const offsetY = margin.top + (availH - (totalContentH + contentOffsetY) * scale) / 2

  ctx.save()
  ctx.translate(offsetX, offsetY)
  ctx.scale(scale, scale)

  // Draw headers
  if (showColLetters) {
    drawColumnHeaders(ctx, colWidths, contentOffsetX, 0, sheet.colCount, headerHeight)
  }

  if (showRowNumbers) {
    drawRowNumbers(ctx, rowHeights, 0, contentOffsetY, sheet.rowCount, rowNumberWidth)
  }

  // Draw gridlines
  if (settings.printOptions?.showGridlines !== false) {
    drawGridlines(ctx, sheet, colWidths, rowHeights, contentOffsetX, contentOffsetY)
  }

  // Draw cells
  let y = contentOffsetY
  for (let r = 0; r < sheet.rows.length; r++) {
    const row = sheet.rows[r]
    let x = contentOffsetX

    for (let c = 0; c < sheet.colCount; c++) {
      const cell = row.cells[c] || null

      // Check if this cell is part of a merge
      const merge = findMergeForCell(sheet.merges, r, c)
      if (merge && !isMergeStart(sheet.merges, r, c)) {
        x += colWidths[c] || 64
        continue
      }

      let cellW = colWidths[c] || 64
      let cellH = rowHeights[r] || 20

      // Expand for merged cells
      if (merge) {
        cellW = getMergedCellWidth(merge, colWidths, c)
        cellH = getMergedCellHeight(merge, rowHeights, r)
      }

      // Draw cell
      drawCellBackground(ctx, x, y, cellW, cellH, cell, r % 2 === 1)
      drawCellBorders(ctx, x, y, cellW, cellH, cell)
      drawCellContent(ctx, cell, x, y, cellW, cellH, fontSize)

      x += colWidths[c] || 64
    }
    y += rowHeights[r] || 20
  }

  ctx.restore()

  // Sheet name at bottom
  ctx.fillStyle = "#999999"
  ctx.font = "9px Calibri, Arial, sans-serif"
  ctx.textAlign = "center"
  ctx.textBaseline = "bottom"
  ctx.fillText(sheet.name, pageW / 2, pageH - margin.bottom / 2)

  return canvas
}

export async function renderWorksheetToImage(
  sheet: SheetData,
  settings: ConversionSettings,
  maxWidth: number = 800,
  maxHeight: number = 600
): Promise<string> {
  const canvas = await renderWorksheetToCanvas(sheet, settings)
  const scale = Math.min(maxWidth / canvas.width, maxHeight / canvas.height, 1)

  const outCanvas = document.createElement("canvas")
  outCanvas.width = Math.round(canvas.width * scale)
  outCanvas.height = Math.round(canvas.height * scale)
  const outCtx = outCanvas.getContext("2d")!
  outCtx.drawImage(canvas, 0, 0, outCanvas.width, outCanvas.height)

  return outCanvas.toDataURL("image/png", 1.0)
}

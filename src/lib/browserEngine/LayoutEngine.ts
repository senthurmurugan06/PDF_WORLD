// ============================================================
// Layout Engine
// Core layout engine for text measurement, word wrapping,
// page breaking, positioning, and high DPI rendering
// ============================================================

import { FontManager } from "./FontManager"

export interface LayoutConfig {
  readonly pageWidth: number
  readonly pageHeight: number
  readonly margins: { top: number; right: number; bottom: number; left: number }
  readonly dpi: number
}

export interface TextBlock {
  readonly text: string
  readonly fontSize: number
  readonly fontFamily: string
  readonly bold: boolean
  readonly italic: boolean
  readonly underline: boolean
  readonly strikethrough: boolean
  readonly color: string
  readonly align: "left" | "center" | "right" | "justify"
  readonly spacing: { before: number; after: number; line: number }
  readonly indent: number
}

export interface MeasuredLine {
  readonly text: string
  readonly width: number
  readonly height: number
  readonly ascent: number
  readonly descent: number
  readonly isLastLine: boolean
}

export interface MeasuredBlock {
  readonly lines: readonly MeasuredLine[]
  readonly totalWidth: number
  readonly totalHeight: number
}

export interface LayoutBox {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface PageInfo {
  readonly index: number
  readonly width: number
  readonly height: number
  readonly contentArea: LayoutBox
  readonly usedHeight: number
}

export interface CellLayout {
  readonly text: string
  readonly lines: readonly string[]
  readonly width: number
  readonly height: number
  readonly padding: { top: number; right: number; bottom: number; left: number }
}

export interface ImageLayout {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly rotation: number
}

export class LayoutEngine {
  private readonly fontManager: FontManager
  private readonly pageConfigs: Map<number, PageInfo> = new Map()

  constructor(fontManager?: FontManager) {
    this.fontManager = fontManager || new FontManager()
  }

  /**
   * Create layout config from conversion options
   */
  static createConfig(
    pageSize: "a4" | "letter" | "legal" = "a4",
    orientation: "portrait" | "landscape" = "portrait",
    margins = { top: 72, right: 72, bottom: 72, left: 72 },
    dpi = 72
  ): LayoutConfig {
    const sizes: Record<string, { width: number; height: number }> = {
      a4: { width: 595.28, height: 841.89 },
      letter: { width: 612, height: 792 },
      legal: { width: 612, height: 1008 },
    }
    const s = sizes[pageSize] || sizes.a4
    return {
      pageWidth: orientation === "landscape" ? Math.max(s.width, s.height) : Math.min(s.width, s.height),
      pageHeight: orientation === "landscape" ? Math.min(s.width, s.height) : Math.max(s.width, s.height),
      margins,
      dpi,
    }
  }

  /**
   * Get content area for a page
   */
  getContentArea(config: LayoutConfig): LayoutBox {
    return {
      x: config.margins.left,
      y: config.margins.bottom,
      width: config.pageWidth - config.margins.left - config.margins.right,
      height: config.pageHeight - config.margins.top - config.margins.bottom,
    }
  }

  /**
   * Measure a single line of text
   */
  measureLine(
    text: string,
    fontSize: number,
    fontFamily: string,
    bold: boolean,
    italic: boolean
  ): MeasuredLine {
    const metrics = this.fontManager.measureText(text, fontSize, fontFamily, bold, italic)
    return {
      text,
      width: metrics.width,
      height: metrics.height,
      ascent: metrics.ascent,
      descent: metrics.descent,
      isLastLine: true,
    }
  }

  /**
   * Wrap text into lines that fit within maxWidth
   */
  wrapText(
    text: string,
    fontSize: number,
    fontFamily: string,
    bold: boolean,
    italic: boolean,
    maxWidth: number
  ): readonly MeasuredLine[] {
    if (!text || maxWidth <= 0) {
      return [this.measureLine(text || "", fontSize, fontFamily, bold, italic)]
    }

    const words = text.split(/(\s+)/)
    const lines: MeasuredLine[] = []
    let currentLine = ""

    for (let i = 0; i < words.length; i++) {
      const word = words[i]
      const testLine = currentLine + word
      const testMetrics = this.fontManager.measureText(testLine, fontSize, fontFamily, bold, italic)

      if (testMetrics.width > maxWidth && currentLine.trim()) {
        const lineMetrics = this.fontManager.measureText(currentLine.trim(), fontSize, fontFamily, bold, italic)
        lines.push({
          text: currentLine.trim(),
          width: lineMetrics.width,
          height: lineMetrics.height,
          ascent: lineMetrics.ascent,
          descent: lineMetrics.descent,
          isLastLine: false,
        })
        currentLine = word.trimStart()
      } else {
        currentLine = testLine
      }
    }

    if (currentLine.trim()) {
      const lineMetrics = this.fontManager.measureText(currentLine.trim(), fontSize, fontFamily, bold, italic)
      lines.push({
        text: currentLine.trim(),
        width: lineMetrics.width,
        height: lineMetrics.height,
        ascent: lineMetrics.ascent,
        descent: lineMetrics.descent,
        isLastLine: true,
      })
    }

    return lines.length > 0 ? lines : [this.measureLine("", fontSize, fontFamily, bold, italic)]
  }

  /**
   * Measure a text block with wrapping
   */
  measureTextBlock(
    block: TextBlock,
    maxWidth: number
  ): MeasuredBlock {
    const lines = this.wrapText(
      block.text,
      block.fontSize,
      block.fontFamily,
      block.bold,
      block.italic,
      maxWidth
    )

    const lineHeight = block.fontSize * (block.spacing.line || 1.2)
    const totalHeight = lines.length * lineHeight + block.spacing.before + block.spacing.after
    const totalWidth = Math.max(...lines.map((l) => l.width))

    return { lines, totalWidth, totalHeight }
  }

  /**
   * Check if a block fits in the remaining space on a page
   */
  blockFitsInSpace(block: MeasuredBlock, remainingHeight: number): boolean {
    return block.totalHeight <= remainingHeight
  }

  /**
   * Measure table cell layout
   */
  measureTableCell(
    text: string,
    maxWidth: number,
    fontSize: number,
    fontFamily: string,
    bold: boolean,
    italic: boolean,
    padding = { top: 4, right: 4, bottom: 4, left: 4 }
  ): CellLayout {
    const availableWidth = maxWidth - padding.left - padding.right
    const lines = this.wrapText(text, fontSize, fontFamily, bold, italic, availableWidth)
    const lineHeight = fontSize * 1.2
    const textHeight = lines.length * lineHeight
    const totalHeight = textHeight + padding.top + padding.bottom

    return {
      text,
      lines: lines.map((l) => l.text),
      width: maxWidth,
      height: totalHeight,
      padding,
    }
  }

  /**
   * Calculate image layout maintaining aspect ratio
   */
  calculateImageLayout(
    imageWidth: number,
    imageHeight: number,
    maxWidth: number,
    maxHeight: number,
    maintainAspectRatio: boolean = true
  ): ImageLayout {
    if (!maintainAspectRatio) {
      return {
        x: 0,
        y: 0,
        width: Math.min(imageWidth, maxWidth),
        height: Math.min(imageHeight, maxHeight),
        rotation: 0,
      }
    }

    const aspectRatio = imageWidth / imageHeight
    let width = imageWidth
    let height = imageHeight

    if (width > maxWidth) {
      width = maxWidth
      height = width / aspectRatio
    }

    if (height > maxHeight) {
      height = maxHeight
      width = height * aspectRatio
    }

    return { x: 0, y: 0, width, height, rotation: 0 }
  }

  /**
   * Calculate page break position
   */
  calculatePageBreak(
    currentY: number,
    neededHeight: number,
    config: LayoutConfig
  ): { newPage: boolean; newY: number } {
    const minContentY = config.margins.bottom + 20
    if (currentY - neededHeight < minContentY) {
      return { newPage: true, newY: config.pageHeight - config.margins.top }
    }
    return { newPage: false, newY: currentY }
  }

  /**
   * Get page info
   */
  getPageInfo(pageIndex: number, config: LayoutConfig): PageInfo {
    if (this.pageConfigs.has(pageIndex)) {
      return this.pageConfigs.get(pageIndex)!
    }
    const info: PageInfo = {
      index: pageIndex,
      width: config.pageWidth,
      height: config.pageHeight,
      contentArea: this.getContentArea(config),
      usedHeight: 0,
    }
    this.pageConfigs.set(pageIndex, info)
    return info
  }

  /**
   * Reset page tracking
   */
  resetPages(): void {
    this.pageConfigs.clear()
  }

  /**
   * Scale factor for high DPI
   */
  getScaleFactor(dpi: number): number {
    return dpi / 72
  }

  /**
   * Convert points to pixels
   */
  pointsToPixels(points: number, dpi: number): number {
    return points * (dpi / 72)
  }

  /**
   * Convert pixels to points
   */
  pixelsToPoints(pixels: number, dpi: number): number {
    return pixels * (72 / dpi)
  }
}

// ============================================================
// Word to PDF Engine - True Text-Based PDF Generation
// Generates searchable, selectable text PDFs (not image-based)
//
// This is the browser-side fallback used when the LibreOffice
// conversion server is unreachable. It preserves inline runs
// (bold/italic/underline/colour where mammoth exposes them),
// paragraph alignment, headings, tables, lists and images.
//
// Layout model: `cursorY` is always the TOP edge of the next
// block to draw. Every draw helper offsets the first baseline
// by the font ascent and returns the top edge below the block,
// so blocks can never overlap each other.
// ============================================================

import { PDFDocument, rgb, StandardFonts, PDFFont, PDFPage } from "pdf-lib"
import mammoth from "mammoth"

export interface WordToPdfOptions {
  readonly pageSize?: "a4" | "letter" | "legal"
  readonly orientation?: "portrait" | "landscape"
  readonly margins?: {
    readonly top: number
    readonly right: number
    readonly bottom: number
    readonly left: number
  }
  readonly preserveColors?: boolean
  readonly preserveFonts?: boolean
  readonly preserveImages?: boolean
  readonly preserveHyperlinks?: boolean
  readonly preserveHeadersFooters?: boolean
}

export interface WordDocumentInfo {
  readonly title?: string
  readonly author?: string
  readonly subject?: string
  readonly keywords?: string[]
  readonly creator?: string
  readonly creationDate?: Date
  readonly modificationDate?: Date
}

const PAGE_SIZES: Record<string, { width: number; height: number }> = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
  legal: { width: 612, height: 1008 },
}

interface TextRun {
  text: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  color?: string
  href?: string
}

interface ParsedElement {
  type: "paragraph" | "heading" | "table" | "image" | "list" | "pagebreak"
  runs?: TextRun[]
  level?: number
  fontSize?: number
  align?: "left" | "center" | "right"
  rows?: string[][]
  src?: string
  width?: number
  height?: number
  items?: TextRun[][]
  ordered?: boolean
}

interface InlineContext {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  color?: string
  href?: string
}

/**
 * Collect inline runs from a block element, keeping bold/italic/
 * underline/colour/link formatting per run so mixed-format text
 * stays on one line instead of splitting into separate blocks.
 */
function collectRuns(node: Node, context: InlineContext, runs: TextRun[]): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent || ""
    if (text) runs.push({ text, ...context })
    return
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return

  const el = node as HTMLElement
  const tag = el.tagName.toLowerCase()
  const next: InlineContext = { ...context }

  if (tag === "b" || tag === "strong") next.bold = true
  if (tag === "i" || tag === "em") next.italic = true
  if (tag === "u") next.underline = true
  if (tag === "a") next.href = el.getAttribute("href") || undefined
  if (el.style?.color) next.color = el.style.color
  if (el.style?.fontWeight === "bold" || el.style?.fontWeight === "700") next.bold = true
  if (el.style?.fontStyle === "italic") next.italic = true
  if (el.style?.textDecoration?.includes("underline")) next.underline = true

  if (tag === "br") {
    runs.push({ text: "\n", ...context })
    return
  }

  for (const child of el.childNodes) {
    collectRuns(child, next, runs)
  }
}

function runsOf(el: HTMLElement): TextRun[] {
  const runs: TextRun[] = []
  for (const child of el.childNodes) {
    collectRuns(child, {}, runs)
  }
  return runs
}

function alignmentOf(el: HTMLElement): "left" | "center" | "right" {
  if (el.classList?.contains("pdfworld-center")) return "center"
  if (el.classList?.contains("pdfworld-right")) return "right"
  const styleAlign = el.style?.textAlign
  if (styleAlign === "center" || styleAlign === "right") return styleAlign
  return "left"
}

/**
 * Parse HTML content from mammoth into structured elements.
 * Each block element (heading/paragraph/list item) becomes ONE
 * element carrying all of its inline runs.
 */
function parseMammothHtml(html: string): ParsedElement[] {
  const parser = new DOMParser()
  const doc = parser.parseFromString(html, "text/html")
  const elements: ParsedElement[] = []

  function processNode(node: Node): void {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent || ""
      if (text.trim()) elements.push({ type: "paragraph", runs: [{ text }] })
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return

    const el = node as HTMLElement
    const tag = el.tagName.toLowerCase()

    if (tag === "br" && el.getAttribute("data-page-break")) {
      elements.push({ type: "pagebreak" })
      return
    }

    if (/^h[1-6]$/.test(tag)) {
      const level = parseInt(tag[1], 10)
      elements.push({
        type: "heading",
        runs: runsOf(el).map((r) => ({ ...r, bold: true })),
        level,
        fontSize: 24 - (level - 1) * 2,
        align: alignmentOf(el),
      })
      return
    }

    if (tag === "p") {
      const runs = runsOf(el)
      if (runs.some((r) => r.text.trim())) {
        elements.push({ type: "paragraph", runs, align: alignmentOf(el) })
      }
      return
    }

    if (tag === "table") {
      const rows: string[][] = []
      el.querySelectorAll("tr").forEach((tr) => {
        const cells: string[] = []
        tr.querySelectorAll("td, th").forEach((td) => {
          cells.push((td.textContent || "").trim())
        })
        if (cells.length) rows.push(cells)
      })
      if (rows.length) elements.push({ type: "table", rows })
      return
    }

    if (tag === "img") {
      elements.push({
        type: "image",
        src: el.getAttribute("src") || "",
        width: parseInt(el.getAttribute("width") || "100", 10),
        height: parseInt(el.getAttribute("height") || "100", 10),
      })
      return
    }

    if (tag === "ul" || tag === "ol") {
      const items: TextRun[][] = []
      el.querySelectorAll(":scope > li").forEach((li) => {
        items.push(runsOf(li as HTMLElement))
      })
      if (items.length) elements.push({ type: "list", items, ordered: tag === "ol" })
      return
    }

    for (const child of el.childNodes) {
      processNode(child)
    }
  }

  if (doc.body) {
    for (const child of doc.body.childNodes) {
      processNode(child)
    }
  }

  return elements
}

/**
 * Parse a CSS colour string (#rgb, #rrggbb, rgb(r, g, b)) to pdf-lib rgb.
 */
function parseColor(colorStr: string | undefined): ReturnType<typeof rgb> {
  if (!colorStr) return rgb(0, 0, 0)
  const value = colorStr.trim().toLowerCase()

  const hexMatch = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/)
  if (hexMatch) {
    let hex = hexMatch[1]
    if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("")
    return rgb(
      parseInt(hex.slice(0, 2), 16) / 255,
      parseInt(hex.slice(2, 4), 16) / 255,
      parseInt(hex.slice(4, 6), 16) / 255
    )
  }

  const rgbMatch = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
  if (rgbMatch) {
    return rgb(
      parseInt(rgbMatch[1], 10) / 255,
      parseInt(rgbMatch[2], 10) / 255,
      parseInt(rgbMatch[3], 10) / 255
    )
  }

  return rgb(0, 0, 0)
}

interface FontSet {
  regular: PDFFont
  bold: PDFFont
  italic: PDFFont
  boldItalic: PDFFont
}

async function embedFonts(pdfDoc: PDFDocument): Promise<FontSet> {
  return {
    regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
    bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    italic: await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
    boldItalic: await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique),
  }
}

function fontFor(fonts: FontSet, run: TextRun): PDFFont {
  if (run.bold && run.italic) return fonts.boldItalic
  if (run.bold) return fonts.bold
  if (run.italic) return fonts.italic
  return fonts.regular
}

/** pdf-lib standard fonts only support WinAnsi; replace anything else. */
function sanitizeForPdf(text: string): string {
  return text.replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, "?")
}

interface WordToken {
  text: string
  run: TextRun
  width: number
  spaceAfter: number
}

interface LayoutLine {
  tokens: WordToken[]
  width: number
}

/**
 * Wrap runs into lines. Words keep their run formatting, so a
 * bold/italic/coloured phrase flows inline and wraps as one
 * paragraph instead of breaking at every formatting change.
 */
function layoutRuns(
  runs: TextRun[],
  fonts: FontSet,
  fontSize: number,
  maxWidth: number
): LayoutLine[] {
  const lines: LayoutLine[] = []
  let current: WordToken[] = []
  let currentWidth = 0

  const flush = () => {
    const width = current.reduce(
      (sum, t, i) => sum + t.width + (i < current.length - 1 ? t.spaceAfter : 0),
      0
    )
    lines.push({ tokens: current, width })
    current = []
    currentWidth = 0
  }

  for (const run of runs) {
    const font = fontFor(fonts, run)
    const spaceWidth = font.widthOfTextAtSize(" ", fontSize)
    // Split keeping whitespace information: words separated by spaces,
    // explicit line breaks force a new line.
    const segments = sanitizeForPdf(run.text).split("\n")
    segments.forEach((segment, segmentIndex) => {
      if (segmentIndex > 0) flush()
      const words = segment.split(/\s+/).filter(Boolean)
      for (const word of words) {
        const width = font.widthOfTextAtSize(word, fontSize)
        const needed = current.length === 0 ? width : currentWidth + spaceWidth + width
        if (needed > maxWidth && current.length > 0) {
          flush()
        }
        current.push({ text: word, run, width, spaceAfter: spaceWidth })
        currentWidth = current.length === 1 ? width : currentWidth + spaceWidth + width
      }
    })
  }

  if (current.length > 0) flush()
  return lines
}

interface LayoutState {
  page: PDFPage
  cursorY: number // top edge of the next block
  newPage: () => void
  bottomLimit: number
}

/**
 * Draw a block of runs starting at state.cursorY (top edge).
 * Advances cursorY past the block. Returns nothing; state is mutated.
 */
function drawRunsBlock(
  state: LayoutState,
  runs: TextRun[],
  fonts: FontSet,
  x: number,
  maxWidth: number,
  options: {
    fontSize: number
    align?: "left" | "center" | "right"
    preserveColors: boolean
    spaceAfter?: number
  }
): void {
  const { fontSize, align = "left", preserveColors, spaceAfter = 0 } = options
  const lineHeight = fontSize * 1.35
  const lines = layoutRuns(runs, fonts, fontSize, maxWidth)

  for (const line of lines) {
    if (state.cursorY - lineHeight < state.bottomLimit) {
      state.newPage()
    }
    // Baseline sits one ascent below the block top, so glyphs
    // never rise into the previous block.
    const baseline = state.cursorY - fontSize
    let lineX = x
    if (align === "center") lineX = x + (maxWidth - line.width) / 2
    if (align === "right") lineX = x + (maxWidth - line.width)

    let tokenX = lineX
    line.tokens.forEach((token, i) => {
      const font = fontFor(fonts, token.run)
      const color = token.run.href
        ? rgb(0, 0, 1)
        : preserveColors
          ? parseColor(token.run.color)
          : rgb(0, 0, 0)
      state.page.drawText(token.text, {
        x: tokenX,
        y: baseline,
        size: fontSize,
        font,
        color,
      })
      if (token.run.underline || token.run.href) {
        state.page.drawLine({
          start: { x: tokenX, y: baseline - 1.5 },
          end: { x: tokenX + token.width, y: baseline - 1.5 },
          color,
          thickness: 0.5,
        })
      }
      tokenX += token.width + (i < line.tokens.length - 1 ? token.spaceAfter : 0)
    })

    state.cursorY -= lineHeight
  }

  state.cursorY -= spaceAfter
}

/**
 * Draw a table starting at state.cursorY (top edge of the table).
 */
function drawTable(
  state: LayoutState,
  rows: string[][],
  fonts: FontSet,
  x: number,
  maxWidth: number
): void {
  const fontSize = 10
  const cellPadding = 5
  const lineHeight = fontSize * 1.35
  const colCount = Math.max(...rows.map((r) => r.length))
  const colWidth = maxWidth / colCount

  rows.forEach((row, r) => {
    const cellLines = row.map((cell) =>
      layoutRuns([{ text: cell, bold: r === 0 }], fonts, fontSize, colWidth - cellPadding * 2)
    )
    const maxLines = Math.max(1, ...cellLines.map((l) => l.length))
    const rowHeight = maxLines * lineHeight + cellPadding * 2

    if (state.cursorY - rowHeight < state.bottomLimit) {
      state.newPage()
    }

    const rowTop = state.cursorY
    for (let c = 0; c < colCount; c++) {
      const cellX = x + c * colWidth
      if (r === 0) {
        state.page.drawRectangle({
          x: cellX,
          y: rowTop - rowHeight,
          width: colWidth,
          height: rowHeight,
          color: rgb(0.94, 0.94, 0.94),
        })
      }
      state.page.drawRectangle({
        x: cellX,
        y: rowTop - rowHeight,
        width: colWidth,
        height: rowHeight,
        borderColor: rgb(0.75, 0.75, 0.75),
        borderWidth: 0.5,
      })

      const lines = cellLines[c] || []
      lines.forEach((line, lineIndex) => {
        const baseline = rowTop - cellPadding - fontSize - lineIndex * lineHeight
        let tokenX = cellX + cellPadding
        line.tokens.forEach((token, i) => {
          state.page.drawText(token.text, {
            x: tokenX,
            y: baseline,
            size: fontSize,
            font: fontFor(fonts, token.run),
            color: rgb(0, 0, 0),
          })
          tokenX += token.width + (i < line.tokens.length - 1 ? token.spaceAfter : 0)
        })
      })
    }

    state.cursorY -= rowHeight
  })

  state.cursorY -= 8
}

/**
 * Mammoth drops paragraph alignment from its HTML output, so tag
 * centered/right-aligned paragraphs with marker styles that the
 * style map turns into CSS classes the parser can read back.
 * (Mammoth also does not expose run colours; colour is preserved
 * whenever it is present in the generated HTML.)
 */
function tagAlignedParagraphs(element: any): any {
  if (element?.children) {
    element = { ...element, children: element.children.map(tagAlignedParagraphs) }
  }
  if (
    element?.type === "paragraph" &&
    (element.alignment === "center" || element.alignment === "right") &&
    !element.styleId
  ) {
    return {
      ...element,
      styleName: element.alignment === "center" ? "PDFWorldCenter" : "PDFWorldRight",
    }
  }
  return element
}

/**
 * Convert Word document to true text-based PDF
 */
export async function convertWordToPdf(
  file: File,
  options: WordToPdfOptions = {}
): Promise<Blob> {
  const {
    pageSize = "a4",
    orientation = "portrait",
    margins = { top: 72, right: 72, bottom: 72, left: 72 },
    preserveColors = true,
  } = options

  const arrayBuffer = await file.arrayBuffer()

  const result = await mammoth.convertToHtml(
    { arrayBuffer },
    {
      transformDocument: tagAlignedParagraphs,
      styleMap: [
        "p[style-name='PDFWorldCenter'] => p.pdfworld-center:fresh",
        "p[style-name='PDFWorldRight'] => p.pdfworld-right:fresh",
      ],
    }
  )
  const elements = parseMammothHtml(result.value)

  const pdfDoc = await PDFDocument.create()
  pdfDoc.setTitle(file.name.replace(/\.[^.]+$/, ""))
  pdfDoc.setAuthor("PDFWorld")
  pdfDoc.setProducer("PDFWorld Word to PDF Engine")
  pdfDoc.setCreator("PDFWorld")

  const pageConfig = PAGE_SIZES[pageSize] || PAGE_SIZES.a4
  let pageWidth = pageConfig.width
  let pageHeight = pageConfig.height
  if (orientation === "landscape" && pageWidth < pageHeight) {
    ;[pageWidth, pageHeight] = [pageHeight, pageWidth]
  }

  const contentWidth = pageWidth - margins.left - margins.right
  const fonts = await embedFonts(pdfDoc)

  const state: LayoutState = {
    page: pdfDoc.addPage([pageWidth, pageHeight]),
    cursorY: pageHeight - margins.top,
    bottomLimit: margins.bottom,
    newPage: () => {
      state.page = pdfDoc.addPage([pageWidth, pageHeight])
      state.cursorY = pageHeight - margins.top
    },
  }

  for (const element of elements) {
    switch (element.type) {
      case "heading": {
        // Extra space above headings (except at the top of a page).
        if (state.cursorY < pageHeight - margins.top) state.cursorY -= 10
        drawRunsBlock(state, element.runs || [], fonts, margins.left, contentWidth, {
          fontSize: element.fontSize || 18,
          align: element.align,
          preserveColors,
          spaceAfter: 6,
        })
        break
      }
      case "paragraph":
        drawRunsBlock(state, element.runs || [], fonts, margins.left, contentWidth, {
          fontSize: 11,
          align: element.align,
          preserveColors,
          spaceAfter: 6,
        })
        break
      case "table":
        if (element.rows) {
          drawTable(state, element.rows, fonts, margins.left, contentWidth)
        }
        break
      case "list": {
        const items = element.items || []
        items.forEach((itemRuns, i) => {
          const bullet = element.ordered ? `${i + 1}.` : "•"
          const indent = 18
          const startCursorY = state.cursorY
          // Bullet in the gutter, item text indented beside it.
          drawRunsBlock(
            state,
            [{ text: bullet }],
            fonts,
            margins.left,
            indent,
            { fontSize: 11, preserveColors }
          )
          state.cursorY = startCursorY
          drawRunsBlock(state, itemRuns, fonts, margins.left + indent, contentWidth - indent, {
            fontSize: 11,
            preserveColors,
            spaceAfter: 3,
          })
        })
        state.cursorY -= 4
        break
      }
      case "image": {
        if (element.src?.startsWith("data:")) {
          try {
            const base64 = element.src.split(",")[1]
            if (base64) {
              const binaryString = atob(base64)
              const bytes = new Uint8Array(binaryString.length)
              for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i)
              }
              const image = element.src.includes("image/png")
                ? await pdfDoc.embedPng(bytes)
                : await pdfDoc.embedJpg(bytes)
              const imgWidth = Math.min(contentWidth, element.width || 200)
              const imgHeight = imgWidth * (image.height / image.width)
              if (state.cursorY - imgHeight < state.bottomLimit) state.newPage()
              state.page.drawImage(image, {
                x: margins.left,
                y: state.cursorY - imgHeight,
                width: imgWidth,
                height: imgHeight,
              })
              state.cursorY -= imgHeight + 8
            }
          } catch {
            // Skip failed images
          }
        }
        break
      }
      case "pagebreak":
        state.newPage()
        break
    }
  }

  // Page numbers
  const pageCount = pdfDoc.getPageCount()
  for (let i = 0; i < pageCount; i++) {
    const page = pdfDoc.getPage(i)
    const pageNum = `${i + 1} / ${pageCount}`
    const pageNumWidth = fonts.regular.widthOfTextAtSize(pageNum, 9)
    page.drawText(pageNum, {
      x: (pageWidth - pageNumWidth) / 2,
      y: margins.bottom / 2,
      size: 9,
      font: fonts.regular,
      color: rgb(0.5, 0.5, 0.5),
    })
  }

  const pdfBytes = await pdfDoc.save()
  return new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" })
}

/**
 * Get document information from a Word file
 */
export async function getWordDocumentInfo(file: File): Promise<WordDocumentInfo> {
  return {
    title: file.name.replace(/\.[^.]+$/, ""),
    creationDate: new Date(file.lastModified),
  }
}

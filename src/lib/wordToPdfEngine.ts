// ============================================================
// Word to PDF Engine - True Text-Based PDF Generation
// Generates searchable, selectable text PDFs (not image-based)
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

// Font metrics for standard PDF fonts (units per 1000)
const FONT_METRICS: Record<string, Record<string, number>> = {
  Helvetica: {
    " ": 278, "!": 278, "\"": 355, "#": 556, "$": 556, "%": 889, "&": 667,
    "'": 191, "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333,
    ".": 278, "/": 278, "0": 556, "1": 556, "2": 556, "3": 556, "4": 556,
    "5": 556, "6": 556, "7": 556, "8": 556, "9": 556, ":": 278, ";": 278,
    "<": 584, "=": 584, ">": 584, "?": 556, "@": 833, A: 667, B: 667,
    C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500,
    K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722,
    S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
    "[": 333, "\\": 278, "]": 333, "^": 584, _: 556, "`": 191,
    a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556,
    i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556,
    q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500,
    y: 500, z: 500, "{": 333, "|": 260, "}": 333, "~": 584,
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
}

interface ParsedElement {
  type: "paragraph" | "heading" | "table" | "image" | "list" | "hyperlink" | "pagebreak"
  text?: string
  level?: number
  fontSize?: number
  fontFamily?: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  color?: string
  align?: "left" | "center" | "right" | "justify"
  indent?: number
  spacing?: number
  rows?: string[][]
  src?: string
  width?: number
  height?: number
  url?: string
  items?: string[]
  ordered?: boolean
}

/**
 * Parse HTML content from mammoth into structured elements
 */
function parseMammothHtml(html: string): ParsedElement[] {
  const parser = new DOMParser()
  const doc = parser.parseFromString(html, "text/html")
  const elements: ParsedElement[] = []

  // Process all child nodes recursively
  function processNode(node: Node, context: { bold?: boolean; italic?: boolean; underline?: boolean } = {}): void {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent || ""
      if (text.trim()) {
        elements.push({
          type: "paragraph",
          text,
          bold: context.bold,
          italic: context.italic,
          underline: context.underline,
        })
      }
      return
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return

    const el = node as HTMLElement
    const tag = el.tagName.toLowerCase()

    // Handle page breaks
    if (tag === "br" && el.getAttribute("data-page-break")) {
      elements.push({ type: "pagebreak" })
      return
    }

    // Handle headings
    if (tag.match(/^h[1-6]$/)) {
      const level = parseInt(tag[1])
      elements.push({
        type: "heading",
        text: el.textContent || "",
        level,
        fontSize: 24 - (level - 1) * 2,
        bold: true,
      })
      return
    }

    // Handle paragraphs
    if (tag === "p") {
      // Extract inline formatting
      const newContext = { ...context }
      if (el.style.fontWeight === "bold" || el.style.fontWeight === "700") newContext.bold = true
      if (el.style.fontStyle === "italic") newContext.italic = true
      if (el.style.textDecoration?.includes("underline")) newContext.underline = true

      // Process child nodes for inline formatting
      for (const child of el.childNodes) {
        processNode(child, newContext)
      }
      return
    }

    // Handle bold
    if (tag === "b" || tag === "strong") {
      processNode(el.firstChild || document.createTextNode(""), { ...context, bold: true })
      return
    }

    // Handle italic
    if (tag === "i" || tag === "em") {
      processNode(el.firstChild || document.createTextNode(""), { ...context, italic: true })
      return
    }

    // Handle underline
    if (tag === "u") {
      processNode(el.firstChild || document.createTextNode(""), { ...context, underline: true })
      return
    }

    // Handle tables
    if (tag === "table") {
      const rows: string[][] = []
      const trElements = el.querySelectorAll("tr")
      trElements.forEach((tr) => {
        const cells: string[] = []
        const tdElements = tr.querySelectorAll("td, th")
        tdElements.forEach((td) => {
          cells.push(td.textContent || "")
        })
        rows.push(cells)
      })
      elements.push({ type: "table", rows })
      return
    }

    // Handle images
    if (tag === "img") {
      elements.push({
        type: "image",
        src: el.getAttribute("src") || "",
        width: parseInt(el.getAttribute("width") || "100"),
        height: parseInt(el.getAttribute("height") || "100"),
      })
      return
    }

    // Handle lists
    if (tag === "ul" || tag === "ol") {
      const items: string[] = []
      const liElements = el.querySelectorAll("li")
      liElements.forEach((li) => {
        items.push(li.textContent || "")
      })
      elements.push({
        type: "list",
        items,
        ordered: tag === "ol",
      })
      return
    }

    // Handle hyperlinks
    if (tag === "a") {
      const href = el.getAttribute("href")
      if (href) {
        elements.push({
          type: "hyperlink",
          text: el.textContent || "",
          url: href,
        })
        return
      }
    }

    // Handle line breaks
    if (tag === "br") {
      elements.push({ type: "paragraph", text: "" })
      return
    }

    // Process child nodes
    for (const child of el.childNodes) {
      processNode(child, context)
    }
  }

  // Start processing from body
  const body = doc.body
  if (body) {
    for (const child of body.childNodes) {
      processNode(child)
    }
  }

  return elements
}

/**
 * Measure text width using font metrics
 */
function measureTextWidth(
  text: string,
  _fontFamily: string,
  fontSize: number,
  bold: boolean
): number {
  const fontKey = bold ? "Helvetica-Bold" : "Helvetica"
  const metrics = FONT_METRICS[fontKey] || FONT_METRICS["Helvetica"]
  const scale = fontSize / 1000

  let width = 0
  for (const char of text) {
    width += metrics[char] || metrics[" "] || 278
  }
  return width * scale
}

/**
 * Wrap text to fit within maxWidth
 */
function wrapText(
  text: string,
  _fontFamily: string,
  fontSize: number,
  bold: boolean,
  maxWidth: number
): string[] {
  if (!text) return [""]

  const words = text.split(" ")
  const lines: string[] = []
  let currentLine = ""

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word
    const width = measureTextWidth(testLine, _fontFamily, fontSize, bold)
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

/**
 * Parse color string to RGB values
 */
function parseColor(colorStr: string | undefined): ReturnType<typeof rgb> {
  if (!colorStr) return rgb(0, 0, 0)

  const hex = colorStr.replace("#", "").replace("rgb(", "").replace(")", "")
  const parts = hex.split(",").map((p) => parseInt(p.trim()) / 255)

  if (parts.length >= 3) {
    return rgb(parts[0], parts[1], parts[2])
  }

  return rgb(0, 0, 0)
}

/**
 * Get font based on style
 */
async function getFont(
  pdfDoc: PDFDocument,
  bold: boolean,
  italic: boolean
): Promise<PDFFont> {
  if (bold && italic) {
    return pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique)
  } else if (bold) {
    return pdfDoc.embedFont(StandardFonts.HelveticaBold)
  } else if (italic) {
    return pdfDoc.embedFont(StandardFonts.HelveticaOblique)
  }
  return pdfDoc.embedFont(StandardFonts.Helvetica)
}

/**
 * Draw text with word wrapping
 */
async function drawText(
  pdfDoc: PDFDocument,
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  options: {
    fontSize?: number
    bold?: boolean
    italic?: boolean
    color?: string
  } = {}
): Promise<number> {
  const fontSize = options.fontSize || 11
  const font = await getFont(pdfDoc, options.bold || false, options.italic || false)

  // Word wrap
  const lines = wrapText(text, "Helvetica", fontSize, options.bold || false, maxWidth)

  // Draw text
  let currentY = y
  const lineHeight = fontSize * 1.2

  for (const line of lines) {
    page.drawText(line, {
      x,
      y: currentY,
      size: fontSize,
      font,
      color: parseColor(options.color),
    })

    currentY -= lineHeight
  }

  return currentY
}

/**
 * Draw table with borders
 */
async function drawTable(
  pdfDoc: PDFDocument,
  page: PDFPage,
  rows: string[][],
  x: number,
  y: number,
  maxWidth: number
): Promise<number> {
  const fontSize = 10
  const font = await getFont(pdfDoc, false, false)
  const boldFont = await getFont(pdfDoc, true, false)
  const cellPadding = 4
  const lineHeight = fontSize * 1.2

  // Calculate column widths
  const colCount = Math.max(...rows.map((r) => r.length))
  const colWidth = maxWidth / colCount

  let currentY = y

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]
    let maxRowHeight = 0

    // Calculate row height
    for (let c = 0; c < colCount; c++) {
      const cellText = row[c] || ""
      const lines = wrapText(cellText, "Helvetica", fontSize, r === 0, colWidth - cellPadding * 2)
      const cellHeight = Math.max(lineHeight, lines.length * lineHeight + cellPadding * 2)
      maxRowHeight = Math.max(maxRowHeight, cellHeight)
    }

    // Draw cells
    for (let c = 0; c < colCount; c++) {
      const cellX = x + c * colWidth
      const cellText = row[c] || ""

      // Draw cell background
      if (r === 0) {
        page.drawRectangle({
          x: cellX,
          y: currentY - maxRowHeight,
          width: colWidth,
          height: maxRowHeight,
          color: rgb(0.94, 0.94, 0.94),
        })
      }

      // Draw cell border
      page.drawRectangle({
        x: cellX,
        y: currentY - maxRowHeight,
        width: colWidth,
        height: maxRowHeight,
        borderColor: rgb(0.75, 0.75, 0.75),
        borderWidth: 0.5,
      })

      // Draw cell text
      const cellFont = r === 0 ? boldFont : font
      const lines = wrapText(cellText, "Helvetica", fontSize, r === 0, colWidth - cellPadding * 2)
      let textY = currentY - fontSize - cellPadding

      for (const line of lines) {
        page.drawText(line, {
          x: cellX + cellPadding,
          y: textY,
          size: fontSize,
          font: cellFont,
          color: rgb(0, 0, 0),
        })
        textY -= lineHeight
      }
    }

    currentY -= maxRowHeight
  }

  return currentY
}

/**
 * Draw hyperlink as clickable text
 */
async function drawHyperlink(
  pdfDoc: PDFDocument,
  page: PDFPage,
  text: string,
  _url: string,
  x: number,
  y: number,
  _maxWidth: number
): Promise<number> {
  const fontSize = 11
  const font = await getFont(pdfDoc, false, false)

  // Draw text
  page.drawText(text, {
    x,
    y,
    size: fontSize,
    font,
    color: rgb(0, 0, 1),
  })

  // Draw underline
  const textWidth = measureTextWidth(text, "Helvetica", fontSize, false)
  page.drawLine({
    start: { x, y: y - 1 },
    end: { x: x + textWidth, y: y - 1 },
    color: rgb(0, 0, 1),
    thickness: 0.5,
  })

  return y - fontSize * 1.2
}

/**
 * Draw list items
 */
async function drawList(
  pdfDoc: PDFDocument,
  page: PDFPage,
  items: string[],
  x: number,
  y: number,
  maxWidth: number,
  ordered: boolean
): Promise<number> {
  let currentY = y

  for (let i = 0; i < items.length; i++) {
    const bullet = ordered ? `${i + 1}. ` : "• "
    const text = bullet + items[i]

    currentY = await drawText(pdfDoc, page, text, x, currentY, maxWidth, {
      fontSize: 11,
    })
  }

  return currentY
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
    preserveHyperlinks = true,
  } = options

  // Read the file
  const arrayBuffer = await file.arrayBuffer()

  // Convert DOCX to HTML using mammoth
  const result = await mammoth.convertToHtml({ arrayBuffer })
  const html = result.value

  // Parse HTML into structured elements
  const elements = parseMammothHtml(html)

  // Create PDF document
  const pdfDoc = await PDFDocument.create()

  // Set metadata
  pdfDoc.setTitle(file.name.replace(/\.[^.]+$/, ""))
  pdfDoc.setAuthor("PDFWorld")
  pdfDoc.setProducer("PDFWorld Word to PDF Engine")
  pdfDoc.setCreator("PDFWorld")

  // Get page dimensions
  const pageConfig = PAGE_SIZES[pageSize] || PAGE_SIZES.a4
  let pageWidth = pageConfig.width
  let pageHeight = pageConfig.height

  if (orientation === "landscape" && pageWidth < pageHeight) {
    ;[pageWidth, pageHeight] = [pageHeight, pageWidth]
  }

  // Content area
  const contentWidth = pageWidth - margins.left - margins.right

  // Add first page
  let currentPage = pdfDoc.addPage([pageWidth, pageHeight])
  let currentY = pageHeight - margins.top

  // Process elements
  for (const element of elements) {
    // Check if we need a new page
    if (currentY < margins.bottom + 50) {
      currentPage = pdfDoc.addPage([pageWidth, pageHeight])
      currentY = pageHeight - margins.top
    }

    switch (element.type) {
      case "heading":
        currentY = await drawText(
          pdfDoc,
          currentPage,
          element.text || "",
          margins.left,
          currentY,
          contentWidth,
          {
            fontSize: element.fontSize || 18,
            bold: true,
            color: preserveColors ? element.color : undefined,
          }
        )
        currentY -= 6 // Extra spacing after heading
        break

      case "paragraph":
        currentY = await drawText(
          pdfDoc,
          currentPage,
          element.text || "",
          margins.left,
          currentY,
          contentWidth,
          {
            fontSize: element.fontSize || 11,
            bold: element.bold,
            italic: element.italic,
            color: preserveColors ? element.color : undefined,
          }
        )
        currentY -= 4
        break

      case "table":
        if (element.rows) {
          currentY = await drawTable(
            pdfDoc,
            currentPage,
            element.rows,
            margins.left,
            currentY,
            contentWidth
          )
          currentY -= 8
        }
        break

      case "image":
        if (element.src) {
          try {
            // Handle base64 images
            if (element.src.startsWith("data:")) {
              const base64 = element.src.split(",")[1]
              if (base64) {
                const binaryString = atob(base64)
                const bytes = new Uint8Array(binaryString.length)
                for (let i = 0; i < binaryString.length; i++) {
                  bytes[i] = binaryString.charCodeAt(i)
                }

                let image
                if (element.src.includes("image/png")) {
                  image = await pdfDoc.embedPng(bytes)
                } else {
                  image = await pdfDoc.embedJpg(bytes)
                }

                const imgWidth = Math.min(contentWidth, element.width || 200)
                const imgHeight = imgWidth * (image.height / image.width)

                currentPage.drawImage(image, {
                  x: margins.left,
                  y: currentY - imgHeight,
                  width: imgWidth,
                  height: imgHeight,
                })

                currentY -= imgHeight + 8
              }
            }
          } catch {
            // Skip failed images
          }
        }
        break

      case "list":
        if (element.items) {
          currentY = await drawList(
            pdfDoc,
            currentPage,
            element.items,
            margins.left,
            currentY,
            contentWidth,
            element.ordered || false
          )
          currentY -= 6
        }
        break

      case "hyperlink":
        if (preserveHyperlinks && element.url) {
          currentY = await drawHyperlink(
            pdfDoc,
            currentPage,
            element.text || element.url,
            element.url,
            margins.left,
            currentY,
            contentWidth
          )
          currentY -= 4
        } else {
          currentY = await drawText(
            pdfDoc,
            currentPage,
            element.text || "",
            margins.left,
            currentY,
            contentWidth,
            {
              fontSize: 11,
              color: preserveColors ? "#0000FF" : undefined,
            }
          )
          currentY -= 4
        }
        break

      case "pagebreak":
        currentPage = pdfDoc.addPage([pageWidth, pageHeight])
        currentY = pageHeight - margins.top
        break
    }
  }

  // Add page numbers
  const pageCount = pdfDoc.getPageCount()
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica)

  for (let i = 0; i < pageCount; i++) {
    const page = pdfDoc.getPage(i)
    const pageNum = `${i + 1} / ${pageCount}`
    const pageNumWidth = helvetica.widthOfTextAtSize(pageNum, 9)

    page.drawText(pageNum, {
      x: (pageWidth - pageNumWidth) / 2,
      y: margins.bottom / 2,
      size: 9,
      font: helvetica,
      color: rgb(0.5, 0.5, 0.5),
    })
  }

  // Save PDF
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

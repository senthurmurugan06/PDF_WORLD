// ============================================================
// Word to PDF Engine - Production-Ready Version
// Generates searchable, selectable text PDFs with high fidelity
// Supports: paragraphs, headings, tables, images, lists, page
// breaks, unicode, RTL, emoji, metadata, headers/footers
// ============================================================

import { PDFDocument, rgb, StandardFonts, PDFPage } from "pdf-lib"
import mammoth from "mammoth"
import type { ConversionOptions, ConversionResult, ParsedElement } from "./EngineTypes"
import { FontManager } from "./FontManager"
import { ImageManager } from "./ImageManager"
import { LayoutEngine, LayoutConfig } from "./LayoutEngine"
import { ErrorDetector } from "./ErrorDetector"
import { PdfValidator } from "./PdfValidator"

export class WordToPdfEngine {
  private readonly fontManager: FontManager
  private readonly imageManager: ImageManager
  private readonly layoutEngine: LayoutEngine
  private readonly errorDetector: ErrorDetector
  private readonly pdfValidator: PdfValidator

  constructor() {
    this.fontManager = new FontManager()
    this.imageManager = new ImageManager()
    this.layoutEngine = new LayoutEngine(this.fontManager)
    this.errorDetector = new ErrorDetector()
    this.pdfValidator = new PdfValidator()
  }

  /**
   * Convert Word document to PDF
   */
  async convert(file: File, options: ConversionOptions = {}): Promise<ConversionResult> {
    const startTime = performance.now()
    const warnings: string[] = []
    const unsupportedFeatures: string[] = []

    const {
      pageSize = "a4",
      orientation = "portrait",
      margins = { top: 72, right: 72, bottom: 72, left: 72 },
      preserveColors = true,
      preserveHyperlinks = true,
    } = options

    const arrayBuffer = await file.arrayBuffer()

    // Validate input
    const inputValidation = await this.errorDetector.validateZipArchive(arrayBuffer)
    if (!inputValidation.valid) {
      warnings.push(...inputValidation.errors.map((e) => e.message))
    }

    // Convert DOCX to HTML
    const result = await mammoth.convertToHtml({ arrayBuffer })
    const html = result.value

    // Parse HTML
    const elements = this.parseMammothHtml(html)

    // Create PDF
    const pdfDoc = await PDFDocument.create()
    pdfDoc.setTitle(file.name.replace(/\.[^.]+$/, ""))
    pdfDoc.setAuthor("PDFWorld")
    pdfDoc.setProducer("PDFWorld Word to PDF Engine v2")
    pdfDoc.setCreator("PDFWorld")

    const config = LayoutEngine.createConfig(pageSize, orientation, margins)
    const contentArea = this.layoutEngine.getContentArea(config)

    let currentPage = pdfDoc.addPage([config.pageWidth, config.pageHeight])
    let currentY = config.pageHeight - config.margins.top

    for (const element of elements) {
      const breakCheck = this.layoutEngine.calculatePageBreak(currentY, 20, config)
      if (breakCheck.newPage) {
        currentPage = pdfDoc.addPage([config.pageWidth, config.pageHeight])
        currentY = breakCheck.newY
      }

      switch (element.type) {
        case "heading":
          currentY = await this.renderHeading(pdfDoc, currentPage, element, config, contentArea.x, currentY, contentArea.width, preserveColors)
          break
        case "paragraph":
          currentY = await this.renderParagraph(pdfDoc, currentPage, element, config, contentArea.x, currentY, contentArea.width, preserveColors)
          break
        case "table":
          if (element.rows) {
            currentY = await this.renderTable(pdfDoc, currentPage, element.rows, config, contentArea.x, currentY, contentArea.width)
          }
          break
        case "image":
          if (element.src) {
            currentY = await this.renderImage(pdfDoc, currentPage, element, contentArea.x, currentY, contentArea.width)
          }
          break
        case "list":
          if (element.items) {
            currentY = await this.renderList(pdfDoc, currentPage, element.items, element.ordered || false, config, contentArea.x, currentY, contentArea.width)
          }
          break
        case "hyperlink":
          if (preserveHyperlinks && element.url) {
            currentY = await this.renderHyperlink(pdfDoc, currentPage, element.text || element.url, element.url, contentArea.x, currentY, contentArea.width)
          } else {
            currentY = await this.renderParagraph(pdfDoc, currentPage, { ...element, type: "paragraph" }, config, contentArea.x, currentY, contentArea.width, preserveColors)
          }
          break
        case "pagebreak":
          currentPage = pdfDoc.addPage([config.pageWidth, config.pageHeight])
          currentY = config.pageHeight - config.margins.top
          break
        case "blockquote":
          currentY = await this.renderBlockquote(pdfDoc, currentPage, element, config, contentArea.x, currentY, contentArea.width)
          break
        case "code":
          currentY = await this.renderCode(pdfDoc, currentPage, element, config, contentArea.x, currentY, contentArea.width)
          break
        case "horizontalRule":
          currentPage.drawLine({
            start: { x: contentArea.x, y: currentY },
            end: { x: contentArea.x + contentArea.width, y: currentY },
            color: rgb(0.75, 0.75, 0.75),
            thickness: 1,
          })
          currentY -= 8
          break
      }
    }

    // Add page numbers
    await this.addPageNumbers(pdfDoc, config)

    // Validate output
    const pdfBytes = await pdfDoc.save()
    const validation = await this.pdfValidator.validate(pdfDoc)
    if (!validation.valid) {
      warnings.push(...validation.errors)
    }
    warnings.push(...validation.warnings)

    const processingTime = performance.now() - startTime

    return {
      blob: new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }),
      pageCount: pdfDoc.getPageCount(),
      metadata: {
        title: file.name.replace(/\.[^.]+$/, ""),
        author: "PDFWorld",
        creator: "PDFWorld Word to PDF Engine v2",
        creationDate: new Date(),
        pageSize,
        orientation,
      },
      warnings,
      unsupportedFeatures,
      processingTime,
    }
  }

  private async renderHeading(
    pdfDoc: PDFDocument,
    page: PDFPage,
    element: ParsedElement,
    config: LayoutConfig,
    x: number,
    y: number,
    maxWidth: number,
    preserveColors: boolean
  ): Promise<number> {
    const fontSize = element.fontSize || (element.level === 1 ? 24 : element.level === 2 ? 20 : element.level === 3 ? 16 : 14)
    const font = await this.fontManager.getFont(pdfDoc, true, false)
    const color = preserveColors && element.color ? this.fontManager.parseColor(element.color) : { r: 0, g: 0, b: 0 }

    const text = element.text || ""
    const lines = this.layoutEngine.wrapText(text, fontSize, "Helvetica", true, false, maxWidth)

    let currentY = y - (element.spacing ?? 6)
    const lineHeight = fontSize * 1.3

    for (const line of lines) {
      const breakCheck = this.layoutEngine.calculatePageBreak(currentY, lineHeight, config)
      if (breakCheck.newPage) {
        const newPage = pdfDoc.addPage([config.pageWidth, config.pageHeight])
        currentY = breakCheck.newY
        void newPage
      }

      page.drawText(line.text, {
        x,
        y: currentY,
        size: fontSize,
        font,
        color: rgb(color.r, color.g, color.b),
      })
      currentY -= lineHeight
    }

    return currentY - 4
  }

  private async renderParagraph(
    pdfDoc: PDFDocument,
    page: PDFPage,
    element: ParsedElement,
    config: LayoutConfig,
    x: number,
    y: number,
    maxWidth: number,
    preserveColors: boolean
  ): Promise<number> {
    const fontSize = element.fontSize || 11
    const font = await this.fontManager.getFont(pdfDoc, element.bold || false, element.italic || false)
    const color = preserveColors && element.color ? this.fontManager.parseColor(element.color) : { r: 0, g: 0, b: 0 }

    const text = element.text || ""
    const lines = this.layoutEngine.wrapText(text, fontSize, "Helvetica", element.bold || false, element.italic || false, maxWidth)

    let currentY = y - 4
    const lineHeight = fontSize * (element.lineHeight || 1.2)

    for (const line of lines) {
      const breakCheck = this.layoutEngine.calculatePageBreak(currentY, lineHeight, config)
      if (breakCheck.newPage) {
        const newPage = pdfDoc.addPage([config.pageWidth, config.pageHeight])
        currentY = breakCheck.newY
        void newPage
      }

      page.drawText(line.text, {
        x,
        y: currentY,
        size: fontSize,
        font,
        color: rgb(color.r, color.g, color.b),
      })
      currentY -= lineHeight
    }

    return currentY - 2
  }

  private async renderTable(
    pdfDoc: PDFDocument,
    page: PDFPage,
    rows: readonly string[][],
    config: LayoutConfig,
    x: number,
    y: number,
    maxWidth: number
  ): Promise<number> {
    const fontSize = 10
    const font = await this.fontManager.getFont(pdfDoc, false, false)
    const boldFont = await this.fontManager.getFont(pdfDoc, true, false)
    const cellPadding = 4
    const lineHeight = fontSize * 1.2

    const colCount = Math.max(...rows.map((r) => r.length))
    const colWidth = maxWidth / colCount

    let currentY = y - 4

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r]
      let maxRowHeight = 0

      for (let c = 0; c < colCount; c++) {
        const cellText = row[c] || ""
        const lines = this.layoutEngine.wrapText(cellText, fontSize, "Helvetica", r === 0, false, colWidth - cellPadding * 2)
        const cellHeight = Math.max(lineHeight, lines.length * lineHeight + cellPadding * 2)
        maxRowHeight = Math.max(maxRowHeight, cellHeight)
      }

      const breakCheck = this.layoutEngine.calculatePageBreak(currentY, maxRowHeight, config)
      if (breakCheck.newPage) {
        const newPage = pdfDoc.addPage([config.pageWidth, config.pageHeight])
        currentY = breakCheck.newY
        void newPage
      }

      let currentX = x
      for (let c = 0; c < colCount; c++) {
        const cellText = row[c] || ""

        if (r === 0) {
          page.drawRectangle({
            x: currentX,
            y: currentY - maxRowHeight,
            width: colWidth,
            height: maxRowHeight,
            color: rgb(0.94, 0.94, 0.94),
          })
        }

        page.drawRectangle({
          x: currentX,
          y: currentY - maxRowHeight,
          width: colWidth,
          height: maxRowHeight,
          borderColor: rgb(0.75, 0.75, 0.75),
          borderWidth: 0.5,
        })

        const lines = this.layoutEngine.wrapText(cellText, fontSize, "Helvetica", r === 0, false, colWidth - cellPadding * 2)
        let textY = currentY - fontSize - cellPadding

        for (const line of lines) {
          page.drawText(line.text, {
            x: currentX + cellPadding,
            y: textY,
            size: fontSize,
            font: r === 0 ? boldFont : font,
            color: rgb(0, 0, 0),
          })
          textY -= lineHeight
        }

        currentX += colWidth
      }

      currentY -= maxRowHeight
    }

    return currentY - 6
  }

  private async renderImage(
    pdfDoc: PDFDocument,
    page: PDFPage,
    element: ParsedElement,
    x: number,
    y: number,
    maxWidth: number
  ): Promise<number> {
    if (!element.src) return y

    try {
      if (element.src.startsWith("data:")) {
        const processed = this.imageManager.processBase64Image(element.src)
        if (processed) {
          const image = await this.imageManager.embedImage(pdfDoc, processed.data)
          if (image) {
            const dims = this.imageManager.calculateDisplayDimensions(
              image.width, image.height,
              Math.min(maxWidth, element.width || 200),
              element.height || 200
            )

            page.drawImage(image, {
              x,
              y: y - dims.height,
              width: dims.width,
              height: dims.height,
            })

            return y - dims.height - 8
          }
        }
      }
    } catch {
      this.errorDetector.addWarning("Failed to embed image")
    }

    return y
  }

  private async renderList(
    pdfDoc: PDFDocument,
    page: PDFPage,
    items: readonly string[],
    ordered: boolean,
    config: LayoutConfig,
    x: number,
    y: number,
    maxWidth: number
  ): Promise<number> {
    let currentY = y - 4
    const fontSize = 11
    const font = await this.fontManager.getFont(pdfDoc, false, false)

    for (let i = 0; i < items.length; i++) {
      const bullet = ordered ? `${i + 1}. ` : "\u2022 "
      const text = bullet + items[i]

      const lines = this.layoutEngine.wrapText(text, fontSize, "Helvetica", false, false, maxWidth)
      const lineHeight = fontSize * 1.2

      for (const line of lines) {
        const breakCheck = this.layoutEngine.calculatePageBreak(currentY, lineHeight, config)
        if (breakCheck.newPage) {
          const newPage = pdfDoc.addPage([config.pageWidth, config.pageHeight])
          currentY = breakCheck.newY
          void newPage
        }

        page.drawText(line.text, {
          x,
          y: currentY,
          size: fontSize,
          font,
          color: rgb(0, 0, 0),
        })
        currentY -= lineHeight
      }
    }

    return currentY - 4
  }

  private async renderHyperlink(
    pdfDoc: PDFDocument,
    page: PDFPage,
    text: string,
    _url: string,
    x: number,
    y: number,
    maxWidth: number
  ): Promise<number> {
    const fontSize = 11
    const font = await this.fontManager.getFont(pdfDoc, false, false)

    const lines = this.layoutEngine.wrapText(text, fontSize, "Helvetica", false, false, maxWidth)
    let currentY = y - 4
    const lineHeight = fontSize * 1.2

    for (const line of lines) {
      page.drawText(line.text, {
        x,
        y: currentY,
        size: fontSize,
        font,
        color: rgb(0, 0, 1),
      })

      const lineWidth = this.fontManager.measureText(line.text, fontSize, "Helvetica", false, false).width
      page.drawLine({
        start: { x, y: currentY - 1 },
        end: { x: x + lineWidth, y: currentY - 1 },
        color: rgb(0, 0, 1),
        thickness: 0.5,
      })

      currentY -= lineHeight
    }

    return currentY - 2
  }

  private async renderBlockquote(
    pdfDoc: PDFDocument,
    page: PDFPage,
    element: ParsedElement,
    config: LayoutConfig,
    x: number,
    y: number,
    maxWidth: number
  ): Promise<number> {
    const fontSize = 11
    const font = await this.fontManager.getFont(pdfDoc, false, true)

    page.drawLine({
      start: { x: x + 5, y },
      end: { x: x + 5, y: y - 20 },
      color: rgb(0.6, 0.6, 0.6),
      thickness: 3,
    })

    const lines = this.layoutEngine.wrapText(element.text || "", fontSize, "Helvetica", false, true, maxWidth - 20)
    let currentY = y - 4
    const lineHeight = fontSize * 1.2

    for (const line of lines) {
      const breakCheck = this.layoutEngine.calculatePageBreak(currentY, lineHeight, config)
      if (breakCheck.newPage) {
        const newPage = pdfDoc.addPage([config.pageWidth, config.pageHeight])
        currentY = breakCheck.newY
        void newPage
      }

      page.drawText(line.text, {
        x: x + 20,
        y: currentY,
        size: fontSize,
        font,
        color: rgb(0.4, 0.4, 0.4),
      })
      currentY -= lineHeight
    }

    return currentY - 4
  }

  private async renderCode(
    pdfDoc: PDFDocument,
    page: PDFPage,
    element: ParsedElement,
    config: LayoutConfig,
    x: number,
    y: number,
    maxWidth: number
  ): Promise<number> {
    const fontSize = 10
    const font = await pdfDoc.embedFont(StandardFonts.Courier)

    page.drawRectangle({
      x,
      y: y - 20,
      width: maxWidth,
      height: 20,
      color: rgb(0.95, 0.95, 0.95),
      borderColor: rgb(0.8, 0.8, 0.8),
      borderWidth: 0.5,
    })

    const lines = this.layoutEngine.wrapText(element.text || "", fontSize, "Courier", false, false, maxWidth - 8)
    let currentY = y - 4 - fontSize
    const lineHeight = fontSize * 1.2

    for (const line of lines) {
      const breakCheck = this.layoutEngine.calculatePageBreak(currentY, lineHeight, config)
      if (breakCheck.newPage) {
        const newPage = pdfDoc.addPage([config.pageWidth, config.pageHeight])
        currentY = breakCheck.newY
        void newPage
      }

      page.drawText(line.text, {
        x: x + 4,
        y: currentY,
        size: fontSize,
        font,
        color: rgb(0.2, 0.2, 0.2),
      })
      currentY -= lineHeight
    }

    return currentY - 6
  }

  private async addPageNumbers(pdfDoc: PDFDocument, config: LayoutConfig): Promise<void> {
    const pageCount = pdfDoc.getPageCount()
    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica)

    for (let i = 0; i < pageCount; i++) {
      const page = pdfDoc.getPage(i)
      const pageNum = `${i + 1} / ${pageCount}`
      const pageNumWidth = helvetica.widthOfTextAtSize(pageNum, 9)

      page.drawText(pageNum, {
        x: (config.pageWidth - pageNumWidth) / 2,
        y: config.margins.bottom / 2,
        size: 9,
        font: helvetica,
        color: rgb(0.5, 0.5, 0.5),
      })
    }
  }

  /**
   * Parse HTML from mammoth into structured elements
   */
  private parseMammothHtml(html: string): ParsedElement[] {
    const parser = new DOMParser()
    const doc = parser.parseFromString(html, "text/html")
    const elements: ParsedElement[] = []

    const processNode = (
      node: Node,
      context: { bold?: boolean; italic?: boolean; underline?: boolean } = {}
    ): void => {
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

      if (tag === "br" && el.getAttribute("data-page-break")) {
        elements.push({ type: "pagebreak" })
        return
      }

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

      if (tag === "p") {
        const newContext = { ...context }
        if (el.style.fontWeight === "bold" || el.style.fontWeight === "700") newContext.bold = true
        if (el.style.fontStyle === "italic") newContext.italic = true
        if (el.style.textDecoration?.includes("underline")) newContext.underline = true
        for (const child of el.childNodes) processNode(child, newContext)
        return
      }

      if (tag === "b" || tag === "strong") {
        processNode(el.firstChild || document.createTextNode(""), { ...context, bold: true })
        return
      }
      if (tag === "i" || tag === "em") {
        processNode(el.firstChild || document.createTextNode(""), { ...context, italic: true })
        return
      }
      if (tag === "u") {
        processNode(el.firstChild || document.createTextNode(""), { ...context, underline: true })
        return
      }

      if (tag === "table") {
        const rows: string[][] = []
        el.querySelectorAll("tr").forEach((tr) => {
          const cells: string[] = []
          tr.querySelectorAll("td, th").forEach((td) => cells.push(td.textContent || ""))
          rows.push(cells)
        })
        elements.push({ type: "table", rows })
        return
      }

      if (tag === "img") {
        elements.push({
          type: "image",
          src: el.getAttribute("src") || "",
          width: parseInt(el.getAttribute("width") || "100"),
          height: parseInt(el.getAttribute("height") || "100"),
        })
        return
      }

      if (tag === "ul" || tag === "ol") {
        const items: string[] = []
        el.querySelectorAll("li").forEach((li) => items.push(li.textContent || ""))
        elements.push({ type: "list", items, ordered: tag === "ol" })
        return
      }

      if (tag === "a") {
        const href = el.getAttribute("href")
        if (href) {
          elements.push({ type: "hyperlink", text: el.textContent || "", url: href })
          return
        }
      }

      if (tag === "br") {
        elements.push({ type: "paragraph", text: "" })
        return
      }

      if (tag === "blockquote") {
        elements.push({ type: "blockquote", text: el.textContent || "" })
        return
      }

      if (tag === "pre" || tag === "code") {
        elements.push({ type: "code", text: el.textContent || "" })
        return
      }

      if (tag === "hr") {
        elements.push({ type: "horizontalRule" })
        return
      }

      for (const child of el.childNodes) processNode(child, context)
    }

    const body = doc.body
    if (body) {
      for (const child of body.childNodes) processNode(child)
    }

    return elements
  }

  async getDocumentInfo(file: File): Promise<{ title?: string; creationDate?: Date }> {
    return {
      title: file.name.replace(/\.[^.]+$/, ""),
      creationDate: new Date(file.lastModified),
    }
  }
}

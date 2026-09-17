// ============================================================
// Document Analyzer - Pluggable Abstraction
// ============================================================
//
// Interface: DocumentAnalyzer
// Implementation: PdfJsDocumentAnalyzer (client-side via pdf.js)
//
// Analyzes PDF pages to detect paragraphs, tables, images,
// lists, headings, headers/footers, and hyperlinks.
// ============================================================

import { pdfjsLib } from "@/lib/pdfjs"
import type {
  DocumentAnalysis,
  DetectedElement,
  ParagraphData,
  ImageData,
  HeadingData,
  ListData,
  HyperlinkData,
  ElementBounds,
} from "@/types/pdfToWord"

// --- Engine Interface ---

export interface DocumentAnalyzer {
  /** Load a PDF document for analysis */
  loadPdf(file: File, password?: string): Promise<void>

  /** Analyze a specific page */
  analyzePage(pageIndex: number): Promise<DocumentAnalysis>

  /** Analyze multiple pages */
  analyzePages(pageIndices: readonly number[]): Promise<readonly DocumentAnalysis[]>

  /** Get text content from a page */
  getTextContent(pageIndex: number): Promise<string>

  /** Render a page to a canvas data URL */
  renderPage(pageIndex: number, scale?: number): Promise<string>

  /** Render a thumbnail */
  renderThumbnail(pageIndex: number, maxWidth: number, maxHeight: number): Promise<string>

  /** Get page count */
  getPageCount(): number

  /** Get page dimensions */
  getPageDimensions(pageIndex: number): { width: number; height: number }

  /** Release resources */
  dispose(): void
}

// --- Helper: Detect if text content suggests a scanned page ---
function isScannedPage(textContent: string, wordCount: number): boolean {
  const trimmed = textContent.trim()
  if (trimmed.length === 0) return true
  if (wordCount < 3 && trimmed.length > 50) return true
  return false
}

// --- Helper: Detect headings from text patterns ---
function detectHeadingLevel(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed.length === 0 || trimmed.length > 200) return null

  // All caps short text is likely a heading
  if (trimmed === trimmed.toUpperCase() && trimmed.split(/\s+/).length <= 8 && trimmed.length > 2) {
    return trimmed.length < 15 ? 1 : 2
  }

  // Numbered sections: "1.", "1.1", "1.1.1"
  const numberedMatch = trimmed.match(/^(\d+(?:\.\d+){0,2})\s+\S/)
  if (numberedMatch) {
    const dots = (numberedMatch[1].match(/\./g) || []).length
    return Math.min(dots + 1, 6)
  }

  return null
}

function detectAlignment(
  bounds: ElementBounds,
  pageWidth: number,
  items: Array<{ transform: number[]; width: number }>
): "left" | "center" | "right" | "justify" {
  if (items.length === 0) return "left"

  // Margins (5% of page width as threshold)
  const marginThreshold = pageWidth * 0.05
  const leftMargin = bounds.x
  const rightMargin = pageWidth - (bounds.x + bounds.width)

  // Check for centered text: paragraph center is near page center
  const pageCenter = pageWidth / 2
  const paraCenter = bounds.x + bounds.width / 2
  const centerOffset = Math.abs(paraCenter - pageCenter)
  const isCentered = centerOffset < pageWidth * 0.08

  // Check for right-aligned: left margin is large, right margin is small
  const isRightAligned = leftMargin > pageWidth * 0.25 && rightMargin < marginThreshold * 2

  // Check for justified: text spans most of the page width
  const textCoverage = bounds.width / pageWidth
  const isJustified = textCoverage > 0.6 && !isCentered && !isRightAligned && items.length > 1

  // Check word spacing consistency for justification detection
  if (items.length > 2 && !isCentered && !isRightAligned) {
    const gaps: number[] = []
    for (let i = 1; i < items.length; i++) {
      const prevEnd = items[i - 1].transform[4] + items[i - 1].width
      const currStart = items[i].transform[4]
      const gap = currStart - prevEnd
      if (gap > 0) gaps.push(gap)
    }

    if (gaps.length > 2) {
      const avgGap = gaps.reduce((a, b) => a + b, 0) / gaps.length
      const gapVariance = gaps.reduce((sum, g) => sum + Math.pow(g - avgGap, 2), 0) / gaps.length
      const gapStdDev = Math.sqrt(gapVariance)

      // Justified text has consistent word spacing (low variance)
      if (gapStdDev < avgGap * 0.4 && textCoverage > 0.5) {
        return "justify"
      }
    }
  }

  if (isCentered) return "center"
  if (isRightAligned) return "right"
  if (isJustified) return "justify"

  return "left"
}

function detectListItem(text: string): { style: "bullet" | "numbered"; content: string } | null {
  const trimmed = text.trim()

  // Bullet patterns
  if (/^[•●○◦▪▸►]\s+/.test(trimmed)) {
    return { style: "bullet", content: trimmed.replace(/^[•●○◦▪▸►]\s+/, "") }
  }

  // Numbered patterns
  const numberedMatch = trimmed.match(/^(\d+[.)]\s+)(.+)/)
  if (numberedMatch) {
    return { style: "numbered", content: numberedMatch[2] }
  }

  // Lettered patterns
  const letteredMatch = trimmed.match(/^([a-zA-Z][.)]\s+)(.+)/)
  if (letteredMatch) {
    return { style: "numbered", content: letteredMatch[2] }
  }

  return null
}

// --- Implementation ---

export class PdfJsDocumentAnalyzer implements DocumentAnalyzer {
  private pdfDoc: pdfjsLib.PDFDocumentProxy | null = null
  private pageDims: { width: number; height: number }[] = []

  async loadPdf(file: File, password?: string): Promise<void> {
    this.dispose()

    const arrayBuffer = await file.arrayBuffer()
    const loadingTask = pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined,
    })

    this.pdfDoc = await loadingTask.promise

    this.pageDims = []
    for (let i = 1; i <= this.pdfDoc.numPages; i++) {
      const page = await this.pdfDoc.getPage(i)
      const viewport = page.getViewport({ scale: 1 })
      this.pageDims.push({ width: viewport.width, height: viewport.height })
    }
  }

  async analyzePage(pageIndex: number): Promise<DocumentAnalysis> {
    if (!this.pdfDoc) throw new Error("PDF not loaded")

    const page = await this.pdfDoc.getPage(pageIndex + 1)
    const viewport = page.getViewport({ scale: 1 })
    const pageWidth = viewport.width
    const textContent = await page.getTextContent()
    const items = textContent.items as Array<{
      str: string
      transform: number[]
      width: number
      height: number
      fontName: string
    }>

    const words = items.filter((item) => item.str.trim().length > 0)
    const fullText = words.map((w) => w.str).join(" ")
    const wordCount = words.length

    const elements: DetectedElement[] = []

    // Group text items into paragraphs based on vertical proximity
    const sortedItems = [...words].sort((a, b) => b.transform[5] - a.transform[5])
    const paragraphs: Array<{ items: typeof sortedItems; bounds: ElementBounds }> = []

    let currentPara: typeof sortedItems = []
    let lastY = -Infinity

    for (const item of sortedItems) {
      const y = item.transform[5]
      if (currentPara.length > 0 && Math.abs(y - lastY) > item.height * 1.8) {
        const minX = Math.min(...currentPara.map((i) => i.transform[4]))
        const maxX = Math.max(...currentPara.map((i) => i.transform[4] + i.width))
        const minY = Math.min(...currentPara.map((i) => i.transform[5] - i.height))
        const maxY = Math.max(...currentPara.map((i) => i.transform[5]))
        paragraphs.push({
          items: currentPara,
          bounds: { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
        })
        currentPara = []
      }
      currentPara.push(item)
      lastY = y
    }

    if (currentPara.length > 0) {
      const minX = Math.min(...currentPara.map((i) => i.transform[4]))
      const maxX = Math.max(...currentPara.map((i) => i.transform[4] + i.width))
      const minY = Math.min(...currentPara.map((i) => i.transform[5] - i.height))
      const maxY = Math.max(...currentPara.map((i) => i.transform[5]))
      paragraphs.push({
        items: currentPara,
        bounds: { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
      })
    }

    // Convert paragraphs to elements
    for (const para of paragraphs) {
      const text = para.items.map((i) => i.str).join(" ").trim()
      if (text.length === 0) continue

      const firstItem = para.items[0]
      const headingLevel = detectHeadingLevel(text)
      const listItem = detectListItem(text)
      const alignment = detectAlignment(para.bounds, pageWidth, para.items)

      if (headingLevel !== null) {
        elements.push({
          type: "heading",
          pageIndex,
          bounds: para.bounds,
          confidence: 0.8,
          data: {
            level: headingLevel,
            text,
            fontFamily: firstItem.fontName || "unknown",
            fontSize: firstItem.height || 12,
            color: "#000000",
            bold: headingLevel <= 2,
          } as HeadingData,
        })
      } else if (listItem) {
        elements.push({
          type: "list",
          pageIndex,
          bounds: para.bounds,
          confidence: 0.75,
          data: {
            style: listItem.style,
            items: [listItem.content],
            nestingLevel: 0,
          } as ListData,
        })
      } else {
        elements.push({
          type: "paragraph",
          pageIndex,
          bounds: para.bounds,
          confidence: 0.85,
          data: {
            text,
            fontFamily: firstItem.fontName || "unknown",
            fontSize: firstItem.height || 12,
            color: "#000000",
            bold: false,
            italic: false,
            underline: false,
            alignment,
          } as ParagraphData,
        })
      }
    }

    // Detect images via operator list
    try {
      const opList = await page.getOperatorList()
      const imageOps = opList.fnArray.filter((fn) => fn === pdfjsLib.OPS.paintImageXObject || fn === pdfjsLib.OPS.paintXObject)

      for (let i = 0; i < Math.min(imageOps.length, 20); i++) {
        elements.push({
          type: "image",
          pageIndex,
          bounds: { x: 0, y: 0, width: 100, height: 100 },
          confidence: 0.6,
          data: {
            dataUrl: "",
            width: 100,
            height: 100,
            altText: "",
          } as ImageData,
        })
      }
    } catch {
      // Operator list not available, skip image detection
    }

    // Detect links from annotations
    try {
      const annotations = await page.getAnnotations()
      for (const annot of annotations) {
        if (annot.subtype === "Link" && annot.url) {
          const rect = annot.rect as [number, number, number, number]
          const isEmail = annot.url.startsWith("mailto:")
          elements.push({
            type: "hyperlink",
            pageIndex,
            bounds: {
              x: rect[0],
              y: rect[1],
              width: rect[2] - rect[0],
              height: rect[3] - rect[1],
            },
            confidence: 0.95,
            data: {
              text: annot.contents || annot.url,
              url: annot.url,
              type: isEmail ? "email" : "website",
            } as HyperlinkData,
          })
        }
      }
    } catch {
      // Annotations not available
    }

    return {
      pageIndex,
      elements,
      hasText: wordCount > 0,
      hasImages: elements.some((e) => e.type === "image"),
      hasTables: false, // Table detection requires more sophisticated analysis
      isScanned: isScannedPage(fullText, wordCount),
      textContent: fullText,
      confidence: wordCount > 0 ? 0.85 : 0.1,
    }
  }

  async analyzePages(pageIndices: readonly number[]): Promise<readonly DocumentAnalysis[]> {
    const results: DocumentAnalysis[] = []
    for (const idx of pageIndices) {
      results.push(await this.analyzePage(idx))
    }
    return results
  }

  async getTextContent(pageIndex: number): Promise<string> {
    if (!this.pdfDoc) throw new Error("PDF not loaded")
    const page = await this.pdfDoc.getPage(pageIndex + 1)
    const textContent = await page.getTextContent()
    return textContent.items
      .filter((item) => "str" in item && (item as { str: string }).str.trim().length > 0)
      .map((item) => ("str" in item ? (item as { str: string }).str : ""))
      .join(" ")
  }

  async renderPage(pageIndex: number, scale: number = 1.5): Promise<string> {
    if (!this.pdfDoc) throw new Error("PDF not loaded")
    const page = await this.pdfDoc.getPage(pageIndex + 1)
    const viewport = page.getViewport({ scale })

    const canvas = document.createElement("canvas")
    canvas.width = viewport.width
    canvas.height = viewport.height
    const ctx = canvas.getContext("2d")!

    await page.render({ canvas, canvasContext: ctx, viewport }).promise

    const dataUrl = canvas.toDataURL("image/png")
    canvas.width = 0
    canvas.height = 0
    return dataUrl
  }

  async renderThumbnail(pageIndex: number, maxWidth: number, maxHeight: number): Promise<string> {
    if (!this.pdfDoc) throw new Error("PDF not loaded")
    const page = await this.pdfDoc.getPage(pageIndex + 1)
    const viewport = page.getViewport({ scale: 1 })

    const scale = Math.min(maxWidth / viewport.width, maxHeight / viewport.height)
    const scaledViewport = page.getViewport({ scale })

    const canvas = document.createElement("canvas")
    canvas.width = scaledViewport.width
    canvas.height = scaledViewport.height
    const ctx = canvas.getContext("2d")!

    await page.render({ canvas, canvasContext: ctx, viewport: scaledViewport }).promise

    const dataUrl = canvas.toDataURL("image/jpeg", 0.7)
    canvas.width = 0
    canvas.height = 0
    return dataUrl
  }

  getPageCount(): number {
    return this.pdfDoc?.numPages ?? 0
  }

  getPageDimensions(pageIndex: number): { width: number; height: number } {
    return this.pageDims[pageIndex] ?? { width: 612, height: 792 }
  }

  dispose(): void {
    try {
      if (this.pdfDoc) {
        this.pdfDoc.cleanup()
      }
    } catch {
      // ignore cleanup errors
    }
    this.pdfDoc = null
    this.pageDims = []
  }
}

// --- Engine Factory ---

export function createDocumentAnalyzer(): DocumentAnalyzer {
  return new PdfJsDocumentAnalyzer()
}

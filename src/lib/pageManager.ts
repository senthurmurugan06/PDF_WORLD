// ============================================================
// Page Manager - Pluggable Abstraction
// ============================================================
//
// Interface: PageManager
// Implementation: PdfJsPageManager (client-side via pdf.js)
//
// Future replacements: Custom page detection, ML-based analysis, etc.
// ============================================================

import type {
  PageInfo,
  Bookmark,
} from "@/types/splitPdf"
import { pdfjsLib } from "@/lib/pdfjs"

// --- Engine Interface ---

export interface PageManager {
  /** Load PDF and get page information */
  loadPdf(file: File, password?: string): Promise<{
    pageCount: number
    pages: readonly PageInfo[]
    bookmarks: readonly Bookmark[]
  }>

  /** Render page thumbnail */
  renderThumbnail(
    file: File,
    pageIndex: number,
    maxWidth: number,
    maxHeight: number,
    password?: string
  ): Promise<string>

  /** Detect blank pages */
  detectBlankPages(
    file: File,
    pageIndices: readonly number[],
    threshold?: number,
    password?: string
  ): Promise<readonly number[]>

  /** Get page dimensions */
  getPageDimensions(
    file: File,
    pageIndex: number,
    password?: string
  ): Promise<{ width: number; height: number }>

  /** Release resources */
  dispose(): void
}

// --- Helper: Check if page is blank ---
function isPageBlank(textContent: string, threshold: number = 10): boolean {
  const trimmed = textContent.trim()
  return trimmed.length < threshold
}

// --- Client Implementation ---

export class PdfJsPageManager implements PageManager {
  async loadPdf(
    file: File,
    password?: string
  ): Promise<{
    pageCount: number
    pages: readonly PageInfo[]
    bookmarks: readonly Bookmark[]
  }> {
    const arrayBuffer = await file.arrayBuffer()
    const doc = await pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined,
    }).promise

    const pageCount = doc.numPages
    const pages: PageInfo[] = []
    const bookmarks: Bookmark[] = []

    // Get page dimensions
    for (let i = 1; i <= pageCount; i++) {
      const page = await doc.getPage(i)
      const viewport = page.getViewport({ scale: 1 })
      pages.push({
        index: i - 1,
        width: viewport.width,
        height: viewport.height,
        thumbnail: null,
        rotation: 0,
        isSelected: false,
        groupId: null,
      })
    }

    // Get bookmarks (simplified)
    try {
      const dest = await doc.getDestination("首页").catch(() => null)
      if (dest) {
        // Bookmarks would be extracted from the PDF outline
        // Simplified for now
      }
    } catch {
      // No bookmarks
    }

    // Clean up
    try {
      doc.cleanup()
    } catch { /* ignore */ }

    return { pageCount, pages, bookmarks }
  }

  async renderThumbnail(
    file: File,
    pageIndex: number,
    maxWidth: number,
    maxHeight: number,
    password?: string
  ): Promise<string> {
    const arrayBuffer = await file.arrayBuffer()
    const doc = await pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined,
    }).promise

    const page = await doc.getPage(pageIndex + 1)
    const viewport = page.getViewport({ scale: 1 })

    // Calculate scale to fit within max dimensions
    const scale = Math.min(maxWidth / viewport.width, maxHeight / viewport.height)
    const scaledViewport = page.getViewport({ scale })

    const canvas = document.createElement("canvas")
    canvas.width = scaledViewport.width
    canvas.height = scaledViewport.height
    const ctx = canvas.getContext("2d")

    if (!ctx) {
      try {
        doc.cleanup()
      } catch { /* ignore */ }
      throw new Error("Could not get canvas context")
    }

    await page.render({ canvas, canvasContext: ctx, viewport: scaledViewport }).promise

    const dataUrl = canvas.toDataURL("image/jpeg", 0.8)

    // Cleanup
    canvas.width = 0
    canvas.height = 0
    try {
      doc.cleanup()
    } catch { /* ignore */ }

    return dataUrl
  }

  async detectBlankPages(
    file: File,
    pageIndices: readonly number[],
    threshold: number = 10,
    password?: string
  ): Promise<readonly number[]> {
    const arrayBuffer = await file.arrayBuffer()
    const doc = await pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined,
    }).promise

    const blankPages: number[] = []

    for (const pageIndex of pageIndices) {
      try {
        const page = await doc.getPage(pageIndex + 1)
        const textContent = await page.getTextContent()
        const text = textContent.items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ")

        if (isPageBlank(text, threshold)) {
          blankPages.push(pageIndex)
        }
      } catch {
        // Skip pages that can't be analyzed
      }
    }

    try {
      doc.cleanup()
    } catch { /* ignore */ }

    return blankPages
  }

  async getPageDimensions(
    file: File,
    pageIndex: number,
    password?: string
  ): Promise<{ width: number; height: number }> {
    const arrayBuffer = await file.arrayBuffer()
    const doc = await pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined,
    }).promise

    const page = await doc.getPage(pageIndex + 1)
    const viewport = page.getViewport({ scale: 1 })

    const dimensions = { width: viewport.width, height: viewport.height }

    try {
      doc.cleanup()
    } catch { /* ignore */ }

    return dimensions
  }

  dispose(): void {
    // Nothing to clean up
  }
}

// --- Engine Factory ---

export function createPageManager(): PageManager {
  return new PdfJsPageManager()
}

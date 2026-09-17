// ============================================================
// Organize PDF - Page Manager
// ============================================================
//
// Interface: OrganizePageManager
// Implementation: ClientOrganizePageManager (pdf.js)
//
// Handles PDF loading, page rendering, metadata extraction.
// ============================================================

import type {
  OrganizeDocumentMetadata,
  OrganizeBookmark,
  OrganizeEngineDocumentData,
} from "@/types/organizePdf"

// --- Interface ---

export interface OrganizePageManager {
  /** Load a PDF and return document data */
  loadPdf(file: File, password?: string): Promise<OrganizeEngineDocumentData>

  /** Render page thumbnails */
  renderThumbnails(
    file: File,
    pageIndices: readonly number[],
    maxWidth: number,
    maxHeight: number,
    password?: string
  ): Promise<readonly string[]>

  /** Render a single page preview */
  renderPagePreview(
    file: File,
    pageIndex: number,
    width: number,
    height: number,
    password?: string
  ): Promise<string>

  /** Detect blank pages */
  detectBlankPages(
    file: File,
    pageIndices: readonly number[],
    threshold: number,
    password?: string
  ): Promise<readonly number[]>

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientOrganizePageManager implements OrganizePageManager {
  private _disposed = false

  async loadPdf(file: File, password?: string): Promise<OrganizeEngineDocumentData> {
    const { pdfjsLib } = await import("@/lib/pdfjs")
    const arrayBuffer = await file.arrayBuffer()
    const loadingTask = pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined,
    })
    const pdf = await loadingTask.promise

    const pageWidths: number[] = []
    const pageHeights: number[] = []

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const viewport = page.getViewport({ scale: 1 })
      pageWidths.push(viewport.width)
      pageHeights.push(viewport.height)
    }

    let metadata: OrganizeDocumentMetadata = {
      title: null,
      author: null,
      subject: null,
      keywords: [],
      creationDate: null,
      modificationDate: null,
    }

    try {
      const meta = await pdf.getMetadata()
      const info = meta.info as Record<string, unknown>
      metadata = {
        title: (info.Title as string) || null,
        author: (info.Author as string) || null,
        subject: (info.Subject as string) || null,
        keywords: Array.isArray(info.Keywords)
          ? info.Keywords
          : typeof info.Keywords === "string"
          ? info.Keywords.split(",").map((k: string) => k.trim())
          : [],
        creationDate: info.CreationDate ? new Date(info.CreationDate as string) : null,
        modificationDate: info.ModDate ? new Date(info.ModDate as string) : null,
      }
    } catch {
      // Metadata not available
    }

    let bookmarks: OrganizeBookmark[] = []
    try {
      const outline = await pdf.getOutline()
      if (outline) {
        for (const item of outline) {
          try {
            let pageIndex = 0
            if (item.dest) {
              const dest = typeof item.dest === "string"
                ? await pdf.getDestination(item.dest)
                : item.dest
              if (dest && dest[0]) {
                pageIndex = await pdf.getPageIndex(dest[0] as never)
              }
            }
            bookmarks.push({
              title: item.title || "",
              pageIndex,
              level: (item as any).level || 0,
            })
          } catch {
            // Skip unresolvable bookmark
          }
        }
      }
    } catch {
      // Bookmarks not available
    }

    return {
      pageCount: pdf.numPages,
      pageWidths,
      pageHeights,
      metadata,
      password: password || null,
      bookmarks,
    }
  }

  async renderThumbnails(
    file: File,
    pageIndices: readonly number[],
    maxWidth: number,
    maxHeight: number,
    password?: string
  ): Promise<readonly string[]> {
    const { pdfjsLib } = await import("@/lib/pdfjs")
    const arrayBuffer = await file.arrayBuffer()
    const loadingTask = pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined,
    })
    const pdf = await loadingTask.promise
    const thumbnails: string[] = []

    for (const pageIndex of pageIndices) {
      if (this._disposed) break
      try {
        const page = await pdf.getPage(pageIndex + 1)
        const viewport = page.getViewport({ scale: 1 })
        const scale = Math.min(maxWidth / viewport.width, maxHeight / viewport.height)
        const scaledViewport = page.getViewport({ scale })

        const canvas = document.createElement("canvas")
        canvas.width = scaledViewport.width
        canvas.height = scaledViewport.height
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          thumbnails.push("")
          continue
        }

        await page.render({ canvas, canvasContext: ctx, viewport: scaledViewport }).promise
        thumbnails.push(canvas.toDataURL("image/jpeg", 0.8))
        canvas.width = 0
        canvas.height = 0
      } catch {
        thumbnails.push("")
      }
    }

    return thumbnails
  }

  async renderPagePreview(
    file: File,
    pageIndex: number,
    width: number,
    height: number,
    password?: string
  ): Promise<string> {
    const { pdfjsLib } = await import("@/lib/pdfjs")
    const arrayBuffer = await file.arrayBuffer()
    const loadingTask = pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined,
    })
    const pdf = await loadingTask.promise
    const page = await pdf.getPage(pageIndex + 1)
    const viewport = page.getViewport({ scale: 1 })
    const scale = Math.min(width / viewport.width, height / viewport.height)
    const scaledViewport = page.getViewport({ scale })

    const canvas = document.createElement("canvas")
    canvas.width = scaledViewport.width
    canvas.height = scaledViewport.height
    const ctx = canvas.getContext("2d")
    if (!ctx) return ""

    await page.render({ canvas, canvasContext: ctx, viewport: scaledViewport }).promise
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85)
    canvas.width = 0
    canvas.height = 0
    return dataUrl
  }

  async detectBlankPages(
    file: File,
    pageIndices: readonly number[],
    threshold: number,
    password?: string
  ): Promise<readonly number[]> {
    const { pdfjsLib } = await import("@/lib/pdfjs")
    const arrayBuffer = await file.arrayBuffer()
    const loadingTask = pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined,
    })
    const pdf = await loadingTask.promise
    const blankPages: number[] = []

    for (const pageIndex of pageIndices) {
      if (this._disposed) break
      try {
        const page = await pdf.getPage(pageIndex + 1)
        const viewport = page.getViewport({ scale: 0.5 })
        const canvas = document.createElement("canvas")
        canvas.width = viewport.width
        canvas.height = viewport.height
        const ctx = canvas.getContext("2d")
        if (!ctx) continue

        await page.render({ canvas, canvasContext: ctx, viewport }).promise
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const data = imageData.data

        let nonWhitePixels = 0
        const totalPixels = data.length / 4
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          if (r < 240 || g < 240 || b < 240) {
            nonWhitePixels++
          }
        }

        const nonWhiteRatio = (nonWhitePixels / totalPixels) * 100
        if (nonWhiteRatio < threshold) {
          blankPages.push(pageIndex)
        }

        canvas.width = 0
        canvas.height = 0
      } catch {
        // Skip failed pages
      }
    }

    return blankPages
  }

  dispose(): void {
    this._disposed = true
  }
}

// --- Factory ---

export function createOrganizePageManager(): OrganizePageManager {
  return new ClientOrganizePageManager()
}

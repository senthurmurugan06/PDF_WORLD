// ============================================================
// Organize PDF - Thumbnail Renderer
// ============================================================
//
// Interface: OrganizeThumbnailRenderer
// Implementation: ClientOrganizeThumbnailRenderer (pdf.js)
//
// Handles lazy thumbnail rendering with cache and virtual support.
// ============================================================

// --- Interface ---

export interface OrganizeThumbnailRenderer {
  /** Render thumbnails for a batch of pages */
  renderBatch(
    file: File,
    pageIndices: readonly number[],
    maxWidth: number,
    maxHeight: number,
    password?: string
  ): Promise<readonly string[]>

  /** Render a single thumbnail */
  renderSingle(
    file: File,
    pageIndex: number,
    maxWidth: number,
    maxHeight: number,
    password?: string
  ): Promise<string>

  /** Get cached thumbnail */
  getCached(docId: string, pageIndex: number): string | null

  /** Cache a thumbnail */
  setCached(docId: string, pageIndex: number, dataUrl: string): void

  /** Clear cache for a document */
  clearCache(docId: string): void

  /** Clear all cache */
  clearAllCache(): void

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientOrganizeThumbnailRenderer implements OrganizeThumbnailRenderer {
  private cache: Map<string, Map<number, string>> = new Map()
  private _disposed = false

  async renderBatch(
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
        const dataUrl = canvas.toDataURL("image/jpeg", 0.8)
        thumbnails.push(dataUrl)
        canvas.width = 0
        canvas.height = 0
      } catch {
        thumbnails.push("")
      }
    }

    return thumbnails
  }

  async renderSingle(
    file: File,
    pageIndex: number,
    maxWidth: number,
    maxHeight: number,
    password?: string
  ): Promise<string> {
    const results = await this.renderBatch(file, [pageIndex], maxWidth, maxHeight, password)
    return results[0] || ""
  }

  getCached(docId: string, pageIndex: number): string | null {
    return this.cache.get(docId)?.get(pageIndex) || null
  }

  setCached(docId: string, pageIndex: number, dataUrl: string): void {
    if (this._disposed) return
    if (!this.cache.has(docId)) {
      this.cache.set(docId, new Map())
    }
    this.cache.get(docId)!.set(pageIndex, dataUrl)
  }

  clearCache(docId: string): void {
    this.cache.delete(docId)
  }

  clearAllCache(): void {
    this.cache.clear()
  }

  dispose(): void {
    this._disposed = true
    this.cache.clear()
  }
}

// --- Factory ---

export function createOrganizeThumbnailRenderer(): OrganizeThumbnailRenderer {
  return new ClientOrganizeThumbnailRenderer()
}

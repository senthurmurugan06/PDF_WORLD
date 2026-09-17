// ============================================================
// Organize PDF - Selection Manager
// ============================================================
//
// Interface: OrganizeSelectionManager
// Implementation: ClientOrganizeSelectionManager
//
// Handles page selection with single, multi, range, and drag modes.
// ============================================================

// --- Interface ---

export interface OrganizeSelectionManager {
  /** Toggle page selection */
  toggle(docId: string, pageIndex: number): void

  /** Select specific pages */
  select(docId: string, indices: readonly number[]): void

  /** Deselect specific pages */
  deselect(docId: string, indices: readonly number[]): void

  /** Select all pages in a document */
  selectAll(docId: string, totalPageCount: number): void

  /** Deselect all pages in a document */
  deselectAll(docId: string): void

  /** Invert selection in a document */
  invert(docId: string, totalPageCount: number): void

  /** Select odd pages */
  selectOdd(docId: string, totalPageCount: number): void

  /** Select even pages */
  selectEven(docId: string, totalPageCount: number): void

  /** Select range of pages */
  selectRange(docId: string, start: number, end: number): void

  /** Get selected pages for a document */
  getSelected(docId: string): readonly number[]

  /** Check if a page is selected */
  isSelected(docId: string, pageIndex: number): boolean

  /** Get selection count */
  getSelectedCount(docId: string): number

  /** Clear all selections across all documents */
  clearAll(): void

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientOrganizeSelectionManager implements OrganizeSelectionManager {
  private selectedPages: Map<string, number[]> = new Map()
  private _disposed = false

  toggle(docId: string, pageIndex: number): void {
    if (this._disposed) return
    const current = this.selectedPages.get(docId) || []
    const newSelected = current.includes(pageIndex)
      ? current.filter((p) => p !== pageIndex)
      : [...current, pageIndex].sort((a, b) => a - b)
    this.selectedPages.set(docId, newSelected)
  }

  select(docId: string, indices: readonly number[]): void {
    if (this._disposed) return
    const current = this.selectedPages.get(docId) || []
    const newSelected = [...new Set([...current, ...indices])].sort((a, b) => a - b)
    this.selectedPages.set(docId, newSelected)
  }

  deselect(docId: string, indices: readonly number[]): void {
    if (this._disposed) return
    const current = this.selectedPages.get(docId) || []
    const newSelected = current.filter((p) => !indices.includes(p))
    this.selectedPages.set(docId, newSelected)
  }

  selectAll(docId: string, totalPageCount: number): void {
    if (this._disposed) return
    const allIndices = Array.from({ length: totalPageCount }, (_, i) => i)
    this.selectedPages.set(docId, allIndices)
  }

  deselectAll(docId: string): void {
    if (this._disposed) return
    this.selectedPages.set(docId, [])
  }

  invert(docId: string, totalPageCount: number): void {
    if (this._disposed) return
    const current = this.selectedPages.get(docId) || []
    const allIndices = Array.from({ length: totalPageCount }, (_, i) => i)
    const newSelected = allIndices.filter((i) => !current.includes(i))
    this.selectedPages.set(docId, newSelected)
  }

  selectOdd(docId: string, totalPageCount: number): void {
    if (this._disposed) return
    const oddPages = Array.from({ length: totalPageCount }, (_, i) => i).filter(
      (i) => (i + 1) % 2 === 1
    )
    this.selectedPages.set(docId, oddPages)
  }

  selectEven(docId: string, totalPageCount: number): void {
    if (this._disposed) return
    const evenPages = Array.from({ length: totalPageCount }, (_, i) => i).filter(
      (i) => (i + 1) % 2 === 0
    )
    this.selectedPages.set(docId, evenPages)
  }

  selectRange(docId: string, start: number, end: number): void {
    if (this._disposed) return
    const min = Math.min(start, end)
    const max = Math.max(start, end)
    const range = Array.from({ length: max - min + 1 }, (_, i) => min + i)
    this.selectedPages.set(docId, range)
  }

  getSelected(docId: string): readonly number[] {
    return this.selectedPages.get(docId) || []
  }

  isSelected(docId: string, pageIndex: number): boolean {
    return (this.selectedPages.get(docId) || []).includes(pageIndex)
  }

  getSelectedCount(docId: string): number {
    return (this.selectedPages.get(docId) || []).length
  }

  clearAll(): void {
    this.selectedPages.clear()
  }

  dispose(): void {
    this._disposed = true
    this.selectedPages.clear()
  }
}

// --- Factory ---

export function createOrganizeSelectionManager(): OrganizeSelectionManager {
  return new ClientOrganizeSelectionManager()
}

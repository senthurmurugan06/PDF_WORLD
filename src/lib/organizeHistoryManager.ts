// ============================================================
// Organize PDF - History Manager
// ============================================================
//
// Interface: OrganizeHistoryManager
// Implementation: ClientOrganizeHistoryManager
//
// Handles unlimited undo/redo for all page operations.
// ============================================================

import type { OrganizeHistoryEntry } from "@/types/organizePdf"

// --- Interface ---

export interface OrganizeHistoryManager {
  /** Push a new history entry */
  push(entry: Omit<OrganizeHistoryEntry, "id" | "timestamp">): void

  /** Undo the last action */
  undo(): OrganizeHistoryEntry | null

  /** Redo the last undone action */
  redo(): OrganizeHistoryEntry | null

  /** Check if undo is available */
  canUndo(): boolean

  /** Check if redo is available */
  canRedo(): boolean

  /** Get the current history */
  getHistory(): readonly OrganizeHistoryEntry[]

  /** Get the current history index */
  getHistoryIndex(): number

  /** Clear all history */
  clear(): void

  /** Release resources */
  dispose(): void
}

// --- Client Implementation ---

export class ClientOrganizeHistoryManager implements OrganizeHistoryManager {
  private history: OrganizeHistoryEntry[] = []
  private historyIndex = -1
  private _disposed = false

  push(entry: Omit<OrganizeHistoryEntry, "id" | "timestamp">): void {
    if (this._disposed) return

    const fullEntry: OrganizeHistoryEntry = {
      ...entry,
      id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      timestamp: Date.now(),
    }

    // Truncate any redo history
    this.history = this.history.slice(0, this.historyIndex + 1)
    this.history.push(fullEntry)
    this.historyIndex = this.history.length - 1
  }

  undo(): OrganizeHistoryEntry | null {
    if (this._disposed || this.historyIndex < 0) return null
    const entry = this.history[this.historyIndex]
    this.historyIndex--
    return entry || null
  }

  redo(): OrganizeHistoryEntry | null {
    if (this._disposed || this.historyIndex >= this.history.length - 1) return null
    this.historyIndex++
    return this.history[this.historyIndex] || null
  }

  canUndo(): boolean {
    return !this._disposed && this.historyIndex >= 0
  }

  canRedo(): boolean {
    return !this._disposed && this.historyIndex < this.history.length - 1
  }

  getHistory(): readonly OrganizeHistoryEntry[] {
    return this.history
  }

  getHistoryIndex(): number {
    return this.historyIndex
  }

  clear(): void {
    this.history = []
    this.historyIndex = -1
  }

  dispose(): void {
    this._disposed = true
    this.history = []
    this.historyIndex = -1
  }
}

// --- Factory ---

export function createOrganizeHistoryManager(): OrganizeHistoryManager {
  return new ClientOrganizeHistoryManager()
}

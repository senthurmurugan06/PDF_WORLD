// ============================================================
// AI Summarizer - Conversation Memory
// Stores and manages summary history
// ============================================================

import type { SummaryHistoryEntry } from "@/types/aiSummarizer"

export interface ConversationMemory {
  getHistory(): readonly SummaryHistoryEntry[]
  addEntry(entry: SummaryHistoryEntry): void
  removeEntry(id: string): void
  clear(): void
  load(): void
  save(): void
  dispose(): void
}

const STORAGE_KEY = "pdfworld-ai-summarizer-history"
const MAX_ENTRIES = 50

class LocalStorageConversationMemory implements ConversationMemory {
  private entries: SummaryHistoryEntry[] = []

  constructor() {
    this.load()
  }

  getHistory(): readonly SummaryHistoryEntry[] {
    return this.entries
  }

  addEntry(entry: SummaryHistoryEntry): void {
    this.entries.unshift(entry)
    if (this.entries.length > MAX_ENTRIES) {
      this.entries = this.entries.slice(0, MAX_ENTRIES)
    }
    this.save()
  }

  removeEntry(id: string): void {
    this.entries = this.entries.filter((e) => e.id !== id)
    this.save()
  }

  clear(): void {
    this.entries = []
    this.save()
  }

  load(): void {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        this.entries = JSON.parse(stored) as SummaryHistoryEntry[]
      }
    } catch {
      this.entries = []
    }
  }

  save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.entries))
    } catch {
      // Storage full or unavailable
    }
  }

  dispose(): void {
    this.save()
  }
}

export function createConversationMemory(): ConversationMemory {
  return new LocalStorageConversationMemory()
}

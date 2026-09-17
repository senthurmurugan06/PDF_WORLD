// ============================================================
// Remove Pages - Page Utilities
// ============================================================

import type { PageState } from "@/types/removePages"

/** Generate unique ID */
export function generatePageId(): string {
  return `page_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

/** Get active page indices from states */
export function getActivePageIndices(states: readonly PageState[]): readonly number[] {
  return states.reduce<number[]>((acc, state, index) => {
    if (state === "active") acc.push(index)
    return acc
  }, [])
}

/** Get removed page indices from states */
export function getRemovedPageIndices(states: readonly PageState[]): readonly number[] {
  return states.reduce<number[]>((acc, state, index) => {
    if (state === "removed") acc.push(index)
    return acc
  }, [])
}

/** Count active pages */
export function countActivePages(states: readonly PageState[]): number {
  return states.filter((s) => s === "active").length
}

/** Count removed pages */
export function countRemovedPages(states: readonly PageState[]): number {
  return states.filter((s) => s === "removed").length
}

/** Create initial page states (all active) */
export function createInitialStates(pageCount: number): PageState[] {
  return Array.from({ length: pageCount }, () => "active" as const)
}

/** Parse page range string (e.g., "1-5,8,10-12") to indices */
export function parsePageRange(rangeStr: string, maxPage: number): readonly number[] {
  const indices: number[] = []
  const parts = rangeStr.split(",")

  for (const part of parts) {
    const trimmed = part.trim()
    if (trimmed.includes("-")) {
      const [startStr, endStr] = trimmed.split("-")
      const start = parseInt(startStr, 10)
      const end = parseInt(endStr, 10)
      if (!isNaN(start) && !isNaN(end)) {
        for (let i = Math.max(1, start); i <= Math.min(maxPage, end); i++) {
          indices.push(i - 1) // Convert to 0-indexed
        }
      }
    } else {
      const num = parseInt(trimmed, 10)
      if (!isNaN(num) && num >= 1 && num <= maxPage) {
        indices.push(num - 1)
      }
    }
  }

  return [...new Set(indices)].sort((a, b) => a - b)
}

/** Get odd page indices (1-indexed odd = 0-indexed even) */
export function getOddPageIndices(totalPages: number): readonly number[] {
  return Array.from({ length: totalPages }, (_, i) => i).filter(
    (i) => (i + 1) % 2 === 1
  )
}

/** Get even page indices (1-indexed even = 0-indexed odd) */
export function getEvenPageIndices(totalPages: number): readonly number[] {
  return Array.from({ length: totalPages }, (_, i) => i).filter(
    (i) => (i + 1) % 2 === 0
  )
}

/** Get every Nth page indices */
export function getEveryNthPageIndices(totalPages: number, n: number): readonly number[] {
  return Array.from({ length: totalPages }, (_, i) => i).filter(
    (i) => (i + 1) % n === 0
  )
}

/** Invert selection */
export function invertSelection(
  selectedIndices: readonly number[],
  totalPages: number
): readonly number[] {
  const allIndices = Array.from({ length: totalPages }, (_, i) => i)
  return allIndices.filter((i) => !selectedIndices.includes(i))
}

/** Select range between two indices */
export function selectRange(
  startIndex: number,
  endIndex: number
): readonly number[] {
  const min = Math.min(startIndex, endIndex)
  const max = Math.max(startIndex, endIndex)
  return Array.from({ length: max - min + 1 }, (_, i) => min + i)
}

/** Format page numbers for display */
export function formatPageNumbers(indices: readonly number[]): string {
  if (indices.length === 0) return ""
  if (indices.length <= 3) {
    return indices.map((i) => i + 1).join(", ")
  }
  return `${indices.slice(0, 2).map((i) => i + 1).join(", ")}...${indices[indices.length - 1] + 1}`
}

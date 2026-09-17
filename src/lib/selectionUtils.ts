// ============================================================
// Selection Utilities - Page Selection Logic
// ============================================================

import type { RemovePageInfo, PageSelectionMode } from "@/types/removePages"

/**
 * Select pages based on the given mode
 */
export function selectPagesByMode(
  pages: readonly RemovePageInfo[],
  mode: PageSelectionMode,
  customRange: string = "",
  everyNValue: number = 2,
  _lastSelectedIndex: number | null = null,
  currentSelectedIndices: readonly number[] = []
): number[] {
  const activePages = pages.filter((p) => p.state === "active")
  const activeIndices = activePages.map((p) => p.index)

  switch (mode) {
    case "all":
      return activeIndices

    case "odd":
      return activeIndices.filter((i) => (i + 1) % 2 === 1)

    case "even":
      return activeIndices.filter((i) => (i + 1) % 2 === 0)

    case "first":
      return activeIndices.length > 0 ? [activeIndices[0]] : []

    case "last":
      return activeIndices.length > 0 ? [activeIndices[activeIndices.length - 1]] : []

    case "everyN":
      return activeIndices.filter((_, i) => i % everyNValue === 0)

    case "range":
      return parseRange(customRange, activeIndices)

    case "invert":
      return activeIndices.filter((i) => !currentSelectedIndices.includes(i))

    case "blank":
      return activePages.filter((p) => p.isBlank).map((p) => p.index)

    case "manual":
    default:
      return [...currentSelectedIndices]
  }
}

/**
 * Parse a page range string like "1-5, 8, 10-12" into 0-indexed page indices
 */
export function parseRange(rangeStr: string, availableIndices: readonly number[]): number[] {
  if (!rangeStr.trim()) return []

  const result: number[] = []
  const parts = rangeStr.split(",").map((s) => s.trim())

  for (const part of parts) {
    if (part.includes("-")) {
      const [startStr, endStr] = part.split("-").map((s) => s.trim())
      const start = parseInt(startStr, 10)
      const end = parseInt(endStr, 10)

      if (!isNaN(start) && !isNaN(end)) {
        for (let i = start; i <= end; i++) {
          const zeroIndex = i - 1
          if (availableIndices.includes(zeroIndex)) {
            result.push(zeroIndex)
          }
        }
      }
    } else {
      const num = parseInt(part, 10)
      if (!isNaN(num)) {
        const zeroIndex = num - 1
        if (availableIndices.includes(zeroIndex)) {
          result.push(zeroIndex)
        }
      }
    }
  }

  return [...new Set(result)].sort((a, b) => a - b)
}

/**
 * Select a range of pages between two indices (Shift+Click)
 */
export function selectRange(
  fromIndex: number,
  toIndex: number,
  availableIndices: readonly number[]
): number[] {
  const start = Math.min(fromIndex, toIndex)
  const end = Math.max(fromIndex, toIndex)
  return availableIndices.filter((i) => i >= start && i <= end)
}

/**
 * Toggle a single page selection
 */
export function togglePageSelection(
  currentSelection: readonly number[],
  pageIndex: number
): number[] {
  if (currentSelection.includes(pageIndex)) {
    return currentSelection.filter((i) => i !== pageIndex)
  }
  return [...currentSelection, pageIndex].sort((a, b) => a - b)
}

/**
 * Get the description of what's selected
 */
export function getSelectionDescription(
  pages: readonly RemovePageInfo[],
  selectedIndices: readonly number[]
): string {
  if (selectedIndices.length === 0) return "No pages selected"
  if (selectedIndices.length === pages.filter((p) => p.state === "active").length) {
    return "All pages selected"
  }
  return `${selectedIndices.length} page${selectedIndices.length !== 1 ? "s" : ""} selected`
}

/**
 * Validate page range string
 */
export function validateRange(rangeStr: string, maxPage: number): { valid: boolean; error?: string } {
  if (!rangeStr.trim()) return { valid: false, error: "Enter a page range" }

  const parts = rangeStr.split(",").map((s) => s.trim())

  for (const part of parts) {
    if (part.includes("-")) {
      const [startStr, endStr] = part.split("-").map((s) => s.trim())
      const start = parseInt(startStr, 10)
      const end = parseInt(endStr, 10)

      if (isNaN(start) || isNaN(end)) {
        return { valid: false, error: `Invalid range: "${part}"` }
      }
      if (start < 1 || end < 1) {
        return { valid: false, error: "Page numbers must be at least 1" }
      }
      if (start > maxPage || end > maxPage) {
        return { valid: false, error: `Page number exceeds maximum (${maxPage})` }
      }
      if (start > end) {
        return { valid: false, error: `Invalid range: ${start} > ${end}` }
      }
    } else {
      const num = parseInt(part, 10)
      if (isNaN(num)) {
        return { valid: false, error: `Invalid page number: "${part}"` }
      }
      if (num < 1) {
        return { valid: false, error: "Page numbers must be at least 1" }
      }
      if (num > maxPage) {
        return { valid: false, error: `Page number exceeds maximum (${maxPage})` }
      }
    }
  }

  return { valid: true }
}

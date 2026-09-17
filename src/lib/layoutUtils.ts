// ============================================================
// Layout Utilities
// ============================================================

import type { DetectedElement, ElementBounds, ParagraphData } from "@/types/pdfToWord"

/**
 * Calculate the vertical distance between two elements
 */
export function verticalDistance(a: ElementBounds, b: ElementBounds): number {
  return Math.abs(a.y - b.y)
}

/**
 * Check if two elements are on the same line (vertically close enough)
 */
export function areOnSameLine(a: ElementBounds, b: ElementBounds, tolerance: number = 5): boolean {
  return verticalDistance(a, b) < tolerance
}

/**
 * Check if element A is directly above element B
 */
export function isAbove(a: ElementBounds, b: ElementBounds, tolerance: number = 20): boolean {
  const aBottom = a.y + a.height
  return b.y >= aBottom - tolerance && b.y <= aBottom + tolerance
}

/**
 * Sort elements by reading order (top-to-bottom, left-to-right)
 */
export function sortByReadingOrder(elements: DetectedElement[]): DetectedElement[] {
  return [...elements].sort((a, b) => {
    const verticalDiff = a.bounds.y - b.bounds.y
    if (Math.abs(verticalDiff) > 5) return verticalDiff
    return a.bounds.x - b.bounds.x
  })
}

/**
 * Group elements into columns based on horizontal overlap
 */
export function detectColumns(elements: DetectedElement[]): DetectedElement[][] {
  if (elements.length === 0) return []

  const sorted = sortByReadingOrder(elements)
  const columns: DetectedElement[][] = []
  const used = new Set<number>()

  for (let i = 0; i < sorted.length; i++) {
    if (used.has(i)) continue

    const column: DetectedElement[] = [sorted[i]]
    used.add(i)

    for (let j = i + 1; j < sorted.length; j++) {
      if (used.has(j)) continue
      const a = sorted[i].bounds
      const b = sorted[j].bounds

      // Check horizontal overlap
      const overlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
      if (overlap > a.width * 0.3) {
        column.push(sorted[j])
        used.add(j)
      }
    }

    columns.push(column.sort((a, b) => a.bounds.y - b.bounds.y))
  }

  return columns
}

/**
 * Merge paragraphs that belong to the same block
 */
export function mergeParagraphs(elements: DetectedElement[]): DetectedElement[] {
  const paragraphs = elements.filter((e) => e.type === "paragraph" || e.type === "heading")
  const others = elements.filter((e) => e.type !== "paragraph" && e.type !== "heading")

  const merged: DetectedElement[] = []
  const used = new Set<number>()

  for (let i = 0; i < paragraphs.length; i++) {
    if (used.has(i)) continue

    let current = paragraphs[i]
    used.add(i)

    for (let j = i + 1; j < paragraphs.length; j++) {
      if (used.has(j)) continue
      const candidate = paragraphs[j]

      // Merge if vertically close and horizontally aligned
      if (
        isAbove(current.bounds, candidate.bounds, 15) &&
        Math.abs(current.bounds.x - candidate.bounds.x) < 30
      ) {
        const data = current.data as ParagraphData
        const candData = candidate.data as ParagraphData
        merged.push({
          ...current,
          data: {
            ...data,
            text: data.text + " " + candData.text,
          } as ParagraphData,
          bounds: {
            x: Math.min(current.bounds.x, candidate.bounds.x),
            y: current.bounds.y,
            width: Math.max(
              current.bounds.x + current.bounds.width,
              candidate.bounds.x + candidate.bounds.width
            ) - Math.min(current.bounds.x, candidate.bounds.x),
            height: candidate.bounds.y + candidate.bounds.height - current.bounds.y,
          },
        })
        used.add(j)
        current = merged[merged.length - 1]
        merged.pop() // Remove from merged, will be re-added if another merge happens
      }
    }

    merged.push(current)
  }

  return [...merged, ...others]
}

/**
 * Detect if elements form a table-like grid structure
 */
export function detectTableGrid(elements: DetectedElement[]): boolean {
  if (elements.length < 4) return false

  // Check if elements are arranged in a grid pattern
  const rows = new Map<number, DetectedElement[]>()
  for (const el of elements) {
    const rowKey = Math.round(el.bounds.y / 10) * 10
    const existing = rows.get(rowKey) || []
    rows.set(rowKey, [...existing, el])
  }

  const rowCount = rows.size
  if (rowCount < 2) return false

  // Check if rows have similar column counts
  const columnCounts = Array.from(rows.values()).map((r) => r.length)
  const avgColumns = columnCounts.reduce((a, b) => a + b, 0) / columnCounts.length
  return avgColumns >= 2 && columnCounts.every((c) => Math.abs(c - avgColumns) <= 1)
}

/**
 * Calculate bounding box that contains all elements
 */
export function boundingBox(elements: DetectedElement[]): ElementBounds {
  if (elements.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 }
  }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const el of elements) {
    minX = Math.min(minX, el.bounds.x)
    minY = Math.min(minY, el.bounds.y)
    maxX = Math.max(maxX, el.bounds.x + el.bounds.width)
    maxY = Math.max(maxY, el.bounds.y + el.bounds.height)
  }

  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

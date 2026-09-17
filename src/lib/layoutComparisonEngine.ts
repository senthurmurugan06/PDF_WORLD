// ============================================================
// Compare PDF - Layout Comparison Engine
// ============================================================
//
// Interface: LayoutComparisonEngine
// Implementation: ClientLayoutComparisonEngine
//
// Detects layout differences: page size, margins, columns, etc.
// ============================================================

import type { LayoutDifference, LayoutChangeType, TableDifference } from "@/types/comparePdf"
import type { PdfPageText } from "@/utils/pdfUtils"
import { generateId } from "@/utils/comparisonUtils"

export interface LayoutComparisonOptions {
  readonly sensitivity: number
}

export interface LayoutComparisonEngine {
  compareTextLayout(
    originalPages: readonly PdfPageText[],
    revisedPages: readonly PdfPageText[]
  ): readonly LayoutDifference[]
  compareTables(
    originalPages: readonly PdfPageText[],
    revisedPages: readonly PdfPageText[]
  ): readonly TableDifference[]
  dispose(): void
}

export class ClientLayoutComparisonEngine implements LayoutComparisonEngine {
  compareTextLayout(
    originalPages: readonly PdfPageText[],
    revisedPages: readonly PdfPageText[]
  ): readonly LayoutDifference[] {
    const differences: LayoutDifference[] = []
    const maxPages = Math.max(originalPages.length, revisedPages.length)

    for (let i = 0; i < maxPages; i++) {
      const origPage = originalPages[i]
      const revPage = revisedPages[i]
      const pageNum = i + 1

      if (!origPage && revPage) {
        differences.push({
          id: generateId(),
          type: "page-size",
          pageNumber: pageNum,
          description: `Page ${pageNum} was added in the revised document`,
        })
        continue
      }

      if (origPage && !revPage) {
        differences.push({
          id: generateId(),
          type: "page-size",
          pageNumber: pageNum,
          description: `Page ${pageNum} was removed in the revised document`,
        })
        continue
      }

      if (origPage && revPage) {
        const origDensity = this.getTextDensity(origPage)
        const revDensity = this.getTextDensity(revPage)

        if (Math.abs(origDensity - revDensity) > 0.3) {
          differences.push({
            id: generateId(),
            type: "margin" as LayoutChangeType,
            pageNumber: pageNum,
            description: `Text density changed on page ${pageNum} (from ${origDensity.toFixed(1)} to ${revDensity.toFixed(1)} chars/item)`,
          })
        }

        const origAlignment = this.getAlignmentScore(origPage)
        const revAlignment = this.getAlignmentScore(revPage)

        if (Math.abs(origAlignment - revAlignment) > 0.2) {
          differences.push({
            id: generateId(),
            type: "alignment",
            pageNumber: pageNum,
            description: `Text alignment pattern changed on page ${pageNum}`,
          })
        }

        const origLines = this.countLines(origPage)
        const revLines = this.countLines(revPage)

        if (Math.abs(origLines - revLines) > 3) {
          differences.push({
            id: generateId(),
            type: "column",
            pageNumber: pageNum,
            description: `Line count changed on page ${pageNum} (from ${origLines} to ${revLines})`,
          })
        }
      }
    }

    return differences
  }

  private getTextDensity(page: PdfPageText): number {
    if (page.items.length === 0) return 0
    return page.text.length / page.items.length
  }

  private getAlignmentScore(page: PdfPageText): number {
    if (page.items.length < 2) return 1.0
    const xPositions = page.items.map((item: PdfPageText["items"][number]) => {
      const transform = item.transform
      return typeof transform[4] === "number" ? transform[4] : 0
    })
    const uniquePositions = new Set(xPositions.map((x: number) => Math.round(x / 10) * 10))
    return 1 - uniquePositions.size / xPositions.length
  }

  private countLines(page: PdfPageText): number {
    const yPositions = new Set<number>()
    for (const item of page.items) {
      const transform = item.transform
      const y = typeof transform[5] === "number" ? Math.round(transform[5]) : 0
      yPositions.add(y)
    }
    return yPositions.size
  }

  compareTables(
    originalPages: readonly PdfPageText[],
    revisedPages: readonly PdfPageText[]
  ): readonly TableDifference[] {
    const differences: TableDifference[] = []
    const maxPages = Math.max(originalPages.length, revisedPages.length)

    for (let i = 0; i < maxPages; i++) {
      const origPage = originalPages[i]
      const revPage = revisedPages[i]
      const pageNum = i + 1

      if (!origPage || !revPage) continue

      const origTables = this.detectTables(origPage)
      const revTables = this.detectTables(revPage)

      if (origTables.length < revTables.length) {
        for (let t = origTables.length; t < revTables.length; t++) {
          differences.push({
            id: generateId(),
            type: "table-added",
            pageNumber: pageNum,
            tableIndex: t,
            description: `Table ${t + 1} added on page ${pageNum}`,
          })
        }
      } else if (origTables.length > revTables.length) {
        for (let t = revTables.length; t < origTables.length; t++) {
          differences.push({
            id: generateId(),
            type: "table-removed",
            pageNumber: pageNum,
            tableIndex: t,
            description: `Table ${t + 1} removed from page ${pageNum}`,
          })
        }
      }

      const minTables = Math.min(origTables.length, revTables.length)
      for (let t = 0; t < minTables; t++) {
        if (origTables[t] !== revTables[t]) {
          differences.push({
            id: generateId(),
            type: "table-modified",
            pageNumber: pageNum,
            tableIndex: t,
            description: `Table ${t + 1} modified on page ${pageNum}`,
          })
        }
      }
    }

    return differences
  }

  private detectTables(page: PdfPageText): readonly string[] {
    const gridRows = new Map<number, Map<number, string>>()
    for (const item of page.items) {
      const transform = item.transform
      const x = typeof transform[4] === "number" ? Math.round(transform[4] / 10) * 10 : 0
      const y = typeof transform[5] === "number" ? Math.round(transform[5] / 10) * 10 : 0
      if (!gridRows.has(y)) gridRows.set(y, new Map())
      gridRows.get(y)!.set(x, item.str)
    }

    const tables: string[] = []
    const rows = [...gridRows.entries()].sort((a, b) => b[0] - a[0])
    for (let i = 0; i < rows.length - 1; i++) {
      const cols = rows[i][1].size
      if (cols >= 3) {
        const nextCols = rows[i + 1][1].size
        if (Math.abs(cols - nextCols) <= 1) {
          tables.push(`${cols}x${i + 1}`)
        }
      }
    }

    return tables
  }

  dispose(): void {}
}

export function createLayoutComparisonEngine(): LayoutComparisonEngine {
  return new ClientLayoutComparisonEngine()
}

// ============================================================
// Compare PDF - Annotation Comparison Engine
// ============================================================
//
// Interface: AnnotationComparisonEngine
// Implementation: ClientAnnotationComparisonEngine
//
// Detects annotation differences between two PDFs.
// ============================================================

import { pdfjsLib } from "@/lib/pdfjs"
import type { AnnotationDifference, AnnotationChangeType } from "@/types/comparePdf"
import { generateId } from "@/utils/comparisonUtils"

export interface AnnotationComparisonEngine {
  compare(
    originalFile: File,
    revisedFile: File
  ): Promise<readonly AnnotationDifference[]>
  dispose(): void
}

export class ClientAnnotationComparisonEngine implements AnnotationComparisonEngine {
  async compare(
    originalFile: File,
    revisedFile: File
  ): Promise<readonly AnnotationDifference[]> {
    const differences: AnnotationDifference[] = []

    const originalAnnotations = await this.extractAnnotations(originalFile)
    const revisedAnnotations = await this.extractAnnotations(revisedFile)

    const maxPages = Math.max(originalAnnotations.size, revisedAnnotations.size)

    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const origAnns = originalAnnotations.get(pageNum) ?? []
      const revAnns = revisedAnnotations.get(pageNum) ?? []

      const matched = new Set<number>()

      for (const orig of origAnns) {
        let foundMatch = false
        for (let ri = 0; ri < revAnns.length; ri++) {
          if (matched.has(ri)) continue
          if (this.annotationsMatch(orig, revAnns[ri])) {
            matched.add(ri)
            foundMatch = true
            break
          }
        }

        if (!foundMatch) {
          const changeType = this.classifyRemoval(orig.subtype)
          differences.push({
            id: generateId(),
            type: changeType,
            pageNumber: pageNum,
            description: `${orig.subtype} annotation removed from page ${pageNum}`,
          })
        }
      }

      for (let ri = 0; ri < revAnns.length; ri++) {
        if (!matched.has(ri)) {
          const changeType = this.classifyAddition(revAnns[ri].subtype)
          differences.push({
            id: generateId(),
            type: changeType,
            pageNumber: pageNum,
            description: `${revAnns[ri].subtype} annotation added to page ${pageNum}`,
          })
        }
      }
    }

    return differences
  }

  private async extractAnnotations(
    file: File
  ): Promise<Map<number, readonly AnnotationItem[]>> {
    const result = new Map<number, AnnotationItem[]>()
    const arrayBuffer = await file.arrayBuffer()
    const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const annotations = await page.getAnnotations()
      const items: AnnotationItem[] = annotations.map((ann: Record<string, unknown>) => ({
        subtype: (ann.subtype as string) || "Unknown",
        rect: (ann.rect as readonly number[]) || [],
        contents: (ann.contents as string) || "",
        title: (ann.title as string) || "",
        color: JSON.stringify(ann.color || []),
        flags: (ann.flags as number) || 0,
      }))
      result.set(i, items)
    }

    return result
  }

  private annotationsMatch(a: AnnotationItem, b: AnnotationItem): boolean {
    return (
      a.subtype === b.subtype &&
      a.contents === b.contents &&
      a.title === b.title &&
      this.rectsMatch(a.rect, b.rect)
    )
  }

  private rectsMatch(a: readonly number[], b: readonly number[]): boolean {
    if (a.length !== b.length) return false
    return a.every((val, i) => Math.abs(val - (b[i] ?? 0)) < 5)
  }

  private classifyAddition(subtype: string): AnnotationChangeType {
    switch (subtype.toLowerCase()) {
      case "highlight":
        return "highlight-added"
      case "text":
      case "freetext":
        return "comment-added"
      case "stamp":
        return "shape-added"
      case "ink":
        return "drawing-changed"
      default:
        return "comment-added"
    }
  }

  private classifyRemoval(subtype: string): AnnotationChangeType {
    switch (subtype.toLowerCase()) {
      case "highlight":
        return "highlight-removed"
      case "text":
      case "freetext":
        return "comment-removed"
      case "stamp":
        return "shape-removed"
      case "ink":
        return "drawing-changed"
      default:
        return "comment-removed"
    }
  }

  dispose(): void {}
}

interface AnnotationItem {
  readonly subtype: string
  readonly rect: readonly number[]
  readonly contents: string
  readonly title: string
  readonly color: string
  readonly flags: number
}

export function createAnnotationComparisonEngine(): AnnotationComparisonEngine {
  return new ClientAnnotationComparisonEngine()
}

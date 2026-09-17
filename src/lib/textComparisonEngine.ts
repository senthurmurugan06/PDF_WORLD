// ============================================================
// Compare PDF - Text Comparison Engine
// ============================================================
//
// Interface: TextComparisonEngine
// Implementation: ClientTextComparisonEngine
//
// Detects text differences between two PDFs including:
// Added, removed, modified text, font changes, formatting.
//
// Future replacement: Server-side, NLP-based comparison.
// ============================================================

import type { TextDifference, TextChangeType } from "@/types/comparePdf"
import type { PdfPageText } from "@/utils/pdfUtils"
import { generateId } from "@/utils/comparisonUtils"

export interface TextComparisonResult {
  readonly differences: readonly TextDifference[]
  readonly similarity: number
}

export interface TextComparisonOptions {
  readonly ignoreWhitespace: boolean
  readonly ignoreCase: boolean
  readonly ignorePunctuation: boolean
  readonly ignoreNumbers: boolean
  readonly sensitivity: number
}

export interface TextComparisonEngine {
  compare(
    originalPages: readonly PdfPageText[],
    revisedPages: readonly PdfPageText[],
    options: TextComparisonOptions
  ): TextComparisonResult
  dispose(): void
}

export class ClientTextComparisonEngine implements TextComparisonEngine {
  compare(
    originalPages: readonly PdfPageText[],
    revisedPages: readonly PdfPageText[],
    options: TextComparisonOptions
  ): TextComparisonResult {
    const differences: TextDifference[] = []
    const maxPages = Math.max(originalPages.length, revisedPages.length)

    for (let i = 0; i < maxPages; i++) {
      const originalPage = originalPages[i]
      const revisedPage = revisedPages[i]

      if (!originalPage && revisedPage) {
        differences.push({
          id: generateId(),
          type: "added",
          pageNumber: i + 1,
          originalText: "",
          revisedText: revisedPage.text,
          position: [],
          confidence: 1.0,
        })
        continue
      }

      if (originalPage && !revisedPage) {
        differences.push({
          id: generateId(),
          type: "removed",
          pageNumber: i + 1,
          originalText: originalPage.text,
          revisedText: "",
          position: [],
          confidence: 1.0,
        })
        continue
      }

      if (originalPage && revisedPage) {
        const pageDiffs = this.comparePageText(
          originalPage,
          revisedPage,
          options
        )
        differences.push(...pageDiffs)
      }
    }

    const totalOriginal = originalPages.reduce((sum, p) => sum + p.text.length, 0)
    const totalRevised = revisedPages.reduce((sum, p) => sum + p.text.length, 0)
    const similarity = totalOriginal + totalRevised > 0
      ? Math.max(0, 100 - (differences.length / Math.max(originalPages.length, revisedPages.length, 1)) * 10)
      : 100

    return { differences, similarity: Math.min(100, Math.max(0, similarity)) }
  }

  private comparePageText(
    original: PdfPageText,
    revised: PdfPageText,
    options: TextComparisonOptions
  ): TextDifference[] {
    const diffs: TextDifference[] = []
    const originalSentences = this.splitIntoSentences(original.text)
    const revisedSentences = this.splitIntoSentences(revised.text)

    const lcs = this.longestCommonSubsequence(originalSentences, revisedSentences)

    let origIdx = 0
    let revIdx = 0
    let lcsIdx = 0

    while (lcsIdx < lcs.length) {
      while (
        origIdx < originalSentences.length &&
        this.normalize(originalSentences[origIdx], options) !== this.normalize(lcs[lcsIdx], options)
      ) {
        diffs.push({
          id: generateId(),
          type: "removed",
          pageNumber: original.pageNumber,
          originalText: originalSentences[origIdx],
          revisedText: "",
          position: [origIdx],
          confidence: 0.9,
        })
        origIdx++
      }

      while (
        revIdx < revisedSentences.length &&
        this.normalize(revisedSentences[revIdx], options) !== this.normalize(lcs[lcsIdx], options)
      ) {
        diffs.push({
          id: generateId(),
          type: "added",
          pageNumber: original.pageNumber,
          originalText: "",
          revisedText: revisedSentences[revIdx],
          position: [revIdx],
          confidence: 0.9,
        })
        revIdx++
      }

      if (
        origIdx < originalSentences.length &&
        revIdx < revisedSentences.length
      ) {
        const origSentence = originalSentences[origIdx]
        const revSentence = revisedSentences[revIdx]

        if (origSentence !== revSentence) {
          const changeType = this.classifyTextChange(origSentence, revSentence, options)
          diffs.push({
            id: generateId(),
            type: changeType,
            pageNumber: original.pageNumber,
            originalText: origSentence,
            revisedText: revSentence,
            position: [origIdx, revIdx],
            confidence: this.calculateConfidence(origSentence, revSentence, options),
          })
        }

        origIdx++
        revIdx++
      }

      lcsIdx++
    }

    while (origIdx < originalSentences.length) {
      diffs.push({
        id: generateId(),
        type: "removed",
        pageNumber: original.pageNumber,
        originalText: originalSentences[origIdx],
        revisedText: "",
        position: [origIdx],
        confidence: 0.9,
      })
      origIdx++
    }

    while (revIdx < revisedSentences.length) {
      diffs.push({
        id: generateId(),
        type: "added",
        pageNumber: original.pageNumber,
        originalText: "",
        revisedText: revisedSentences[revIdx],
        position: [revIdx],
        confidence: 0.9,
      })
      revIdx++
    }

    return diffs
  }

  private splitIntoSentences(text: string): readonly string[] {
    if (!text.trim()) return []
    return text
      .split(/(?<=[.!?])\s+/)
      .filter((s) => s.trim().length > 0)
  }

  private normalize(text: string, options: TextComparisonOptions): string {
    let result = text
    if (options.ignoreCase) result = result.toLowerCase()
    if (options.ignoreWhitespace) result = result.replace(/\s+/g, " ").trim()
    if (options.ignorePunctuation) result = result.replace(/[^\w\s]/g, "")
    if (options.ignoreNumbers) result = result.replace(/\d+/g, "")
    return result
  }

  private longestCommonSubsequence(a: readonly string[], b: readonly string[]): readonly string[] {
    const m = a.length
    const n = b.length
    const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (a[i - 1] === b[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1] + 1
        } else {
          dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1])
        }
      }
    }

    const result: string[] = []
    let i = m
    let j = n
    while (i > 0 && j > 0) {
      if (a[i - 1] === b[j - 1]) {
        result.unshift(a[i - 1])
        i--
        j--
      } else if (dp[i - 1][j] > dp[i][j - 1]) {
        i--
      } else {
        j--
      }
    }

    return result
  }

  private classifyTextChange(
    original: string,
    revised: string,
    _options: TextComparisonOptions
  ): TextChangeType {
    if (original.toLowerCase() === revised.toLowerCase()) return "case-change"
    if (original.replace(/\s/g, "") === revised.replace(/\s/g, "")) return "spacing-change"
    if (original.replace(/[^\w]/g, "") === revised.replace(/[^\w]/g, "")) return "formatting-change"
    return "modified"
  }

  private calculateConfidence(
    original: string,
    revised: string,
    _options: TextComparisonOptions
  ): number {
    if (!original || !revised) return 1.0
    const maxLen = Math.max(original.length, revised.length)
    const minLen = Math.min(original.length, revised.length)
    if (maxLen === 0) return 1.0
    return minLen / maxLen
  }

  dispose(): void {}
}

export function createTextComparisonEngine(): TextComparisonEngine {
  return new ClientTextComparisonEngine()
}

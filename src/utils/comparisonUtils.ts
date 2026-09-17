// ============================================================
// Compare PDF - Comparison Utilities
// ============================================================

import type {
  ComparisonDifference,
  ComparisonStatistics,
  DifferenceCategory,
} from "@/types/comparePdf"

export function generateId(): string {
  return `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export function calculateSimilarityPercentage(
  original: string,
  revised: string
): number {
  if (original === revised) return 100
  if (!original.length || !revised.length) return 0

  const maxLen = Math.max(original.length, revised.length)
  const lcsLen = longestCommonSubsequence(original, revised)
  return Math.round((lcsLen / maxLen) * 100)
}

function longestCommonSubsequence(a: string, b: string): number {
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

  return dp[m][n]
}

export function computeStatistics(
  differences: readonly ComparisonDifference[],
  originalText: string,
  revisedText: string
): ComparisonStatistics {
  const textChanges = differences.filter((d) => d.category === "text").length
  const imageChanges = differences.filter((d) => d.category === "image").length
  const layoutChanges = differences.filter((d) => d.category === "layout").length
  const annotationChanges = differences.filter((d) => d.category === "annotation").length
  const metadataChanges = differences.filter((d) => d.category === "metadata").length
  const bookmarkChanges = differences.filter((d) => d.category === "bookmark").length
  const pageChanges = differences.filter((d) => d.category === "page").length
  const tableChanges = differences.filter((d) => d.category === "table").length

  const addedItems = differences.filter((d) => d.severity === "added").length
  const removedItems = differences.filter((d) => d.severity === "removed").length
  const modifiedItems = differences.filter((d) => d.severity === "modified").length

  const affectedPages = [...new Set(differences.map((d) => d.pageNumber))].sort(
    (a, b) => a - b
  )

  const similarityPercentage = calculateSimilarityPercentage(originalText, revisedText)

  return {
    totalDifferences: differences.length,
    addedItems,
    removedItems,
    modifiedItems,
    affectedPages,
    similarityPercentage,
    textChanges,
    imageChanges,
    layoutChanges,
    annotationChanges,
    metadataChanges,
    bookmarkChanges,
    pageChanges,
    tableChanges,
  }
}

export function filterDifferences(
  differences: readonly ComparisonDifference[],
  activeFilters: readonly DifferenceCategory[]
): readonly ComparisonDifference[] {
  return differences.filter((d) => activeFilters.includes(d.category))
}

export function sortDifferencesByPage(
  differences: readonly ComparisonDifference[]
): readonly ComparisonDifference[] {
  return [...differences].sort((a, b) => a.pageNumber - b.pageNumber)
}

export function groupDifferencesByCategory(
  differences: readonly ComparisonDifference[]
): Map<DifferenceCategory, readonly ComparisonDifference[]> {
  const grouped = new Map<DifferenceCategory, readonly ComparisonDifference[]>()
  for (const diff of differences) {
    const existing = grouped.get(diff.category) ?? []
    grouped.set(diff.category, [...existing, diff])
  }
  return grouped
}

export function groupDifferencesByPage(
  differences: readonly ComparisonDifference[]
): Map<number, readonly ComparisonDifference[]> {
  const grouped = new Map<number, readonly ComparisonDifference[]>()
  for (const diff of differences) {
    const existing = grouped.get(diff.pageNumber) ?? []
    grouped.set(diff.pageNumber, [...existing, diff])
  }
  return grouped
}

export function formatPercentage(value: number): string {
  return `${value.toFixed(1)}%`
}

export function formatDifferenceCount(count: number): string {
  if (count === 0) return "No differences"
  if (count === 1) return "1 difference"
  return `${count} differences`
}

export function getSeverityColor(severity: string): string {
  switch (severity) {
    case "added":
      return "text-green-600 bg-green-50 border-green-200"
    case "removed":
      return "text-red-600 bg-red-50 border-red-200"
    case "modified":
      return "text-amber-600 bg-amber-50 border-amber-200"
    default:
      return "text-muted-foreground bg-muted border-border"
  }
}

export function getCategoryIcon(category: DifferenceCategory): string {
  switch (category) {
    case "text":
      return "Type"
    case "image":
      return "Image"
    case "layout":
      return "LayoutDashboard"
    case "annotation":
      return "MessageSquare"
    case "metadata":
      return "FileText"
    case "bookmark":
      return "BookOpen"
    case "page":
      return "File"
    default:
      return "Circle"
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength) + "..."
}

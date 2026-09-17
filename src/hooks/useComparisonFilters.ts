// ============================================================
// Compare PDF - Comparison Filters Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useShallow } from "zustand/react/shallow"
import { useComparePdfStore } from "@/store/comparePdfStore"
import { groupDifferencesByCategory } from "@/utils/comparisonUtils"
import type { DifferenceCategory } from "@/types/comparePdf"

export function useComparisonFilters() {
  const {
    comparisonResult,
    activeFilters,
    actions,
  } = useComparePdfStore(useShallow((s) => ({
    comparisonResult: s.comparisonResult,
    activeFilters: s.activeFilters,
    actions: s.actions,
  })))

  const allDifferences = comparisonResult?.differences ?? []

  const differencesByCategory = useMemo(() => {
    return groupDifferencesByCategory(allDifferences)
  }, [allDifferences])

  const categoryCounts = useMemo(() => {
    const counts: Record<DifferenceCategory, number> = {
      text: 0,
      image: 0,
      layout: 0,
      annotation: 0,
      metadata: 0,
      bookmark: 0,
      page: 0,
      table: 0,
    }
    for (const diff of allDifferences) {
      counts[diff.category]++
    }
    return counts
  }, [allDifferences])

  const toggleFilter = useCallback(
    (category: DifferenceCategory) => {
      actions.toggleFilter(category)
    },
    [actions]
  )

  const setAllFilters = useCallback(() => {
    const all: DifferenceCategory[] = ["text", "image", "layout", "annotation", "metadata", "bookmark", "page", "table"]
    actions.setActiveFilters(all)
  }, [actions])

  const clearAllFilters = useCallback(() => {
    actions.setActiveFilters([])
  }, [actions])

  const isFilterActive = useCallback(
    (category: DifferenceCategory) => activeFilters.includes(category),
    [activeFilters]
  )

  return {
    activeFilters,
    differencesByCategory,
    categoryCounts,
    totalDifferences: allDifferences.length,
    toggleFilter,
    setAllFilters,
    clearAllFilters,
    isFilterActive,
  }
}

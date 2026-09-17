// ============================================================
// Compare PDF - Difference Navigation Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useShallow } from "zustand/react/shallow"
import { useComparePdfStore } from "@/store/comparePdfStore"
import { filterDifferences } from "@/utils/comparisonUtils"
import type { ComparisonDifference } from "@/types/comparePdf"

export function useDifferenceNavigation() {
  const {
    comparisonResult,
    activeFilters,
    currentDifferenceIndex,
    actions,
  } = useComparePdfStore(useShallow((s) => ({
    comparisonResult: s.comparisonResult,
    activeFilters: s.activeFilters,
    currentDifferenceIndex: s.currentDifferenceIndex,
    actions: s.actions,
  })))

  const filteredDifferences = useMemo(() => {
    if (!comparisonResult) return []
    return filterDifferences(comparisonResult.differences, activeFilters)
  }, [comparisonResult, activeFilters])

  const currentDifference: ComparisonDifference | null =
    filteredDifferences[currentDifferenceIndex] ?? null

  const totalFiltered = filteredDifferences.length

  const hasNext = currentDifferenceIndex < totalFiltered - 1
  const hasPrevious = currentDifferenceIndex > 0

  const goNext = useCallback(() => {
    actions.nextDifference()
  }, [actions])

  const goPrevious = useCallback(() => {
    actions.previousDifference()
  }, [actions])

  const jumpTo = useCallback(
    (id: string) => {
      actions.jumpToDifference(id)
    },
    [actions]
  )

  const goToPage = useCallback(
    (index: number) => {
      actions.setCurrentDifferenceIndex(index)
    },
    [actions]
  )

  return {
    filteredDifferences,
    currentDifference,
    currentDifferenceIndex,
    totalFiltered,
    hasNext,
    hasPrevious,
    goNext,
    goPrevious,
    jumpTo,
    goToPage,
  }
}

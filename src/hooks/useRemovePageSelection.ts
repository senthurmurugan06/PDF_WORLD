// ============================================================
// Remove Pages - Page Selection Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useRemovePagesStore } from "@/store/removePagesStore"

export function useRemovePageSelection(docId: string | null) {
  const documents = useRemovePagesStore((s) => s.documents)
  const pageStates = useRemovePagesStore((s) => s.pageStates)
  const selectedPages = useRemovePagesStore((s) => s.selectedPages)
  const togglePageSelection = useRemovePagesStore((s) => s.actions.togglePageSelection)
  const selectAllPages = useRemovePagesStore((s) => s.actions.selectAllPages)
  const deselectAllPages = useRemovePagesStore((s) => s.actions.deselectAllPages)
  const invertSelection = useRemovePagesStore((s) => s.actions.invertSelection)
  const selectOddPages = useRemovePagesStore((s) => s.actions.selectOddPages)
  const selectEvenPages = useRemovePagesStore((s) => s.actions.selectEvenPages)
  const selectRange = useRemovePagesStore((s) => s.actions.selectRange)

  const doc = useMemo(
    () => documents.find((d) => d.id === docId) || null,
    [documents, docId]
  )

  const states = docId ? pageStates[docId] || [] : []
  const selected = docId ? selectedPages[docId] || [] : []

  const activeCount = states.filter((s) => s === "active").length
  const selectedCount = selected.length
  const allSelected = selectedCount === activeCount && activeCount > 0
  const noneSelected = selectedCount === 0

  const handleToggle = useCallback(
    (pageIndex: number) => {
      if (docId) togglePageSelection(docId, pageIndex)
    },
    [docId, togglePageSelection]
  )

  const handleSelectAll = useCallback(() => {
    if (docId) selectAllPages(docId)
  }, [docId, selectAllPages])

  const handleDeselectAll = useCallback(() => {
    if (docId) deselectAllPages(docId)
  }, [docId, deselectAllPages])

  const handleInvert = useCallback(() => {
    if (docId) invertSelection(docId)
  }, [docId, invertSelection])

  const handleSelectOdd = useCallback(() => {
    if (docId) selectOddPages(docId)
  }, [docId, selectOddPages])

  const handleSelectEven = useCallback(() => {
    if (docId) selectEvenPages(docId)
  }, [docId, selectEvenPages])

  const handleSelectRange = useCallback(
    (start: number, end: number) => {
      if (docId) selectRange(docId, start, end)
    },
    [docId, selectRange]
  )

  return {
    doc,
    states,
    selected,
    activeCount,
    selectedCount,
    allSelected,
    noneSelected,
    togglePageSelection: handleToggle,
    selectAllPages: handleSelectAll,
    deselectAllPages: handleDeselectAll,
    invertSelection: handleInvert,
    selectOddPages: handleSelectOdd,
    selectEvenPages: handleSelectEven,
    selectRange: handleSelectRange,
  }
}

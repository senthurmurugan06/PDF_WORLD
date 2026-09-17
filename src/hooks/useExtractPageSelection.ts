// ============================================================
// Extract Pages - Page Selection Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useExtractPagesStore } from "@/store/extractPagesStore"

export function useExtractPageSelection(docId: string | null) {
  const documents = useExtractPagesStore((s) => s.documents)
  const selectedPages = useExtractPagesStore((s) => s.selectedPages)
  const togglePageSelection = useExtractPagesStore((s) => s.actions.togglePageSelection)
  const selectAllPages = useExtractPagesStore((s) => s.actions.selectAllPages)
  const deselectAllPages = useExtractPagesStore((s) => s.actions.deselectAllPages)
  const invertSelection = useExtractPagesStore((s) => s.actions.invertSelection)
  const selectOddPages = useExtractPagesStore((s) => s.actions.selectOddPages)
  const selectEvenPages = useExtractPagesStore((s) => s.actions.selectEvenPages)
  const selectRange = useExtractPagesStore((s) => s.actions.selectRange)

  const doc = useMemo(
    () => documents.find((d) => d.id === docId) || null,
    [documents, docId]
  )

  const selected = docId ? selectedPages[docId] || [] : []
  const totalPages = doc?.pageCount || 0
  const selectedCount = selected.length
  const allSelected = selectedCount === totalPages && totalPages > 0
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
    selected,
    totalPages,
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

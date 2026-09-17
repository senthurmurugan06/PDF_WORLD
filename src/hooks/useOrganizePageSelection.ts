// ============================================================
// Organize PDF - Selection Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useOrganizePdfStore } from "@/store/organizePdfStore"

export function useOrganizePageSelection(docId: string | null) {
  const documents = useOrganizePdfStore((s) => s.documents)
  const selectedPages = useOrganizePdfStore((s) => s.selectedPages)
  const togglePageSelection = useOrganizePdfStore((s) => s.actions.togglePageSelection)
  const selectPages = useOrganizePdfStore((s) => s.actions.selectPages)
  const deselectPages = useOrganizePdfStore((s) => s.actions.deselectPages)
  const selectAllPages = useOrganizePdfStore((s) => s.actions.selectAllPages)
  const deselectAllPages = useOrganizePdfStore((s) => s.actions.deselectAllPages)
  const invertSelection = useOrganizePdfStore((s) => s.actions.invertSelection)
  const selectOddPages = useOrganizePdfStore((s) => s.actions.selectOddPages)
  const selectEvenPages = useOrganizePdfStore((s) => s.actions.selectEvenPages)
  const selectRange = useOrganizePdfStore((s) => s.actions.selectRange)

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
    selectPages: docId ? (indices: readonly number[]) => selectPages(docId, indices) : () => {},
    deselectPages: docId ? (indices: readonly number[]) => deselectPages(docId, indices) : () => {},
    selectAllPages: handleSelectAll,
    deselectAllPages: handleDeselectAll,
    invertSelection: handleInvert,
    selectOddPages: handleSelectOdd,
    selectEvenPages: handleSelectEven,
    selectRange: handleSelectRange,
  }
}

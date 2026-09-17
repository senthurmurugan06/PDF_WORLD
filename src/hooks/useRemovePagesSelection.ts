// ============================================================
// Remove Pages - Page Selection Hook
// ============================================================

import { useCallback, useMemo, useState } from "react"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { getSelectionDescription } from "@/lib/selectionUtils"
import type { RemovePageInfo } from "@/types/removePages"

export function useRemovePagesSelection() {
  const documents = useRemovePagesStore((s) => s.documents)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const selectedPages = useRemovePagesStore((s) => s.selectedPages)
  const settings = useRemovePagesStore((s) => s.settings)
  const togglePageSelection = useRemovePagesStore((s) => s.actions.togglePageSelection)
  const selectPages = useRemovePagesStore((s) => s.actions.selectPages)
  const selectAllPages = useRemovePagesStore((s) => s.actions.selectAllPages)
  const deselectAllPages = useRemovePagesStore((s) => s.actions.deselectAllPages)
  const invertSelection = useRemovePagesStore((s) => s.actions.invertSelection)
  const selectOddPages = useRemovePagesStore((s) => s.actions.selectOddPages)
  const selectEvenPages = useRemovePagesStore((s) => s.actions.selectEvenPages)

  const document = useMemo(
    () => (activeDocumentId ? documents.find((d) => d.id === activeDocumentId) || null : null),
    [documents, activeDocumentId]
  )

  const activePages = useMemo(
    () => document?.pages.filter((p: RemovePageInfo) => p.state === "active") || [],
    [document]
  )

  const removedPages = useMemo(
    () => document?.pages.filter((p: RemovePageInfo) => p.state === "removed") || [],
    [document]
  )

  const selectedPageIndices = useMemo(
    () => (activeDocumentId ? selectedPages[activeDocumentId] || [] : []),
    [selectedPages, activeDocumentId]
  )

  const selectedCount = selectedPageIndices.length
  const activeCount = activePages.length
  const removedCount = removedPages.length
  const allSelected = activeCount > 0 && selectedCount === activeCount
  const noneSelected = selectedCount === 0
  const someSelected = selectedCount > 0 && !allSelected

  const selectionDescription = useMemo(
    () => getSelectionDescription(document?.pages || [], selectedPageIndices),
    [document, selectedPageIndices]
  )

  const [_customRange, setCustomRange] = useState("")
  const [_everyNValue, setEveryNValue] = useState(2)

  const handleSelectPage = useCallback(
    (pageIndex: number, _ctrlKey?: boolean, _shiftKey?: boolean) => {
      if (activeDocumentId) {
        togglePageSelection(activeDocumentId, pageIndex)
      }
    },
    [activeDocumentId, togglePageSelection]
  )

  const handleSelectAll = useCallback(() => {
    if (activeDocumentId) selectAllPages(activeDocumentId)
  }, [activeDocumentId, selectAllPages])

  const handleDeselectAll = useCallback(() => {
    if (activeDocumentId) deselectAllPages(activeDocumentId)
  }, [activeDocumentId, deselectAllPages])

  const handleInvertSelection = useCallback(() => {
    if (activeDocumentId) invertSelection(activeDocumentId)
  }, [activeDocumentId, invertSelection])

  const handleSelectOdd = useCallback(() => {
    if (activeDocumentId) selectOddPages(activeDocumentId)
  }, [activeDocumentId, selectOddPages])

  const handleSelectEven = useCallback(() => {
    if (activeDocumentId) selectEvenPages(activeDocumentId)
  }, [activeDocumentId, selectEvenPages])

  const handleSelectFirst = useCallback(() => {
    if (activeDocumentId && activePages.length > 0) {
      selectPages(activeDocumentId, [activePages[0].index])
    }
  }, [activeDocumentId, activePages, selectPages])

  const handleSelectLast = useCallback(() => {
    if (activeDocumentId && activePages.length > 0) {
      selectPages(activeDocumentId, [activePages[activePages.length - 1].index])
    }
  }, [activeDocumentId, activePages, selectPages])

  const handleSelectBlank = useCallback(() => {
    if (activeDocumentId) {
      const blankIndices = activePages.filter((p: RemovePageInfo) => p.isBlank).map((p: RemovePageInfo) => p.index)
      selectPages(activeDocumentId, blankIndices)
    }
  }, [activeDocumentId, activePages, selectPages])

  const handleSelectByMode = useCallback(
    (_mode: string) => {},
    []
  )

  return {
    document,
    activePages,
    removedPages,
    selectedPageIndices,
    selectedCount,
    activeCount,
    removedCount,
    allSelected,
    noneSelected,
    someSelected,
    selectionDescription,
    selectionSettings: settings,
    selectPage: handleSelectPage,
    selectAll: handleSelectAll,
    deselectAll: handleDeselectAll,
    invertSelection: handleInvertSelection,
    selectByMode: handleSelectByMode,
    selectOdd: handleSelectOdd,
    selectEven: handleSelectEven,
    selectFirst: handleSelectFirst,
    selectLast: handleSelectLast,
    selectBlank: handleSelectBlank,
    setCustomRange,
    setEveryNValue,
  }
}

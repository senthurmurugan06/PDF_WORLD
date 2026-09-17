// ============================================================
// Split PDF - Page Selection Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useSplitPdfStore } from "@/store/splitPdfStore"

export function usePageSelection(fileId: string | null) {
  const files = useSplitPdfStore((s) => s.files)
  const togglePageSelection = useSplitPdfStore((s) => s.actions.togglePageSelection)
  const selectAllPages = useSplitPdfStore((s) => s.actions.selectAllPages)
  const deselectAllPages = useSplitPdfStore((s) => s.actions.deselectAllPages)
  const setPageSelectionMode = useSplitPdfStore((s) => s.actions.setPageSelectionMode)
  const rotatePage = useSplitPdfStore((s) => s.actions.rotatePage)

  const file = useMemo(() => files.find((f) => f.id === fileId) || null, [files, fileId])

  const selectedCount = file?.selectedPages.length || 0
  const allSelected = file ? selectedCount === file.pageCount : false
  const noneSelected = selectedCount === 0
  const someSelected = selectedCount > 0 && !allSelected

  const handleToggle = useCallback(
    (pageIndex: number) => {
      if (fileId) togglePageSelection(fileId, pageIndex)
    },
    [fileId, togglePageSelection]
  )

  const handleSelectAll = useCallback(() => {
    if (fileId) selectAllPages(fileId)
  }, [fileId, selectAllPages])

  const handleDeselectAll = useCallback(() => {
    if (fileId) deselectAllPages(fileId)
  }, [fileId, deselectAllPages])

  const handleSetMode = useCallback(
    (mode: string) => {
      if (fileId) setPageSelectionMode(fileId, mode)
    },
    [fileId, setPageSelectionMode]
  )

  const handleRotate = useCallback(
    (pageIndex: number, direction: "left" | "right") => {
      if (fileId) rotatePage(fileId, pageIndex, direction)
    },
    [fileId, rotatePage]
  )

  return {
    file,
    selectedCount,
    allSelected,
    noneSelected,
    someSelected,
    togglePageSelection: handleToggle,
    selectAllPages: handleSelectAll,
    deselectAllPages: handleDeselectAll,
    setPageSelectionMode: handleSetMode,
    rotatePage: handleRotate,
  }
}

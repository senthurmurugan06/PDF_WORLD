// ============================================================
// Excel to PDF - Preview Hook
// ============================================================

import { useCallback } from "react"
import { useExcelToPdfStore } from "@/store/excelToPdfStore"

export function useWorkbookPreview() {
  const showPreview = useExcelToPdfStore((s) => s.showPreview)
  const previewWorkbookId = useExcelToPdfStore((s) => s.previewWorkbookId)
  const previewSheetIndex = useExcelToPdfStore((s) => s.previewSheetIndex)
  const workbooks = useExcelToPdfStore((s) => s.workbooks)
  const openPreview = useExcelToPdfStore((s) => s.actions.openPreview)
  const closePreview = useExcelToPdfStore((s) => s.actions.closePreview)
  const setPreviewSheet = useExcelToPdfStore((s) => s.actions.setPreviewSheet)

  const currentWorkbook = workbooks.find((wb) => wb.id === previewWorkbookId) || null
  const currentSheets = currentWorkbook?.worksheets || []
  const currentSheet = currentSheets[previewSheetIndex] || null

  const goToNext = useCallback(() => {
    if (previewSheetIndex < currentSheets.length - 1) {
      setPreviewSheet(previewSheetIndex + 1)
    }
  }, [previewSheetIndex, currentSheets.length, setPreviewSheet])

  const goToPrev = useCallback(() => {
    if (previewSheetIndex > 0) {
      setPreviewSheet(previewSheetIndex - 1)
    }
  }, [previewSheetIndex, setPreviewSheet])

  return {
    showPreview,
    currentWorkbook,
    currentSheets,
    currentSheet,
    currentSheetIndex: previewSheetIndex,
    goToNext,
    goToPrev,
    openPreview,
    closePreview,
    setPreviewSheet,
  }
}

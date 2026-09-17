// ============================================================
// PDF to Excel - Preview Hook
// ============================================================

import { useCallback } from "react"
import { usePdfToExcelStore } from "@/store/pdfToExcelStore"

export function usePdfExcelPreview() {
  const previewFileId = usePdfToExcelStore((s) => s.previewFileId)
  const previewPageIndex = usePdfToExcelStore((s) => s.previewPageIndex)
  const files = usePdfToExcelStore((s) => s.files)
  const openPreview = usePdfToExcelStore((s) => s.actions.openPreview)
  const closePreview = usePdfToExcelStore((s) => s.actions.closePreview)
  const setPreviewPage = usePdfToExcelStore((s) => s.actions.setPreviewPage)

  const currentFile = files.find((f) => f.id === previewFileId) || null
  const currentPage = currentFile?.pages[previewPageIndex] || null

  const goToNext = useCallback(() => {
    if (currentFile && previewPageIndex < currentFile.pageCount - 1) {
      setPreviewPage(previewPageIndex + 1)
    }
  }, [currentFile, previewPageIndex, setPreviewPage])

  const goToPrev = useCallback(() => {
    if (previewPageIndex > 0) {
      setPreviewPage(previewPageIndex - 1)
    }
  }, [previewPageIndex, setPreviewPage])

  return { currentFile, currentPage, currentPageIndex: previewPageIndex, goToNext, goToPrev, openPreview, closePreview, setPreviewPage }
}

// ============================================================
// PDF to Word - Preview Hook
// ============================================================

import { useCallback } from "react"
import { usePdfToWordStore } from "@/store/pdfToWordStore"

export function usePdfWordPreview() {
  const previewFileId = usePdfToWordStore((s) => s.previewFileId)
  const previewPageIndex = usePdfToWordStore((s) => s.previewPageIndex)
  const files = usePdfToWordStore((s) => s.files)
  const openPreview = usePdfToWordStore((s) => s.actions.openPreview)
  const closePreview = usePdfToWordStore((s) => s.actions.closePreview)
  const setPreviewPage = usePdfToWordStore((s) => s.actions.setPreviewPage)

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

  return {
    currentFile,
    currentPage,
    currentPageIndex: previewPageIndex,
    goToNext,
    goToPrev,
    openPreview,
    closePreview,
    setPreviewPage,
  }
}

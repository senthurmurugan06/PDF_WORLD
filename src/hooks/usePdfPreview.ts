// ============================================================
// PDF to Image - Preview Hook
// ============================================================

import { useCallback } from "react"
import { usePdfToImageStore } from "@/store/pdfToImageStore"

export function usePdfPreview() {
  const previewFileId = usePdfToImageStore((s) => s.previewFileId)
  const previewPageIndex = usePdfToImageStore((s) => s.previewPageIndex)
  const files = usePdfToImageStore((s) => s.files)
  const openPreview = usePdfToImageStore((s) => s.actions.openPreview)
  const closePreview = usePdfToImageStore((s) => s.actions.closePreview)
  const setPreviewPage = usePdfToImageStore((s) => s.actions.setPreviewPage)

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

// ============================================================
// Split PDF - Preview Hook
// ============================================================

import { useCallback } from "react"
import { useSplitPdfStore } from "@/store/splitPdfStore"

export function useSplitPdfPreview() {
  const previewFileId = useSplitPdfStore((s) => s.previewFileId)
  const previewPageIndex = useSplitPdfStore((s) => s.previewPageIndex)
  const files = useSplitPdfStore((s) => s.files)
  const openPreview = useSplitPdfStore((s) => s.actions.openPreview)
  const closePreview = useSplitPdfStore((s) => s.actions.closePreview)
  const setPreviewPage = useSplitPdfStore((s) => s.actions.setPreviewPage)

  const previewFile = files.find((f) => f.id === previewFileId) || null
  const currentPage = previewFile?.pages[previewPageIndex] || null

  const goToNextPage = useCallback(() => {
    if (previewFile && previewPageIndex < previewFile.pageCount - 1) {
      setPreviewPage(previewPageIndex + 1)
    }
  }, [previewFile, previewPageIndex, setPreviewPage])

  const goToPrevPage = useCallback(() => {
    if (previewPageIndex > 0) {
      setPreviewPage(previewPageIndex - 1)
    }
  }, [previewPageIndex, setPreviewPage])

  return {
    previewFile,
    currentPage,
    previewPageIndex,
    previewFileId,
    openPreview,
    closePreview,
    goToNextPage,
    goToPrevPage,
    setPreviewPage,
  }
}

// ============================================================
// PDF to PDF/A - Preview Hook
// ============================================================

import { useCallback } from "react"
import { usePdfAToPdfStore } from "@/store/pdfAToPdfStore"

export function usePdfAPreview() {
  const previewFileId = usePdfAToPdfStore((s) => s.previewFileId)
  const previewPageIndex = usePdfAToPdfStore((s) => s.previewPageIndex)
  const files = usePdfAToPdfStore((s) => s.files)
  const openPreview = usePdfAToPdfStore((s) => s.actions.openPreview)
  const closePreview = usePdfAToPdfStore((s) => s.actions.closePreview)
  const setPreviewPage = usePdfAToPdfStore((s) => s.actions.setPreviewPage)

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

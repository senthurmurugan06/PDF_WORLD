// ============================================================
// PDF to PowerPoint - Preview Hook
// ============================================================

import { useCallback } from "react"
import { usePdfToPptStore } from "@/store/pdfToPptStore"

export function usePdfToPptPreview() {
  const previewFileId = usePdfToPptStore((s) => s.previewFileId)
  const previewPageIndex = usePdfToPptStore((s) => s.previewPageIndex)
  const files = usePdfToPptStore((s) => s.files)
  const openPreview = usePdfToPptStore((s) => s.actions.openPreview)
  const closePreview = usePdfToPptStore((s) => s.actions.closePreview)
  const setPreviewPage = usePdfToPptStore((s) => s.actions.setPreviewPage)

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

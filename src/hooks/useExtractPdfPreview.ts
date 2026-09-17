// ============================================================
// Extract Pages - Preview Hook
// ============================================================

import { useCallback } from "react"
import { useExtractPagesStore } from "@/store/extractPagesStore"

export function useExtractPdfPreview() {
  const documents = useExtractPagesStore((s) => s.documents)
  const activeDocumentId = useExtractPagesStore((s) => s.activeDocumentId)
  const previewPageIndex = useExtractPagesStore((s) => s.previewPageIndex)
  const zoom = useExtractPagesStore((s) => s.zoom)
  const setPreviewPage = useExtractPagesStore((s) => s.actions.setPreviewPage)
  const setZoom = useExtractPagesStore((s) => s.actions.setZoom)

  const activeDocument = documents.find((d) => d.id === activeDocumentId) || null
  const currentPage = activeDocument?.pages[previewPageIndex] || null

  const goToNextPage = useCallback(() => {
    if (activeDocument && previewPageIndex < activeDocument.pageCount - 1) {
      setPreviewPage(previewPageIndex + 1)
    }
  }, [activeDocument, previewPageIndex, setPreviewPage])

  const goToPrevPage = useCallback(() => {
    if (previewPageIndex > 0) {
      setPreviewPage(previewPageIndex - 1)
    }
  }, [previewPageIndex, setPreviewPage])

  const goToFirstPage = useCallback(() => {
    setPreviewPage(0)
  }, [setPreviewPage])

  const goToLastPage = useCallback(() => {
    if (activeDocument) {
      setPreviewPage(activeDocument.pageCount - 1)
    }
  }, [activeDocument, setPreviewPage])

  const zoomIn = useCallback(() => {
    setZoom(zoom + 0.25)
  }, [zoom, setZoom])

  const zoomOut = useCallback(() => {
    setZoom(zoom - 0.25)
  }, [zoom, setZoom])

  const resetZoom = useCallback(() => {
    setZoom(1)
  }, [setZoom])

  return {
    activeDocument,
    currentPage,
    previewPageIndex,
    zoom,
    goToNextPage,
    goToPrevPage,
    goToFirstPage,
    goToLastPage,
    zoomIn,
    zoomOut,
    resetZoom,
    setPreviewPage,
  }
}

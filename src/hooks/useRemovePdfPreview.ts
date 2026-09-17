// ============================================================
// Remove Pages - Preview Hook
// ============================================================

import { useCallback } from "react"
import { useRemovePagesStore } from "@/store/removePagesStore"

export function useRemovePdfPreview() {
  const documents = useRemovePagesStore((s) => s.documents)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const previewPageIndex = useRemovePagesStore((s) => s.previewPageIndex)
  const zoom = useRemovePagesStore((s) => s.zoom)
  const setPreviewPage = useRemovePagesStore((s) => s.actions.setPreviewPage)
  const setZoom = useRemovePagesStore((s) => s.actions.setZoom)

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

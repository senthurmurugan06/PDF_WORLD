// ============================================================
// Organize PDF - Preview Hook
// ============================================================

import { useCallback } from "react"
import { useOrganizePdfStore } from "@/store/organizePdfStore"

export function useOrganizePdfPreview() {
  const documents = useOrganizePdfStore((s) => s.documents)
  const activeDocumentId = useOrganizePdfStore((s) => s.activeDocumentId)
  const previewPageIndex = useOrganizePdfStore((s) => s.previewPageIndex)
  const zoom = useOrganizePdfStore((s) => s.zoom)
  const pageOrder = useOrganizePdfStore((s) => s.pageOrder)
  const pageRotations = useOrganizePdfStore((s) => s.pageRotations)
  const setPreviewPage = useOrganizePdfStore((s) => s.actions.setPreviewPage)
  const setZoom = useOrganizePdfStore((s) => s.actions.setZoom)

  const activeDocument = documents.find((d) => d.id === activeDocumentId) || null
  const order = activeDocumentId ? (pageOrder[activeDocumentId] || []) : []
  const rotations = activeDocumentId ? (pageRotations[activeDocumentId] || []) : []
  const currentPageIndex = order[previewPageIndex]
  const currentPage = activeDocument?.pages[currentPageIndex] || null
  const currentRotation = currentPageIndex !== undefined ? (rotations[currentPageIndex] || 0) : 0

  const totalPages = order.length

  const goToNextPage = useCallback(() => {
    if (previewPageIndex < totalPages - 1) {
      setPreviewPage(previewPageIndex + 1)
    }
  }, [previewPageIndex, totalPages, setPreviewPage])

  const goToPrevPage = useCallback(() => {
    if (previewPageIndex > 0) {
      setPreviewPage(previewPageIndex - 1)
    }
  }, [previewPageIndex, setPreviewPage])

  const goToFirstPage = useCallback(() => {
    setPreviewPage(0)
  }, [setPreviewPage])

  const goToLastPage = useCallback(() => {
    setPreviewPage(totalPages - 1)
  }, [totalPages, setPreviewPage])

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
    currentRotation,
    previewPageIndex,
    totalPages,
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

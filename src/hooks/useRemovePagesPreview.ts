// ============================================================
// Remove Pages - Preview Hook
// ============================================================

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { ClientPdfPageManagementEngine } from "@/lib/pdfPageManagementEngine"

let previewEngine: ClientPdfPageManagementEngine | null = null

function getPreviewEngine(): ClientPdfPageManagementEngine {
  if (!previewEngine) previewEngine = new ClientPdfPageManagementEngine()
  return previewEngine
}

export function useRemovePagesPreview() {
  const documents = useRemovePagesStore((s) => s.documents)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const previewPageIndex = useRemovePagesStore((s) => s.previewPageIndex)
  const zoom = useRemovePagesStore((s) => s.zoom)
  const setPreviewPage = useRemovePagesStore((s) => s.actions.setPreviewPage)
  const setZoom = useRemovePagesStore((s) => s.actions.setZoom)

  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)

  const document = useMemo(
    () => (activeDocumentId ? documents.find((d) => d.id === activeDocumentId) || null : null),
    [documents, activeDocumentId]
  )

  const currentPage = document?.pages[previewPageIndex] || null

  // Load preview when page or scale changes
  useEffect(() => {
    if (!document || !currentPage || currentPage.state !== "active") {
      setPreviewImageUrl(null)
      return
    }

    let cancelled = false
    setIsLoadingPreview(true)
    setPreviewError(null)

    const width = Math.round((currentPage.width || 800) * zoom)
    const height = Math.round((currentPage.height || 1100) * zoom)

    getPreviewEngine()
      .renderPagePreview(document.file, currentPage.index, width, height, document.password || undefined)
      .then((url: string) => {
        if (!cancelled) {
          setPreviewImageUrl(url)
          setIsLoadingPreview(false)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setPreviewError(err instanceof Error ? err.message : "Failed to render page")
          setIsLoadingPreview(false)
        }
      })

    return () => { cancelled = true }
  }, [document, currentPage, zoom])

  const goToNextPage = useCallback(() => {
    if (document && previewPageIndex < document.pageCount - 1) {
      setPreviewPage(previewPageIndex + 1)
    }
  }, [document, previewPageIndex, setPreviewPage])

  const goToPrevPage = useCallback(() => {
    if (previewPageIndex > 0) {
      setPreviewPage(previewPageIndex - 1)
    }
  }, [previewPageIndex, setPreviewPage])

  const goToFirstPage = useCallback(() => {
    setPreviewPage(0)
  }, [setPreviewPage])

  const goToLastPage = useCallback(() => {
    if (document) {
      setPreviewPage(document.pageCount - 1)
    }
  }, [document, setPreviewPage])

  const zoomIn = useCallback(() => {
    setZoom(zoom + 0.25)
  }, [zoom, setZoom])

  const zoomOut = useCallback(() => {
    setZoom(zoom - 0.25)
  }, [zoom, setZoom])

  const zoomToFit = useCallback(() => {
    setZoom(1)
  }, [setZoom])

  return {
    document,
    currentPage,
    previewPageIndex,
    previewScale: zoom,
    previewImageUrl,
    isLoadingPreview,
    previewError,
    goToNextPage,
    goToPrevPage,
    goToFirstPage,
    goToLastPage,
    zoomIn,
    zoomOut,
    zoomToFit,
    setPreviewPage,
    setPreviewScale: setZoom,
  }
}

// ============================================================
// Unlock PDF - Preview Hook
// ============================================================

import { useCallback, useEffect, useState, useRef } from "react"
import { useUnlockPdfStore } from "@/store/unlockPdfStore"
import { pdfjsLib } from "@/lib/pdfjs"

export function useUnlockPdfPreview() {
  const previewFileId = useUnlockPdfStore((s) => s.previewFileId)
  const files = useUnlockPdfStore((s) => s.files)
  const setCurrentPage = useUnlockPdfStore((s) => s.actions.setCurrentPage)
  const setZoom = useUnlockPdfStore((s) => s.actions.setZoom)

  const previewFile = files.find((f) => f.id === previewFileId) || null
  const [renderedPages, setRenderedPages] = useState<
    Record<number, string>
  >({})
  const [isRendering, setIsRendering] = useState(false)
  const canvasContainerRef = useRef<HTMLDivElement>(null)
  const renderingDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null)

  const currentPage = previewFile?.currentPage ?? 0
  const zoom = previewFile?.zoom ?? 1
  const pageCount = previewFile?.pageCount ?? 0

  const goToPage = useCallback(
    (page: number) => {
      if (previewFileId && page >= 0 && page < pageCount) {
        setCurrentPage(previewFileId, page)
      }
    },
    [previewFileId, pageCount, setCurrentPage]
  )

  const goToNextPage = useCallback(() => {
    goToPage(currentPage + 1)
  }, [goToPage, currentPage])

  const goToPrevPage = useCallback(() => {
    goToPage(currentPage - 1)
  }, [goToPage, currentPage])

  const handleZoomIn = useCallback(() => {
    if (previewFileId) {
      const newZoom = Math.min(zoom + 0.25, 4)
      setZoom(previewFileId, newZoom)
    }
  }, [previewFileId, zoom, setZoom])

  const handleZoomOut = useCallback(() => {
    if (previewFileId) {
      const newZoom = Math.max(zoom - 0.25, 0.25)
      setZoom(previewFileId, newZoom)
    }
  }, [previewFileId, zoom, setZoom])

  const handleZoomReset = useCallback(() => {
    if (previewFileId) {
      setZoom(previewFileId, 1)
    }
  }, [previewFileId, setZoom])

  useEffect(() => {
    if (!previewFile || !previewFile.file) {
      setRenderedPages({})
      return
    }

    let cancelled = false

    const renderPages = async () => {
      setIsRendering(true)
      setRenderedPages({})

      try {
        if (renderingDocRef.current) {
          if (
            typeof (renderingDocRef.current as any).destroy === "function"
          ) {
            (renderingDocRef.current as any).destroy()
          }
          renderingDocRef.current = null
        }

        const arrayBuffer = await previewFile.file.arrayBuffer()
        const doc = await pdfjsLib.getDocument({
          data: arrayBuffer,
          password: previewFile.password || undefined,
        }).promise

        if (cancelled) {
          if (typeof (doc as any).destroy === "function") (doc as any).destroy()
          return
        }

        renderingDocRef.current = doc
        const maxPages = Math.min(doc.numPages, 20)
        const pages: Record<number, string> = {}

        for (let i = 0; i < maxPages; i++) {
          if (cancelled) break

          const page = await doc.getPage(i + 1)
          if (cancelled) {
            if (typeof (doc as any).destroy === "function") (doc as any).destroy()
            return
          }

          const viewport = page.getViewport({ scale: 0.5 })
          const canvas = document.createElement("canvas")
          canvas.width = viewport.width
          canvas.height = viewport.height
          const ctx = canvas.getContext("2d")
          if (ctx) {
            await page.render({
              canvasContext: ctx as any,
              viewport,
            } as any).promise
            pages[i] = canvas.toDataURL("image/jpeg", 0.6)
          }
        }

        if (!cancelled) {
          setRenderedPages(pages)
        }
      } catch {
        // PDF may be password-protected or invalid
      } finally {
        if (!cancelled) setIsRendering(false)
      }
    }

    renderPages()

    return () => {
      cancelled = true
      if (renderingDocRef.current) {
        if (typeof (renderingDocRef.current as any).destroy === "function") {
          (renderingDocRef.current as any).destroy()
        }
        renderingDocRef.current = null
      }
    }
  }, [previewFile])

  return {
    previewFile,
    renderedPages,
    isRendering,
    currentPage,
    zoom,
    pageCount,
    canvasContainerRef,
    goToPage,
    goToNextPage,
    goToPrevPage,
    zoomIn: handleZoomIn,
    zoomOut: handleZoomOut,
    zoomReset: handleZoomReset,
  }
}

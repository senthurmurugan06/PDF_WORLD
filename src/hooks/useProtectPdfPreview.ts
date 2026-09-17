// ============================================================
// Protect PDF - Preview Hook
// ============================================================

import { useEffect, useState, useRef } from "react"
import { useProtectPdfStore } from "@/store/protectPdfStore"
import { pdfjsLib } from "@/lib/pdfjs"

export function useProtectPdfPreview() {
  const previewFileId = useProtectPdfStore((s) => s.previewFileId)
  const files = useProtectPdfStore((s) => s.files)
  const setCurrentPage = useProtectPdfStore((s) => s.actions.setCurrentPage)
  const setZoom = useProtectPdfStore((s) => s.actions.setZoom)

  const previewFile = files.find((f) => f.id === previewFileId) || null
  const [renderedPages, setRenderedPages] = useState<
    Record<number, string>
  >({})
  const [isRendering, setIsRendering] = useState(false)
  const renderingDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null)

  const currentPage = previewFile?.currentPage ?? 0
  const zoom = previewFile?.zoom ?? 1
  const pageCount = previewFile?.pageCount ?? 0

  const goToPage = (page: number) => {
    if (previewFileId && page >= 0 && page < pageCount) {
      setCurrentPage(previewFileId, page)
    }
  }

  const goToNextPage = () => goToPage(currentPage + 1)
  const goToPrevPage = () => goToPage(currentPage - 1)

  const zoomIn = () => {
    if (previewFileId) {
      setZoom(previewFileId, Math.min(zoom + 0.25, 4))
    }
  }

  const zoomOut = () => {
    if (previewFileId) {
      setZoom(previewFileId, Math.max(zoom - 0.25, 0.25))
    }
  }

  const zoomReset = () => {
    if (previewFileId) {
      setZoom(previewFileId, 1)
    }
  }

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
          if (typeof (renderingDocRef.current as unknown as Record<string, unknown>).destroy === "function") {
            (renderingDocRef.current as unknown as { destroy: () => void }).destroy()
          }
          renderingDocRef.current = null
        }

        const arrayBuffer = await previewFile.file.arrayBuffer()
        const doc = await pdfjsLib.getDocument({
          data: arrayBuffer,
        }).promise

        if (cancelled) {
          if (typeof (doc as unknown as Record<string, unknown>).destroy === "function") {
            (doc as unknown as { destroy: () => void }).destroy()
          }
          return
        }

        renderingDocRef.current = doc
        const maxPages = Math.min(doc.numPages, 20)
        const pages: Record<number, string> = {}

        for (let i = 0; i < maxPages; i++) {
          if (cancelled) break

          const page = await doc.getPage(i + 1)
          if (cancelled) {
            if (typeof (doc as unknown as Record<string, unknown>).destroy === "function") {
              (doc as unknown as { destroy: () => void }).destroy()
            }
            return
          }

          const viewport = page.getViewport({ scale: 0.5 })
          const canvas = document.createElement("canvas")
          canvas.width = viewport.width
          canvas.height = viewport.height
          const ctx = canvas.getContext("2d")
          if (ctx) {
            await page.render({
              canvasContext: ctx as unknown as CanvasRenderingContext2D,
              viewport,
            } as any).promise
            pages[i] = canvas.toDataURL("image/jpeg", 0.6)
          }
        }

        if (!cancelled) {
          setRenderedPages(pages)
        }
      } catch {
        // PDF may be invalid or too large
      } finally {
        if (!cancelled) setIsRendering(false)
      }
    }

    renderPages()

    return () => {
      cancelled = true
      if (renderingDocRef.current) {
        if (typeof (renderingDocRef.current as unknown as Record<string, unknown>).destroy === "function") {
          (renderingDocRef.current as unknown as { destroy: () => void }).destroy()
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
    renderedPageEntries: Object.entries(renderedPages),
    goToPage,
    goToNextPage,
    goToPrevPage,
    zoomIn,
    zoomOut,
    zoomReset,
  }
}

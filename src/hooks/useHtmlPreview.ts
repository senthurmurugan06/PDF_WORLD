// ============================================================
// HTML to PDF - Preview Hook
// ============================================================

import { useEffect, useRef, useCallback } from "react"
import { useHtmlToPdfStore } from "@/store/htmlToPdfStore"
import { generateFullHtml } from "@/lib/htmlUtils"

export function useHtmlPreview() {
  const htmlContent = useHtmlToPdfStore((s) => s.htmlContent)
  const cssContent = useHtmlToPdfStore((s) => s.cssContent)
  const jsContent = useHtmlToPdfStore((s) => s.jsContent)
  const previewWidth = useHtmlToPdfStore((s) => s.previewWidth)
  const previewHeight = useHtmlToPdfStore((s) => s.previewHeight)
  const previewZoom = useHtmlToPdfStore((s) => s.previewZoom)
  const setPreviewSize = useHtmlToPdfStore((s) => s.actions.setPreviewSize)
  const setPreviewZoom = useHtmlToPdfStore((s) => s.actions.setPreviewZoom)
  const containerRef = useRef<HTMLDivElement>(null)

  const refreshPreview = useCallback(() => {
    if (!containerRef.current) return

    const fullHtml = generateFullHtml(htmlContent, cssContent || undefined, jsContent || undefined)

    const iframe = containerRef.current.querySelector("iframe")
    if (!iframe) {
      const newIframe = document.createElement("iframe")
      newIframe.style.width = "100%"
      newIframe.style.height = "100%"
      newIframe.style.border = "none"
      newIframe.style.background = "white"
      containerRef.current.innerHTML = ""
      containerRef.current.appendChild(newIframe)

      const doc = newIframe.contentDocument
      if (doc) {
        doc.open()
        doc.write(fullHtml)
        doc.close()
      }
    } else {
      const doc = iframe.contentDocument || iframe.contentWindow?.document
      if (doc) {
        doc.open()
        doc.write(fullHtml)
        doc.close()
      }
    }
  }, [htmlContent, cssContent, jsContent])

  useEffect(() => {
    const timer = setTimeout(refreshPreview, 300)
    return () => clearTimeout(timer)
  }, [refreshPreview])

  return {
    containerRef,
    previewWidth,
    previewHeight,
    previewZoom,
    setPreviewSize,
    setPreviewZoom,
    refreshPreview,
  }
}

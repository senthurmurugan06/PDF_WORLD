// ============================================================
// Compare PDF - Overlay Viewer
// ============================================================

import { useEffect, useRef, useState } from "react"
import { pdfjsLib } from "@/lib/pdfjs"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Loader2 } from "lucide-react"
import type { ComparisonDifference } from "@/types/comparePdf"
import type { PDFDocumentProxy } from "pdfjs-dist"

interface OverlayViewerProps {
  originalFile: File | null
  revisedFile: File | null
  differences: readonly ComparisonDifference[]
  currentDifference: ComparisonDifference | null
  showDifferences: boolean
}

export function OverlayViewer({
  originalFile,
  revisedFile,
}: OverlayViewerProps) {
  const origCanvasRef = useRef<HTMLCanvasElement>(null)
  const revCanvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [zoom, setZoom] = useState(1.5)
  const [opacity, setOpacity] = useState(0.5)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!originalFile || !revisedFile) return
    let cancelled = false

    async function render() {
      setLoading(true)
      try {
        const [origBuffer, revBuffer] = await Promise.all([
          originalFile!.arrayBuffer(),
          revisedFile!.arrayBuffer(),
        ])

        if (cancelled) return

        const [origDoc, revDoc] = await Promise.all([
          pdfjsLib.getDocument({ data: origBuffer }).promise,
          pdfjsLib.getDocument({ data: revBuffer }).promise,
        ])

        if (cancelled) return

        const maxPages = Math.max(origDoc.numPages, revDoc.numPages)
        setTotalPages(maxPages)
        const safePage = Math.min(currentPage, maxPages)

        await Promise.all([
          renderPage(origDoc, safePage, origCanvasRef.current, zoom),
          renderPage(revDoc, safePage, revCanvasRef.current, zoom),
        ])

      } catch (err) {
        console.error("Overlay render error:", err)
      } finally {
        setLoading(false)
      }
    }

    render()
    return () => { cancelled = true }
  }, [originalFile, revisedFile, currentPage, zoom])

  return (
    <div className="flex flex-col h-full bg-muted/30">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setCurrentPage(Math.max(1, currentPage - 1))} disabled={currentPage <= 1}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium">Page {currentPage} of {totalPages}</span>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))} disabled={currentPage >= totalPages}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Opacity:</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={opacity}
              onChange={(e) => setOpacity(parseFloat(e.target.value))}
              className="w-24"
            />
            <span className="text-xs text-muted-foreground w-8">{Math.round(opacity * 100)}%</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom(Math.max(0.5, zoom - 0.25))} disabled={zoom <= 0.5}>
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="text-sm text-muted-foreground w-12 text-center">{Math.round(zoom * 100)}%</span>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom(Math.min(3, zoom + 0.25))} disabled={zoom >= 3}>
              <ZoomIn className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/50 z-10">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      )}

      <div ref={containerRef} className="flex-1 overflow-auto p-4 flex items-start justify-center">
        <div className="relative bg-white shadow-lg">
          <canvas ref={origCanvasRef} className="block" />
          <canvas
            ref={revCanvasRef}
            className="block absolute top-0 left-0"
            style={{ opacity }}
          />
        </div>
      </div>
    </div>
  )
}

async function renderPage(
  doc: PDFDocumentProxy,
  pageNum: number,
  canvas: HTMLCanvasElement | null,
  scale: number
): Promise<void> {
  if (!canvas) return
  const page = await doc.getPage(pageNum)
  const viewport = page.getViewport({ scale })
  canvas.width = viewport.width
  canvas.height = viewport.height
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: ctx, viewport } as never).promise
}

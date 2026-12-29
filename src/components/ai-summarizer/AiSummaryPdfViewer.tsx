// ============================================================
// AI Summarizer - PDF Viewer Component
// Displays PDF thumbnails and preview
// ============================================================

import { useCallback, useEffect, useRef, useState } from "react"
import * as pdfjsLib from "pdfjs-dist"
import { useShallow } from "zustand/react/shallow"
import { useAiSummarizerStore } from "@/store/aiSummarizerStore"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  FileText,
  Loader2,
} from "lucide-react"

export function AiSummaryPdfViewer() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [thumbnails, setThumbnails] = useState<string[]>([])
  const [loadingThumbnails, setLoadingThumbnails] = useState(false)

  const { files, selectedFileId } = useAiSummarizerStore(useShallow((s) => ({
    files: s.files,
    selectedFileId: s.selectedFileId,
  })))

  const selectedFile = files.find((f) => f.id === selectedFileId)

  useEffect(() => {
    if (!selectedFile) {
      setThumbnails([])
      setTotalPages(0)
      return
    }

    const loadThumbnails = async () => {
      setLoadingThumbnails(true)
      try {
        const arrayBuffer = await selectedFile.file.arrayBuffer()
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
        setTotalPages(pdf.numPages)

        const thumbs: string[] = []
        const maxThumbs = Math.min(pdf.numPages, 50)

        for (let i = 1; i <= maxThumbs; i++) {
          const page = await pdf.getPage(i)
          const viewport = page.getViewport({ scale: 0.3 })
          const canvas = document.createElement("canvas")
          canvas.width = viewport.width
          canvas.height = viewport.height
          const ctx = canvas.getContext("2d")
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport } as never).promise
            thumbs.push(canvas.toDataURL("image/jpeg", 0.6))
          }
        }

        setThumbnails(thumbs)
      } catch {
        // Failed to load thumbnails
      } finally {
        setLoadingThumbnails(false)
      }
    }

    loadThumbnails()
  }, [selectedFile])

  const handleZoomIn = useCallback(() => {
    setZoom((z) => Math.min(z + 0.25, 3))
  }, [])

  const handleZoomOut = useCallback(() => {
    setZoom((z) => Math.max(z - 0.25, 0.25))
  }, [])

  if (!selectedFile) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Upload a PDF to preview</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0 lg:border-r border-border bg-muted/30">
      <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="text-xs text-muted-foreground min-w-[60px] text-center">
            {currentPage} / {totalPages}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={handleZoomOut}>
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <span className="text-xs text-muted-foreground min-w-[40px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={handleZoomIn}>
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div ref={containerRef} className="p-2 flex flex-col items-center gap-2">
          {loadingThumbnails ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : thumbnails.length > 0 ? (
            thumbnails.map((thumb, i) => (
              <button
                key={i}
                onClick={() => setCurrentPage(i + 1)}
                className={`relative border-2 rounded overflow-hidden transition-all hover:ring-2 hover:ring-primary/50 ${
                  currentPage === i + 1
                    ? "border-primary ring-2 ring-primary/30"
                    : "border-border"
                }`}
                style={{
                  transform: `scale(${zoom * 0.8})`,
                  transformOrigin: "top center",
                }}
              >
                <img src={thumb} alt={`Page ${i + 1}`} className="block" />
                <span className="absolute bottom-1 right-1 text-[10px] bg-background/80 px-1 rounded">
                  {i + 1}
                </span>
              </button>
            ))
          ) : (
            <div className="text-xs text-muted-foreground py-12">
              No pages to display
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

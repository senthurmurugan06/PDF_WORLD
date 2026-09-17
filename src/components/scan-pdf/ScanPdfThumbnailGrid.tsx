// ============================================================
// Scan to PDF - Thumbnail Grid Component
// ============================================================

import { useCallback } from "react"
import {
  GripVertical,
  Trash2,
  RotateCw,
  Copy,
  CheckCircle,
  Loader2,
  AlertCircle,
  FileText,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useScanPdf } from "@/hooks/useScanPdf"

interface ScanPdfThumbnailGridProps {
  viewMode: "grid" | "single"
}

export function ScanPdfThumbnailGrid({ viewMode }: ScanPdfThumbnailGridProps) {
  const {
    pages,
    activePageId,
    selectedPageIds,
    hasPages,
    setActivePage,
    togglePageSelection,
    removePage,
    duplicatePage,
    rotatePage,
    reorderPages,
  } = useScanPdf()

  // Drag and drop reordering
  const handleDragStart = useCallback(
    (e: React.DragEvent, index: number) => {
      e.dataTransfer.setData("text/plain", String(index))
      e.dataTransfer.effectAllowed = "move"
    },
    []
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent, toIndex: number) => {
      e.preventDefault()
      const fromIndex = parseInt(e.dataTransfer.getData("text/plain"), 10)
      if (!isNaN(fromIndex) && fromIndex !== toIndex) {
        reorderPages(fromIndex, toIndex)
      }
    },
    [reorderPages]
  )

  if (!hasPages) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center p-8">
          <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <FileText className="w-10 h-10 text-muted-foreground/50" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No Pages Yet</h3>
          <p className="text-sm text-muted-foreground max-w-md">
            Capture documents using the camera or upload images to start scanning.
            Your scanned pages will appear here.
          </p>
          <div className="flex items-center justify-center gap-4 mt-6 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">Space</kbd>
              <span>Capture</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px]">Ctrl+O</kbd>
              <span>Upload</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (viewMode === "single" && activePageId) {
    const activePage = pages.find((p) => p.id === activePageId)
    if (!activePage) return null

    return (
      <div className="flex-1 flex items-center justify-center p-4 bg-muted/20">
        <div className="relative max-w-full max-h-full">
          <img
            src={activePage.processedImage ?? activePage.originalImage}
            alt={`Page ${activePage.index + 1}`}
            className="max-w-full max-h-[calc(100vh-200px)] object-contain rounded-lg shadow-lg"
          />
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 text-white text-sm px-4 py-2 rounded-full">
            Page {activePage.index + 1} of {pages.length}
          </div>
        </div>
      </div>
    )
  }

  return (
    <ScrollArea className="flex-1 p-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {pages.map((page, idx) => {
          const isSelected = selectedPageIds.includes(page.id)
          const isActive = activePageId === page.id

          return (
            <div
              key={page.id}
              draggable
              onDragStart={(e) => handleDragStart(e, idx)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, idx)}
              className={`group relative rounded-lg border-2 overflow-hidden cursor-pointer transition-all ${
                isActive
                  ? "border-primary ring-2 ring-primary/20"
                  : isSelected
                    ? "border-primary/50"
                    : "border-border hover:border-primary/30"
              }`}
              onClick={() => setActivePage(page.id)}
            >
              {/* Thumbnail */}
              <div className="aspect-[3/4] bg-muted">
                <img
                  src={page.thumbnail}
                  alt={`Page ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Page Number Badge */}
              <div className="absolute top-2 left-2 bg-black/70 text-white text-xs px-2 py-0.5 rounded-full">
                {idx + 1}
              </div>

              {/* Selection Checkbox */}
              <div
                className={`absolute top-2 right-2 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                  isSelected
                    ? "bg-primary border-primary text-primary-foreground"
                    : "bg-white/80 border-gray-300 opacity-0 group-hover:opacity-100"
                }`}
                onClick={(e) => {
                  e.stopPropagation()
                  togglePageSelection(page.id)
                }}
              >
                {isSelected && (
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>

              {/* OCR Status */}
              <div className="absolute bottom-2 left-2">
                <OcrBadge status={page.ocrStatus} />
              </div>

              {/* Actions */}
              <div className="absolute bottom-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  variant="secondary"
                  size="icon"
                  className="w-6 h-6 bg-black/50 hover:bg-black/70 text-white border-0"
                  onClick={(e) => {
                    e.stopPropagation()
                    rotatePage(page.id, 90)
                  }}
                >
                  <RotateCw className="w-3 h-3" />
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  className="w-6 h-6 bg-black/50 hover:bg-black/70 text-white border-0"
                  onClick={(e) => {
                    e.stopPropagation()
                    duplicatePage(page.id)
                  }}
                >
                  <Copy className="w-3 h-3" />
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  className="w-6 h-6 bg-black/50 hover:bg-red-600 text-white border-0"
                  onClick={(e) => {
                    e.stopPropagation()
                    removePage(page.id)
                  }}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>

              {/* Drag Handle */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                <GripVertical className="w-6 h-6 text-white drop-shadow-lg" />
              </div>
            </div>
          )
        })}
      </div>
    </ScrollArea>
  )
}

function OcrBadge({ status }: { status: string }) {
  switch (status) {
    case "done":
      return (
        <div className="flex items-center gap-1 bg-green-500/80 text-white text-[10px] px-1.5 py-0.5 rounded-full">
          <CheckCircle className="w-2.5 h-2.5" />
          OCR
        </div>
      )
    case "running":
      return (
        <div className="flex items-center gap-1 bg-blue-500/80 text-white text-[10px] px-1.5 py-0.5 rounded-full">
          <Loader2 className="w-2.5 h-2.5 animate-spin" />
          OCR
        </div>
      )
    case "error":
      return (
        <div className="flex items-center gap-1 bg-red-500/80 text-white text-[10px] px-1.5 py-0.5 rounded-full">
          <AlertCircle className="w-2.5 h-2.5" />
          OCR
        </div>
      )
    default:
      return null
  }
}

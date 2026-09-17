// ============================================================
// Unlock PDF - Preview Component
// ============================================================

import { useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  FileText,
  Lock,
  Unlock,
  AlertTriangle,
} from "lucide-react"
import type { PdfFileInfo } from "@/types/unlockPdf"

interface UnlockPdfPreviewProps {
  previewFile: PdfFileInfo | null
  renderedPages: Record<number, string>
  isRendering: boolean
  currentPage: number
  zoom: number
  pageCount: number
  viewMode: "grid" | "preview"
  renderedPageEntries: [string, string][]
  onGoToPage: (page: number) => void
  onGoToNextPage: () => void
  onGoToPrevPage: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  onZoomReset: () => void
}

function getStatusInfo(status: PdfFileInfo["status"]) {
  switch (status) {
    case "completed":
      return {
        icon: <Unlock className="h-12 w-12 text-green-500" />,
        label: "Unlocked",
        color: "text-green-500",
      }
    case "error":
      return {
        icon: <AlertTriangle className="h-12 w-12 text-red-500" />,
        label: "Error",
        color: "text-red-500",
      }
    case "awaitingPassword":
      return {
        icon: <Lock className="h-12 w-12 text-amber-500" />,
        label: "Password Required",
        color: "text-amber-500",
      }
    case "unlocking":
      return {
        icon: (
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        ),
        label: "Unlocking...",
        color: "text-primary",
      }
    default:
      return {
        icon: <FileText className="h-12 w-12 text-muted-foreground" />,
        label: "Ready",
        color: "text-muted-foreground",
      }
  }
}

export function UnlockPdfPreview({
  previewFile,
  renderedPages,
  isRendering,
  currentPage,
  zoom,
  pageCount,
  viewMode,
  renderedPageEntries,
  onGoToPage,
  onGoToNextPage,
  onGoToPrevPage,
  onZoomIn,
  onZoomOut,
  onZoomReset,
}: UnlockPdfPreviewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }, [currentPage])

  if (!previewFile) {
    return (
      <div className="flex flex-1 items-center justify-center bg-muted/20">
        <div className="text-center">
          <FileText className="mx-auto mb-4 h-16 w-16 text-muted-foreground/30" />
          <h3 className="text-lg font-medium text-muted-foreground">
            No file selected
          </h3>
          <p className="text-sm text-muted-foreground/70">
            Select a file from the sidebar or upload a PDF
          </p>
        </div>
      </div>
    )
  }

  const statusInfo = getStatusInfo(previewFile.status)

  return (
    <div className="flex flex-1 flex-col bg-muted/20">
      <div className="flex items-center justify-between border-b border-border bg-background px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium truncate max-w-[200px]">
            {previewFile.name}
          </span>
          <span className={`text-xs ${statusInfo.color}`}>
            {statusInfo.label}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onZoomOut}
            disabled={zoom <= 0.25}
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={onZoomReset}
          >
            {Math.round(zoom * 100)}%
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onZoomIn}
            disabled={zoom >= 4}
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>

          <div className="h-4 w-px bg-border mx-1" />

          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onGoToPrevPage}
            disabled={currentPage <= 0}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="text-xs text-muted-foreground min-w-[60px] text-center">
            {currentPage + 1} / {pageCount}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onGoToNextPage}
            disabled={currentPage >= pageCount - 1}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1" ref={scrollRef}>
        {viewMode === "grid" ? (
          <div className="grid grid-cols-2 gap-4 p-4 md:grid-cols-3 lg:grid-cols-4">
            {renderedPageEntries.map(([pageIndex, dataUrl]) => (
              <div
                key={pageIndex}
                className={`group relative cursor-pointer rounded-md border-2 transition-all ${
                  currentPage === Number(pageIndex)
                    ? "border-primary shadow-md"
                    : "border-transparent hover:border-border"
                }`}
                onClick={() => onGoToPage(Number(pageIndex))}
              >
                {dataUrl ? (
                  <img
                    src={dataUrl}
                    alt={`Page ${Number(pageIndex) + 1}`}
                    className="w-full rounded-md"
                    style={{ transform: `scale(${zoom})` }}
                  />
                ) : (
                  <div className="flex aspect-[1/1.414] items-center justify-center rounded-md bg-muted">
                    <FileText className="h-8 w-8 text-muted-foreground/30" />
                  </div>
                )}
                <div className="absolute bottom-1 left-1 rounded bg-background/80 px-1.5 py-0.5 text-[10px] font-medium">
                  {Number(pageIndex) + 1}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center p-4">
            {renderedPages[currentPage] ? (
              <img
                src={renderedPages[currentPage]}
                alt={`Page ${currentPage + 1}`}
                className="max-w-full rounded-md border shadow-lg"
                style={{ transform: `scale(${zoom})` }}
              />
            ) : isRendering ? (
              <div className="flex aspect-[1/1.414] w-full max-w-[600px] items-center justify-center rounded-md bg-muted">
                <div className="text-center">
                  <div className="mx-auto mb-2 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  <p className="text-sm text-muted-foreground">
                    Rendering page...
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex aspect-[1/1.414] w-full max-w-[600px] items-center justify-center rounded-md bg-muted">
                <FileText className="h-16 w-16 text-muted-foreground/30" />
              </div>
            )}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}

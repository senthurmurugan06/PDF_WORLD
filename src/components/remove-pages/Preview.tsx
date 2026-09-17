// ============================================================
// Remove Pages - Large Preview Component
// ============================================================

import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useRemovePagesPreview } from "@/hooks/useRemovePagesPreview"

interface PreviewProps {
  pageIndex: number
  onClose: () => void
}

export function Preview({ pageIndex, onClose }: PreviewProps) {
  const {
    document,
    currentPage,
    previewScale,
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
  } = useRemovePagesPreview()

  // Set the preview page
  useEffect(() => {
    setPreviewPage(pageIndex)
  }, [pageIndex, setPreviewPage])

  if (!document || !currentPage) return null

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex flex-col">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-background/90 backdrop-blur-sm border-b border-border">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            ✕ Close
          </Button>
          <div className="h-4 w-px bg-border" />
          <span className="text-sm font-medium">
            Page {(currentPage?.index ?? 0) + 1} of {document.pageCount}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={goToFirstPage}>
                  ⏮
                </Button>
              </TooltipTrigger>
              <TooltipContent>First Page</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={goToPrevPage}>
                  ◀
                </Button>
              </TooltipTrigger>
              <TooltipContent>Previous Page</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={goToNextPage}>
                  ▶
                </Button>
              </TooltipTrigger>
              <TooltipContent>Next Page</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={goToLastPage}>
                  ⏭
                </Button>
              </TooltipTrigger>
              <TooltipContent>Last Page</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <div className="h-4 w-px bg-border mx-2" />

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={zoomOut}>
                  🔍−
                </Button>
              </TooltipTrigger>
              <TooltipContent>Zoom Out</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <span className="text-xs text-muted-foreground min-w-[40px] text-center">
            {Math.round(previewScale * 100)}%
          </span>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={zoomIn}>
                  🔍+
                </Button>
              </TooltipTrigger>
              <TooltipContent>Zoom In</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={zoomToFit}>
                  ⊡ Fit
                </Button>
              </TooltipTrigger>
              <TooltipContent>Zoom to Fit</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Preview Area */}
      <div className="flex-1 flex items-center justify-center overflow-auto p-8">
        {isLoadingPreview ? (
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-white/70">Loading page...</p>
          </div>
        ) : previewError ? (
          <div className="text-center text-white/70">
            <span className="text-4xl block mb-4">⚠️</span>
            <p>{previewError}</p>
          </div>
        ) : previewImageUrl ? (
          <img
            src={previewImageUrl}
            alt={`Page ${(currentPage?.index ?? 0) + 1}`}
            className="max-w-full max-h-full object-contain shadow-2xl"
            style={{ transform: `scale(${previewScale})` }}
          />
        ) : null}
      </div>
    </div>
  )
}

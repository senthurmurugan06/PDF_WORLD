// ============================================================
// Remove Pages - Thumbnail Grid Component
// ============================================================

import { useCallback } from "react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { useRemovePageSelection } from "@/hooks/useRemovePageSelection"

interface ThumbnailGridProps {
  onOpenPreview: (index: number) => void
}

export function ThumbnailGrid({ onOpenPreview }: ThumbnailGridProps) {
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const viewMode = useRemovePagesStore((s) => s.viewMode)
  const setViewMode = useRemovePagesStore((s) => s.actions.setViewMode)
  const { selected, selectedCount } = useRemovePageSelection(activeDocumentId)

  const documents = useRemovePagesStore((s) => s.documents)
  const document = documents.find((d) => d.id === activeDocumentId) || null

  const handlePageClick = useCallback(
    (pageIndex: number, e: React.MouseEvent) => {
      if (!activeDocumentId) return
      if (e.shiftKey && selected.length > 0) {
        const lastSelected = selected[selected.length - 1]
        const start = Math.min(lastSelected, pageIndex)
        const end = Math.max(lastSelected, pageIndex)
        useRemovePagesStore.getState().actions.selectRange(activeDocumentId, start, end)
      } else {
        useRemovePagesStore.getState().actions.togglePageSelection(activeDocumentId, pageIndex)
      }
    },
    [selected, activeDocumentId]
  )

  if (!document) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <span className="text-6xl block mb-4">📄</span>
          <p className="text-lg font-medium">No PDF loaded</p>
          <p className="text-sm mt-1">Upload a PDF file to get started</p>
        </div>
      </div>
    )
  }

  const activePages = document.pages.filter((p) => p.isSelected)

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* View Mode Toggle */}
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">
            {activePages.length} page{activePages.length !== 1 ? "s" : ""}
          </span>
          {selectedCount > 0 && (
            <span className="text-xs text-muted-foreground">
              · {selectedCount} selected
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 border border-border rounded-md">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={viewMode === "grid" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => setViewMode("grid")}
                >
                  ▦
                </Button>
              </TooltipTrigger>
              <TooltipContent>Grid View</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={viewMode === "list" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => setViewMode("list")}
                >
                  ☰
                </Button>
              </TooltipTrigger>
              <TooltipContent>List View</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4">
          {viewMode === "grid" ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {document.pages.map((page) => {
                const isSelected = selected.includes(page.index)

                return (
                  <div
                    key={page.index}
                    className={`relative group cursor-pointer rounded-lg border-2 transition-all ${
                      isSelected
                        ? "border-primary shadow-md ring-2 ring-primary/20"
                        : "border-border hover:border-primary/50"
                    }`}
                    onClick={(e) => handlePageClick(page.index, e)}
                    onDoubleClick={() => onOpenPreview(page.index)}
                  >
                    <div className="aspect-[3/4] bg-muted rounded-md overflow-hidden flex items-center justify-center">
                      {page.thumbnail ? (
                        <img
                          src={page.thumbnail}
                          alt={`Page ${page.originalIndex + 1}`}
                          className="w-full h-full object-contain"
                          style={{ transform: `rotate(${page.rotation}deg)` }}
                        />
                      ) : (
                        <div className="text-center">
                          <span className="text-2xl">📄</span>
                          <p className="text-xs text-muted-foreground mt-1">Loading...</p>
                        </div>
                      )}
                    </div>

                    {/* Page Number Badge */}
                    <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between">
                      <span className="text-xs bg-black/50 text-white px-1 rounded">
                        {page.originalIndex + 1}
                      </span>
                      {isSelected && (
                        <span className="text-xs bg-primary text-primary-foreground px-1 rounded">
                          ✓
                        </span>
                      )}
                    </div>

                    {/* Hover Actions */}
                    <div className="absolute top-1 right-1 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="secondary"
                              size="sm"
                              className="h-5 w-5 p-0 text-xs"
                              onClick={(e) => {
                                e.stopPropagation()
                                onOpenPreview(page.index)
                              }}
                            >
                              🔍
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Preview</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>

                    {/* Rotation indicator */}
                    {page.rotation !== 0 && (
                      <div className="absolute top-1 left-1 text-[10px] bg-primary text-primary-foreground px-1 rounded">
                        {page.rotation}°
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="space-y-1">
              {document.pages.map((page) => {
                const isSelected = selected.includes(page.index)

                return (
                  <div
                    key={page.index}
                    className={`flex items-center gap-3 p-2 rounded-md cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-primary/10 border border-primary"
                        : "hover:bg-accent border border-transparent"
                    }`}
                    onClick={(e) => handlePageClick(page.index, e)}
                    onDoubleClick={() => onOpenPreview(page.index)}
                  >
                    <div className="w-8 h-10 bg-muted rounded flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {page.thumbnail ? (
                        <img
                          src={page.thumbnail}
                          alt={`Page ${page.originalIndex + 1}`}
                          className="w-full h-full object-cover rounded"
                        />
                      ) : (
                        <span className="text-xs">📄</span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">Page {page.originalIndex + 1}</p>
                      <p className="text-xs text-muted-foreground">
                        {page.width.toFixed(0)} × {page.height.toFixed(0)}
                        {page.rotation !== 0 && ` · ${page.rotation}°`}
                      </p>
                    </div>

                    <span className="text-xs text-muted-foreground flex-shrink-0">
                      {isSelected ? "✓ Selected" : ""}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

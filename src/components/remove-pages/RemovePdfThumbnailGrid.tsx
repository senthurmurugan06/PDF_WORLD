// ============================================================
// Remove Pages - Thumbnail Grid Component
// ============================================================

import { useCallback } from "react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { useRemovePageSelection } from "@/hooks/useRemovePageSelection"

interface RemovePdfThumbnailGridProps {
  viewMode: "grid" | "list" | "single"
}

export function RemovePdfThumbnailGrid({ viewMode }: RemovePdfThumbnailGridProps) {
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const pageStates = useRemovePagesStore((s) => s.pageStates)
  const setViewMode = useRemovePagesStore((s) => s.actions.setViewMode)

  const {
    doc,
    selected,
    activeCount,
    selectedCount,
    togglePageSelection,
  } = useRemovePageSelection(activeDocumentId)

  const docStates = activeDocumentId ? pageStates[activeDocumentId] || [] : []

  const handlePageClick = useCallback(
    (pageIndex: number, e: React.MouseEvent) => {
      if (e.shiftKey && selected.length > 0) {
        // Shift+Click: range selection
        const lastSelected = selected[selected.length - 1]
        const start = Math.min(lastSelected, pageIndex)
        const end = Math.max(lastSelected, pageIndex)
        useRemovePagesStore.getState().actions.selectRange(activeDocumentId!, start, end)
      } else {
        // Regular click or Ctrl+Click: toggle selection
        togglePageSelection(pageIndex)
      }
    },
    [togglePageSelection, selected, activeDocumentId]
  )

  if (!doc || !activeDocumentId) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <span className="text-6xl block mb-4">📄</span>
          <p className="text-lg font-medium">No PDF loaded</p>
          <p className="text-sm mt-1">Add a PDF file to get started</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">
            {selectedCount} of {activeCount} pages selected
          </span>
        </div>

        <div className="flex items-center gap-1 border border-border rounded-md">
          <Button
            variant={viewMode === "grid" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setViewMode("grid")}
          >
            ▦
          </Button>
          <Button
            variant={viewMode === "list" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setViewMode("list")}
          >
            ☰
          </Button>
          <Button
            variant={viewMode === "single" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setViewMode("single")}
          >
            □
          </Button>
        </div>
      </div>

      {/* Grid/List/Single */}
      <ScrollArea className="flex-1">
        <div className="p-4">
          {viewMode === "grid" ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {doc.pages.map((page) => {
                const pageState = docStates[page.index] || "active"
                const isSelected = selected.includes(page.index)
                const isRemoved = pageState === "removed"

                return (
                  <div
                    key={page.index}
                    className={`relative group cursor-pointer rounded-lg border-2 transition-all ${
                      isRemoved
                        ? "border-red-300 bg-red-50 opacity-50"
                        : isSelected
                        ? "border-primary shadow-md"
                        : "border-border hover:border-primary/50"
                    }`}
                    onClick={(e) => handlePageClick(page.index, e)}
                  >
                    <div className="aspect-[3/4] bg-muted rounded-md overflow-hidden flex items-center justify-center">
                      {page.thumbnail ? (
                        <img
                          src={page.thumbnail}
                          alt={`Page ${page.index + 1}`}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="text-center">
                          <span className="text-2xl">📄</span>
                          <p className="text-xs text-muted-foreground mt-1">Page {page.index + 1}</p>
                        </div>
                      )}
                    </div>

                    {isRemoved && (
                      <div className="absolute inset-0 flex items-center justify-center bg-red-500/20 rounded-md">
                        <span className="text-red-600 font-bold text-lg">✕</span>
                      </div>
                    )}

                    <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between">
                      <span className="text-xs bg-black/50 text-white px-1 rounded">
                        {page.index + 1}
                      </span>
                      {isSelected && !isRemoved && (
                        <span className="text-xs bg-primary text-primary-foreground px-1 rounded">
                          ✓
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : viewMode === "list" ? (
            <div className="space-y-1">
              {doc.pages.map((page) => {
                const pageState = docStates[page.index] || "active"
                const isSelected = selected.includes(page.index)
                const isRemoved = pageState === "removed"

                return (
                  <div
                    key={page.index}
                    className={`flex items-center gap-3 p-2 rounded-md cursor-pointer transition-colors ${
                      isRemoved
                        ? "bg-red-50 border border-red-200 opacity-50"
                        : isSelected
                        ? "bg-primary/10 border border-primary"
                        : "hover:bg-accent border border-transparent"
                    }`}
                    onClick={(e) => handlePageClick(page.index, e)}
                  >
                    <div className="w-8 h-10 bg-muted rounded flex items-center justify-center flex-shrink-0">
                      {page.thumbnail ? (
                        <img
                          src={page.thumbnail}
                          alt={`Page ${page.index + 1}`}
                          className="w-full h-full object-contain rounded"
                        />
                      ) : (
                        <span className="text-xs">📄</span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">Page {page.index + 1}</p>
                      <p className="text-xs text-muted-foreground">
                        {Math.round(page.width)} × {Math.round(page.height)}
                      </p>
                    </div>

                    {isRemoved && (
                      <span className="text-xs text-red-600 font-medium">Removed</span>
                    )}

                    {isSelected && !isRemoved && (
                      <span className="text-xs text-primary font-medium">Selected</span>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            /* Single page view */
            <div className="flex justify-center">
              {doc.pages
                .filter((p) => selected.includes(p.index) || docStates[p.index] === "active")
                .map((page) => {
                  const pageState = docStates[page.index] || "active"
                  const isSelected = selected.includes(page.index)
                  const isRemoved = pageState === "removed"

                  return (
                    <div
                      key={page.index}
                      className={`relative cursor-pointer rounded-lg border-2 transition-all max-w-md ${
                        isRemoved
                          ? "border-red-300 opacity-50"
                          : isSelected
                          ? "border-primary shadow-md"
                          : "border-border hover:border-primary/50"
                      }`}
                      onClick={(e) => handlePageClick(page.index, e)}
                    >
                      <div className="bg-muted rounded-md overflow-hidden flex items-center justify-center">
                        {page.thumbnail ? (
                          <img
                            src={page.thumbnail}
                            alt={`Page ${page.index + 1}`}
                            className="w-full object-contain"
                          />
                        ) : (
                          <div className="text-center py-12">
                            <span className="text-4xl">📄</span>
                            <p className="text-sm text-muted-foreground mt-2">Page {page.index + 1}</p>
                          </div>
                        )}
                      </div>

                      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
                        <span className="text-xs bg-black/50 text-white px-1 rounded">
                          Page {page.index + 1}
                        </span>
                        {isSelected && !isRemoved && (
                          <span className="text-xs bg-primary text-primary-foreground px-1 rounded">
                            ✓ Selected
                          </span>
                        )}
                      </div>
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

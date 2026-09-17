// ============================================================
// Extract Pages - Thumbnail Grid Component
// ============================================================

import { useMemo, useCallback, useRef } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useExtractPagesStore } from "@/store/extractPagesStore"
import { useExtractPageSelection } from "@/hooks/useExtractPageSelection"

interface ExtractPdfThumbnailGridProps {
  viewMode: "grid" | "list" | "single"
}

export function ExtractPdfThumbnailGrid({ viewMode }: ExtractPdfThumbnailGridProps) {
  const activeDocumentId = useExtractPagesStore((s) => s.activeDocumentId)
  const documents = useExtractPagesStore((s) => s.documents)
  const setPreviewPage = useExtractPagesStore((s) => s.actions.setPreviewPage)
  const togglePageSelection = useExtractPagesStore((s) => s.actions.togglePageSelection)
  const selectRange = useExtractPagesStore((s) => s.actions.selectRange)

  const doc = useMemo(
    () => documents.find((d) => d.id === activeDocumentId) || null,
    [documents, activeDocumentId]
  )

  const { selected } = useExtractPageSelection(activeDocumentId)

  const lastSelectedIndex = useRef<number | null>(null)

  const handlePageClick = useCallback(
    (pageIndex: number, ctrlKey: boolean, shiftKey: boolean) => {
      if (!activeDocumentId || !doc) return

      if (shiftKey && lastSelectedIndex.current !== null) {
        const start = Math.min(lastSelectedIndex.current, pageIndex)
        const end = Math.max(lastSelectedIndex.current, pageIndex)
        selectRange(activeDocumentId, start, end)
      } else if (ctrlKey) {
        togglePageSelection(activeDocumentId, pageIndex)
      } else {
        // Regular click = toggle selection
        togglePageSelection(activeDocumentId, pageIndex)
        lastSelectedIndex.current = pageIndex
      }

      setPreviewPage(pageIndex)
    },
    [activeDocumentId, doc, togglePageSelection, selectRange, setPreviewPage]
  )

  const renderGridItem = useCallback(
    (page: { pageIndex: number; thumbnail: string | null }, _index: number) => {
      const isSelected = selected.includes(page.pageIndex)
      return (
        <div
          key={page.pageIndex}
          className={`group relative border-2 rounded-lg p-2 cursor-pointer transition-all hover:shadow-md ${
            isSelected
              ? "border-primary bg-primary/5"
              : "border-border hover:border-primary/50"
          }`}
          onClick={(e) => handlePageClick(page.pageIndex, e.ctrlKey, e.shiftKey)}
        >
          {page.thumbnail ? (
            <img
              src={page.thumbnail}
              alt={`Page ${page.pageIndex + 1}`}
              className="w-full h-auto rounded"
              draggable={false}
            />
          ) : (
            <div className="w-full aspect-[8.5/11] bg-muted rounded flex items-center justify-center text-muted-foreground text-sm">
              Page {page.pageIndex + 1}
            </div>
          )}
          <div className="mt-1 text-center">
            <span className={`text-xs ${isSelected ? "text-primary font-medium" : "text-muted-foreground"}`}>
              {page.pageIndex + 1}
            </span>
          </div>
          {isSelected && (
            <div className="absolute top-1 right-1 w-5 h-5 bg-primary rounded-full flex items-center justify-center">
              <span className="text-primary-foreground text-xs">✓</span>
            </div>
          )}
        </div>
      )
    },
    [selected, handlePageClick]
  )

  const renderListItem = useCallback(
    (page: { pageIndex: number; thumbnail: string | null }, _index: number) => {
      const isSelected = selected.includes(page.pageIndex)
      return (
        <div
          key={page.pageIndex}
          className={`group flex items-center gap-3 p-2 rounded-md cursor-pointer transition-colors ${
            isSelected
              ? "bg-primary/10 border border-primary"
              : "hover:bg-accent border border-transparent"
          }`}
          onClick={(e) => handlePageClick(page.pageIndex, e.ctrlKey, e.shiftKey)}
        >
          {page.thumbnail ? (
            <img
              src={page.thumbnail}
              alt={`Page ${page.pageIndex + 1}`}
              className="w-12 h-16 object-cover rounded"
              draggable={false}
            />
          ) : (
            <div className="w-12 h-16 bg-muted rounded flex items-center justify-center text-muted-foreground text-xs">
              {page.pageIndex + 1}
            </div>
          )}
          <div className="flex-1">
            <span className={`text-sm ${isSelected ? "text-primary font-medium" : ""}`}>
              Page {page.pageIndex + 1}
            </span>
          </div>
          {isSelected && (
            <span className="text-primary text-sm">✓</span>
          )}
        </div>
      )
    },
    [selected, handlePageClick]
  )

  if (!doc) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <span className="text-6xl block mb-4">📄</span>
          <p className="text-lg font-medium">No document loaded</p>
          <p className="text-sm mt-1">Add a PDF file to start extracting pages</p>
        </div>
      </div>
    )
  }

  return (
    <ScrollArea className="flex-1">
      <div className="p-4">
        {viewMode === "grid" ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {doc.pages.map((page, i) => renderGridItem({ pageIndex: page.index, thumbnail: page.thumbnail }, i))}
          </div>
        ) : (
          <div className="space-y-1 max-w-md">
            {doc.pages.map((page, i) => renderListItem({ pageIndex: page.index, thumbnail: page.thumbnail }, i))}
          </div>
        )}
      </div>
    </ScrollArea>
  )
}

// ============================================================
// Organize PDF - Thumbnail Grid Component
// ============================================================

import { useMemo, useCallback, useState, useRef } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useOrganizePdfStore } from "@/store/organizePdfStore"
import { useOrganizePageSelection } from "@/hooks/useOrganizePageSelection"

interface OrganizePdfThumbnailGridProps {
  viewMode: "grid" | "list" | "single"
}

export function OrganizePdfThumbnailGrid({ viewMode }: OrganizePdfThumbnailGridProps) {
  const activeDocumentId = useOrganizePdfStore((s) => s.activeDocumentId)
  const documents = useOrganizePdfStore((s) => s.documents)
  const pageOrder = useOrganizePdfStore((s) => s.pageOrder)
  const pageRotations = useOrganizePdfStore((s) => s.pageRotations)
  const pageStates = useOrganizePdfStore((s) => s.pageStates)
  const setPreviewPage = useOrganizePdfStore((s) => s.actions.setPreviewPage)
  const togglePageSelection = useOrganizePdfStore((s) => s.actions.togglePageSelection)
  const selectRange = useOrganizePdfStore((s) => s.actions.selectRange)
  const reorderPages = useOrganizePdfStore((s) => s.actions.reorderPages)
  const openContextMenu = useOrganizePdfStore((s) => s.actions.openContextMenu)

  const doc = useMemo(
    () => documents.find((d) => d.id === activeDocumentId) || null,
    [documents, activeDocumentId]
  )

  const { selected } = useOrganizePageSelection(activeDocumentId)
  const order = activeDocumentId ? (pageOrder[activeDocumentId] || []) : []
  const rotations = activeDocumentId ? (pageRotations[activeDocumentId] || []) : []
  const states = activeDocumentId ? (pageStates[activeDocumentId] || []) : []

  const lastSelectedIndex = useRef<number | null>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)

  const handlePageClick = useCallback(
    (positionIndex: number, originalIndex: number, ctrlKey: boolean, shiftKey: boolean) => {
      if (!activeDocumentId || !doc) return

      if (shiftKey && lastSelectedIndex.current !== null) {
        const start = Math.min(lastSelectedIndex.current, positionIndex)
        const end = Math.max(lastSelectedIndex.current, positionIndex)
        selectRange(activeDocumentId, start, end)
      } else if (ctrlKey) {
        togglePageSelection(activeDocumentId, originalIndex)
      } else {
        togglePageSelection(activeDocumentId, originalIndex)
        lastSelectedIndex.current = positionIndex
      }

      setPreviewPage(positionIndex)
    },
    [activeDocumentId, doc, togglePageSelection, selectRange, setPreviewPage]
  )

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, positionIndex: number) => {
      e.preventDefault()
      if (!activeDocumentId) return
      openContextMenu(activeDocumentId, positionIndex, e.clientX, e.clientY)
    },
    [activeDocumentId, openContextMenu]
  )

  const handleDragStart = useCallback((e: React.DragEvent, positionIndex: number) => {
    e.dataTransfer.effectAllowed = "move"
    e.dataTransfer.setData("text/plain", String(positionIndex))
    setDragIndex(positionIndex)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent, positionIndex: number) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
    setDragOverIndex(positionIndex)
  }, [])

  const handleDragLeave = useCallback(() => {
    setDragOverIndex(null)
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent, toPosition: number) => {
      e.preventDefault()
      const fromStr = e.dataTransfer.getData("text/plain")
      const fromPosition = parseInt(fromStr, 10)
      if (!isNaN(fromPosition) && fromPosition !== toPosition && activeDocumentId) {
        reorderPages(activeDocumentId, fromPosition, toPosition)
      }
      setDragIndex(null)
      setDragOverIndex(null)
    },
    [activeDocumentId, reorderPages]
  )

  const handleDragEnd = useCallback(() => {
    setDragIndex(null)
    setDragOverIndex(null)
  }, [])

  const renderGridItem = useCallback(
    (positionIndex: number, originalIndex: number) => {
      if (!doc) return null
      const page = doc.pages[originalIndex]
      if (!page) return null

      const isSelected = selected.includes(originalIndex)
      const rotation = rotations[originalIndex] || 0
      const pageState = states[originalIndex]
      const isRemoved = pageState === "removed"
      const isDraggingThis = dragIndex === positionIndex
      const isDragOver = dragOverIndex === positionIndex

      return (
        <div
          key={`pos_${positionIndex}_orig_${originalIndex}`}
          className={`group relative border-2 rounded-lg p-2 cursor-pointer transition-all hover:shadow-md ${
            isDraggingThis
              ? "opacity-50 border-dashed"
              : isDragOver
              ? "border-primary border-dashed bg-primary/5"
              : isRemoved
              ? "border-red-300 bg-red-50 opacity-50"
              : isSelected
              ? "border-primary bg-primary/5"
              : "border-border hover:border-primary/50"
          }`}
          onClick={(e) => handlePageClick(positionIndex, originalIndex, e.ctrlKey, e.shiftKey)}
          onContextMenu={(e) => handleContextMenu(e, positionIndex)}
          draggable
          onDragStart={(e) => handleDragStart(e, positionIndex)}
          onDragOver={(e) => handleDragOver(e, positionIndex)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, positionIndex)}
          onDragEnd={handleDragEnd}
        >
          {page.thumbnail ? (
            <img
              src={page.thumbnail}
              alt={`Page ${positionIndex + 1}`}
              className="w-full h-auto rounded"
              draggable={false}
              style={{ transform: rotation ? `rotate(${rotation}deg)` : undefined }}
            />
          ) : (
            <div
              className="w-full aspect-[8.5/11] bg-muted rounded flex items-center justify-center text-muted-foreground text-sm"
              style={{ transform: rotation ? `rotate(${rotation}deg)` : undefined }}
            >
              Page {positionIndex + 1}
            </div>
          )}

          {/* Position Badge */}
          <div className="absolute top-1 left-1 bg-background/80 backdrop-blur-sm rounded px-1.5 py-0.5 text-xs font-medium border">
            {positionIndex + 1}
          </div>

          {/* Selection Indicator */}
          {isSelected && (
            <div className="absolute top-1 right-1 w-5 h-5 bg-primary rounded-full flex items-center justify-center">
              <span className="text-primary-foreground text-xs">✓</span>
            </div>
          )}

          {/* Rotation Indicator */}
          {rotation !== 0 && (
            <div className="absolute bottom-1 right-1 bg-background/80 backdrop-blur-sm rounded px-1 py-0.5 text-xs border">
              ↻{rotation}°
            </div>
          )}

          {/* Removed Indicator */}
          {isRemoved && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-red-500 text-2xl font-bold">✕</span>
            </div>
          )}

          {/* Page Label */}
          <div className="mt-1 text-center">
            <span className={`text-xs ${isSelected ? "text-primary font-medium" : "text-muted-foreground"}`}>
              Page {positionIndex + 1}
              {rotation !== 0 && <span className="ml-1">({rotation}°)</span>}
            </span>
          </div>
        </div>
      )
    },
    [doc, selected, rotations, states, dragIndex, dragOverIndex, handlePageClick, handleContextMenu, handleDragStart, handleDragOver, handleDragLeave, handleDrop, handleDragEnd]
  )

  const renderListItem = useCallback(
    (positionIndex: number, originalIndex: number) => {
      if (!doc) return null
      const page = doc.pages[originalIndex]
      if (!page) return null

      const isSelected = selected.includes(originalIndex)
      const rotation = rotations[originalIndex] || 0
      const pageState = states[originalIndex]
      const isRemoved = pageState === "removed"
      const isDraggingThis = dragIndex === positionIndex
      const isDragOver = dragOverIndex === positionIndex

      return (
        <div
          key={`pos_${positionIndex}_orig_${originalIndex}`}
          className={`group flex items-center gap-3 p-2 rounded-md cursor-pointer transition-colors ${
            isDraggingThis
              ? "opacity-50"
              : isDragOver
              ? "bg-primary/10 border border-primary border-dashed"
              : isRemoved
              ? "bg-red-50 border border-red-200 opacity-50"
              : isSelected
              ? "bg-primary/10 border border-primary"
              : "hover:bg-accent border border-transparent"
          }`}
          onClick={(e) => handlePageClick(positionIndex, originalIndex, e.ctrlKey, e.shiftKey)}
          onContextMenu={(e) => handleContextMenu(e, positionIndex)}
          draggable
          onDragStart={(e) => handleDragStart(e, positionIndex)}
          onDragOver={(e) => handleDragOver(e, positionIndex)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, positionIndex)}
          onDragEnd={handleDragEnd}
        >
          {page.thumbnail ? (
            <img
              src={page.thumbnail}
              alt={`Page ${positionIndex + 1}`}
              className="w-12 h-16 object-cover rounded"
              draggable={false}
              style={{ transform: rotation ? `rotate(${rotation}deg)` : undefined }}
            />
          ) : (
            <div
              className="w-12 h-16 bg-muted rounded flex items-center justify-center text-muted-foreground text-xs"
              style={{ transform: rotation ? `rotate(${rotation}deg)` : undefined }}
            >
              {positionIndex + 1}
            </div>
          )}
          <div className="flex-1">
            <span className={`text-sm ${isSelected ? "text-primary font-medium" : ""}`}>
              Page {positionIndex + 1}
            </span>
            {rotation !== 0 && (
              <span className="text-xs text-muted-foreground ml-2">↻{rotation}°</span>
            )}
            {isRemoved && (
              <span className="text-xs text-red-500 ml-2">Removed</span>
            )}
          </div>
          {isSelected && (
            <span className="text-primary text-sm">✓</span>
          )}
        </div>
      )
    },
    [doc, selected, rotations, states, dragIndex, dragOverIndex, handlePageClick, handleContextMenu, handleDragStart, handleDragOver, handleDragLeave, handleDrop, handleDragEnd]
  )

  if (!doc) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <span className="text-6xl block mb-4">📄</span>
          <p className="text-lg font-medium">No document loaded</p>
          <p className="text-sm mt-1">Add a PDF file to start organizing</p>
        </div>
      </div>
    )
  }

  return (
    <ScrollArea className="flex-1">
      <div className="p-4">
        {viewMode === "grid" ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {order.map((originalIndex, positionIndex) => renderGridItem(positionIndex, originalIndex))}
          </div>
        ) : viewMode === "list" ? (
          <div className="space-y-1 max-w-md">
            {order.map((originalIndex, positionIndex) => renderListItem(positionIndex, originalIndex))}
          </div>
        ) : (
          <div className="flex justify-center">
            {order.length > 0 && (() => {
              const posIdx = Math.min(useOrganizePdfStore.getState().previewPageIndex, order.length - 1)
              const origIdx = order[posIdx]
              const page = doc.pages[origIdx]
              if (!page) return null
              const rotation = rotations[origIdx] || 0
              return page.thumbnail ? (
                <img
                  src={page.thumbnail}
                  alt={`Page ${posIdx + 1}`}
                  className="max-w-full max-h-[70vh] object-contain rounded shadow-lg"
                  style={{ transform: rotation ? `rotate(${rotation}deg)` : undefined }}
                />
              ) : (
                <div className="w-96 aspect-[8.5/11] bg-muted rounded flex items-center justify-center text-muted-foreground text-lg shadow-lg">
                  Page {posIdx + 1}
                </div>
              )
            })()}
          </div>
        )}
      </div>
    </ScrollArea>
  )
}

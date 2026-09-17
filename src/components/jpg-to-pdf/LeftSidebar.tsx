// ============================================================
// JPG to PDF - Left Sidebar (Image Thumbnails)
// ============================================================

import { useCallback, useState } from "react"
import {
  GripVertical,
  Trash2,
  RotateCcw,
  Copy,
  Check,
  Image as ImageIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useJPGToPdfStore } from "@/store/jpgToPdfStore"
import { formatFileSize } from "@/lib/imageProcessor"
import type { ImageItem } from "@/types/jpgToPdf"

interface LeftSidebarProps {
  onUpload: () => void
}

export function LeftSidebar({ onUpload }: LeftSidebarProps) {
  const images = useJPGToPdfStore((s) => s.images)
  const selectedImageIds = useJPGToPdfStore((s) => s.selectedImageIds)
  const hoveredImageId = useJPGToPdfStore((s) => s.hoveredImageId)
  const actions = useJPGToPdfStore((s) => s.actions)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)

  const handleDragStart = useCallback(
    (e: React.DragEvent, index: number) => {
      setDragIndex(index)
      e.dataTransfer.effectAllowed = "move"
      e.dataTransfer.setData("text/plain", String(index))
    },
    []
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent, index: number) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = "move"
      setDragOverIndex(index)
    },
    []
  )

  const handleDrop = useCallback(
    (e: React.DragEvent, toIndex: number) => {
      e.preventDefault()
      if (dragIndex !== null && dragIndex !== toIndex) {
        actions.moveImage(dragIndex, toIndex)
      }
      setDragIndex(null)
      setDragOverIndex(null)
    },
    [dragIndex, actions]
  )

  const handleDragEnd = useCallback(() => {
    setDragIndex(null)
    setDragOverIndex(null)
  }, [])

  const handleImageClick = useCallback(
    (e: React.MouseEvent, image: ImageItem, index: number) => {
      if (e.ctrlKey || e.metaKey) {
        actions.toggleImageSelection(image.id)
      } else if (e.shiftKey && selectedImageIds.length > 0) {
        const lastId = selectedImageIds[selectedImageIds.length - 1]
        const lastIndex = images.findIndex((img) => img.id === lastId)
        const start = Math.min(lastIndex, index)
        const end = Math.max(lastIndex, index)
        const ids = images.slice(start, end + 1).map((img) => img.id)
        actions.selectImages(ids)
      } else {
        actions.selectImage(image.id)
      }
      actions.setFocusedIndex(index)
    },
    [actions, selectedImageIds, images]
  )

  return (
    <div className="w-56 border-r bg-background flex flex-col shrink-0">
      {/* Header */}
      <div className="p-3 border-b flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Images ({images.length})
        </span>
        <button
          onClick={onUpload}
          className="text-xs text-red-600 hover:text-red-700 font-medium"
        >
          + Add
        </button>
      </div>

      {/* Image List */}
      <div className="flex-1 overflow-y-auto">
        {images.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-4 text-center">
            <ImageIcon className="h-10 w-10 text-muted-foreground/40 mb-3" />
            <p className="text-xs text-muted-foreground">No images yet</p>
            <button
              onClick={onUpload}
              className="text-xs text-red-600 hover:text-red-700 mt-2 font-medium"
            >
              Upload images
            </button>
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {images.map((image, index) => {
              const isSelected = selectedImageIds.includes(image.id)
              const isHovered = hoveredImageId === image.id
              const isDragOver = dragOverIndex === index

              return (
                <div
                  key={image.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDrop={(e) => handleDrop(e, index)}
                  onDragEnd={handleDragEnd}
                  onClick={(e) => handleImageClick(e, image, index)}
                  onMouseEnter={() => actions.setHoveredImage(image.id)}
                  onMouseLeave={() => actions.setHoveredImage(null)}
                  className={cn(
                    "flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-all duration-150 group",
                    isSelected
                      ? "bg-red-50 border border-red-200 dark:bg-red-950 dark:border-red-800"
                      : "hover:bg-muted border border-transparent",
                    isDragOver && "border-t-2 border-t-red-500",
                    dragIndex === index && "opacity-50"
                  )}
                >
                  {/* Drag handle */}
                  <GripVertical className="h-3 w-3 text-muted-foreground/40 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />

                  {/* Thumbnail */}
                  <div className="w-10 h-10 rounded bg-muted overflow-hidden shrink-0">
                    <img
                      src={image.dataUrl}
                      alt={image.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{image.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {image.width} x {image.height} | {formatFileSize(image.size)}
                    </p>
                  </div>

                  {/* Selection indicator */}
                  {isSelected && (
                    <div className="w-4 h-4 rounded-full bg-red-600 flex items-center justify-center shrink-0">
                      <Check className="h-2.5 w-2.5 text-white" />
                    </div>
                  )}

                  {/* Actions (on hover) */}
                  {isHovered && !isSelected && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          actions.rotateImage(image.id, -90)
                        }}
                        className="p-0.5 hover:bg-muted rounded"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          actions.duplicateImage(image.id)
                        }}
                        className="p-0.5 hover:bg-muted rounded"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          actions.removeImages([image.id])
                        }}
                        className="p-0.5 hover:bg-destructive/10 text-destructive rounded"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

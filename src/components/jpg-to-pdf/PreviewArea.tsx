// ============================================================
// JPG to PDF - Center Preview Area
// ============================================================

import { useCallback, useEffect, useRef } from "react"
import {
  ZoomIn,
  ZoomOut,
  Maximize,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useJPGToPdfStore } from "@/store/jpgToPdfStore"
import { useImageUpload } from "@/hooks/useImageUpload"
import { formatFileSize } from "@/lib/imageProcessor"
import { createThumbnail } from "@/lib/imageProcessor"
import { useState } from "react"

export function PreviewArea() {
  const images = useJPGToPdfStore((s) => s.images)
  const focusedIndex = useJPGToPdfStore((s) => s.focusedIndex)
  const zoom = useJPGToPdfStore((s) => s.zoom)
  const actions = useJPGToPdfStore((s) => s.actions)
  const { handleDrop } = useImageUpload()
  const containerRef = useRef<HTMLDivElement>(null)

  const currentImage = images[focusedIndex]
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({})

  // Generate thumbnails for visible images
  useEffect(() => {
    if (!currentImage) return
    if (thumbnails[currentImage.id]) return

    createThumbnail(currentImage.dataUrl, 1200).then((thumb) => {
      setThumbnails((prev) => ({ ...prev, [currentImage.id]: thumb }))
    })
  }, [currentImage, thumbnails])

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault()
        actions.setFocusedIndex(Math.max(0, focusedIndex - 1))
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault()
        actions.setFocusedIndex(Math.min(images.length - 1, focusedIndex + 1))
      }
    }

    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [focusedIndex, images.length, actions])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "copy"
  }, [])

  if (images.length === 0) {
    return (
      <div
        ref={containerRef}
        className="flex-1 flex items-center justify-center bg-muted/30"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
      >
        <div className="text-center">
          <ImageIcon className="h-16 w-16 mx-auto text-muted-foreground/30 mb-4" />
          <p className="text-sm font-medium text-muted-foreground mb-2">
            Drag and drop images here
          </p>
          <p className="text-xs text-muted-foreground/70">
            or use the Upload button to add images
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 flex flex-col bg-muted/30 overflow-hidden"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      {/* Image info bar */}
      <div className="h-10 border-b bg-background flex items-center px-4 gap-4 shrink-0">
        <span className="text-xs font-medium truncate">
          {currentImage?.name}
        </span>
        <span className="text-[10px] text-muted-foreground">
          {currentImage?.width} x {currentImage?.height}
        </span>
        {currentImage && (
          <span className="text-[10px] text-muted-foreground">
            {formatFileSize(currentImage.size)}
          </span>
        )}
        <div className="flex-1" />
        <span className="text-[10px] text-muted-foreground">
          {focusedIndex + 1} / {images.length}
        </span>
      </div>

      {/* Image display */}
      <div className="flex-1 flex items-center justify-center overflow-auto p-6">
        {currentImage && (
          <div
            className="relative shadow-lg rounded-lg overflow-hidden bg-white transition-transform duration-200"
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: "center center",
            }}
          >
            <img
              src={thumbnails[currentImage.id] || currentImage.dataUrl}
              alt={currentImage.name}
              className="max-w-[80vw] max-h-[70vh] object-contain"
              draggable={false}
            />

            {/* Rotation/flip overlay indicators */}
            {(currentImage.rotation !== 0 || currentImage.flipH || currentImage.flipV) && (
              <div className="absolute top-2 right-2 bg-black/60 text-white text-[10px] px-2 py-1 rounded">
                {currentImage.rotation !== 0 && `${currentImage.rotation}°`}
                {currentImage.flipH && " H-flip"}
                {currentImage.flipV && " V-flip"}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation bar */}
      {images.length > 1 && (
        <div className="h-12 border-t bg-background flex items-center justify-center gap-4 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={focusedIndex === 0}
            onClick={() => actions.setFocusedIndex(focusedIndex - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          {/* Page dots */}
          <div className="flex items-center gap-1 max-w-md overflow-hidden">
            {images.map((_, idx) => (
              <button
                key={idx}
                onClick={() => actions.setFocusedIndex(idx)}
                className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
                  idx === focusedIndex ? "bg-red-600" : "bg-muted-foreground/30 hover:bg-muted-foreground/50"
                }`}
              />
            ))}
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            disabled={focusedIndex === images.length - 1}
            onClick={() => actions.setFocusedIndex(focusedIndex + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Zoom controls */}
      <div className="h-10 border-t bg-background flex items-center justify-center gap-2 shrink-0">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => actions.zoomOut()}>
          <ZoomOut className="h-3.5 w-3.5" />
        </Button>
        <span className="text-xs text-muted-foreground w-12 text-center">
          {Math.round(zoom * 100)}%
        </span>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => actions.zoomIn()}>
          <ZoomIn className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => actions.zoomToFit()}>
          <Maximize className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  )
}

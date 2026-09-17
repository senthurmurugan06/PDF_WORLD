// ============================================================
// PPT to PDF - Preview Area (Center)
// ============================================================


import {
  ChevronLeft,
  ChevronRight,
  Presentation,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePptToPdfStore } from "@/store/pptToPdfStore"
import { usePresentationPreview } from "@/hooks/usePresentationPreview"
import { usePresentationUpload } from "@/hooks/usePresentationUpload"

export default function PptPreviewArea() {
  const presentations = usePptToPdfStore((s) => s.presentations)
  const {
    showPreview,
    currentFile,
    currentSlides,
    currentSlideIndex,
    goToPrev,
    closePreview,
  } = usePresentationPreview()
  const { openFilePicker, handleDrop, handleDragOver } = usePresentationUpload()

  // If preview mode is active, show slide preview
  if (showPreview && currentFile) {
    const currentSlide = currentSlides[currentSlideIndex]

    return (
      <div className="flex-1 flex flex-col bg-muted/30 overflow-hidden">
        {/* Preview Header */}
        <div className="flex items-center justify-between px-4 py-2 bg-card border-b border-border">
          <div className="text-xs text-muted-foreground">
            {currentFile.name} — Slide {currentSlideIndex + 1} of {currentSlides.length}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={goToPrev}
              disabled={currentSlideIndex === 0}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs px-2 min-w-[60px] text-center">
              {currentSlideIndex + 1} / {currentSlides.length}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={goToPrev}
              disabled={currentSlideIndex >= currentSlides.length - 1}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="h-7 text-xs ml-2" onClick={closePreview}>
              Close
            </Button>
          </div>
        </div>

        {/* Slide Preview */}
        <div className="flex-1 flex items-center justify-center p-6 overflow-auto">
          {currentSlide?.thumbnail ? (
            <img
              src={currentSlide.thumbnail}
              alt={`Slide ${currentSlideIndex + 1}`}
              className="max-w-full max-h-full object-contain shadow-lg rounded"
            />
          ) : (
            <div className="w-[480px] h-[360px] bg-white shadow-lg rounded flex items-center justify-center text-muted-foreground text-sm">
              <div className="text-center">
                <Presentation className="h-12 w-12 mx-auto mb-2 opacity-30" />
                <p>Slide {currentSlideIndex + 1}</p>
                <p className="text-xs mt-1">Preview not available</p>
              </div>
            </div>
          )}
        </div>

        {/* Slide Thumbnails */}
        {currentSlides.length > 1 && (
          <div className="border-t border-border bg-card px-4 py-2">
            <div className="flex gap-2 overflow-x-auto">
              {currentSlides.map((slide, i) => (
                <button
                  key={slide.index}
                  className={`shrink-0 w-20 h-14 rounded border-2 overflow-hidden transition-colors ${
                    i === currentSlideIndex
                      ? "border-blue-500"
                      : "border-transparent hover:border-muted-foreground/30"
                  }`}
                  onClick={() => usePptToPdfStore.getState().actions.setPreviewSlide(i)}
                >
                  {slide.thumbnail ? (
                    <img
                      src={slide.thumbnail}
                      alt={`Slide ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center text-[10px] text-muted-foreground">
                      {i + 1}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  // Default view: file list / drop zone
  return (
    <div
      className="flex-1 flex items-center justify-center bg-muted/30 overflow-hidden"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      {presentations.length === 0 ? (
        <div className="text-center p-8">
          <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-orange-100 flex items-center justify-center">
            <Presentation className="h-12 w-12 text-orange-500" />
          </div>
          <h3 className="text-lg font-medium mb-2">Convert PowerPoint to PDF</h3>
          <p className="text-sm text-muted-foreground mb-4 max-w-md">
            Upload your PPT or PPTX files and convert them to PDF.
            All processing happens in your browser — your files never leave your device.
          </p>
          <Button onClick={openFilePicker} className="bg-orange-600 hover:bg-orange-700 text-white">
            <Presentation className="h-4 w-4 mr-2" />
            Select PowerPoint Files
          </Button>
          <p className="text-xs text-muted-foreground mt-3">
            or drag & drop files here
          </p>
        </div>
      ) : (
        <div className="text-center p-4">
          <Presentation className="h-16 w-16 mx-auto mb-4 text-orange-300" />
          <p className="text-sm text-muted-foreground">
            {presentations.length} file{presentations.length !== 1 ? "s" : ""} added.
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Click the eye icon in the sidebar to preview slides, or click Convert to generate PDFs.
          </p>
        </div>
      )}
    </div>
  )
}

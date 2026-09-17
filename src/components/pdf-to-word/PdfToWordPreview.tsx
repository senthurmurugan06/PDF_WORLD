// ============================================================
// PDF to Word - Center Preview
// ============================================================


import {
  ChevronLeft,
  ChevronRight,
  FileText,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePdfToWordStore } from "@/store/pdfToWordStore"
import { usePdfWordPreview } from "@/hooks/usePdfWordPreview"
import { usePdfWordUpload } from "@/hooks/usePdfWordUpload"

export default function PdfToWordPreview() {
  const files = usePdfToWordStore((s) => s.files)
  const viewMode = usePdfToWordStore((s) => s.viewMode)
  const { currentFile, currentPage, currentPageIndex, goToNext, goToPrev, openPreview } = usePdfWordPreview()
  const { openFilePicker, handleDrop, handleDragOver } = usePdfWordUpload()

  // Preview mode
  if (currentFile && currentPage) {
    return (
      <div className="flex-1 flex flex-col bg-muted/30 overflow-hidden">
        {/* Preview Header */}
        <div className="flex items-center justify-between px-4 py-2 bg-card border-b border-border">
          <div className="text-xs text-muted-foreground">
            {currentFile.name} — Page {currentPageIndex + 1} of {currentFile.pageCount}
          </div>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" className="h-7 w-7 p-0" onClick={goToPrev} disabled={currentPageIndex === 0}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs px-2 min-w-[60px] text-center">{currentPageIndex + 1} / {currentFile.pageCount}</span>
            <Button variant="outline" size="sm" className="h-7 w-7 p-0" onClick={goToNext} disabled={currentPageIndex >= currentFile.pageCount - 1}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Page Preview */}
        <div className="flex-1 flex items-center justify-center p-6 overflow-auto">
          {currentPage.thumbnail ? (
            <img src={currentPage.thumbnail} alt={`Page ${currentPageIndex + 1}`} className="max-w-full max-h-full object-contain shadow-lg rounded" />
          ) : (
            <div className="w-[400px] h-[560px] bg-white shadow-lg rounded flex items-center justify-center text-muted-foreground text-sm">
              <div className="text-center">
                <FileText className="h-12 w-12 mx-auto mb-2 opacity-30" />
                <p>Page {currentPageIndex + 1}</p>
                <p className="text-xs mt-1">Preview loading...</p>
              </div>
            </div>
          )}
        </div>

        {/* Thumbnail Strip */}
        {currentFile.pageCount > 1 && (
          <div className="border-t border-border bg-card px-4 py-2">
            <div className="flex gap-2 overflow-x-auto">
              {currentFile.pages.map((page) => (
                <button
                  key={page.index}
                  className={`shrink-0 w-16 h-20 rounded border-2 overflow-hidden transition-colors ${
                    page.index === currentPageIndex ? "border-blue-500" : "border-transparent hover:border-muted-foreground/30"
                  }`}
                  onClick={() => usePdfToWordStore.getState().actions.setPreviewPage(page.index)}
                >
                  {page.thumbnail ? (
                    <img src={page.thumbnail} alt={`Page ${page.index + 1}`} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center text-[10px] text-muted-foreground">{page.index + 1}</div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  // Grid view
  if (viewMode === "grid" && files.some((f) => f.status === "loaded" || f.status === "analyzed")) {
    return (
      <div className="flex-1 overflow-auto p-4 bg-muted/30">
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {files.filter((f) => f.status === "loaded" || f.status === "analyzed").map((file) =>
            file.pages.map((page) => (
              <div
                key={`${file.id}-${page.index}`}
                className="bg-white rounded shadow border cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => openPreview(file.id, page.index)}
              >
                {page.thumbnail ? (
                  <img src={page.thumbnail} alt={`Page ${page.index + 1}`} className="w-full h-auto rounded-t" />
                ) : (
                  <div className="w-full aspect-[3/4] bg-muted rounded-t flex items-center justify-center text-muted-foreground text-sm">
                    Page {page.index + 1}
                  </div>
                )}
                <div className="p-2 text-xs text-muted-foreground truncate">
                  {file.name} — p.{page.index + 1}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    )
  }

  // Default empty state
  return (
    <div className="flex-1 flex items-center justify-center bg-muted/30 overflow-hidden" onDrop={handleDrop} onDragOver={handleDragOver}>
      {files.length === 0 ? (
        <div className="text-center p-8">
          <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-blue-100 flex items-center justify-center">
            <FileText className="h-12 w-12 text-blue-500" />
          </div>
          <h3 className="text-lg font-medium mb-2">Convert PDF to Word</h3>
          <p className="text-sm text-muted-foreground mb-4 max-w-md">
            Upload your PDF files and convert them to editable Word documents.
            Supports text-based PDFs, scanned documents with OCR, and complex layouts.
          </p>
          <Button onClick={openFilePicker} className="bg-blue-600 hover:bg-blue-700 text-white">
            <FileText className="h-4 w-4 mr-2" />
            Select PDF Files
          </Button>
          <p className="text-xs text-muted-foreground mt-3">or drag & drop PDFs here</p>
        </div>
      ) : (
        <div className="text-center p-4">
          <FileText className="h-16 w-16 mx-auto mb-4 text-blue-300" />
          <p className="text-sm text-muted-foreground">
            {files.length} PDF{files.length !== 1 ? "s" : ""} added.
          </p>
          <p className="text-xs text-muted-foreground mt-1">Click a page thumbnail or the eye icon to preview, then Convert to Word.</p>
        </div>
      )}
    </div>
  )
}

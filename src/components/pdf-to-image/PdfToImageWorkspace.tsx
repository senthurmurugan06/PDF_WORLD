// ============================================================
// PDF to Image - Main Workspace
// ============================================================

import { useState, useEffect, useCallback } from "react"
import { X, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePdfToImageStore } from "@/store/pdfToImageStore"
import { usePdfUpload } from "@/hooks/usePdfUpload"
import PdfToImageToolbar from "./PdfToImageToolbar"
import PdfToImageSidebar from "./PdfToImageSidebar"
import PdfToImagePreview from "./PdfToImagePreview"
import PdfToImageSettings from "./PdfToImageSettings"
import PdfToImageConversionProgress from "./PdfToImageConversionProgress"

interface PdfToImageWorkspaceProps {
  onCancel: () => void
}

export default function PdfToImageWorkspace({ onCancel }: PdfToImageWorkspaceProps) {
  const showSettings = usePdfToImageStore((s) => s.showSettings)
  const { handleDrop } = usePdfUpload()
  const [isDragOver, setIsDragOver] = useState(false)

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.dataTransfer.types.includes("Files")) {
      setIsDragOver(true)
    }
  }, [])

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.currentTarget === e.target) {
      setIsDragOver(false)
    }
  }, [])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
    handleDrop(e as unknown as React.DragEvent)
  }, [handleDrop])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel()
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [onCancel])

  // No reset-on-unmount: StrictMode simulated unmount would wipe the
  // seeded selection (Phase 53.1). Stale files are replaced on the
  // next selection and cleared on tool change (clearSeededStores).

  return (
    <div
      className="fixed inset-0 z-50 bg-background flex flex-col"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-2 bg-card">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-blue-500 flex items-center justify-center">
            <span className="text-white font-bold text-sm">IMG</span>
          </div>
          <div>
            <h1 className="text-sm font-semibold">PDF to Image</h1>
            <p className="text-xs text-muted-foreground">Convert PDF pages to JPG, PNG, or WEBP</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onCancel}>
          <X className="h-4 w-4 mr-1" /> Close
        </Button>
      </div>

      {/* Toolbar */}
      <PdfToImageToolbar />

      {/* Main Body */}
      <div className="flex-1 flex overflow-hidden relative">
        <PdfToImageSidebar />
        <PdfToImagePreview />
        {showSettings && <PdfToImageSettings />}

        {/* Drag-drop overlay */}
        {isDragOver && (
          <div className="absolute inset-0 z-50 bg-blue-500/10 border-2 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
            <div className="bg-white rounded-xl shadow-lg p-8 text-center">
              <FileText className="h-12 w-12 text-blue-500 mx-auto mb-3" />
              <p className="text-sm font-medium text-blue-700">Drop PDF files here</p>
              <p className="text-xs text-blue-500 mt-1">Release to add files</p>
            </div>
          </div>
        )}
      </div>

      {/* Conversion Progress */}
      <PdfToImageConversionProgress />
    </div>
  )
}

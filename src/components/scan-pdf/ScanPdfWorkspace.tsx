// ============================================================
// Scan to PDF - Workspace Component
// ============================================================

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { useScanPdfStore } from "@/store/scanPdfStore"
import { useCapture } from "@/hooks/useCapture"
import { useScanPdf } from "@/hooks/useScanPdf"
import { ScanPdfToolbar } from "./ScanPdfToolbar"
import { ScanPdfCamera } from "./ScanPdfCamera"
import { ScanPdfSidebar } from "./ScanPdfSidebar"
import { ScanPdfThumbnailGrid } from "./ScanPdfThumbnailGrid"
import { ScanPdfImageEditor } from "./ScanPdfImageEditor"
import { ScanPdfOcrPanel } from "./ScanPdfOcrPanel"
import { ScanPdfSettings } from "./ScanPdfSettings"
import { ScanPdfProgress } from "./ScanPdfProgress"

interface ScanPdfWorkspaceProps {
  onCancel: () => void
  /** Files already chosen on the upload screen; loaded once on mount. */
  initialFiles?: File[]
}

export function ScanPdfWorkspace({ onCancel, initialFiles }: ScanPdfWorkspaceProps) {
  const reset = useScanPdfStore((s) => s.actions.reset)
  const error = useScanPdfStore((s) => s.error)
  const clearError = useScanPdfStore((s) => s.actions.clearError)
  const viewMode = useScanPdfStore((s) => s.viewMode)
  const showSettings = useScanPdfStore((s) => s.showSettings)
  const toggleSettings = useScanPdfStore((s) => s.actions.toggleSettings)
  const showOcrPanel = useScanPdfStore((s) => s.showOcrPanel)
  const toggleOcrPanel = useScanPdfStore((s) => s.actions.toggleOcrPanel)
  const showCamera = useScanPdfStore((s) => s.showCamera)

  const [showSidebar, setShowSidebar] = useState(true)
  const [showEditor, setShowEditor] = useState(false)

  const {
    isDragging,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    uploadImages,
  } = useCapture()

  const {
    pages,
    activePage,
    hasPages,
    isProcessing,
    lastResult,
    canProcess,
    startProcessing,
    downloadResult,
  } = useScanPdf()

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      reset()
    }
  }, [reset])

  // Load files chosen on the upload screen so the user is not asked
  // twice. Guarded by an empty page list (not a ref) so a StrictMode
  // remount, whose reset-on-unmount empties the store, re-loads them
  // without duplicating pages in production.
  const seededSignatureRef = useRef<string>("")
  useEffect(() => {
    if (!initialFiles?.length) return
    const signature = initialFiles.map((f) => `${f.name}::${f.size}`).join("|")
    if (seededSignatureRef.current === signature) return
    if (useScanPdfStore.getState().pages.length > 0) return
    seededSignatureRef.current = signature
    void uploadImages(initialFiles)
  }, [initialFiles, uploadImages])

  // Handle paste events
  useEffect(() => {
    const handler = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return

      const files: File[] = []
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const file = items[i].getAsFile()
          if (file) files.push(file)
        }
      }

      if (files.length > 0) {
        uploadImages(files)
      }
    }

    window.addEventListener("paste", handler)
    return () => window.removeEventListener("paste", handler)
  }, [uploadImages])

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Drag overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-primary/10 border-2 border-dashed border-primary flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <span className="text-6xl block mb-4">📷</span>
            <p className="text-xl font-medium text-primary">
              Drop images here
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              JPG, PNG, WEBP, BMP, TIFF supported
            </p>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <ScanPdfToolbar
        onToggleSidebar={() => setShowSidebar(!showSidebar)}
        showSidebar={showSidebar}
      />

      {/* Error banner */}
      {error && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 flex items-center justify-between">
          <span className="text-sm text-red-700">{error}</span>
          <Button variant="ghost" size="sm" onClick={clearError}>
            ✕
          </Button>
        </div>
      )}

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <ScanPdfSidebar isVisible={showSidebar} />

        {/* Center */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Camera View */}
          {showCamera && (
            <div className="p-4">
              <ScanPdfCamera isVisible={showCamera} />
            </div>
          )}

          {/* Thumbnail Grid */}
          <ScanPdfThumbnailGrid viewMode={viewMode} />
        </div>

        {/* Right Panels */}
        {showEditor && activePage && (
          <ScanPdfImageEditor
            isVisible={showEditor}
            onClose={() => setShowEditor(false)}
          />
        )}
        {showOcrPanel && (
          <ScanPdfOcrPanel isVisible={showOcrPanel} onClose={toggleOcrPanel} />
        )}
        {showSettings && (
          <ScanPdfSettings isVisible={showSettings} onClose={toggleSettings} />
        )}
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border bg-background px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={onCancel}>
            ← Back to Tools
          </Button>

          {activePage && (
            <div className="text-sm text-muted-foreground">
              Page {activePage.index + 1} of {pages.length}
              {activePage.ocrStatus === "done" && (
                <span className="ml-2 text-green-600">OCR Done</span>
              )}
            </div>
          )}

          {!activePage && hasPages && (
            <div className="text-sm text-muted-foreground">
              {pages.length} page{pages.length !== 1 ? "s" : ""} captured
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasPages && !lastResult && (
            <Button
              variant="default"
              onClick={startProcessing}
              disabled={!canProcess}
            >
              {isProcessing ? "Generating..." : "Generate PDF"}
            </Button>
          )}

          {lastResult && (
            <Button
              variant="default"
              onClick={() => downloadResult()}
              className="gap-2"
            >
              Download PDF
            </Button>
          )}
        </div>
      </div>

      {/* Progress Dialog */}
      <ScanPdfProgress />
    </div>
  )
}

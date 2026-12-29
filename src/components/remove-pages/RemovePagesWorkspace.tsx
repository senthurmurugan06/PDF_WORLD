// ============================================================
// Remove Pages - Workspace Component
// ============================================================

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { useRemovePagesUpload } from "@/hooks/useRemovePagesUpload"
import { useRemovePagesKeyboard } from "@/hooks/useRemovePagesKeyboard"
import { RemovePagesToolbar } from "./Toolbar"
import { RemovePagesSidebar } from "./Sidebar"
import { ThumbnailGrid } from "./ThumbnailGrid"
import { RemovePagesSettings } from "./Settings"
import { RemovePagesProgress } from "./Progress"
import { RemovePagesPasswordDialog } from "./PasswordDialog"
import { Preview } from "./Preview"

interface RemovePagesWorkspaceProps {
  onCancel: () => void
}

export function RemovePagesWorkspace({ onCancel }: RemovePagesWorkspaceProps) {
  const reset = useRemovePagesStore((s) => s.actions.reset)
  const error = useRemovePagesStore((s) => s.error)
  const clearError = useRemovePagesStore((s) => s.actions.clearError)

  const [showSidebar, setShowSidebar] = useState(true)
  const [showRightPanel, setShowRightPanel] = useState(true)
  const [previewPageIndex, setPreviewPageIndex] = useState<number | null>(null)

  const {
    isDragging,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    handleFileInputChange,
  } = useRemovePagesUpload()

  // Enable keyboard shortcuts
  useRemovePagesKeyboard()

  // No reset-on-unmount: StrictMode simulated unmount would wipe the
  // seeded selection (Phase 53.1). Stale files are replaced on the
  // next selection and cleared on tool change (clearSeededStores).

  const handleOpenPreview = useCallback((index: number) => {
    setPreviewPageIndex(index)
  }, [])

  const handleClosePreview = useCallback(() => {
    setPreviewPageIndex(null)
  }, [])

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
            <span className="text-6xl block mb-4">📄</span>
            <p className="text-xl font-medium text-primary">Drop PDF file here</p>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <RemovePagesToolbar
        onToggleSidebar={() => setShowSidebar(!showSidebar)}
        showSidebar={showSidebar}
        onToggleRightPanel={() => setShowRightPanel(!showRightPanel)}
        showRightPanel={showRightPanel}
      />

      {/* Error banner */}
      {error && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 flex items-center justify-between">
          <span className="text-sm text-red-700">{error}</span>
          <button
            className="text-red-500 hover:text-red-700"
            onClick={clearError}
          >
            ✕
          </button>
        </div>
      )}

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <RemovePagesSidebar isVisible={showSidebar} />

        {/* Center - Thumbnail Grid */}
        <ThumbnailGrid onOpenPreview={handleOpenPreview} />

        {/* Right Settings Panel */}
        <RemovePagesSettings
          isVisible={showRightPanel}
          onClose={() => setShowRightPanel(false)}
        />
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border bg-background px-4 py-3 flex items-center justify-between">
        <Button variant="outline" onClick={onCancel}>
          ← Back to Tools
        </Button>

        <div className="text-xs text-muted-foreground">
          Keyboard: Del=Remove | Ctrl+A=Select All | Ctrl+Z=Undo | Ctrl+Y=Redo | Ctrl+S=Download
        </div>
      </div>

      {/* Progress */}
      <RemovePagesProgress />

      {/* Password Dialog */}
      <RemovePagesPasswordDialog onClose={() => {}} />

      {/* Fullscreen Preview */}
      {previewPageIndex !== null && (
        <Preview
          pageIndex={previewPageIndex}
          onClose={handleClosePreview}
        />
      )}

      {/* Hidden file input */}
      <input
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={handleFileInputChange}
      />
    </div>
  )
}

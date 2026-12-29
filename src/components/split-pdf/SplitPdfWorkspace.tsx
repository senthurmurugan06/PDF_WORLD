// ============================================================
// Split PDF - Workspace Component
// ============================================================

import { useState, useCallback, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { useSplitPdfStore } from "@/store/splitPdfStore"
import { useSplitPdfUpload } from "@/hooks/useSplitPdfUpload"
import { SplitPdfToolbar } from "./SplitPdfToolbar"
import { SplitPdfSidebar } from "./SplitPdfSidebar"
import { SplitPdfPreview } from "./SplitPdfPreview"
import { SplitPdfSettings } from "./SplitPdfSettings"
import { SplitPdfProgress } from "./SplitPdfProgress"
import { SplitPdfPasswordDialog } from "./SplitPdfPasswordDialog"

interface SplitPdfWorkspaceProps {
  onCancel: () => void
}

export function SplitPdfWorkspace({ onCancel }: SplitPdfWorkspaceProps) {
  const reset = useSplitPdfStore((s) => s.actions.reset)
  const files = useSplitPdfStore((s) => s.files)
  const error = useSplitPdfStore((s) => s.error)
  const clearError = useSplitPdfStore((s) => s.actions.clearError)
  const startSplit = useSplitPdfStore((s) => s.actions.startSplit)
  const isProcessing = useSplitPdfStore((s) => s.isProcessing)
  const viewMode = useSplitPdfStore((s) => s.viewMode)
  const showSettings = useSplitPdfStore((s) => s.showSettings)
  const toggleSettings = useSplitPdfStore((s) => s.actions.toggleSettings)
  const settings = useSplitPdfStore((s) => s.settings)

  const [showSidebar, setShowSidebar] = useState(true)
  const [passwordFileId, setPasswordFileId] = useState<string | null>(null)
  const [passwordFileName, setPasswordFileName] = useState("")

  const {
    isDragging,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    handleFileInputChange,
  } = useSplitPdfUpload()

  // Detect password-protected files
  useEffect(() => {
    const pendingFile = files.find((f) => f.status === "pending" && f.error === "Password required")
    if (pendingFile) {
      setPasswordFileId(pendingFile.id)
      setPasswordFileName(pendingFile.name)
    }
  }, [files])

  // No reset-on-unmount: StrictMode simulated unmount would wipe the
  // seeded selection (Phase 53.1). Stale files are replaced on the
  // next selection and cleared on tool change (clearSeededStores).

  const loadedFiles = files.filter((f) => f.status === "loaded")
  const canStartSplit = loadedFiles.length > 0 && !isProcessing

  const handleStartSplit = useCallback(() => {
    startSplit()
  }, [startSplit])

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
            <p className="text-xl font-medium text-primary">Drop PDF files here</p>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <SplitPdfToolbar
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
        {/* Sidebar */}
        <SplitPdfSidebar isVisible={showSidebar} />

        {/* Preview area */}
        <SplitPdfPreview viewMode={viewMode} />

        {/* Settings panel */}
        <SplitPdfSettings isVisible={showSettings} onClose={toggleSettings} />
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border bg-background px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={onCancel}>
            ← Back to Tools
          </Button>

          {loadedFiles.length > 0 && (
            <div className="text-sm text-muted-foreground">
              {loadedFiles.length} file{loadedFiles.length !== 1 ? "s" : ""} loaded
              {settings.splitMode !== "custom" && (
                <span> · Mode: {settings.splitMode.replace(/([A-Z])/g, " $1").trim()}</span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="default"
            onClick={handleStartSplit}
            disabled={!canStartSplit}
          >
            {isProcessing ? "Processing..." : "Split PDF"}
          </Button>
        </div>
      </div>

      {/* Progress bar */}
      <SplitPdfProgress />

      {/* Password dialog */}
      <SplitPdfPasswordDialog
        fileId={passwordFileId}
        fileName={passwordFileName}
        onClose={() => {
          setPasswordFileId(null)
          setPasswordFileName("")
        }}
      />

      {/* Hidden file input */}
      <input
        type="file"
        accept=".pdf,application/pdf"
        multiple
        className="hidden"
        onChange={handleFileInputChange}
      />
    </div>
  )
}

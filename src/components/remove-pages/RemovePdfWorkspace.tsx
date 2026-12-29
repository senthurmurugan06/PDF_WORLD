// ============================================================
// Remove Pages - Workspace Component
// ============================================================

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { useRemovePdfUpload } from "@/hooks/useRemovePdfUpload"
import { useRemovePages } from "@/hooks/useRemovePages"
import { useRemoveKeyboardShortcuts } from "@/hooks/useRemoveKeyboardShortcuts"
import { RemovePdfToolbar } from "./RemovePdfToolbar"
import { RemovePdfSidebar } from "./RemovePdfSidebar"
import { RemovePdfThumbnailGrid } from "./RemovePdfThumbnailGrid"
import { RemovePdfSettings } from "./RemovePdfSettings"
import { RemovePdfProgress } from "./RemovePdfProgress"
import { RemovePdfPasswordDialog } from "./RemovePdfPasswordDialog"

interface RemovePdfWorkspaceProps {
  onCancel: () => void
}

export function RemovePdfWorkspace({ onCancel }: RemovePdfWorkspaceProps) {
  const reset = useRemovePagesStore((s) => s.actions.reset)
  const documents = useRemovePagesStore((s) => s.documents)
  const error = useRemovePagesStore((s) => s.error)
  const clearError = useRemovePagesStore((s) => s.actions.clearError)
  const startProcessing = useRemovePagesStore((s) => s.actions.startProcessing)
  const viewMode = useRemovePagesStore((s) => s.viewMode)
  const showSettings = useRemovePagesStore((s) => s.showSettings)
  const toggleSettings = useRemovePagesStore((s) => s.actions.toggleSettings)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const selectedPages = useRemovePagesStore((s) => s.selectedPages)

  const [showSidebar, setShowSidebar] = useState(true)
  const [passwordDocId, setPasswordDocId] = useState<string | null>(null)
  const [passwordDocName, setPasswordDocName] = useState("")

  const {
    isDragging,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
  } = useRemovePdfUpload()

  const {
    activeDocument,
    removedCount,
    activeCount,
    isProcessing,
    trash,
  } = useRemovePages()

  useRemoveKeyboardShortcuts()

  // Detect password-protected files
  useEffect(() => {
    const pendingDoc = documents.find(
      (d) => d.status === "pending" && d.error === "Password required"
    )
    if (pendingDoc) {
      setPasswordDocId(pendingDoc.id)
      setPasswordDocName(pendingDoc.name)
    }
  }, [documents])

  // No reset-on-unmount: StrictMode simulated unmount would wipe the
  // seeded selection (Phase 53.1). Stale files are replaced on the
  // next selection and cleared on tool change (clearSeededStores).

  const canProcess = activeDocument && removedCount > 0 && !isProcessing

  const currentSelected = activeDocumentId ? selectedPages[activeDocumentId] || [] : []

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
      <RemovePdfToolbar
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
        <RemovePdfSidebar isVisible={showSidebar} />

        {/* Thumbnail Grid */}
        <RemovePdfThumbnailGrid viewMode={viewMode} />

        {/* Settings panel */}
        <RemovePdfSettings isVisible={showSettings} onClose={toggleSettings} />
      </div>

      {/* Live Statistics Bar */}
      {activeDocument && (
        <div className="border-t border-border bg-muted/30 px-4 py-2 flex items-center gap-6 text-xs text-muted-foreground">
          <span>
            <strong className="text-foreground">Original:</strong> {activeDocument.pageCount} pages
          </span>
          <span>
            <strong className="text-foreground">Active:</strong> {activeCount} pages
          </span>
          <span>
            <strong className="text-foreground">Removed:</strong> {removedCount} pages
          </span>
          {currentSelected.length > 0 && (
            <span>
              <strong className="text-foreground">Selected:</strong> {currentSelected.length} pages
            </span>
          )}
          {trash.length > 0 && (
            <span>
              <strong className="text-foreground">Trash:</strong> {trash.length} pages
            </span>
          )}
        </div>
      )}

      {/* Bottom bar */}
      <div className="border-t border-border bg-background px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={onCancel}>
            ← Back to Tools
          </Button>

          {activeDocument && (
            <div className="text-sm text-muted-foreground">
              {activeDocument.name}
              {removedCount > 0 && (
                <span> · {removedCount} page{removedCount !== 1 ? "s" : ""} marked for removal</span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {removedCount > 0 && (
            <Button
              variant="outline"
              onClick={() => activeDocumentId && useRemovePagesStore.getState().actions.restoreAllPages(activeDocumentId)}
            >
              ↩ Restore All
            </Button>
          )}

          <Button
            variant="default"
            onClick={startProcessing}
            disabled={!canProcess}
          >
            {isProcessing ? "Processing..." : `Remove ${removedCount} Page${removedCount !== 1 ? "s" : ""}`}
          </Button>
        </div>
      </div>

      {/* Progress */}
      <RemovePdfProgress />

      {/* Password dialog */}
      <RemovePdfPasswordDialog
        docId={passwordDocId}
        docName={passwordDocName}
        onClose={() => {
          setPasswordDocId(null)
          setPasswordDocName("")
        }}
      />
    </div>
  )
}

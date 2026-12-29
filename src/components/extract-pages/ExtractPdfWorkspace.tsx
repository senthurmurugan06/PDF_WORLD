// ============================================================
// Extract Pages - Workspace Component
// ============================================================

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { useExtractPagesStore } from "@/store/extractPagesStore"
import { useExtractPdfUpload } from "@/hooks/useExtractPdfUpload"
import { useExtractPages } from "@/hooks/useExtractPages"
import { ExtractPdfToolbar } from "./ExtractPdfToolbar"
import { ExtractPdfSidebar } from "./ExtractPdfSidebar"
import { ExtractPdfThumbnailGrid } from "./ExtractPdfThumbnailGrid"
import { ExtractPdfSettings } from "./ExtractPdfSettings"
import { ExtractPdfProgress } from "./ExtractPdfProgress"
import { ExtractPdfPasswordDialog } from "./ExtractPdfPasswordDialog"

interface ExtractPdfWorkspaceProps {
  onCancel: () => void
}

export function ExtractPdfWorkspace({ onCancel }: ExtractPdfWorkspaceProps) {
  const reset = useExtractPagesStore((s) => s.actions.reset)
  const documents = useExtractPagesStore((s) => s.documents)
  const error = useExtractPagesStore((s) => s.error)
  const clearError = useExtractPagesStore((s) => s.actions.clearError)
  const settings = useExtractPagesStore((s) => s.settings)
  const viewMode = useExtractPagesStore((s) => s.viewMode)
  const showSettings = useExtractPagesStore((s) => s.showSettings)
  const toggleSettings = useExtractPagesStore((s) => s.actions.toggleSettings)

  const [showSidebar, setShowSidebar] = useState(true)
  const [passwordDocId, setPasswordDocId] = useState<string | null>(null)
  const [passwordDocName, setPasswordDocName] = useState("")

  const {
    isDragging,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
  } = useExtractPdfUpload()

  const {
    documents: loadedDocs,
    hasDocuments,
    totalSelected,
    totalGroups,
    isProcessing,
    startExtraction,
    canStartExtraction,
  } = useExtractPages()

  // No reset-on-unmount: StrictMode simulated unmount would wipe the
  // seeded selection (Phase 53.1). Stale files are replaced on the
  // next selection and cleared on tool change (clearSeededStores).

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
      <ExtractPdfToolbar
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
        <ExtractPdfSidebar isVisible={showSidebar} />

        {/* Thumbnail Grid */}
        <ExtractPdfThumbnailGrid viewMode={viewMode} />

        {/* Settings panel */}
        <ExtractPdfSettings isVisible={showSettings} onClose={toggleSettings} />
      </div>

      {/* Live Statistics Bar */}
      {hasDocuments && (
        <div className="border-t border-border bg-muted/30 px-4 py-2 flex items-center gap-6 text-xs text-muted-foreground">
          <span>
            <strong className="text-foreground">Documents:</strong> {loadedDocs.length}
          </span>
          <span>
            <strong className="text-foreground">Selected:</strong> {totalSelected} pages
          </span>
          {totalGroups > 0 && (
            <span>
              <strong className="text-foreground">Groups:</strong> {totalGroups}
            </span>
          )}
          <span>
            <strong className="text-foreground">Output:</strong> {settings.outputMode === "single" ? "Single PDF" : settings.outputMode === "separatePerPage" ? "Separate per Page" : settings.outputMode === "separatePerGroup" ? "Separate per Group" : "Separate per Range"}
          </span>
          <span>
            <strong className="text-foreground">Format:</strong> {settings.downloadFormat.toUpperCase()}
          </span>
        </div>
      )}

      {/* Bottom bar */}
      <div className="border-t border-border bg-background px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={onCancel}>
            ← Back to Tools
          </Button>

          {hasDocuments && (
            <div className="text-sm text-muted-foreground">
              {loadedDocs.length} document{loadedDocs.length !== 1 ? "s" : ""}
              {totalSelected > 0 && (
                <span> · {totalSelected} page{totalSelected !== 1 ? "s" : ""} selected</span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="default"
            onClick={startExtraction}
            disabled={!canStartExtraction}
          >
            {isProcessing ? "Extracting..." : `Extract ${totalSelected} Page${totalSelected !== 1 ? "s" : ""}`}
          </Button>
        </div>
      </div>

      {/* Progress */}
      <ExtractPdfProgress />

      {/* Password dialog */}
      <ExtractPdfPasswordDialog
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

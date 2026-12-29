// ============================================================
// Organize PDF - Workspace Component
// ============================================================

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { useOrganizePdfStore } from "@/store/organizePdfStore"
import { useOrganizePdfUpload } from "@/hooks/useOrganizePdfUpload"
import { useOrganizePdf } from "@/hooks/useOrganizePdf"
import { useOrganizeKeyboardShortcuts } from "@/hooks/useOrganizeKeyboardShortcuts"
import { OrganizePdfToolbar } from "./OrganizePdfToolbar"
import { OrganizePdfSidebar } from "./OrganizePdfSidebar"
import { OrganizePdfThumbnailGrid } from "./OrganizePdfThumbnailGrid"
import { OrganizePdfContextMenu } from "./OrganizePdfContextMenu"
import { OrganizePdfStatistics } from "./OrganizePdfStatistics"
import { OrganizePdfSettings } from "./OrganizePdfSettings"
import { OrganizePdfHistory } from "./OrganizePdfHistory"
import { OrganizePdfInspector } from "./OrganizePdfInspector"
import { OrganizePdfTrash } from "./OrganizePdfTrash"
import { OrganizePdfProgress } from "./OrganizePdfProgress"
import { OrganizePdfPasswordDialog } from "./OrganizePdfPasswordDialog"

interface OrganizePdfWorkspaceProps {
  onCancel: () => void
}

export function OrganizePdfWorkspace({ onCancel }: OrganizePdfWorkspaceProps) {
  const reset = useOrganizePdfStore((s) => s.actions.reset)
  const documents = useOrganizePdfStore((s) => s.documents)
  const error = useOrganizePdfStore((s) => s.error)
  const clearError = useOrganizePdfStore((s) => s.actions.clearError)
  const viewMode = useOrganizePdfStore((s) => s.viewMode)
  const showSettings = useOrganizePdfStore((s) => s.showSettings)
  const toggleSettings = useOrganizePdfStore((s) => s.actions.toggleSettings)
  const showHistory = useOrganizePdfStore((s) => s.showHistory)
  const toggleHistory = useOrganizePdfStore((s) => s.actions.toggleHistory)
  const showInspector = useOrganizePdfStore((s) => s.showInspector)
  const toggleInspector = useOrganizePdfStore((s) => s.actions.toggleInspector)
  const showTrash = useOrganizePdfStore((s) => s.showTrash)
  const toggleTrash = useOrganizePdfStore((s) => s.actions.toggleTrash)

  const [showSidebar, setShowSidebar] = useState(true)
  const [passwordDocId, setPasswordDocId] = useState<string | null>(null)
  const [passwordDocName, setPasswordDocName] = useState("")

  const {
    isDragging,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
  } = useOrganizePdfUpload()

  const {
    activeDocument,
    hasDocuments,
    hasSelection: _hasSelection,
    currentSelected,
    stats: _stats,
    isProcessing,
    startProcessing,
    canProcess,
  } = useOrganizePdf()

  useOrganizeKeyboardShortcuts()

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
      <OrganizePdfToolbar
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
        <OrganizePdfSidebar isVisible={showSidebar} />

        {/* Center - Thumbnail Grid */}
        <OrganizePdfThumbnailGrid viewMode={viewMode} />

        {/* Right Panels */}
        {showInspector && (
          <OrganizePdfInspector isVisible={showInspector} onClose={toggleInspector} />
        )}
        {showHistory && (
          <OrganizePdfHistory isVisible={showHistory} onClose={toggleHistory} />
        )}
        {showTrash && (
          <OrganizePdfTrash isVisible={showTrash} onClose={toggleTrash} />
        )}
        {showSettings && (
          <OrganizePdfSettings isVisible={showSettings} onClose={toggleSettings} />
        )}
      </div>

      {/* Statistics Bar */}
      {hasDocuments && <OrganizePdfStatistics />}

      {/* Bottom bar */}
      <div className="border-t border-border bg-background px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={onCancel}>
            ← Back to Tools
          </Button>

          {activeDocument && (
            <div className="text-sm text-muted-foreground">
              {activeDocument.name}
              {currentSelected.length > 0 && (
                <span> · {currentSelected.length} page{currentSelected.length !== 1 ? "s" : ""} selected</span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="default"
            onClick={startProcessing}
            disabled={!canProcess}
          >
            {isProcessing ? "Saving..." : "Save Document"}
          </Button>
        </div>
      </div>

      {/* Context Menu */}
      <OrganizePdfContextMenu />

      {/* Progress */}
      <OrganizePdfProgress />

      {/* Password dialog */}
      <OrganizePdfPasswordDialog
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

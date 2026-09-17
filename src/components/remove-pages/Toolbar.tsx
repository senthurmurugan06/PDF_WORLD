// ============================================================
// Remove Pages - Toolbar Component
// ============================================================

import { useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { useRemoveUndoRedo } from "@/hooks/useRemoveUndoRedo"

interface RemovePagesToolbarProps {
  onToggleSidebar: () => void
  showSidebar: boolean
  onToggleRightPanel: () => void
  showRightPanel: boolean
}

export function RemovePagesToolbar({
  onToggleSidebar,
  showSidebar,
  onToggleRightPanel,
  showRightPanel,
}: RemovePagesToolbarProps) {
  const documents = useRemovePagesStore((s) => s.documents)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const isProcessing = useRemovePagesStore((s) => s.isProcessing)
  const addDocument = useRemovePagesStore((s) => s.actions.addDocument)
  const removeSelectedPages = useRemovePagesStore((s) => s.actions.removeSelectedPages)
  const restoreAllPages = useRemovePagesStore((s) => s.actions.restoreAllPages)
  const toggleSettings = useRemovePagesStore((s) => s.actions.toggleSettings)
  const selectedPages = useRemovePagesStore((s) => s.selectedPages)

  const { isUndoable, isRedoable, undo, redo, undoCount, redoCount } = useRemoveUndoRedo()

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleAddFile = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) {
        for (let i = 0; i < e.target.files.length; i++) {
          await addDocument(e.target.files[i])
        }
      }
      if (fileInputRef.current) fileInputRef.current.value = ""
    },
    [addDocument]
  )

  const selectedCount = activeDocumentId ? (selectedPages[activeDocumentId] || []).length : 0
  const document = documents.find((d) => d.id === activeDocumentId)

  return (
    <div className="flex items-center justify-between border-b border-border bg-background px-4 py-2">
      <div className="flex items-center gap-1">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" onClick={onToggleSidebar}>
                {showSidebar ? "◀" : "▶"} Panels
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle sidebar</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <div className="h-4 w-px bg-border mx-1" />

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={handleAddFile} disabled={isProcessing}>
                ＋ Add
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add PDF file</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {document && (
          <>
            <div className="h-4 w-px bg-border mx-1" />

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => activeDocumentId && removeSelectedPages(activeDocumentId)}
                    disabled={selectedCount === 0 || isProcessing}
                  >
                    🗑 Remove ({selectedCount})
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Remove selected pages (Del)</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" onClick={undo} disabled={!isUndoable}>
                    ↶ Undo {undoCount > 0 && `(${undoCount})`}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" onClick={redo} disabled={!isRedoable}>
                    ↷ Redo {redoCount > 0 && `(${redoCount})`}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Redo (Ctrl+Y)</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => activeDocumentId && restoreAllPages(activeDocumentId)}
                    disabled={isProcessing}
                  >
                    ↻ Restore All
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Restore all removed pages</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </>
        )}
      </div>

      <div className="flex items-center gap-1">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" onClick={onToggleRightPanel}>
                {showRightPanel ? "▶" : "◀"} Settings
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle settings panel</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="default"
                size="sm"
                onClick={toggleSettings}
                disabled={!document || isProcessing}
              >
                {isProcessing ? "Processing..." : "⬇ Download"}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Download processed PDF (Ctrl+S)</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  )
}

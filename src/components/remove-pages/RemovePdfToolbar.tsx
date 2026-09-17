// ============================================================
// Remove Pages - Toolbar Component
// ============================================================

import { useCallback, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { useRemoveUndoRedo } from "@/hooks/useRemoveUndoRedo"

interface RemovePdfToolbarProps {
  onToggleSidebar: () => void
  showSidebar: boolean
}

export function RemovePdfToolbar({ onToggleSidebar, showSidebar }: RemovePdfToolbarProps) {
  const documents = useRemovePagesStore((s) => s.documents)
  const isProcessing = useRemovePagesStore((s) => s.isProcessing)
  const clearDocuments = useRemovePagesStore((s) => s.actions.clearDocuments)
  const toggleSettings = useRemovePagesStore((s) => s.actions.toggleSettings)
  const toggleTrash = useRemovePagesStore((s) => s.actions.toggleTrash)
  const addDocument = useRemovePagesStore((s) => s.actions.addDocument)
  const removeSelectedPages = useRemovePagesStore((s) => s.actions.removeSelectedPages)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const selectedPages = useRemovePagesStore((s) => s.selectedPages)

  const { isUndoable, isRedoable, undo, redo, undoCount, redoCount } = useRemoveUndoRedo()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const loadedFiles = documents.filter((d) => d.status === "loaded")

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

  return (
    <div className="flex items-center justify-between border-b border-border bg-background px-4 py-2">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onToggleSidebar}>
          {showSidebar ? "◀" : "▶"} Panels
        </Button>

        <div className="h-4 w-px bg-border" />

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={handleAddFile} disabled={isProcessing}>
                ＋ Add
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add PDF files</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {activeDocumentId && selectedCount > 0 && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => removeSelectedPages(activeDocumentId)}
                  disabled={isProcessing}
                >
                  🗑 Remove ({selectedCount})
                </Button>
              </TooltipTrigger>
              <TooltipContent>Remove selected pages</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}

        <div className="h-4 w-px bg-border" />

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" onClick={undo} disabled={!isUndoable}>
                ↩ Undo {undoCount > 0 && `(${undoCount})`}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" onClick={redo} disabled={!isRedoable}>
                ↪ Redo {redoCount > 0 && `(${redoCount})`}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Redo (Ctrl+Y)</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <div className="flex items-center gap-2">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={toggleTrash}
              >
                🗑 Trash
              </Button>
            </TooltipTrigger>
            <TooltipContent>View removed pages</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={toggleSettings}
              >
                ⚙ Settings
              </Button>
            </TooltipTrigger>
            <TooltipContent>Output settings</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {loadedFiles.length > 0 && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={clearDocuments}>
                  ✕ Clear
                </Button>
              </TooltipTrigger>
              <TooltipContent>Remove all files</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  )
}

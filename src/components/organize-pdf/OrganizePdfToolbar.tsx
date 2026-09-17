// ============================================================
// Organize PDF - Toolbar Component
// ============================================================

import { useCallback, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useOrganizePdfStore } from "@/store/organizePdfStore"
import { useOrganizeHistory } from "@/hooks/useOrganizeHistory"
import { useOrganizePdf } from "@/hooks/useOrganizePdf"

interface OrganizePdfToolbarProps {
  onToggleSidebar: () => void
  showSidebar: boolean
}

export function OrganizePdfToolbar({ onToggleSidebar, showSidebar }: OrganizePdfToolbarProps) {
  const isProcessing = useOrganizePdfStore((s) => s.isProcessing)
  const toggleSettings = useOrganizePdfStore((s) => s.actions.toggleSettings)
  const toggleTrash = useOrganizePdfStore((s) => s.actions.toggleTrash)
  const toggleHistory = useOrganizePdfStore((s) => s.actions.toggleHistory)
  const toggleInspector = useOrganizePdfStore((s) => s.actions.toggleInspector)
  const addDocument = useOrganizePdfStore((s) => s.actions.addDocument)
  const setViewMode = useOrganizePdfStore((s) => s.actions.setViewMode)
  const viewMode = useOrganizePdfStore((s) => s.viewMode)

  const { isUndoable, isRedoable, undo, redo, undoCount, redoCount } = useOrganizeHistory()
  const { hasSelection, currentSelected, rotateSelectedPages, deleteSelectedPages, duplicateSelectedPages } = useOrganizePdf()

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

        <div className="h-4 w-px bg-border" />

        {hasSelection && (
          <>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" onClick={() => rotateSelectedPages(-90)}>
                    ↺ Rotate Left
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Rotate 90° Left</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" onClick={() => rotateSelectedPages(90)}>
                    ↻ Rotate Right
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Rotate 90° Right</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" onClick={duplicateSelectedPages}>
                    ⧉ Duplicate
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Duplicate (Ctrl+D)</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="destructive" size="sm" onClick={deleteSelectedPages}>
                    🗑 Delete ({currentSelected.length})
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Delete selected pages</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center border border-border rounded-md">
          <Button
            variant={viewMode === "grid" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2 rounded-r-none"
            onClick={() => setViewMode("grid")}
          >
            ▦
          </Button>
          <Button
            variant={viewMode === "list" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2 rounded-none"
            onClick={() => setViewMode("list")}
          >
            ☰
          </Button>
          <Button
            variant={viewMode === "single" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2 rounded-l-none"
            onClick={() => setViewMode("single")}
          >
            □
          </Button>
        </div>

        <div className="h-4 w-px bg-border" />

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={toggleInspector}>
                ℹ Inspector
              </Button>
            </TooltipTrigger>
            <TooltipContent>Document Inspector</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={toggleHistory}>
                ⏱ History
              </Button>
            </TooltipTrigger>
            <TooltipContent>View history</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={toggleTrash}>
                🗑 Trash
              </Button>
            </TooltipTrigger>
            <TooltipContent>View removed pages</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={toggleSettings}>
                ⚙ Settings
              </Button>
            </TooltipTrigger>
            <TooltipContent>Output settings</TooltipContent>
          </Tooltip>
        </TooltipProvider>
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

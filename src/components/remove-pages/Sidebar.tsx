// ============================================================
// Remove Pages - Left Sidebar Component
// ============================================================

import { useCallback, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { useRemovePageSelection } from "@/hooks/useRemovePageSelection"

interface RemovePagesSidebarProps {
  isVisible: boolean
}

export function RemovePagesSidebar({ isVisible }: RemovePagesSidebarProps) {
  const documents = useRemovePagesStore((s) => s.documents)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const trash = useRemovePagesStore((s) => s.trash)
  const restorePage = useRemovePagesStore((s) => s.actions.restorePage)
  const clearTrash = useRemovePagesStore((s) => s.actions.clearTrash)

  const {
    selectAllPages,
    deselectAllPages,
    invertSelection,
    selectOddPages,
    selectEvenPages,
  } = useRemovePageSelection(activeDocumentId)

  const [isEditingName, setIsEditingName] = useState(false)
  const [editName, setEditName] = useState("")

  const document = documents.find((d) => d.id === activeDocumentId) || null

  const handleStartRename = useCallback(() => {
    if (document) {
      setEditName(document.name)
      setIsEditingName(true)
    }
  }, [document])

  const handleConfirmRename = useCallback(() => {
    setIsEditingName(false)
  }, [])

  if (!isVisible) return null

  return (
    <div className="w-72 flex-shrink-0 border-r border-border bg-background flex flex-col h-full overflow-hidden">
      {/* Document Info */}
      <div className="p-3 border-b border-border">
        <h3 className="text-sm font-medium mb-2">Document</h3>
        {document ? (
          <div className="space-y-1">
            {isEditingName ? (
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onBlur={handleConfirmRename}
                onKeyDown={(e) => { if (e.key === "Enter") handleConfirmRename() }}
                className="h-7 text-xs"
                autoFocus
              />
            ) : (
              <p
                className="text-xs font-medium truncate cursor-pointer hover:text-primary"
                onClick={handleStartRename}
                title="Click to rename"
              >
                {document.name}
              </p>
            )}
            <div className="flex gap-3 text-xs text-muted-foreground">
              <span>{document.pageCount} pages</span>
              <span>{(document.size / 1024 / 1024).toFixed(1)} MB</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No document loaded</p>
        )}
      </div>

      {/* Selection Tools */}
      {document && (
        <div className="p-3 border-b border-border">
          <h3 className="text-sm font-medium mb-2">Selection</h3>
          <div className="grid grid-cols-2 gap-1">
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={selectAllPages}>
              Select All
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={deselectAllPages}>
              Deselect All
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={invertSelection}>
              Invert
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={selectOddPages}>
              Odd Pages
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={selectEvenPages}>
              Even Pages
            </Button>
          </div>
        </div>
      )}

      {/* Removed Pages / Trash */}
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="p-3 border-b border-border">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium">
              Removed Pages ({trash.length})
            </h3>
            {trash.length > 0 && (
              <div className="flex gap-1">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={clearTrash}>
                        Clear
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Permanently delete all removed pages</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            )}
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {trash.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <span className="text-2xl block mb-2">🗑</span>
                <p className="text-xs">No removed pages</p>
                <p className="text-[10px] mt-1">Select pages and click Remove</p>
              </div>
            ) : (
              trash.map((entry) => (
                <div
                  key={`${entry.documentId}-${entry.pageIndex}`}
                  className="flex items-center gap-2 p-2 rounded-md bg-red-50 border border-red-200"
                >
                  <div className="w-10 h-14 bg-muted rounded flex items-center justify-center flex-shrink-0 overflow-hidden">
                    <span className="text-xs">📄</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium">Page {entry.pageIndex + 1}</p>
                  </div>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={() => restorePage(entry.documentId, entry.pageIndex)}
                        >
                          ↻
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Restore this page</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  )
}

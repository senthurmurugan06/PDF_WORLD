// ============================================================
// Remove Pages - Sidebar Component
// ============================================================

import { useCallback, useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { useRemovePageSelection } from "@/hooks/useRemovePageSelection"

interface RemovePdfSidebarProps {
  isVisible: boolean
}

export function RemovePdfSidebar({ isVisible }: RemovePdfSidebarProps) {
  const documents = useRemovePagesStore((s) => s.documents)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const trash = useRemovePagesStore((s) => s.trash)
  const addDocument = useRemovePagesStore((s) => s.actions.addDocument)
  const removeDocument = useRemovePagesStore((s) => s.actions.removeDocument)
  const setActiveDocument = useRemovePagesStore((s) => s.actions.setActiveDocument)
  const renameDocument = useRemovePagesStore((s) => s.actions.renameDocument)
  const duplicateDocument = useRemovePagesStore((s) => s.actions.duplicateDocument)
  const restorePage = useRemovePagesStore((s) => s.actions.restorePage)

  const {
    selected: _selected,
    activeCount,
    selectedCount,
    selectAllPages,
    deselectAllPages,
    invertSelection,
    selectOddPages,
    selectEvenPages,
  } = useRemovePageSelection(activeDocumentId)

  const [editingDocId, setEditingDocId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState("")
  const [rangeInput, setRangeInput] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleAddFile = useCallback(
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

  const handleStartRename = useCallback((docId: string, currentName: string) => {
    setEditingDocId(docId)
    setEditingName(currentName)
  }, [])

  const handleConfirmRename = useCallback(() => {
    if (editingDocId && editingName.trim()) {
      renameDocument(editingDocId, editingName.trim())
    }
    setEditingDocId(null)
    setEditingName("")
  }, [editingDocId, editingName, renameDocument])

  const handleSelectRange = useCallback(() => {
    if (!activeDocumentId || !rangeInput.trim()) return
    const doc = documents.find((d) => d.id === activeDocumentId)
    if (!doc) return

    const parts = rangeInput.split(",")
    const indices: number[] = []
    for (const part of parts) {
      const trimmed = part.trim()
      if (trimmed.includes("-")) {
        const [startStr, endStr] = trimmed.split("-")
        const start = parseInt(startStr, 10)
        const end = parseInt(endStr, 10)
        if (!isNaN(start) && !isNaN(end)) {
          for (let i = Math.max(1, start); i <= Math.min(doc.pageCount, end); i++) {
            indices.push(i - 1)
          }
        }
      } else {
        const num = parseInt(trimmed, 10)
        if (!isNaN(num) && num >= 1 && num <= doc.pageCount) {
          indices.push(num - 1)
        }
      }
    }
    useRemovePagesStore.getState().actions.selectPages(activeDocumentId, [...new Set(indices)])
    setRangeInput("")
  }, [activeDocumentId, documents, rangeInput])

  const docTrash = activeDocumentId
    ? trash.filter((t) => t.documentId === activeDocumentId)
    : []

  if (!isVisible) return null

  return (
    <div className="w-72 flex-shrink-0 border-r border-border bg-background flex flex-col h-full overflow-hidden">
      {/* Document Queue */}
      <div className="p-3 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium">Documents ({documents.length})</h3>
          <div className="flex gap-1">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => fileInputRef.current?.click()}>
                    ＋
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Add PDF files</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className={`group rounded-md border p-2 cursor-pointer transition-colors ${
                doc.id === activeDocumentId
                  ? "border-primary bg-primary/5"
                  : doc.status === "loading"
                  ? "border-blue-200 bg-blue-50"
                  : doc.status === "error"
                  ? "border-red-200 bg-red-50"
                  : "border-border hover:bg-accent"
              }`}
              onClick={() => doc.status === "loaded" && setActiveDocument(doc.id)}
            >
              <div className="flex items-start gap-2">
                <span className="text-lg mt-0.5">📄</span>
                <div className="flex-1 min-w-0">
                  {editingDocId === doc.id ? (
                    <Input
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onBlur={handleConfirmRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleConfirmRename()
                        if (e.key === "Escape") setEditingDocId(null)
                      }}
                      className="h-6 text-xs"
                      autoFocus
                    />
                  ) : (
                    <p className="text-xs font-medium truncate">{doc.name}</p>
                  )}
                  {doc.status === "loading" ? (
                    <p className="text-xs text-blue-600 mt-0.5">Loading...</p>
                  ) : doc.status === "error" ? (
                    <p className="text-xs text-red-600 mt-0.5">{doc.error}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {doc.pageCount} page{doc.pageCount !== 1 ? "s" : ""}
                    </p>
                  )}
                </div>
                <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleStartRename(doc.id, doc.name)
                          }}
                        >
                          ✏
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Rename</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={(e) => {
                            e.stopPropagation()
                            duplicateDocument(doc.id)
                          }}
                        >
                          ⧉
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Duplicate</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0 text-destructive"
                          onClick={(e) => {
                            e.stopPropagation()
                            removeDocument(doc.id)
                          }}
                        >
                          ✕
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Remove</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              </div>
            </div>
          ))}

          {documents.length === 0 && (
            <div
              className="flex flex-col items-center justify-center py-12 text-muted-foreground"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (e.dataTransfer.files.length > 0) {
                  for (let i = 0; i < e.dataTransfer.files.length; i++) {
                    addDocument(e.dataTransfer.files[i])
                  }
                }
              }}
            >
              <span className="text-4xl mb-2">📄</span>
              <p className="text-sm">Drop PDF files here</p>
              <p className="text-xs mt-1">or click ＋ to add</p>
            </div>
          )}
        </div>
      </ScrollArea>

      <Separator />

      {/* Selection Tools */}
      {activeDocumentId && (
        <div className="p-3 space-y-3 border-b border-border">
          <h4 className="text-xs font-medium text-muted-foreground">Page Selection</h4>
          <div className="grid grid-cols-2 gap-1">
            <Button variant="outline" size="sm" className="text-xs h-7" onClick={selectAllPages}>
              Select All
            </Button>
            <Button variant="outline" size="sm" className="text-xs h-7" onClick={deselectAllPages}>
              Deselect All
            </Button>
            <Button variant="outline" size="sm" className="text-xs h-7" onClick={invertSelection}>
              Invert
            </Button>
            <Button variant="outline" size="sm" className="text-xs h-7" onClick={selectOddPages}>
              Odd Pages
            </Button>
            <Button variant="outline" size="sm" className="text-xs h-7" onClick={selectEvenPages}>
              Even Pages
            </Button>
          </div>

          <div className="flex gap-1">
            <Input
              placeholder="e.g. 1-5,8,10-12"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              className="h-7 text-xs"
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSelectRange()
              }}
            />
            <Button variant="outline" size="sm" className="h-7 px-2" onClick={handleSelectRange}>
              Go
            </Button>
          </div>

          <div className="text-xs text-muted-foreground">
            {selectedCount} of {activeCount} pages selected
          </div>
        </div>
      )}

      {/* Removed Pages */}
      {docTrash.length > 0 && (
        <div className="p-3 space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground">
            Removed Pages ({docTrash.length})
          </h4>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {docTrash.map((entry) => (
              <div
                key={`${entry.documentId}-${entry.pageIndex}`}
                className="flex items-center justify-between text-xs p-1.5 bg-red-50 rounded"
              >
                <span>Page {entry.pageIndex + 1}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-5 w-5 p-0 text-green-600"
                  onClick={() => restorePage(entry.documentId, entry.pageIndex)}
                >
                  ↩
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        className="hidden"
        onChange={handleAddFile}
      />
    </div>
  )
}

// ============================================================
// Split PDF - Sidebar Component
// ============================================================

import { useCallback, useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useSplitPdfStore } from "@/store/splitPdfStore"

interface SplitPdfSidebarProps {
  isVisible: boolean
}

const SPLIT_MODES = [
  { value: "custom", label: "Custom", desc: "Manually select pages" },
  { value: "everyNPages", label: "Every N Pages", desc: "Split every N pages" },
  { value: "equalParts", label: "Equal Parts", desc: "Split into equal parts" },
  { value: "oddPages", label: "Odd Pages", desc: "Extract odd pages" },
  { value: "evenPages", label: "Even Pages", desc: "Extract even pages" },
  { value: "firstPage", label: "First Page", desc: "Extract first page" },
  { value: "lastPage", label: "Last Page", desc: "Extract last page" },
  { value: "byRange", label: "By Range", desc: "Define custom ranges" },
  { value: "byGroups", label: "By Groups", desc: "Group pages manually" },
]

export function SplitPdfSidebar({ isVisible }: SplitPdfSidebarProps) {
  const files = useSplitPdfStore((s) => s.files)
  const settings = useSplitPdfStore((s) => s.settings)
  const splitGroups = useSplitPdfStore((s) => s.splitGroups)
  const addFile = useSplitPdfStore((s) => s.actions.addFile)
  const removeFile = useSplitPdfStore((s) => s.actions.removeFile)
  const duplicateFile = useSplitPdfStore((s) => s.actions.duplicateFile)
  const renameFile = useSplitPdfStore((s) => s.actions.renameFile)
  const updateSettings = useSplitPdfStore((s) => s.actions.updateSettings)
  const openPreview = useSplitPdfStore((s) => s.actions.openPreview)

  const [editingFileId, setEditingFileId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState("")
  const [newGroupName, setNewGroupName] = useState("")
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleAddFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      for (let i = 0; i < e.target.files.length; i++) {
        await addFile(e.target.files[i])
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = ""
  }, [addFile])

  const handleStartRename = useCallback((fileId: string, currentName: string) => {
    setEditingFileId(fileId)
    setEditingName(currentName)
  }, [])

  const handleConfirmRename = useCallback(() => {
    if (editingFileId && editingName.trim()) {
      renameFile(editingFileId, editingName.trim())
    }
    setEditingFileId(null)
    setEditingName("")
  }, [editingFileId, editingName, renameFile])

  const handleDragStart = useCallback((e: React.DragEvent, index: number) => {
    e.dataTransfer.setData("text/plain", index.toString())
    e.dataTransfer.effectAllowed = "move"
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent, index: number) => {
    e.preventDefault()
    setDragOverIndex(index)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent, toIndex: number) => {
    e.preventDefault()
    setDragOverIndex(null)
    const fromIndex = parseInt(e.dataTransfer.getData("text/plain"), 10)
    if (!isNaN(fromIndex) && fromIndex !== toIndex) {
      useSplitPdfStore.getState().actions.moveFile(fromIndex, toIndex)
    }
  }, [])

  const handleDragLeave = useCallback(() => {
    setDragOverIndex(null)
  }, [])

  if (!isVisible) return null

  return (
    <div className="w-72 flex-shrink-0 border-r border-border bg-background flex flex-col h-full overflow-hidden">
      <div className="p-3 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium">Files ({files.length})</h3>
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
          {files.map((file, index) => (
            <div
              key={file.id}
              className={`group rounded-md border p-2 cursor-pointer transition-colors ${
                file.status === "loading"
                  ? "border-blue-200 bg-blue-50"
                  : file.status === "error"
                  ? "border-red-200 bg-red-50"
                  : dragOverIndex === index
                  ? "border-primary bg-primary/5"
                  : "border-border hover:bg-accent"
              }`}
              draggable={file.status === "loaded"}
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDrop={(e) => handleDrop(e, index)}
              onDragLeave={handleDragLeave}
              onClick={() => file.status === "loaded" && openPreview(file.id)}
            >
              <div className="flex items-start gap-2">
                <span className="text-lg mt-0.5">📄</span>
                <div className="flex-1 min-w-0">
                  {editingFileId === file.id ? (
                    <Input
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onBlur={handleConfirmRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleConfirmRename()
                        if (e.key === "Escape") setEditingFileId(null)
                      }}
                      className="h-6 text-xs"
                      autoFocus
                    />
                  ) : (
                    <p className="text-xs font-medium truncate">{file.name}</p>
                  )}
                  {file.status === "loading" ? (
                    <p className="text-xs text-blue-600 mt-0.5">Loading...</p>
                  ) : file.status === "error" ? (
                    <p className="text-xs text-red-600 mt-0.5">{file.error}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {file.pageCount} page{file.pageCount !== 1 ? "s" : ""} · {file.selectedPages.length} selected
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
                            handleStartRename(file.id, file.name)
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
                            duplicateFile(file.id)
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
                            removeFile(file.id)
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

          {files.length === 0 && (
            <div
              className="flex flex-col items-center justify-center py-12 text-muted-foreground"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (e.dataTransfer.files.length > 0) {
                  for (let i = 0; i < e.dataTransfer.files.length; i++) {
                    addFile(e.dataTransfer.files[i])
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

      <div className="p-3 space-y-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Split Mode</label>
          <select
            value={settings.splitMode}
            onChange={(e) => updateSettings({ splitMode: e.target.value as any })}
            className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
          >
            {SPLIT_MODES.map((mode) => (
              <option key={mode.value} value={mode.value}>
                {mode.label}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground mt-0.5">
            {SPLIT_MODES.find((m) => m.value === settings.splitMode)?.desc}
          </p>
        </div>

        {settings.splitMode === "everyNPages" && (
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              Every N Pages: {settings.everyNPages}
            </label>
            <input
              type="range"
              min={1}
              max={50}
              value={settings.everyNPages}
              onChange={(e) => updateSettings({ everyNPages: parseInt(e.target.value, 10) })}
              className="w-full"
            />
          </div>
        )}

        {settings.splitMode === "equalParts" && (
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              Number of Parts: {settings.equalParts}
            </label>
            <input
              type="range"
              min={2}
              max={20}
              value={settings.equalParts}
              onChange={(e) => updateSettings({ equalParts: parseInt(e.target.value, 10) })}
              className="w-full"
            />
          </div>
        )}

        {settings.splitMode === "byGroups" && (
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              Groups ({splitGroups.length})
            </label>
            {splitGroups.map((group) => (
              <div key={group.id} className="flex items-center gap-2 text-xs">
                <div
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: group.color }}
                />
                <span className="truncate flex-1">{group.name}</span>
                <span className="text-muted-foreground">{group.pageIndices.length}p</span>
              </div>
            ))}
            <div className="flex gap-1">
              <Input
                placeholder="Group name"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                className="h-7 text-xs"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newGroupName.trim()) {
                    const activeFile = files.find((f) => f.status === "loaded")
                    if (activeFile) {
                      useSplitPdfStore.getState().actions.addSplitGroup(
                        activeFile.id,
                        newGroupName.trim(),
                        []
                      )
                      setNewGroupName("")
                    }
                  }
                }}
              />
            </div>
          </div>
        )}

        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Output Format</label>
          <select
            value={settings.outputFormat}
            onChange={(e) => updateSettings({ outputFormat: e.target.value as any })}
            className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
          >
            <option value="zip">ZIP Archive</option>
            <option value="individual">Individual Files</option>
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Naming Pattern</label>
          <select
            value={settings.namingPattern}
            onChange={(e) => updateSettings({ namingPattern: e.target.value as any })}
            className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
          >
            <option value="original">Original Name</option>
            <option value="numbered">Numbered</option>
            <option value="custom">Custom Prefix</option>
          </select>
        </div>

        {settings.namingPattern === "custom" && (
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Prefix</label>
            <Input
              value={settings.customPrefix}
              onChange={(e) => updateSettings({ customPrefix: e.target.value })}
              className="h-7 text-xs"
              placeholder="e.g. document_"
            />
          </div>
        )}
      </div>

      {/* Hidden file input for adding PDFs */}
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

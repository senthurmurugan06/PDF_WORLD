// ============================================================
// Extract Pages - Toolbar Component
// ============================================================

import { useCallback, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useExtractPagesStore } from "@/store/extractPagesStore"

interface ExtractPdfToolbarProps {
  onToggleSidebar: () => void
  showSidebar: boolean
}

export function ExtractPdfToolbar({ onToggleSidebar, showSidebar }: ExtractPdfToolbarProps) {
  const documents = useExtractPagesStore((s) => s.documents)
  const isProcessing = useExtractPagesStore((s) => s.isProcessing)
  const clearDocuments = useExtractPagesStore((s) => s.actions.clearDocuments)
  const toggleSettings = useExtractPagesStore((s) => s.actions.toggleSettings)
  const addDocument = useExtractPagesStore((s) => s.actions.addDocument)
  const startProcessing = useExtractPagesStore((s) => s.actions.startProcessing)
  const selectedPages = useExtractPagesStore((s) => s.selectedPages)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const loadedFiles = documents.filter((d) => d.status === "loaded")

  const totalSelected = Object.values(selectedPages).reduce(
    (sum, arr) => sum + arr.length,
    0
  )

  const canExtract = loadedFiles.length > 0 && totalSelected > 0 && !isProcessing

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

        {totalSelected > 0 && (
          <div className="text-xs text-muted-foreground">
            {totalSelected} page{totalSelected !== 1 ? "s" : ""} selected
          </div>
        )}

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

      <div className="flex items-center gap-2">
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
            <TooltipContent>Extraction settings</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="default"
                size="sm"
                onClick={startProcessing}
                disabled={!canExtract}
              >
                {isProcessing ? "Extracting..." : `Extract ${totalSelected} Page${totalSelected !== 1 ? "s" : ""}`}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Start extraction</TooltipContent>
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

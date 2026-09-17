// ============================================================
// Split PDF - Toolbar Component
// ============================================================

import { useCallback, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useSplitPdfStore } from "@/store/splitPdfStore"

interface SplitPdfToolbarProps {
  onToggleSidebar: () => void
  showSidebar: boolean
}

export function SplitPdfToolbar({ onToggleSidebar, showSidebar }: SplitPdfToolbarProps) {
  const files = useSplitPdfStore((s) => s.files)
  const isProcessing = useSplitPdfStore((s) => s.isProcessing)
  const splitSettings = useSplitPdfStore((s) => s.settings)
  const splitGroups = useSplitPdfStore((s) => s.splitGroups)
  const clearFiles = useSplitPdfStore((s) => s.actions.clearFiles)
  const toggleSettings = useSplitPdfStore((s) => s.actions.toggleSettings)
  const addFile = useSplitPdfStore((s) => s.actions.addFile)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const loadedFiles = files.filter((f) => f.status === "loaded")

  const handleAddFile = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) {
        for (let i = 0; i < e.target.files.length; i++) {
          await addFile(e.target.files[i])
        }
      }
      if (fileInputRef.current) fileInputRef.current.value = ""
    },
    [addFile]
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
            <TooltipContent>Add more PDF files</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={toggleSettings}
                className={splitSettings.splitMode !== "custom" ? "border-primary" : ""}
              >
                ⚙ Settings
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              Mode: {splitSettings.splitMode}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {loadedFiles.length > 0 && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" onClick={clearFiles}>
                  ✕ Clear
                </Button>
              </TooltipTrigger>
              <TooltipContent>Remove all files</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        {loadedFiles.length > 0 && (
          <span>
            {loadedFiles.length} file{loadedFiles.length !== 1 ? "s" : ""} · {splitGroups.length > 0 && (
              <>{splitGroups.length} group{splitGroups.length !== 1 ? "s" : ""} · </>
            )} Mode: {splitSettings.splitMode.replace(/([A-Z])/g, " $1").trim()}
          </span>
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

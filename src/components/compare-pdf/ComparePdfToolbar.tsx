// ============================================================
// Compare PDF - Toolbar Component
// ============================================================

import React, { useCallback, useRef } from "react"
import { useShallow } from "zustand/react/shallow"
import { useComparePdfStore } from "@/store/comparePdfStore"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  GitCompare,
  ArrowLeftRight,
  RefreshCw,
  Download,
  Upload,
  Loader2,
  Columns,
  Layers,
  X,
  FileText,
} from "lucide-react"
import type { ComparisonMode } from "@/types/comparePdf"

export interface ComparePdfToolbarProps {
  onOpenSettings?: () => void
}

export function ComparePdfToolbar(_props: ComparePdfToolbarProps) {
  const originalInputRef = useRef<HTMLInputElement>(null)
  const revisedInputRef = useRef<HTMLInputElement>(null)

  const {
    originalFile,
    revisedFile,
    isProcessing,
    comparisonResult,
    comparisonMode,
    actions,
  } = useComparePdfStore(useShallow((s) => ({
    originalFile: s.originalFile,
    revisedFile: s.revisedFile,
    isProcessing: s.isProcessing,
    comparisonResult: s.comparisonResult,
    comparisonMode: s.comparisonMode,
    actions: s.actions,
  })))

  const handleOriginalUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) actions.setOriginalFile(file)
      e.target.value = ""
    },
    [actions]
  )

  const handleRevisedUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) actions.setRevisedFile(file)
      e.target.value = ""
    },
    [actions]
  )

  const handleCompare = useCallback(() => {
    actions.runComparison()
  }, [actions])

  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex items-center gap-1 border-b border-border bg-card px-3 py-2 overflow-x-auto">
        <div className="flex items-center gap-0.5 border-r border-border pr-2 mr-1">
          <input
            ref={originalInputRef}
            type="file"
            accept=".pdf"
            className="hidden"
            onChange={handleOriginalUpload}
          />
          <input
            ref={revisedInputRef}
            type="file"
            accept=".pdf"
            className="hidden"
            onChange={handleRevisedUpload}
          />
          <Button
            variant="ghost"
            size="sm"
            className="h-8"
            onClick={() => originalInputRef.current?.click()}
            disabled={isProcessing}
          >
            <Upload className="h-4 w-4 mr-1" />
            Original
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8"
            onClick={() => revisedInputRef.current?.click()}
            disabled={isProcessing}
          >
            <Upload className="h-4 w-4 mr-1" />
            Revised
          </Button>
        </div>

        <div className="flex items-center gap-0.5 border-r border-border pr-2 mr-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="default"
                size="sm"
                className="h-8"
                onClick={handleCompare}
                disabled={isProcessing || !originalFile || !revisedFile}
              >
                {isProcessing ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <GitCompare className="h-4 w-4 mr-1" />
                )}
                Compare
              </Button>
            </TooltipTrigger>
            <TooltipContent>Run Comparison (Ctrl+Enter)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={actions.swapDocuments}
                disabled={isProcessing}
              >
                <ArrowLeftRight className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Swap Documents</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={actions.retryComparison}
                disabled={isProcessing || !comparisonResult}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Refresh</TooltipContent>
          </Tooltip>
        </div>

        <div className="flex items-center gap-0.5 border-r border-border pr-2 mr-1">
          {(["side-by-side", "overlay", "text"] as ComparisonMode[]).map((mode) => (
            <Tooltip key={mode}>
              <TooltipTrigger asChild>
                <Button
                  variant={comparisonMode === mode ? "default" : "ghost"}
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => actions.setComparisonMode(mode)}
                >
                  {mode === "side-by-side" && <Columns className="h-4 w-4" />}
                  {mode === "overlay" && <Layers className="h-4 w-4" />}
                  {mode === "text" && <FileText className="h-4 w-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {mode === "side-by-side" && "Side by Side"}
                {mode === "overlay" && "Overlay"}
                {mode === "text" && "Text Comparison"}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>

        <div className="flex items-center gap-0.5 border-r border-border pr-2 mr-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={actions.downloadReport}
                disabled={!comparisonResult}
              >
                <Download className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Export Report (Ctrl+S)</TooltipContent>
          </Tooltip>
        </div>

        <div className="flex items-center gap-0.5 ml-auto">
          {originalFile && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground mr-2">
              <span className="font-medium">Original:</span>
              <span className="truncate max-w-[100px]">{originalFile.name}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-5 w-5"
                onClick={actions.removeOriginalFile}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          )}
          {revisedFile && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground mr-2">
              <span className="font-medium">Revised:</span>
              <span className="truncate max-w-[100px]">{revisedFile.name}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-5 w-5"
                onClick={actions.removeRevisedFile}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>
      </div>
    </TooltipProvider>
  )
}

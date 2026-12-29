// ============================================================
// AI Summarizer - Toolbar Component
// Top toolbar with upload, summary controls, and actions
// ============================================================

import { useCallback } from "react"
import { useShallow } from "zustand/react/shallow"
import { useAiSummarizerStore } from "@/store/aiSummarizerStore"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip"
import {
  Upload,
  Sparkles,
  Download,
  Copy,
  Settings,
  X,
  Loader2,
} from "lucide-react"
import {
  SUMMARY_TYPE_LABELS,
  SUMMARY_LENGTH_LABELS,
  LANGUAGE_LABELS,
  type SummaryType,
  type SummaryLength,
  type SummaryLanguage,
} from "@/types/aiSummarizer"

interface AiSummaryToolbarProps {
  onCancel: () => void
}

export function AiSummaryToolbar({ onCancel }: AiSummaryToolbarProps) {
  const {
    files,
    selectedFileId,
    summaryType,
    summaryLength,
    summaryLanguage,
    isProcessing,
    progress,
    currentResult,
    actions,
  } = useAiSummarizerStore(useShallow((s) => ({
    files: s.files,
    selectedFileId: s.selectedFileId,
    summaryType: s.summaryType,
    summaryLength: s.summaryLength,
    summaryLanguage: s.summaryLanguage,
    isProcessing: s.isProcessing,
    progress: s.progress,
    currentResult: s.currentResult,
    actions: s.actions,
  })))

  const hasFile = files.length > 0 && selectedFileId
  const isGenerating = isProcessing && progress.status === "generating"

  const handleGenerate = useCallback(() => {
    if (isGenerating) {
      actions.cancelGeneration()
    } else {
      actions.generateSummary()
    }
  }, [actions, isGenerating])

  const handleCopy = useCallback(async () => {
    await actions.copyToClipboard()
  }, [actions])

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2 bg-card">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                disabled={isProcessing}
                title="Upload PDF from workspace"
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload PDF
              </Button>
            </TooltipTrigger>
            <TooltipContent>Upload a PDF from workspace</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <div className="h-6 w-px bg-border mx-1" />

        <Select
          value={summaryType}
          onValueChange={(v) => actions.setSummaryType(v as SummaryType)}
          disabled={!hasFile || isProcessing}
        >
          <SelectTrigger className="w-[160px] h-8">
            <SelectValue placeholder="Summary Type" />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(SUMMARY_TYPE_LABELS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={summaryLength}
          onValueChange={(v) => actions.setSummaryLength(v as SummaryLength)}
          disabled={!hasFile || isProcessing}
        >
          <SelectTrigger className="w-[140px] h-8">
            <SelectValue placeholder="Length" />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(SUMMARY_LENGTH_LABELS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={summaryLanguage}
          onValueChange={(v) => actions.setSummaryLanguage(v as SummaryLanguage)}
          disabled={!hasFile || isProcessing}
        >
          <SelectTrigger className="w-[120px] h-8">
            <SelectValue placeholder="Language" />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(LANGUAGE_LABELS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                onClick={handleGenerate}
                disabled={!hasFile || (!isGenerating && isProcessing)}
                className={isGenerating ? "bg-destructive hover:bg-destructive/90" : ""}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Cancel
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Generate Summary
                  </>
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Generate Summary (Ctrl+Enter)</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {currentResult && (
          <>
            <div className="h-6 w-px bg-border mx-1" />

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="sm" onClick={handleCopy}>
                    <Copy className="h-4 w-4 mr-2" />
                    Copy
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Copy to Clipboard (Ctrl+C)</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="sm" onClick={() => actions.setShowExport(true)}>
                    <Download className="h-4 w-4 mr-2" />
                    Export
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Export Summary (Ctrl+S)</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </>
        )}

        <div className="h-6 w-px bg-border mx-1" />

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" onClick={() => actions.setShowSettings(true)}>
                <Settings className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>AI Settings</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" onClick={onCancel}>
                <X className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Close</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  )
}

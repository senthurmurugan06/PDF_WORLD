// ============================================================
// Translate PDF - Toolbar Component
// ============================================================

import { useCallback } from "react"
import { useShallow } from "zustand/react/shallow"
import { useTranslatePdfStore } from "@/store/translatePdfStore"
import { LanguageSelector } from "./LanguageSelector"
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
  Languages,
  Download,
  Copy,
  Settings,
  X,
  Loader2,
} from "lucide-react"
import {
  TRANSLATION_MODE_LABELS,
  type TranslationMode,
} from "@/types/translatePdf"

interface TranslatePdfToolbarProps {
  onCancel: () => void
}

export function TranslatePdfToolbar({ onCancel }: TranslatePdfToolbarProps) {
  const {
    files,
    selectedFileId,
    translationMode,
    isProcessing,
    progress,
    currentResult,
    actions,
  } = useTranslatePdfStore(useShallow((s) => ({
    files: s.files,
    selectedFileId: s.selectedFileId,
    translationMode: s.translationMode,
    isProcessing: s.isProcessing,
    progress: s.progress,
    currentResult: s.currentResult,
    actions: s.actions,
  })))

  const hasFile = files.length > 0 && selectedFileId
  const isTranslating = isProcessing && progress.status === "translating"

  const handleTranslate = useCallback(() => {
    if (isTranslating) {
      actions.cancelTranslation()
    } else {
      actions.translate()
    }
  }, [actions, isTranslating])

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

        <LanguageSelector disabled={isProcessing} />

        <div className="h-6 w-px bg-border mx-1" />

        <Select
          value={translationMode}
          onValueChange={(v) => actions.setTranslationMode(v as TranslationMode)}
          disabled={!hasFile || isProcessing}
        >
          <SelectTrigger className="w-[140px] h-8 text-xs">
            <SelectValue placeholder="Mode" />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(TRANSLATION_MODE_LABELS).map(([key, label]) => (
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
                onClick={handleTranslate}
                disabled={!hasFile || (!isTranslating && isProcessing)}
                className={isTranslating ? "bg-destructive hover:bg-destructive/90" : ""}
              >
                {isTranslating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Cancel
                  </>
                ) : (
                  <>
                    <Languages className="h-4 w-4 mr-2" />
                    Translate
                  </>
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Translate (Ctrl+Enter)</TooltipContent>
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
                <TooltipContent>Copy to Clipboard</TooltipContent>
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
                <TooltipContent>Export Translation (Ctrl+S)</TooltipContent>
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
            <TooltipContent>Settings</TooltipContent>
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

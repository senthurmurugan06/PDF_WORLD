// ============================================================
// AI Summarizer - Export Dialog
// Export summary to various formats
// ============================================================

import { useCallback, useState } from "react"
import { useShallow } from "zustand/react/shallow"
import { useAiSummarizerStore } from "@/store/aiSummarizerStore"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Loader2 } from "lucide-react"
import type { ExportFormat } from "@/types/aiSummarizer"

interface AiSummaryExportProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const EXPORT_FORMATS: { format: ExportFormat; label: string; description: string }[] = [
  { format: "txt", label: "Plain Text", description: "Simple text file (.txt)" },
  { format: "markdown", label: "Markdown", description: "Formatted markdown (.md)" },
  { format: "html", label: "HTML", description: "Web page format (.html)" },
  { format: "pdf", label: "PDF", description: "PDF document (.pdf)" },
  { format: "docx", label: "Word Document", description: "Microsoft Word (.docx)" },
]

export function AiSummaryExport({ open, onOpenChange }: AiSummaryExportProps) {
  const [exporting, setExporting] = useState(false)

  const {
    currentResult,
    exportSettings,
    actions,
  } = useAiSummarizerStore(useShallow((s) => ({
    currentResult: s.currentResult,
    exportSettings: s.exportSettings,
    actions: s.actions,
  })))

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      if (!currentResult) return
      setExporting(true)
      try {
        await actions.exportSummary(format)
        onOpenChange(false)
      } finally {
        setExporting(false)
      }
    },
    [currentResult, actions, onOpenChange]
  )

  const handleCopy = useCallback(async () => {
    await actions.copyToClipboard()
  }, [actions])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Export Summary</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="text-xs">File Name</Label>
            <Input
              className="mt-1"
              placeholder="summary"
              value={exportSettings.customFileName}
              onChange={(e) =>
                actions.setExportSettings({ customFileName: e.target.value })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <Label className="text-xs">Include Metadata</Label>
            <Switch
              checked={exportSettings.includeMetadata}
              onCheckedChange={(checked) =>
                actions.setExportSettings({ includeMetadata: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <Label className="text-xs">Include Table of Contents</Label>
            <Switch
              checked={exportSettings.includeTableOfContents}
              onCheckedChange={(checked) =>
                actions.setExportSettings({ includeTableOfContents: checked })
              }
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs">Format</Label>
            <div className="grid grid-cols-1 gap-2">
              {EXPORT_FORMATS.map(({ format, label, description }) => (
                <Button
                  key={format}
                  variant={exportSettings.format === format ? "default" : "outline"}
                  className="justify-start h-auto py-2"
                  onClick={() => handleExport(format)}
                  disabled={exporting}
                >
                  {exporting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  <div className="text-left">
                    <div className="text-sm font-medium">{label}</div>
                    <div className="text-xs text-muted-foreground">{description}</div>
                  </div>
                </Button>
              ))}
            </div>
          </div>

          <Button variant="outline" className="w-full" onClick={handleCopy}>
            Copy to Clipboard
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

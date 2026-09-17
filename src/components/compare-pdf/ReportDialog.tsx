// ============================================================
// Compare PDF - Report Dialog Component
// ============================================================

import { useCallback, useState } from "react"
import { useShallow } from "zustand/react/shallow"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useComparePdfStore } from "@/store/comparePdfStore"
import { FileText, Code, FileJson, Archive } from "lucide-react"
import type { CompareExportSettings } from "@/types/comparePdf"

interface ReportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ReportDialog({ open, onOpenChange }: ReportDialogProps) {
  const { comparisonResult, actions } = useComparePdfStore(useShallow((s) => ({
    comparisonResult: s.comparisonResult,
    actions: s.actions,
  })))
  const [downloading, setDownloading] = useState(false)

  const handleExport = useCallback(
    async (format: CompareExportSettings["format"]) => {
      if (!comparisonResult) return
      setDownloading(true)
      try {
        actions.setExportSettings({ format })
        await actions.downloadReport()
      } finally {
        setDownloading(false)
      }
    },
    [comparisonResult, actions]
  )

  const handleExportZip = useCallback(async () => {
    if (!comparisonResult) return
    setDownloading(true)
    try {
      await actions.downloadComparisonPdf()
    } finally {
      setDownloading(false)
    }
  }, [comparisonResult, actions])

  const formats = [
    { id: "pdf" as const, label: "PDF Report", icon: FileText, desc: "Full formatted report" },
    { id: "html" as const, label: "HTML Report", icon: Code, desc: "Web page format" },
    { id: "markdown" as const, label: "Markdown", icon: FileText, desc: "Markdown document" },
    { id: "json" as const, label: "JSON Data", icon: FileJson, desc: "Structured data" },
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Export Comparison Report</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          {formats.map((fmt) => (
            <button
              key={fmt.id}
              className="w-full flex items-center gap-3 border rounded-lg p-3 text-left hover:bg-muted transition-colors disabled:opacity-50"
              onClick={() => handleExport(fmt.id)}
              disabled={downloading || !comparisonResult}
            >
              <fmt.icon className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">{fmt.label}</p>
                <p className="text-xs text-muted-foreground">{fmt.desc}</p>
              </div>
            </button>
          ))}
          <div className="border-t border-border pt-2 mt-2">
            <button
              className="w-full flex items-center gap-3 border rounded-lg p-3 text-left hover:bg-muted transition-colors disabled:opacity-50"
              onClick={handleExportZip}
              disabled={downloading || !comparisonResult}
            >
              <Archive className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">ZIP Package</p>
                <p className="text-xs text-muted-foreground">All reports in one archive</p>
              </div>
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

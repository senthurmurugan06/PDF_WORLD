// ============================================================
// Scan to PDF - OCR Panel Component
// ============================================================

import {
  FileText,
  Play,
  Pause,
  CheckCircle,
  Loader2,
  AlertCircle,
  X,
  Copy,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useScanOcr } from "@/hooks/useScanOcr"
import { useScanPdf } from "@/hooks/useScanPdf"
import { SCAN_OCR_LANGUAGES } from "@/types/scanToPdf"
import type { ScanOcrLanguage } from "@/types/scanToPdf"

interface ScanPdfOcrPanelProps {
  isVisible: boolean
  onClose: () => void
}

export function ScanPdfOcrPanel({ isVisible, onClose }: ScanPdfOcrPanelProps) {
  const { pages, hasPages } = useScanPdf()
  const {
    ocrSettings,
    isInitializing,
    initializeOcr: _initializeOcr,
    recognizeAll,
    cancelOcr,
    getPageOcrText,
    getOcrStatus,
    updateOcrSettings,
  } = useScanOcr()

  const ocrStatus = getOcrStatus()

  if (!isVisible) return null

  return (
    <div className="w-80 border-l border-border bg-background flex flex-col">
      {/* Header */}
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <FileText className="w-4 h-4" />
          OCR Text Recognition
        </h3>
        <Button variant="ghost" size="icon" className="w-6 h-6" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1 p-3 space-y-4">
        {/* Language Selection */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">
            Language
          </label>
          <Select
            value={ocrSettings.language}
            onValueChange={(v) =>
              updateOcrSettings({ language: v as ScanOcrLanguage })
            }
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SCAN_OCR_LANGUAGES.map((lang) => (
                <SelectItem key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Auto Run Toggle */}
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium">Auto Run OCR</span>
          <Button
            variant={ocrSettings.autoRun ? "default" : "outline"}
            size="sm"
            onClick={() =>
              updateOcrSettings({ autoRun: !ocrSettings.autoRun })
            }
          >
            {ocrSettings.autoRun ? "On" : "Off"}
          </Button>
        </div>

        <Separator />

        {/* OCR Actions */}
        <div className="space-y-2">
          <Button
            variant="default"
            className="w-full gap-2"
            onClick={recognizeAll}
            disabled={!hasPages || isInitializing}
          >
            {isInitializing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Initializing...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Run OCR on All Pages
              </>
            )}
          </Button>

          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={cancelOcr}
          >
            <Pause className="w-4 h-4" />
            Cancel
          </Button>
        </div>

        <Separator />

        {/* OCR Status */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">
            Status
          </label>
          <div className="grid grid-cols-2 gap-2">
            <StatusCard
              label="Total"
              value={ocrStatus.total}
              icon={<FileText className="w-3 h-3" />}
            />
            <StatusCard
              label="Done"
              value={ocrStatus.done}
              icon={<CheckCircle className="w-3 h-3 text-green-500" />}
            />
            <StatusCard
              label="Running"
              value={ocrStatus.running}
              icon={<Loader2 className="w-3 h-3 text-blue-500 animate-spin" />}
            />
            <StatusCard
              label="Failed"
              value={ocrStatus.failed}
              icon={<AlertCircle className="w-3 h-3 text-red-500" />}
            />
          </div>
        </div>

        <Separator />

        {/* Page Results */}
        <div>
          <label className="text-xs font-medium text-muted-foreground mb-2 block">
            Page Results
          </label>
          <div className="space-y-2">
            {pages.map((page, idx) => {
              const text = getPageOcrText(page.id)
              return (
                <div
                  key={page.id}
                  className="p-2 rounded border bg-muted/30"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium">Page {idx + 1}</span>
                    <OcrStatusBadge status={page.ocrStatus} />
                  </div>
                  {text && (
                    <div className="relative">
                      <p className="text-xs text-muted-foreground line-clamp-3 max-h-16 overflow-y-auto">
                        {text}
                      </p>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="w-5 h-5 absolute top-0 right-0"
                        onClick={() => navigator.clipboard.writeText(text)}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}

function StatusCard({
  label,
  value,
  icon,
}: {
  label: string
  value: number
  icon: React.ReactNode
}) {
  return (
    <div className="p-2 rounded bg-muted/50 text-center">
      <div className="flex items-center justify-center gap-1 mb-1">
        {icon}
        <span className="text-[10px] text-muted-foreground">{label}</span>
      </div>
      <p className="text-lg font-bold">{value}</p>
    </div>
  )
}

function OcrStatusBadge({ status }: { status: string }) {
  switch (status) {
    case "done":
      return (
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
          Done
        </span>
      )
    case "running":
      return (
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
          Running
        </span>
      )
    case "error":
      return (
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
          Error
        </span>
      )
    default:
      return (
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
          Pending
        </span>
      )
  }
}

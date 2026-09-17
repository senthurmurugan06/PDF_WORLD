// ============================================================
// Unlock PDF - Progress Component
// ============================================================

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  CheckCircle,
  XCircle,
  Clock,
  Download,
  RefreshCw,
  X,
} from "lucide-react"
import type { ConversionJob, PdfFileInfo } from "@/types/unlockPdf"

interface UnlockPdfProgressProps {
  jobs: readonly ConversionJob[]
  files: readonly PdfFileInfo[]
  isProcessing: boolean
  completedCount: number
  onDownloadFile: (fileId: string) => void
  onRetryFile: (fileId: string) => void
  onDownloadAll: () => void
}

function getJobStatusIcon(status: ConversionJob["status"]) {
  switch (status) {
    case "completed":
      return <CheckCircle className="h-3 w-3 text-green-500" />
    case "failed":
      return <XCircle className="h-3 w-3 text-red-500" />
    case "cancelled":
      return <X className="h-3 w-3 text-muted-foreground" />
    case "unlocking":
    case "analyzing":
    case "exporting":
      return (
        <div className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      )
    default:
      return <Clock className="h-3 w-3 text-muted-foreground" />
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function UnlockPdfProgress({
  jobs,
  files,
  isProcessing,
  completedCount,
  onDownloadFile,
  onRetryFile,
  onDownloadAll,
}: UnlockPdfProgressProps) {
  if (jobs.length === 0) return null

  return (
    <div className="border-t border-border bg-background">
      <div className="flex items-center justify-between px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium">
            {completedCount} / {files.length} completed
          </span>
          {isProcessing && (
            <div className="flex items-center gap-2">
              <div className="h-2 w-32 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-all"
                  style={{
                    width: `${(completedCount / Math.max(files.length, 1)) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {completedCount > 0 && (
            <Button variant="outline" size="sm" onClick={onDownloadAll}>
              <Download className="mr-2 h-3 w-3" />
              Download All
            </Button>
          )}
        </div>
      </div>

      {jobs.length > 0 && (
        <ScrollArea className="max-h-40">
          <div className="space-y-1 px-4 pb-2">
            {jobs.map((job) => {
              return (
                <div
                  key={job.id}
                  className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-1.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {getJobStatusIcon(job.status)}
                    <span className="truncate text-xs">{job.fileName}</span>
                    {job.error && (
                      <span className="text-[10px] text-red-500 truncate">
                        {job.error}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {job.status === "completed" && job.fileId && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => onDownloadFile(job.fileId)}
                      >
                        <Download className="h-3 w-3" />
                      </Button>
                    )}
                    {job.status === "failed" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => onRetryFile(job.fileId)}
                      >
                        <RefreshCw className="h-3 w-3" />
                      </Button>
                    )}
                    {job.result && (
                      <span className="text-[10px] text-muted-foreground">
                        {formatFileSize(job.result.totalSize)}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  )
}

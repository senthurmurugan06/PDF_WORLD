// ============================================================
// Scan to PDF - Progress Component
// ============================================================

import { CheckCircle, AlertCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useScanPdfStore } from "@/store/scanPdfStore"

export function ScanPdfProgress() {
  const isProcessing = useScanPdfStore((s) => s.isProcessing)
  const status = useScanPdfStore((s) => s.processingStatus)
  const cancelProcessing = useScanPdfStore((s) => s.actions.cancelProcessing)

  if (!isProcessing && status.stage === "idle") return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50">
      <div className="bg-background rounded-xl border shadow-lg p-6 w-[400px] max-w-[90vw]">
        {/* Status Icon */}
        <div className="flex items-center gap-3 mb-4">
          {status.stage === "completed" ? (
            <CheckCircle className="w-8 h-8 text-green-500" />
          ) : status.stage === "error" ? (
            <AlertCircle className="w-8 h-8 text-red-500" />
          ) : (
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          )}
          <div>
            <h3 className="font-semibold">
              {status.stage === "completed"
                ? "PDF Generated!"
                : status.stage === "error"
                  ? "Generation Failed"
                  : "Generating PDF"}
            </h3>
            <p className="text-sm text-muted-foreground">{status.message}</p>
          </div>
        </div>

        {/* Progress Bar */}
        {status.stage !== "completed" && status.stage !== "error" && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
              <span>
                Page {status.currentPage} of {status.totalPages}
              </span>
              <span>{status.progress}%</span>
            </div>
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${status.progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Message */}
        {status.stage === "error" && status.error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-sm text-red-700 dark:text-red-400">
            {status.error}
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-2">
          {status.stage === "completed" ? (
            <Button onClick={cancelProcessing}>Done</Button>
          ) : status.stage === "error" ? (
            <Button onClick={cancelProcessing}>Close</Button>
          ) : (
            <Button variant="outline" onClick={cancelProcessing}>
              Cancel
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

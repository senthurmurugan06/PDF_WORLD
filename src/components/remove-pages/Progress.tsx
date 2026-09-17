// ============================================================
// Remove Pages - Progress Component
// ============================================================

import { Button } from "@/components/ui/button"
import { useRemovePagesOps } from "@/hooks/useRemovePagesOps"

export function RemovePagesProgress() {
  const {
    isProcessing,
    totalProgress,
    currentMessage,
    completedJobs,
    failedJobs,
    downloadResult,
    cancelExport,
  } = useRemovePagesOps()

  const hasResults = completedJobs.length > 0

  if (!isProcessing && !hasResults) return null

  return (
    <div className="border-t border-border bg-background">
      <div className="px-4 py-3">
        {isProcessing && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{currentMessage}</span>
              <span className="text-muted-foreground">{Math.round(totalProgress)}%</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all"
                style={{ width: `${totalProgress}%` }}
              />
            </div>
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={cancelExport}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {hasResults && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Results</span>
                <span className="text-xs text-muted-foreground">
                  {completedJobs.length} completed · {failedJobs.length} failed
                </span>
              </div>
            </div>

            <div className="space-y-1">
              {completedJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between text-xs p-2 rounded bg-green-50"
                >
                  <div className="flex items-center gap-2">
                    <span>✓</span>
                    <span>{job.documentName}</span>
                    {job.result && (
                      <span className="text-muted-foreground">
                        ({job.result.totalPages} pages, {(job.result.totalSize / 1024).toFixed(0)} KB)
                      </span>
                    )}
                  </div>
                  {job.result && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-xs"
                      onClick={() => downloadResult(job.id)}
                    >
                      Download
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

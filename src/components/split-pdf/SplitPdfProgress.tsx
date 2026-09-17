// ============================================================
// Split PDF - Progress Component
// ============================================================

import { Button } from "@/components/ui/button"
import { useSplitPdfSplit } from "@/hooks/useSplitPdfSplit"

export function SplitPdfProgress() {
  const {
    isProcessing,
    totalProgress,
    currentMessage,
    jobs,
    batchProgress,
    completedJobs,
    failedJobs,
    startSplit: _startSplit,
    cancelSplit: _cancelSplit,
    downloadResult,
    retryJob,
    clearCompletedJobs,
  } = useSplitPdfSplit()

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
            {batchProgress && (
              <p className="text-xs text-muted-foreground">
                File {batchProgress.currentFileIndex + 1} of {batchProgress.totalFiles}: {batchProgress.currentFileName}
              </p>
            )}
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
              <div className="flex gap-2">
                {completedJobs.length > 0 && (
                  <Button variant="default" size="sm" onClick={() => completedJobs.forEach((j) => downloadResult(j.id))}>
                    Download All
                  </Button>
                )}
                {failedJobs.length > 0 && (
                  <Button variant="outline" size="sm" onClick={() => failedJobs.forEach((j) => retryJob(j.id))}>
                    Retry Failed
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={clearCompletedJobs}>
                  Clear
                </Button>
              </div>
            </div>

            <div className="space-y-1 max-h-32 overflow-y-auto">
              {jobs
                .filter((j) => j.status === "completed" || j.status === "failed")
                .map((job) => (
                  <div
                    key={job.id}
                    className={`flex items-center justify-between text-xs p-2 rounded ${
                      job.status === "completed" ? "bg-green-50" : "bg-red-50"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span>{job.status === "completed" ? "✓" : "✕"}</span>
                      <span>{job.fileName}</span>
                    </div>
                    {job.status === "completed" && job.result && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs"
                        onClick={() => downloadResult(job.id)}
                      >
                        Download ({job.result.files.length} files)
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

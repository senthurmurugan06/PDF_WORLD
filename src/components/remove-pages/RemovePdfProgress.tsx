// ============================================================
// Remove Pages - Progress Component
// ============================================================

import { Button } from "@/components/ui/button"
import { useRemovePages } from "@/hooks/useRemovePages"

export function RemovePdfProgress() {
  const {
    isProcessing,
    jobs,
    completedJobs,
    failedJobs,
    downloadResult,
    retryJob,
    clearCompletedJobs,
  } = useRemovePages()

  const hasResults = completedJobs.length > 0

  if (!isProcessing && !hasResults) return null

  return (
    <div className="border-t border-border bg-background">
      <div className="px-4 py-3">
        {isProcessing && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Processing...</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2">
              <div className="bg-primary h-2 rounded-full animate-pulse" style={{ width: "50%" }} />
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
              <div className="flex gap-2">
                {completedJobs.length > 0 && (
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => completedJobs.forEach((j) => downloadResult(j.id))}
                  >
                    Download
                  </Button>
                )}
                {failedJobs.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => failedJobs.forEach((j) => retryJob(j.id))}
                  >
                    Retry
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
                      <span>{job.documentName}</span>
                    </div>
                    {job.status === "completed" && (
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

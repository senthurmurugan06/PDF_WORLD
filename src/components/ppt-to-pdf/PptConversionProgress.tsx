// ============================================================
// PPT to PDF - Conversion Progress Panel
// ============================================================


import { CheckCircle, XCircle, Download, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useConversionQueue } from "@/hooks/useConversionQueue"

export default function PptConversionProgress() {
  const {
    activeJobs,
    completedJobs,
    failedJobs,
    isConverting,
    totalProgress,
    currentMessage,
    cancelConversion,
    clearCompletedJobs,
    downloadResult,
  } = useConversionQueue()

  const hasAnyJobs = activeJobs.length > 0 || completedJobs.length > 0 || failedJobs.length > 0

  if (!hasAnyJobs) return null

  return (
    <div className="border-t border-border bg-card px-4 py-3">
      {/* Active Conversion Progress */}
      {isConverting && (
        <div className="mb-3">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
              <span className="text-xs font-medium">{currentMessage}</span>
            </div>
            <span className="text-xs text-muted-foreground">{Math.round(totalProgress)}%</span>
          </div>
          <div className="w-full bg-muted rounded-full h-1.5">
            <div
              className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${totalProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Job List */}
      <div className="space-y-1 max-h-32 overflow-y-auto">
        {activeJobs.map((job) => (
          <div key={job.id} className="flex items-center gap-2 text-xs">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500 shrink-0" />
            <span className="truncate flex-1">{job.message}</span>
            <span className="text-muted-foreground">{Math.round(job.progress)}%</span>
          </div>
        ))}

        {completedJobs.map((job) => (
          <div key={job.id} className="flex items-center gap-2 text-xs">
            <CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
            <span className="truncate flex-1 text-green-700">
              {job.result?.filename || "Completed"}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={() => downloadResult(job.id)}
            >
              <Download className="h-3 w-3" />
            </Button>
          </div>
        ))}

        {failedJobs.map((job) => (
          <div key={job.id} className="flex items-center gap-2 text-xs">
            <XCircle className="h-3.5 w-3.5 text-red-500 shrink-0" />
            <span className="truncate flex-1 text-red-600">{job.error || "Failed"}</span>
          </div>
        ))}
      </div>

      {/* Actions */}
      {(completedJobs.length > 0 || failedJobs.length > 0) && (
        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border">
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={clearCompletedJobs}>
            Clear Results
          </Button>
          {isConverting && (
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={cancelConversion}>
              Cancel
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

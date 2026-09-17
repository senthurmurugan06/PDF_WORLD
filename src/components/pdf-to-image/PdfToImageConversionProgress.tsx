// ============================================================
// PDF to Image - Conversion Progress
// ============================================================


import { CheckCircle, AlertCircle, Loader2, Clock, FileImage } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePdfToImageStore } from "@/store/pdfToImageStore"

export default function PdfToImageConversionProgress() {
  const jobs = usePdfToImageStore((s) => s.jobs)
  const isConverting = usePdfToImageStore((s) => s.isConverting)
  const clearCompletedJobs = usePdfToImageStore((s) => s.actions.clearCompletedJobs)
  const totalProgress = usePdfToImageStore((s) => s.totalProgress)

  const completedJobs = jobs.filter((j) => j.status === "completed")
  const hasResults = completedJobs.length > 0

  if (jobs.length === 0) return null

  return (
    <div className="border-t border-border bg-card">
      {/* Progress bar */}
      {isConverting && (
        <div className="h-1 bg-muted">
          <div className="h-full bg-blue-600 transition-all duration-300" style={{ width: `${totalProgress}%` }} />
        </div>
      )}

      {/* Job list */}
      <div className="max-h-48 overflow-y-auto">
        {jobs.map((job) => (
          <div key={job.id} className="flex items-center gap-3 px-4 py-2 border-b last:border-b-0">
            <div className="shrink-0">
              {job.status === "processing" && <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />}
              {job.status === "completed" && <CheckCircle className="h-4 w-4 text-green-500" />}
              {job.status === "failed" && <AlertCircle className="h-4 w-4 text-red-500" />}
              {(job.status === "queued" || job.status === "cancelled") && <Clock className="h-4 w-4 text-muted-foreground" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{job.fileName}</p>
              <p className="text-[10px] text-muted-foreground">
                {job.status === "completed" && "Conversion complete"}
                {job.status === "processing" && job.message}
                {job.status === "queued" && "Waiting..."}
                {job.status === "failed" && job.error}
                {job.status === "cancelled" && "Cancelled"}
              </p>
            </div>
            {job.status === "processing" && (
              <span className="text-xs text-muted-foreground shrink-0">{Math.round(job.progress)}%</span>
            )}
            {job.status === "completed" && job.result && (
              <span className="text-xs text-green-600 shrink-0">
                <FileImage className="h-3 w-3 inline mr-1" />{job.result.images.length} images
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Summary + Actions */}
      {hasResults && !isConverting && (
        <div className="flex items-center justify-between px-4 py-2 bg-muted/30">
          <span className="text-xs text-muted-foreground">
            {completedJobs.length} file{completedJobs.length !== 1 ? "s" : ""} converted
            ({completedJobs.reduce((sum, j) => sum + (j.result?.images.length ?? 0), 0)} images total)
          </span>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={clearCompletedJobs}>
              Clear
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================
// PDF to PDF/A - Conversion Progress
// ============================================================


import { CheckCircle, AlertCircle, Loader2, Clock, FileText, XCircle, Shield } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePdfAToPdfStore } from "@/store/pdfAToPdfStore"
import { usePdfAConversion } from "@/hooks/usePdfAConversion"

export default function PdfAProgress() {
  const jobs = usePdfAToPdfStore((s) => s.jobs)
  const clearCompletedJobs = usePdfAToPdfStore((s) => s.actions.clearCompletedJobs)
  const { isConverting, totalProgress, batchProgress, downloadResult, downloadReport, retryJob } = usePdfAConversion()
  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")

  if (jobs.length === 0) return null

  return (
    <div className="border-t border-border bg-card">
      {isConverting && <div className="h-1.5 bg-muted"><div className="h-full bg-indigo-600 transition-all duration-300" style={{ width: `${totalProgress}%` }} /></div>}
      {batchProgress && isConverting && (
        <div className="px-4 py-2 bg-indigo-50 border-b border-indigo-100">
          <div className="flex items-center justify-between text-xs">
            <span className="text-indigo-700 font-medium">Converting: {batchProgress.currentFileName}</span>
            <span className="text-indigo-500">{batchProgress.completedFiles + 1} / {batchProgress.totalFiles} files</span>
          </div>
          <div className="h-1 bg-indigo-100 rounded mt-1"><div className="h-full bg-indigo-500 rounded transition-all duration-300" style={{ width: `${batchProgress.fileProgress}%` }} /></div>
        </div>
      )}
      <div className="max-h-48 overflow-y-auto">
        {jobs.map((job) => (
          <div key={job.id} className="flex items-center gap-3 px-4 py-2 border-b last:border-b-0">
            <div className="shrink-0">
              {job.status === "converting" && <Loader2 className="h-4 w-4 text-indigo-500 animate-spin" />}
              {job.status === "validating" && <Loader2 className="h-4 w-4 text-purple-500 animate-spin" />}
              {job.status === "repairing" && <Loader2 className="h-4 w-4 text-orange-500 animate-spin" />}
              {job.status === "completed" && <CheckCircle className="h-4 w-4 text-green-500" />}
              {job.status === "failed" && <AlertCircle className="h-4 w-4 text-red-500" />}
              {job.status === "cancelled" && <XCircle className="h-4 w-4 text-gray-400" />}
              {job.status === "queued" && <Clock className="h-4 w-4 text-muted-foreground" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{job.fileName}</p>
              <p className="text-[10px] text-muted-foreground">
                {job.status === "completed" && "Conversion complete"}
                {job.status === "converting" && job.message}
                {job.status === "validating" && "Validating..."}
                {job.status === "repairing" && "Repairing..."}
                {job.status === "queued" && "Waiting..."}
                {job.status === "failed" && job.error}
                {job.status === "cancelled" && "Cancelled"}
              </p>
            </div>
            {job.status === "converting" && <span className="text-xs text-muted-foreground shrink-0">{Math.round(job.progress)}%</span>}
            {job.status === "completed" && job.result && (
              <div className="flex gap-1 shrink-0">
                <Button variant="ghost" size="sm" className="h-6 text-xs text-green-600" onClick={() => downloadResult(job.id)}>Download</Button>
                {job.validationReport && (
                  <Button variant="ghost" size="sm" className="h-6 text-xs text-indigo-600" onClick={() => downloadReport(job.id)}>
                    <Shield className="h-3 w-3 mr-1" />Report
                  </Button>
                )}
              </div>
            )}
            {job.status === "failed" && <Button variant="ghost" size="sm" className="h-6 text-xs text-orange-600" onClick={() => retryJob(job.id)}>Retry</Button>}
          </div>
        ))}
      </div>
      {(completedJobs.length > 0 || failedJobs.length > 0) && !isConverting && (
        <div className="flex items-center justify-between px-4 py-2 bg-muted/30">
          <span className="text-xs text-muted-foreground">{completedJobs.length} completed{failedJobs.length > 0 && `, ${failedJobs.length} failed`}</span>
          <div className="flex gap-1">
            {completedJobs.map((job) => (<Button key={job.id} variant="outline" size="sm" className="h-7 text-xs" onClick={() => downloadResult(job.id)}><FileText className="h-3 w-3 mr-1" />Download {job.result?.filename}</Button>))}
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={clearCompletedJobs}>Clear</Button>
          </div>
        </div>
      )}
    </div>
  )
}

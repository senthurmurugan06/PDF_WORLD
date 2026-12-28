// ============================================================
// PDF to Excel - Conversion Progress
// ============================================================


import { CheckCircle, AlertCircle, Loader2, Clock, FileText, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePdfToExcelStore } from "@/store/pdfToExcelStore"
import { usePdfExcelConversion } from "@/hooks/usePdfExcelConversion"

export default function PdfToExcelProgress() {
  const jobs = usePdfToExcelStore((s) => s.jobs)
  const clearCompletedJobs = usePdfToExcelStore((s) => s.actions.clearCompletedJobs)
  const { isConverting, totalProgress, batchProgress, downloadResult, retryJob } = usePdfExcelConversion()
  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")

  if (jobs.length === 0) return null

  return (
    <div className="border-t border-border bg-card">
      {isConverting && <div className="h-1.5 bg-muted"><div className="h-full bg-green-600 transition-all duration-300" style={{ width: `${totalProgress}%` }} /></div>}
      {batchProgress && isConverting && (
        <div className="px-4 py-2 bg-green-50 border-b border-green-100">
          <div className="flex items-center justify-between text-xs">
            <span className="text-green-700 font-medium">Converting: {batchProgress.currentFileName}</span>
            <span className="text-green-500">{batchProgress.completedFiles + 1} / {batchProgress.totalFiles} files</span>
          </div>
          <div className="h-1 bg-green-100 rounded mt-1"><div className="h-full bg-green-500 rounded transition-all duration-300" style={{ width: `${batchProgress.fileProgress}%` }} /></div>
        </div>
      )}
      <div className="max-h-48 overflow-y-auto">
        {jobs.map((job) => (
          <div key={job.id} className="flex items-center gap-3 px-4 py-2 border-b last:border-b-0">
            <div className="shrink-0">
              {job.status === "converting" && <Loader2 className="h-4 w-4 text-green-500 animate-spin" />}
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
                {job.status === "queued" && "Waiting..."}
                {job.status === "failed" && job.error}
                {job.status === "cancelled" && "Cancelled"}
              </p>
              {job.warnings && job.warnings.length > 0 && (
                <ul className="mt-0.5 space-y-0.5">
                  {job.warnings.map((w, i) => (
                    <li key={i} className="text-[10px] text-amber-600">⚠ {w}</li>
                  ))}
                </ul>
              )}
              {job.status === "completed" && job.engine && (
                <p className="text-[10px] text-muted-foreground">Engine: {job.engine}{typeof job.qualityScore === "number" ? ` · quality ${Math.round(job.qualityScore)}` : ""}</p>
              )}
            </div>
            {job.status === "converting" && <span className="text-xs text-muted-foreground shrink-0">{Math.round(job.progress)}%</span>}
            {job.status === "completed" && job.result && <Button variant="ghost" size="sm" className="h-6 text-xs text-green-600" onClick={() => downloadResult(job.id)}>Download</Button>}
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

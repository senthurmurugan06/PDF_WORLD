import { useShallow } from "zustand/react/shallow"
import { useSignPdfStore } from "@/store/signPdfStore"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Loader2, CheckCircle, XCircle, Download } from "lucide-react"
import type { SignPdfJob } from "@/types/signPdf"

function getJobIcon(status: SignPdfJob["status"]) {
  switch (status) {
    case "processing":
    case "exporting":
      return <Loader2 className="h-4 w-4 animate-spin text-primary" />
    case "completed":
      return <CheckCircle className="h-4 w-4 text-green-600" />
    case "failed":
      return <XCircle className="h-4 w-4 text-destructive" />
    default:
      return null
  }
}

export function SignPdfProgress() {
  const { jobs, actions } = useSignPdfStore(useShallow((s) => ({
    jobs: s.jobs,
    actions: s.actions,
  })))

  const activeJobs = jobs.filter(
    (j) =>
      j.status === "processing" ||
      j.status === "exporting" ||
      j.status === "completed" ||
      j.status === "failed"
  )

  if (activeJobs.length === 0) return null

  return (
    <div className="space-y-2 p-3 border-t">
      {activeJobs.map((job) => (
        <div key={job.id} className="space-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              {getJobIcon(job.status)}
              <span className="text-xs truncate">{job.fileName}</span>
            </div>
            {job.status === "completed" && job.result && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => actions.downloadFile(job.fileId)}
              >
                <Download className="h-3 w-3" />
              </Button>
            )}
          </div>
          {(job.status === "processing" || job.status === "exporting") && (
            <Progress value={job.progress} className="h-1" />
          )}
          {job.error && (
            <p className="text-[10px] text-destructive">{job.error}</p>
          )}
        </div>
      ))}
    </div>
  )
}

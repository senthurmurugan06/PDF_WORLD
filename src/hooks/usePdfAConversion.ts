// ============================================================
// PDF to PDF/A - Conversion Hook
// ============================================================

import { usePdfAToPdfStore } from "@/store/pdfAToPdfStore"

export function usePdfAConversion() {
  const jobs = usePdfAToPdfStore((s) => s.jobs)
  const isConverting = usePdfAToPdfStore((s) => s.isConverting)
  const totalProgress = usePdfAToPdfStore((s) => s.totalProgress)
  const currentMessage = usePdfAToPdfStore((s) => s.currentMessage)
  const batchProgress = usePdfAToPdfStore((s) => s.batchProgress)
  const files = usePdfAToPdfStore((s) => s.files)
  const startConversion = usePdfAToPdfStore((s) => s.actions.startConversion)
  const cancelConversion = usePdfAToPdfStore((s) => s.actions.cancelConversion)
  const downloadResult = usePdfAToPdfStore((s) => s.actions.downloadResult)
  const downloadReport = usePdfAToPdfStore((s) => s.actions.downloadReport)
  const retryJob = usePdfAToPdfStore((s) => s.actions.retryJob)
  const clearCompletedJobs = usePdfAToPdfStore((s) => s.actions.clearCompletedJobs)

  const activeJobs = jobs.filter((j) => j.status === "queued" || j.status === "converting" || j.status === "validating" || j.status === "repairing")
  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")

  const hasLoaded = files.some((f) => (f.status === "loaded" || f.status === "validated") && f.selectedPages.length > 0)
  const anyLoading = files.some((f) => f.status === "loading" || f.status === "validating")
  const canConvert = !isConverting && hasLoaded && !anyLoading && activeJobs.length === 0

  return { jobs, activeJobs, completedJobs, failedJobs, isConverting, totalProgress, currentMessage, batchProgress, canConvert, startConversion, cancelConversion, downloadResult, downloadReport, retryJob, clearCompletedJobs }
}

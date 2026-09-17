// ============================================================
// PDF to PowerPoint - Conversion Hook
// ============================================================

import { usePdfToPptStore } from "@/store/pdfToPptStore"

export function usePdfToPptConversion() {
  const jobs = usePdfToPptStore((s) => s.jobs)
  const isConverting = usePdfToPptStore((s) => s.isConverting)
  const totalProgress = usePdfToPptStore((s) => s.totalProgress)
  const currentMessage = usePdfToPptStore((s) => s.currentMessage)
  const batchProgress = usePdfToPptStore((s) => s.batchProgress)
  const files = usePdfToPptStore((s) => s.files)
  const startConversion = usePdfToPptStore((s) => s.actions.startConversion)
  const cancelConversion = usePdfToPptStore((s) => s.actions.cancelConversion)
  const downloadResult = usePdfToPptStore((s) => s.actions.downloadResult)
  const retryJob = usePdfToPptStore((s) => s.actions.retryJob)
  const clearCompletedJobs = usePdfToPptStore((s) => s.actions.clearCompletedJobs)

  const activeJobs = jobs.filter((j) => j.status === "queued" || j.status === "converting" || j.status === "analyzing")
  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")

  const hasLoaded = files.some((f) => (f.status === "loaded" || f.status === "analyzed") && f.selectedPages.length > 0)
  const anyLoading = files.some((f) => f.status === "loading" || f.status === "analyzing")
  const canConvert = !isConverting && hasLoaded && !anyLoading && activeJobs.length === 0

  return { jobs, activeJobs, completedJobs, failedJobs, isConverting, totalProgress, currentMessage, batchProgress, canConvert, startConversion, cancelConversion, downloadResult, retryJob, clearCompletedJobs }
}

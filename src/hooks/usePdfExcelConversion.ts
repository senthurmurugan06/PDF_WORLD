// ============================================================
// PDF to Excel - Conversion Hook
// ============================================================

import { usePdfToExcelStore } from "@/store/pdfToExcelStore"

export function usePdfExcelConversion() {
  const jobs = usePdfToExcelStore((s) => s.jobs)
  const isConverting = usePdfToExcelStore((s) => s.isConverting)
  const totalProgress = usePdfToExcelStore((s) => s.totalProgress)
  const currentMessage = usePdfToExcelStore((s) => s.currentMessage)
  const batchProgress = usePdfToExcelStore((s) => s.batchProgress)
  const files = usePdfToExcelStore((s) => s.files)
  const startConversion = usePdfToExcelStore((s) => s.actions.startConversion)
  const cancelConversion = usePdfToExcelStore((s) => s.actions.cancelConversion)
  const downloadResult = usePdfToExcelStore((s) => s.actions.downloadResult)
  const retryJob = usePdfToExcelStore((s) => s.actions.retryJob)
  const clearCompletedJobs = usePdfToExcelStore((s) => s.actions.clearCompletedJobs)

  const activeJobs = jobs.filter((j) => j.status === "queued" || j.status === "converting" || j.status === "analyzing")
  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")

  const hasLoaded = files.some((f) => f.status === "loaded" && f.selectedPages.length > 0)
  const anyLoading = files.some((f) => f.status === "loading" || f.status === "analyzing")
  const canConvert = !isConverting && hasLoaded && !anyLoading && activeJobs.length === 0

  return { jobs, activeJobs, completedJobs, failedJobs, isConverting, totalProgress, currentMessage, batchProgress, canConvert, startConversion, cancelConversion, downloadResult, retryJob, clearCompletedJobs }
}

// ============================================================
// PDF to Word - Conversion Hook
// ============================================================

import { usePdfToWordStore } from "@/store/pdfToWordStore"

export function usePdfWordConversion() {
  const jobs = usePdfToWordStore((s) => s.jobs)
  const isConverting = usePdfToWordStore((s) => s.isConverting)
  const totalProgress = usePdfToWordStore((s) => s.totalProgress)
  const currentMessage = usePdfToWordStore((s) => s.currentMessage)
  const batchProgress = usePdfToWordStore((s) => s.batchProgress)
  const files = usePdfToWordStore((s) => s.files)
  const settings = usePdfToWordStore((s) => s.settings)
  const startConversion = usePdfToWordStore((s) => s.actions.startConversion)
  const cancelConversion = usePdfToWordStore((s) => s.actions.cancelConversion)
  const downloadResult = usePdfToWordStore((s) => s.actions.downloadResult)
  const retryJob = usePdfToWordStore((s) => s.actions.retryJob)
  const clearCompletedJobs = usePdfToWordStore((s) => s.actions.clearCompletedJobs)

  const activeJobs = jobs.filter((j) => j.status === "queued" || j.status === "converting" || j.status === "analyzing")
  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")

  const hasLoaded = files.some(
    (f) => (f.status === "loaded" || f.status === "analyzed") && f.selectedPages.length > 0
  )
  const anyLoading = files.some((f) => f.status === "loading" || f.status === "analyzing")
  const canConvert = !isConverting && hasLoaded && !anyLoading && activeJobs.length === 0

  return {
    jobs,
    activeJobs,
    completedJobs,
    failedJobs,
    isConverting,
    totalProgress,
    currentMessage,
    batchProgress,
    canConvert,
    settings,
    startConversion,
    cancelConversion,
    downloadResult,
    retryJob,
    clearCompletedJobs,
  }
}

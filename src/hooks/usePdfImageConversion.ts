// ============================================================
// PDF to Image - Conversion Hook
// ============================================================

import { usePdfToImageStore } from "@/store/pdfToImageStore"

export function usePdfImageConversion() {
  const jobs = usePdfToImageStore((s) => s.jobs)
  const isConverting = usePdfToImageStore((s) => s.isConverting)
  const totalProgress = usePdfToImageStore((s) => s.totalProgress)
  const currentMessage = usePdfToImageStore((s) => s.currentMessage)
  const files = usePdfToImageStore((s) => s.files)
  const startConversion = usePdfToImageStore((s) => s.actions.startConversion)
  const cancelConversion = usePdfToImageStore((s) => s.actions.cancelConversion)
  const clearCompletedJobs = usePdfToImageStore((s) => s.actions.clearCompletedJobs)
  const downloadResult = usePdfToImageStore((s) => s.actions.downloadResult)

  const activeJobs = jobs.filter((j) => j.status === "processing" || j.status === "queued")
  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")

  const hasLoaded = files.some((f) => f.status === "loaded" && f.selectedPages.length > 0)
  const anyLoading = files.some((f) => f.status === "loading")
  const canConvert = !isConverting && hasLoaded && !anyLoading && jobs.every((j) => j.status !== "processing")

  return {
    jobs,
    activeJobs,
    completedJobs,
    failedJobs,
    isConverting,
    totalProgress,
    currentMessage,
    canConvert,
    startConversion,
    cancelConversion,
    clearCompletedJobs,
    downloadResult,
  }
}

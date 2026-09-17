// ============================================================
// HTML to PDF - Renderer Hook
// ============================================================

import { useHtmlToPdfStore } from "@/store/htmlToPdfStore"

export function useHtmlRenderer() {
  const jobs = useHtmlToPdfStore((s) => s.jobs)
  const isConverting = useHtmlToPdfStore((s) => s.isConverting)
  const totalProgress = useHtmlToPdfStore((s) => s.totalProgress)
  const currentMessage = useHtmlToPdfStore((s) => s.currentMessage)
  const startConversion = useHtmlToPdfStore((s) => s.actions.startConversion)
  const cancelConversion = useHtmlToPdfStore((s) => s.actions.cancelConversion)
  const downloadResult = useHtmlToPdfStore((s) => s.actions.downloadResult)
  const clearCompletedJobs = useHtmlToPdfStore((s) => s.actions.clearCompletedJobs)

  const activeJobs = jobs.filter((j) => j.status === "processing" || j.status === "queued")
  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")

  const canConvert = !isConverting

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
    downloadResult,
    clearCompletedJobs,
  }
}

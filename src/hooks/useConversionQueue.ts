// ============================================================
// PPT to PDF - Conversion Queue Hook
// ============================================================

import { useCallback } from "react"
import { usePptToPdfStore } from "@/store/pptToPdfStore"

export function useConversionQueue() {
  const jobs = usePptToPdfStore((s) => s.jobs)
  const isConverting = usePptToPdfStore((s) => s.isConverting)
  const totalProgress = usePptToPdfStore((s) => s.totalProgress)
  const currentMessage = usePptToPdfStore((s) => s.currentMessage)
  const presentations = usePptToPdfStore((s) => s.presentations)
  const startConversion = usePptToPdfStore((s) => s.actions.startConversion)
  const cancelConversion = usePptToPdfStore((s) => s.actions.cancelConversion)
  const clearCompletedJobs = usePptToPdfStore((s) => s.actions.clearCompletedJobs)

  const activeJobs = jobs.filter((j) => j.status === "processing" || j.status === "queued")
  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")

  const hasLoaded = presentations.some((p) => p.status === "loaded")
  const anyLoading = presentations.some((p) => p.status === "loading")
  const canConvert = !isConverting && hasLoaded && !anyLoading && jobs.every((j) => j.status !== "processing")

  const downloadResult = useCallback((jobId: string) => {
    const job = jobs.find((j) => j.id === jobId)
    if (!job?.result) return

    const url = URL.createObjectURL(job.result.blob)
    const a = document.createElement("a")
    a.href = url
    a.download = job.result.filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, [jobs])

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

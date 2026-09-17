// ============================================================
// Split PDF - Split Hook
// ============================================================

import { useCallback } from "react"
import { useSplitPdfStore } from "@/store/splitPdfStore"

export function useSplitPdfSplit() {
  const startSplit = useSplitPdfStore((s) => s.actions.startSplit)
  const cancelSplit = useSplitPdfStore((s) => s.actions.cancelSplit)
  const downloadResult = useSplitPdfStore((s) => s.actions.downloadResult)
  const retryJob = useSplitPdfStore((s) => s.actions.retryJob)
  const clearCompletedJobs = useSplitPdfStore((s) => s.actions.clearCompletedJobs)

  const isProcessing = useSplitPdfStore((s) => s.isProcessing)
  const totalProgress = useSplitPdfStore((s) => s.totalProgress)
  const currentMessage = useSplitPdfStore((s) => s.currentMessage)
  const jobs = useSplitPdfStore((s) => s.jobs)
  const batchProgress = useSplitPdfStore((s) => s.batchProgress)

  const activeJobs = jobs.filter((j) => j.status === "processing" || j.status === "queued")
  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")

  const currentJob = activeJobs[0] || null

  const handleStartSplit = useCallback(() => {
    startSplit()
  }, [startSplit])

  const handleCancelSplit = useCallback(() => {
    cancelSplit()
  }, [cancelSplit])

  return {
    jobs,
    activeJobs,
    completedJobs,
    failedJobs,
    currentJob,
    batchProgress,
    isProcessing,
    totalProgress,
    currentMessage,
    startSplit: handleStartSplit,
    cancelSplit: handleCancelSplit,
    downloadResult,
    retryJob,
    clearCompletedJobs,
  }
}

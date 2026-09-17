// ============================================================
// Excel to PDF - Conversion Hook
// ============================================================

import { useCallback } from "react"
import { useExcelToPdfStore } from "@/store/excelToPdfStore"

export function useSpreadsheetConversion() {
  const jobs = useExcelToPdfStore((s) => s.jobs)
  const isConverting = useExcelToPdfStore((s) => s.isConverting)
  const totalProgress = useExcelToPdfStore((s) => s.totalProgress)
  const currentMessage = useExcelToPdfStore((s) => s.currentMessage)
  const workbooks = useExcelToPdfStore((s) => s.workbooks)
  const startConversion = useExcelToPdfStore((s) => s.actions.startConversion)
  const cancelConversion = useExcelToPdfStore((s) => s.actions.cancelConversion)
  const clearCompletedJobs = useExcelToPdfStore((s) => s.actions.clearCompletedJobs)

  const activeJobs = jobs.filter((j) => j.status === "processing" || j.status === "queued")
  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")

  const hasLoaded = workbooks.some((wb) => wb.status === "loaded")
  const anyLoading = workbooks.some((wb) => wb.status === "loading")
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

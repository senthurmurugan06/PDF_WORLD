// ============================================================
// Protect PDF - Protect Operations Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useProtectPdfStore } from "@/store/protectPdfStore"

export function useProtectPdfProtect() {
  const files = useProtectPdfStore((s) => s.files)
  const jobs = useProtectPdfStore((s) => s.jobs)
  const isProcessing = useProtectPdfStore((s) => s.isProcessing)
  const totalProgress = useProtectPdfStore((s) => s.totalProgress)
  const currentMessage = useProtectPdfStore((s) => s.currentMessage)
  const protectFile = useProtectPdfStore((s) => s.actions.protectFile)
  const protectAll = useProtectPdfStore((s) => s.actions.protectAll)
  const cancelProtect = useProtectPdfStore((s) => s.actions.cancelProtect)
  const cancelAll = useProtectPdfStore((s) => s.actions.cancelAll)
  const retryFile = useProtectPdfStore((s) => s.actions.retryFile)
  const downloadFile = useProtectPdfStore((s) => s.actions.downloadFile)
  const downloadAll = useProtectPdfStore((s) => s.actions.downloadAll)

  const activeJobs = useMemo(
    () =>
      jobs.filter(
        (j) =>
          j.status === "encrypting" ||
          j.status === "configuring" ||
          j.status === "exporting" ||
          j.status === "queued"
      ),
    [jobs]
  )

  const completedJobs = useMemo(
    () => jobs.filter((j) => j.status === "completed"),
    [jobs]
  )

  const failedJobs = useMemo(
    () => jobs.filter((j) => j.status === "failed"),
    [jobs]
  )

  const canProtectAll = useMemo(() => {
    return files.some(
      (f) => f.status === "analyzed" || f.status === "error"
    )
  }, [files])

  const allCompleted = useMemo(() => {
    return (
      files.length > 0 &&
      files.every(
        (f) =>
          f.status === "completed" ||
          f.status === "pending" ||
          f.status === "error"
      )
    )
  }, [files])

  const handleProtectFile = useCallback(
    async (fileId: string) => {
      await protectFile(fileId)
    },
    [protectFile]
  )

  const handleProtectAll = useCallback(async () => {
    await protectAll()
  }, [protectAll])

  const handleCancelProtect = useCallback(
    (fileId: string) => {
      cancelProtect(fileId)
    },
    [cancelProtect]
  )

  const handleCancelAll = useCallback(() => {
    cancelAll()
  }, [cancelAll])

  const handleRetryFile = useCallback(
    async (fileId: string) => {
      await retryFile(fileId)
    },
    [retryFile]
  )

  const handleDownloadFile = useCallback(
    (fileId: string) => {
      downloadFile(fileId)
    },
    [downloadFile]
  )

  const handleDownloadAll = useCallback(() => {
    downloadAll()
  }, [downloadAll])

  return {
    files,
    jobs,
    activeJobs,
    completedJobs,
    failedJobs,
    isProcessing,
    totalProgress,
    currentMessage,
    canProtectAll,
    allCompleted,
    protectFile: handleProtectFile,
    protectAll: handleProtectAll,
    cancelProtect: handleCancelProtect,
    cancelAll: handleCancelAll,
    retryFile: handleRetryFile,
    downloadFile: handleDownloadFile,
    downloadAll: handleDownloadAll,
  }
}

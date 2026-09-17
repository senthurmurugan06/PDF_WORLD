// ============================================================
// Unlock PDF - Unlock Operations Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useUnlockPdfStore } from "@/store/unlockPdfStore"

export function useUnlockPdfUnlock() {
  const files = useUnlockPdfStore((s) => s.files)
  const jobs = useUnlockPdfStore((s) => s.jobs)
  const isProcessing = useUnlockPdfStore((s) => s.isProcessing)
  const totalProgress = useUnlockPdfStore((s) => s.totalProgress)
  const currentMessage = useUnlockPdfStore((s) => s.currentMessage)
  const unlockFile = useUnlockPdfStore((s) => s.actions.unlockFile)
  const unlockAll = useUnlockPdfStore((s) => s.actions.unlockAll)
  const cancelUnlock = useUnlockPdfStore((s) => s.actions.cancelUnlock)
  const cancelAll = useUnlockPdfStore((s) => s.actions.cancelAll)
  const retryFile = useUnlockPdfStore((s) => s.actions.retryFile)
  const downloadFile = useUnlockPdfStore((s) => s.actions.downloadFile)
  const downloadAll = useUnlockPdfStore((s) => s.actions.downloadAll)

  const activeJobs = useMemo(
    () =>
      jobs.filter(
        (j) =>
          j.status === "unlocking" ||
          j.status === "analyzing" ||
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

  const canUnlockAll = useMemo(() => {
    return files.some(
      (f) =>
        f.status === "analyzed" ||
        f.status === "awaitingPassword" ||
        f.status === "error"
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

  const handleUnlockFile = useCallback(
    async (fileId: string) => {
      await unlockFile(fileId)
    },
    [unlockFile]
  )

  const handleUnlockAll = useCallback(async () => {
    await unlockAll()
  }, [unlockAll])

  const handleCancelUnlock = useCallback(
    (fileId: string) => {
      cancelUnlock(fileId)
    },
    [cancelUnlock]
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
    canUnlockAll,
    allCompleted,
    unlockFile: handleUnlockFile,
    unlockAll: handleUnlockAll,
    cancelUnlock: handleCancelUnlock,
    cancelAll: handleCancelAll,
    retryFile: handleRetryFile,
    downloadFile: handleDownloadFile,
    downloadAll: handleDownloadAll,
  }
}

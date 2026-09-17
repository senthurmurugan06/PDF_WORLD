// ============================================================
// Remove Pages - Main Hook
// ============================================================

import { useCallback } from "react"
import { useRemovePagesStore } from "@/store/removePagesStore"

export function useRemovePages() {
  const documents = useRemovePagesStore((s) => s.documents)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const pageStates = useRemovePagesStore((s) => s.pageStates)
  const isProcessing = useRemovePagesStore((s) => s.isProcessing)
  const jobs = useRemovePagesStore((s) => s.jobs)
  const currentResult = useRemovePagesStore((s) => s.currentResult)
  const trash = useRemovePagesStore((s) => s.trash)

  const removeSelectedPages = useRemovePagesStore((s) => s.actions.removeSelectedPages)
  const restorePage = useRemovePagesStore((s) => s.actions.restorePage)
  const restoreAllPages = useRemovePagesStore((s) => s.actions.restoreAllPages)
  const clearTrash = useRemovePagesStore((s) => s.actions.clearTrash)
  const startProcessing = useRemovePagesStore((s) => s.actions.startProcessing)
  const cancelProcessing = useRemovePagesStore((s) => s.actions.cancelProcessing)
  const downloadResult = useRemovePagesStore((s) => s.actions.downloadResult)
  const retryJob = useRemovePagesStore((s) => s.actions.retryJob)
  const clearCompletedJobs = useRemovePagesStore((s) => s.actions.clearCompletedJobs)

  const activeDocument = documents.find((d) => d.id === activeDocumentId) || null
  const docStates = activeDocumentId ? pageStates[activeDocumentId] || [] : []

  const removedCount = docStates.filter((s) => s === "removed").length
  const activeCount = docStates.filter((s) => s === "active").length
  const hasChanges = removedCount > 0

  const completedJobs = jobs.filter((j) => j.status === "completed")
  const failedJobs = jobs.filter((j) => j.status === "failed")
  const currentJob = jobs.find((j) => j.status === "processing") || null

  const handleRemove = useCallback(() => {
    if (activeDocumentId) removeSelectedPages(activeDocumentId)
  }, [activeDocumentId, removeSelectedPages])

  const handleRestoreAll = useCallback(() => {
    if (activeDocumentId) restoreAllPages(activeDocumentId)
  }, [activeDocumentId, restoreAllPages])

  return {
    documents,
    activeDocument,
    activeDocumentId,
    docStates,
    removedCount,
    activeCount,
    hasChanges,
    isProcessing,
    jobs,
    completedJobs,
    failedJobs,
    currentJob,
    currentResult,
    trash,
    removeSelectedPages: handleRemove,
    restorePage,
    restoreAllPages: handleRestoreAll,
    clearTrash,
    startProcessing,
    cancelProcessing,
    downloadResult,
    retryJob,
    clearCompletedJobs,
  }
}

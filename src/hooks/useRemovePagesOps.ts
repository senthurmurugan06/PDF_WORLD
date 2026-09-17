// ============================================================
// Remove Pages - Remove Operations Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { countActivePages, countRemovedPages } from "@/lib/pageUtils"

export function useRemovePagesOps() {
  const documents = useRemovePagesStore((s) => s.documents)
  const activeDocumentId = useRemovePagesStore((s) => s.activeDocumentId)
  const selectedPages = useRemovePagesStore((s) => s.selectedPages)
  const pageStates = useRemovePagesStore((s) => s.pageStates)
  const isProcessing = useRemovePagesStore((s) => s.isProcessing)
  const totalProgress = useRemovePagesStore((s) => s.totalProgress)
  const currentMessage = useRemovePagesStore((s) => s.currentMessage)
  const jobs = useRemovePagesStore((s) => s.jobs)
  const historyIndex = useRemovePagesStore((s) => s.historyIndex)
  const history = useRemovePagesStore((s) => s.history)

  const removeSelectedPages = useRemovePagesStore((s) => s.actions.removeSelectedPages)
  const restorePage = useRemovePagesStore((s) => s.actions.restorePage)
  const restoreAllPages = useRemovePagesStore((s) => s.actions.restoreAllPages)
  const clearTrash = useRemovePagesStore((s) => s.actions.clearTrash)
  const undo = useRemovePagesStore((s) => s.actions.undo)
  const redo = useRemovePagesStore((s) => s.actions.redo)
  const startProcessing = useRemovePagesStore((s) => s.actions.startProcessing)
  const cancelProcessing = useRemovePagesStore((s) => s.actions.cancelProcessing)
  const downloadResult = useRemovePagesStore((s) => s.actions.downloadResult)

  const document = useMemo(
    () => (activeDocumentId ? documents.find((d) => d.id === activeDocumentId) || null : null),
    [documents, activeDocumentId]
  )

  const selectedPageIndices = useMemo(
    () => (activeDocumentId ? selectedPages[activeDocumentId] || [] : []),
    [selectedPages, activeDocumentId]
  )

  const docStates = useMemo(
    () => (activeDocumentId ? pageStates[activeDocumentId] || [] : []),
    [pageStates, activeDocumentId]
  )

  const stats = useMemo(() => {
    const originalPageCount = docStates.length
    const removedPageCount = countRemovedPages(docStates)
    const remainingPageCount = countActivePages(docStates)
    const selectedPageCount = selectedPageIndices.length
    return { originalPageCount, removedPageCount, remainingPageCount, selectedPageCount }
  }, [docStates, selectedPageIndices])

  const hasSelection = selectedPageIndices.length > 0
  const canUndo = historyIndex >= 0
  const canRedo = historyIndex < history.length - 1

  const completedJobs = useMemo(() => jobs.filter((j) => j.status === "completed"), [jobs])
  const failedJobs = useMemo(() => jobs.filter((j) => j.status === "failed"), [jobs])

  const handleRemoveSelected = useCallback(() => {
    if (activeDocumentId) removeSelectedPages(activeDocumentId)
  }, [activeDocumentId, removeSelectedPages])

  const handleRestoreAll = useCallback(() => {
    if (activeDocumentId) restoreAllPages(activeDocumentId)
  }, [activeDocumentId, restoreAllPages])

  const handleRestorePage = useCallback(
    (pageIndex: number) => {
      if (activeDocumentId) restorePage(activeDocumentId, pageIndex)
    },
    [activeDocumentId, restorePage]
  )

  return {
    document,
    selectedPageIndices,
    isProcessing,
    totalProgress,
    currentMessage,
    jobs,
    completedJobs,
    failedJobs,
    stats,
    hasSelection,
    canUndo,
    canRedo,
    removeSelected: handleRemoveSelected,
    restorePage: handleRestorePage,
    restoreAll: handleRestoreAll,
    clearTrash,
    undo,
    redo,
    startExport: startProcessing,
    cancelExport: cancelProcessing,
    downloadResult,
  }
}

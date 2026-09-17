// ============================================================
// Extract Pages - Main Extraction Hook
// ============================================================

import { useCallback } from "react"
import { useExtractPagesStore } from "@/store/extractPagesStore"

export function useExtractPages() {
  const documents = useExtractPagesStore((s) => s.documents)
  const selectedPages = useExtractPagesStore((s) => s.selectedPages)
  const groups = useExtractPagesStore((s) => s.groups)
  const settings = useExtractPagesStore((s) => s.settings)
  const isProcessing = useExtractPagesStore((s) => s.isProcessing)
  const error = useExtractPagesStore((s) => s.error)
  const totalProgress = useExtractPagesStore((s) => s.totalProgress)
  const currentMessage = useExtractPagesStore((s) => s.currentMessage)

  const updateSettings = useExtractPagesStore((s) => s.actions.updateSettings)
  const startProcessing = useExtractPagesStore((s) => s.actions.startProcessing)
  const cancelProcessing = useExtractPagesStore((s) => s.actions.cancelProcessing)
  const reset = useExtractPagesStore((s) => s.actions.reset)
  const clearError = useExtractPagesStore((s) => s.actions.clearError)

  const loadedDocs = documents.filter((d) => d.status === "loaded")
  const hasDocuments = loadedDocs.length > 0

  const hasSelection = Object.values(selectedPages).some((arr) => arr.length > 0)

  const totalSelected = Object.values(selectedPages).reduce(
    (sum, arr) => sum + arr.length,
    0
  )

  const totalGroups = Object.values(groups).reduce(
    (sum, arr) => sum + arr.length,
    0
  )

  const canStartExtraction =
    hasDocuments && hasSelection && !isProcessing

  const handleExtract = useCallback(() => {
    startProcessing()
  }, [startProcessing])

  return {
    documents: loadedDocs,
    selectedPages,
    groups,
    settings,
    isProcessing,
    totalProgress,
    currentMessage,
    error,
    hasDocuments,
    hasSelection,
    totalSelected,
    totalGroups,
    canStartExtraction,
    updateSettings,
    startExtraction: handleExtract,
    cancelExtraction: cancelProcessing,
    reset,
    clearError,
  }
}

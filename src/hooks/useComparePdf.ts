// ============================================================
// Compare PDF - Main Hook
// ============================================================

import { useCallback } from "react"
import { useShallow } from "zustand/react/shallow"
import { useComparePdfStore } from "@/store/comparePdfStore"

export function useComparePdf() {
  const {
    originalFile,
    revisedFile,
    isProcessing,
    totalProgress,
    currentMessage,
    comparisonResult,
    settings,
    exportSettings,
    comparisonMode,
    error,
    actions,
  } = useComparePdfStore(useShallow((s) => ({
    originalFile: s.originalFile,
    revisedFile: s.revisedFile,
    isProcessing: s.isProcessing,
    totalProgress: s.totalProgress,
    currentMessage: s.currentMessage,
    comparisonResult: s.comparisonResult,
    settings: s.settings,
    exportSettings: s.exportSettings,
    comparisonMode: s.comparisonMode,
    error: s.error,
    actions: s.actions,
  })))

  const uploadOriginal = useCallback(
    async (file: File) => {
      await actions.setOriginalFile(file)
    },
    [actions]
  )

  const uploadRevised = useCallback(
    async (file: File) => {
      await actions.setRevisedFile(file)
    },
    [actions]
  )

  const startComparison = useCallback(async () => {
    await actions.runComparison()
  }, [actions])

  const hasBothFiles = originalFile !== null && revisedFile !== null
  const canCompare = hasBothFiles && !isProcessing &&
    originalFile?.status === "loaded" && revisedFile?.status === "loaded"

  return {
    originalFile,
    revisedFile,
    isProcessing,
    totalProgress,
    currentMessage,
    comparisonResult,
    settings,
    exportSettings,
    comparisonMode,
    error,
    hasBothFiles,
    canCompare,
    uploadOriginal,
    uploadRevised,
    startComparison,
    cancelComparison: actions.cancelComparison,
    retryComparison: actions.retryComparison,
    swapDocuments: actions.swapDocuments,
    removeOriginalFile: actions.removeOriginalFile,
    removeRevisedFile: actions.removeRevisedFile,
    clearFiles: actions.clearFiles,
    setComparisonMode: actions.setComparisonMode,
    setSettings: actions.setSettings,
    setExportSettings: actions.setExportSettings,
    downloadReport: actions.downloadReport,
    downloadComparisonPdf: actions.downloadComparisonPdf,
    reset: actions.reset,
  }
}

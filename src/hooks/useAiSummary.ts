// ============================================================
// AI Summarizer - Main Hook
// Provides typed access to the AI summarizer store
// ============================================================

import { useCallback } from "react"
import { useShallow } from "zustand/react/shallow"
import { useAiSummarizerStore } from "@/store/aiSummarizerStore"
import type {
  SummaryType,
  SummaryLength,
  SummaryLanguage,
  SummaryOptions,
  ExportFormat,
  ExportSettings,
  AiProviderConfig,
} from "@/types/aiSummarizer"

export function useAiSummary() {
  const {
    files,
    selectedFileId,
    summaryType,
    summaryLength,
    summaryLanguage,
    summaryOptions,
    exportSettings,
    providerConfig,
    currentResult,
    history,
    progress,
    isProcessing,
    error,
    showSettings,
    showExport,
    actions,
  } = useAiSummarizerStore(useShallow((s) => ({
    files: s.files,
    selectedFileId: s.selectedFileId,
    summaryType: s.summaryType,
    summaryLength: s.summaryLength,
    summaryLanguage: s.summaryLanguage,
    summaryOptions: s.summaryOptions,
    exportSettings: s.exportSettings,
    providerConfig: s.providerConfig,
    currentResult: s.currentResult,
    history: s.history,
    progress: s.progress,
    isProcessing: s.isProcessing,
    error: s.error,
    showSettings: s.showSettings,
    showExport: s.showExport,
    actions: s.actions,
  })))

  const selectedFile = files.find((f) => f.id === selectedFileId) || null

  const addFile = useCallback(
    async (file: File) => {
      await actions.addFile(file)
    },
    [actions]
  )

  const removeFile = useCallback(
    (id: string) => {
      actions.removeFile(id)
    },
    [actions]
  )

  const selectFile = useCallback(
    (id: string) => {
      actions.selectFile(id)
    },
    [actions]
  )

  const clearFiles = useCallback(() => {
    actions.clearFiles()
  }, [actions])

  const setSummaryType = useCallback(
    (type: SummaryType) => {
      actions.setSummaryType(type)
    },
    [actions]
  )

  const setSummaryLength = useCallback(
    (length: SummaryLength) => {
      actions.setSummaryLength(length)
    },
    [actions]
  )

  const setSummaryLanguage = useCallback(
    (lang: SummaryLanguage) => {
      actions.setSummaryLanguage(lang)
    },
    [actions]
  )

  const setSummaryOptions = useCallback(
    (options: Partial<SummaryOptions>) => {
      actions.setSummaryOptions(options)
    },
    [actions]
  )

  const setExportSettings = useCallback(
    (settings: Partial<ExportSettings>) => {
      actions.setExportSettings(settings)
    },
    [actions]
  )

  const setProviderConfig = useCallback(
    (config: Partial<AiProviderConfig>) => {
      actions.setProviderConfig(config)
    },
    [actions]
  )

  const generateSummary = useCallback(async () => {
    await actions.generateSummary()
  }, [actions])

  const cancelGeneration = useCallback(() => {
    actions.cancelGeneration()
  }, [actions])

  const exportSummary = useCallback(
    async (format: ExportFormat) => {
      await actions.exportSummary(format)
    },
    [actions]
  )

  const copyToClipboard = useCallback(async () => {
    await actions.copyToClipboard()
  }, [actions])

  const clearResult = useCallback(() => {
    actions.clearResult()
  }, [actions])

  const loadHistory = useCallback(() => {
    actions.loadHistory()
  }, [actions])

  const clearHistory = useCallback(() => {
    actions.clearHistory()
  }, [actions])

  const setShowSettings = useCallback(
    (show: boolean) => {
      actions.setShowSettings(show)
    },
    [actions]
  )

  const setShowExport = useCallback(
    (show: boolean) => {
      actions.setShowExport(show)
    },
    [actions]
  )

  const retryExtraction = useCallback(
    async (fileId: string) => {
      await actions.retryExtraction(fileId)
    },
    [actions]
  )

  const reset = useCallback(() => {
    actions.reset()
  }, [actions])

  return {
    files,
    selectedFileId,
    selectedFile,
    summaryType,
    summaryLength,
    summaryLanguage,
    summaryOptions,
    exportSettings,
    providerConfig,
    currentResult,
    history,
    progress,
    isProcessing,
    error,
    showSettings,
    showExport,
    addFile,
    removeFile,
    selectFile,
    clearFiles,
    setSummaryType,
    setSummaryLength,
    setSummaryLanguage,
    setSummaryOptions,
    setExportSettings,
    setProviderConfig,
    generateSummary,
    cancelGeneration,
    exportSummary,
    copyToClipboard,
    clearResult,
    loadHistory,
    clearHistory,
    setShowSettings,
    setShowExport,
    retryExtraction,
    reset,
  }
}

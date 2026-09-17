// ============================================================
// Translate PDF - Main Hook
// Provides typed access to the translate PDF store
// ============================================================

import { useCallback } from "react"
import { useShallow } from "zustand/react/shallow"
import { useTranslatePdfStore } from "@/store/translatePdfStore"
import type {
  TranslationLanguage,
  TranslationMode,
  TranslationOptions,
  TranslateExportSettings,
  TranslateExportFormat,
  AiProviderConfig,
  OcrSettings,
} from "@/types/translatePdf"

export function useTranslatePdf() {
  const {
    files,
    selectedFileId,
    sourceLanguage,
    targetLanguage,
    translationMode,
    translationOptions,
    ocrSettings,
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
  } = useTranslatePdfStore(useShallow((s) => ({
    files: s.files,
    selectedFileId: s.selectedFileId,
    sourceLanguage: s.sourceLanguage,
    targetLanguage: s.targetLanguage,
    translationMode: s.translationMode,
    translationOptions: s.translationOptions,
    ocrSettings: s.ocrSettings,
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

  const setSourceLanguage = useCallback(
    (lang: TranslationLanguage) => {
      actions.setSourceLanguage(lang)
    },
    [actions]
  )

  const setTargetLanguage = useCallback(
    (lang: TranslationLanguage) => {
      actions.setTargetLanguage(lang)
    },
    [actions]
  )

  const swapLanguages = useCallback(() => {
    actions.swapLanguages()
  }, [actions])

  const setTranslationMode = useCallback(
    (mode: TranslationMode) => {
      actions.setTranslationMode(mode)
    },
    [actions]
  )

  const setTranslationOptions = useCallback(
    (options: Partial<TranslationOptions>) => {
      actions.setTranslationOptions(options)
    },
    [actions]
  )

  const setOcrSettings = useCallback(
    (settings: Partial<OcrSettings>) => {
      actions.setOcrSettings(settings)
    },
    [actions]
  )

  const setExportSettings = useCallback(
    (settings: Partial<TranslateExportSettings>) => {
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

  const translate = useCallback(async () => {
    await actions.translate()
  }, [actions])

  const cancelTranslation = useCallback(() => {
    actions.cancelTranslation()
  }, [actions])

  const exportTranslation = useCallback(
    async (format: TranslateExportFormat) => {
      await actions.exportTranslation(format)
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
    sourceLanguage,
    targetLanguage,
    translationMode,
    translationOptions,
    ocrSettings,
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
    setSourceLanguage,
    setTargetLanguage,
    swapLanguages,
    setTranslationMode,
    setTranslationOptions,
    setOcrSettings,
    setExportSettings,
    setProviderConfig,
    translate,
    cancelTranslation,
    exportTranslation,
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

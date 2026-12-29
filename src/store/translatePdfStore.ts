// ============================================================
// Translate PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import {
  DEFAULT_TRANSLATE_PDF_STATE,
  type TranslatePdfStore,
  type TranslatePdfFileInfo,
  type TranslationLanguage,
  type TranslationMode,
  type TranslationOptions,
  type TranslateExportSettings,
  type AiProviderConfig,
  type OcrSettings,
  type TranslateExportFormat,
} from "@/types/translatePdf"
import {
  createPdfTranslationEngine,
  type PdfTranslationEngine,
} from "@/lib/pdfTranslationEngine"
import { generateId } from "@/utils/comparisonUtils"
import { formatAiUnknownError, isKeylessProvider } from "@/lib/aiProviderHttp"

let engine: PdfTranslationEngine | null = null
function getEngine(): PdfTranslationEngine {
  if (!engine) engine = createPdfTranslationEngine()
  return engine
}

export const useTranslatePdfStore = create<TranslatePdfStore>((set, get) => ({
  ...DEFAULT_TRANSLATE_PDF_STATE,

  actions: {
    addFile: async (file: File) => {
      const fileInfo: TranslatePdfFileInfo = {
        id: `doc_${generateId()}`,
        file,
        name: file.name,
        size: file.size,
        status: "loading",
        error: null,
        pageCount: 0,
        detectedLanguage: null,
        extractedPages: [],
        metadata: null,
      }

      set((state) => ({
        files: [...state.files, fileInfo],
        selectedFileId: fileInfo.id,
        error: null,
      }))

      try {
        const eng = getEngine()
        const loaded = await eng.loadPdf(
          file,
          (progress, message) => {
            set((state) => ({
              files: state.files.map((f) =>
                f.id === fileInfo.id
                  ? { ...f, status: "extracting" as const }
                  : f
              ),
              progress: {
                status: "extracting",
                progress,
                message,
                currentStep: "extracting",
              },
            }))
          }
        )

        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileInfo.id
              ? {
                  ...f,
                  status: "loaded" as const,
                  pageCount: loaded.pageCount,
                  extractedPages: loaded.extractedPages,
                  metadata: loaded.metadata,
                }
              : f
          ),
          progress: {
            status: "idle",
            progress: 0,
            message: "",
            currentStep: "",
          },
        }))
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load PDF"
        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileInfo.id
              ? { ...f, status: "error" as const, error: message }
              : f
          ),
          error: message,
        }))
      }
    },

    removeFile: (id: string) => {
      set((state) => ({
        files: state.files.filter((f) => f.id !== id),
        selectedFileId: state.selectedFileId === id ? null : state.selectedFileId,
        currentResult: null,
      }))
    },

    selectFile: (id: string) => {
      set({ selectedFileId: id, currentResult: null })
    },

    clearFiles: () => {
      set({
        files: [],
        selectedFileId: null,
        currentResult: null,
        error: null,
      })
    },

    setSourceLanguage: (lang: TranslationLanguage) => {
      set({ sourceLanguage: lang })
    },

    setTargetLanguage: (lang: TranslationLanguage) => {
      set({ targetLanguage: lang })
    },

    swapLanguages: () => {
      const { sourceLanguage, targetLanguage } = get()
      if (sourceLanguage === "auto") return
      set({ sourceLanguage: targetLanguage, targetLanguage: sourceLanguage })
    },

    setTranslationMode: (mode: TranslationMode) => {
      set({ translationMode: mode })
    },

    setTranslationOptions: (options: Partial<TranslationOptions>) => {
      set((state) => ({
        translationOptions: { ...state.translationOptions, ...options },
      }))
    },

    setOcrSettings: (settings: Partial<OcrSettings>) => {
      set((state) => ({
        ocrSettings: { ...state.ocrSettings, ...settings },
      }))
    },

    setExportSettings: (settings: Partial<TranslateExportSettings>) => {
      set((state) => ({
        exportSettings: { ...state.exportSettings, ...settings },
      }))
    },

    setProviderConfig: (config: Partial<AiProviderConfig>) => {
      set((state) => ({
        providerConfig: { ...state.providerConfig, ...config },
      }))
    },

    translate: async () => {
      if (get().isProcessing) return
      const {
        files,
        selectedFileId,
        sourceLanguage,
        targetLanguage,
        translationMode,
        translationOptions,
        providerConfig,
      } = get()

      const selectedFile = files.find((f) => f.id === selectedFileId)
      if (!selectedFile || selectedFile.extractedPages.length === 0) {
        set({ error: "Please upload and load a PDF first" })
        return
      }

      if (!providerConfig.apiKey && !isKeylessProvider(providerConfig.provider)) {
        set({ error: "Please configure your AI provider API key in Settings" })
        return
      }

      set({
        isProcessing: true,
        error: null,
        currentResult: null,
        progress: {
          status: "detecting",
          progress: 0,
          message: "Detecting language...",
          currentStep: "detecting",
        },
      })

      try {
        const eng = getEngine()

        let detectedLang = sourceLanguage
        if (sourceLanguage === "auto") {
          set({
            progress: {
              status: "detecting",
              progress: 5,
              message: "Detecting source language...",
              currentStep: "detecting",
            },
          })
          detectedLang = await eng.detectLanguage(
            selectedFile.extractedPages.map((p) => ({ text: p.originalText }))
          )
        }

        set({
          progress: {
            status: "chunking",
            progress: 15,
            message: "Preparing text for translation...",
            currentStep: "chunking",
          },
        })

        const allBlocks = selectedFile.extractedPages.flatMap((p) => p.blocks)

        const result = await eng.chunkAndTranslate(
          allBlocks,
          providerConfig,
          detectedLang,
          targetLanguage,
          translationMode,
          translationOptions,
          (progress, message) => {
            set({
              progress: {
                status: "translating",
                progress: 15 + progress * 0.75,
                message,
                currentStep: "translating",
              },
            })
          }
        )

        set({
          currentResult: result,
          isProcessing: false,
          progress: {
            status: "completed",
            progress: 100,
            message: "Translation complete",
            currentStep: "completed",
          },
        })

        get().actions.loadHistory()
      } catch (err) {
        const message = formatAiUnknownError(err, "Translation failed. Please try again.")
        set({
          isProcessing: false,
          error: message,
          progress: {
            status: "error",
            progress: 0,
            message,
            currentStep: "error",
          },
        })
      }
    },

    cancelTranslation: () => {
      const eng = getEngine()
      eng.cancel()
      set({
        isProcessing: false,
        progress: {
          status: "idle",
          progress: 0,
          message: "",
          currentStep: "",
        },
      })
    },

    exportTranslation: async (format: TranslateExportFormat) => {
      const { currentResult, exportSettings, files, selectedFileId } = get()
      if (!currentResult) return

      try {
        const eng = getEngine()
        const selectedFile = files.find((f) => f.id === selectedFileId)

        const blob = await eng.exportTranslation(
          currentResult,
          selectedFile?.metadata || null,
          exportSettings,
          format
        )

        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        const ext = format === "markdown" ? "md" : format
        a.download = exportSettings.customFileName || `translation.${ext}`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      } catch (err) {
        set({ error: err instanceof Error ? err.message : "Export failed" })
      }
    },

    copyToClipboard: async () => {
      const { currentResult } = get()
      if (!currentResult) return

      try {
        const eng = getEngine()
        const text = currentResult.pages.map((p) => p.translatedText).join("\n\n")
        await eng.copyToClipboard(text)
      } catch {
        set({ error: "Failed to copy to clipboard" })
      }
    },

    clearResult: () => {
      set({ currentResult: null })
    },

    loadHistory: () => {
      const eng = getEngine()
      const history = eng.getHistory()
      set({ history })
    },

    clearHistory: () => {
      const eng = getEngine()
      eng.clearHistory()
      set({ history: [] })
    },

    setShowSettings: (show: boolean) => {
      set({ showSettings: show })
    },

    setShowExport: (show: boolean) => {
      set({ showExport: show })
    },

    retryExtraction: async (fileId: string) => {
      const { files } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file) return

      set((state) => ({
        files: state.files.map((f) =>
          f.id === fileId ? { ...f, status: "loading" as const, error: null } : f
        ),
      }))

      try {
        const eng = getEngine()
        const loaded = await eng.loadPdf(file.file)

        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  status: "loaded" as const,
                  pageCount: loaded.pageCount,
                  extractedPages: loaded.extractedPages,
                  metadata: loaded.metadata,
                }
              : f
          ),
        }))
      } catch (err) {
        const message = err instanceof Error ? err.message : "Extraction failed"
        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId ? { ...f, status: "error" as const, error: message } : f
          ),
        }))
      }
    },

    reset: () => {
      if (engine) {
        engine.dispose()
        engine = null
      }
      set({ ...DEFAULT_TRANSLATE_PDF_STATE })
    },
  },
}))

// ============================================================
// AI Summarizer - Zustand Store
// ============================================================

import { create } from "zustand"
import {
  DEFAULT_AI_SUMMARIZER_STATE,
  type AiSummarizerStore,
  type DocumentFileInfo,
  type SummaryType,
  type SummaryLength,
  type SummaryLanguage,
  type SummaryOptions,
  type ExportSettings,
  type AiProviderConfig,
  type ExportFormat,
} from "@/types/aiSummarizer"
import {
  createPdfAIEngine,
  type PdfAIEngine,
} from "@/lib/pdfAIEngine"
import { generateId } from "@/utils/comparisonUtils"
import { formatAiUnknownError, isKeylessProvider } from "@/lib/aiProviderHttp"

let engine: PdfAIEngine | null = null
function getEngine(): PdfAIEngine {
  if (!engine) engine = createPdfAIEngine()
  return engine
}

export const useAiSummarizerStore = create<AiSummarizerStore>((set, get) => ({
  ...DEFAULT_AI_SUMMARIZER_STATE,

  actions: {
    addFile: async (file: File) => {
      const fileInfo: DocumentFileInfo = {
        id: `doc_${generateId()}`,
        file,
        name: file.name,
        size: file.size,
        status: "loading",
        error: null,
        pageCount: 0,
        extractedPages: [],
        bookmarks: [],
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
                  status: "ready" as const,
                  pageCount: loaded.pageCount,
                  extractedPages: loaded.extractedPages,
                  bookmarks: loaded.bookmarks,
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

    setSummaryType: (type: SummaryType) => {
      set({ summaryType: type })
    },

    setSummaryLength: (length: SummaryLength) => {
      set({ summaryLength: length })
    },

    setSummaryLanguage: (lang: SummaryLanguage) => {
      set({ summaryLanguage: lang })
    },

    setSummaryOptions: (options: Partial<SummaryOptions>) => {
      set((state) => ({
        summaryOptions: { ...state.summaryOptions, ...options },
      }))
    },

    setExportSettings: (settings: Partial<ExportSettings>) => {
      set((state) => ({
        exportSettings: { ...state.exportSettings, ...settings },
      }))
    },

    setProviderConfig: (config: Partial<AiProviderConfig>) => {
      set((state) => ({
        providerConfig: { ...state.providerConfig, ...config },
      }))
    },

    generateSummary: async () => {
      if (get().isProcessing) return
      const {
        files,
        selectedFileId,
        summaryType,
        summaryLength,
        summaryLanguage,
        summaryOptions,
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
          status: "chunking",
          progress: 0,
          message: "Chunking document...",
          currentStep: "chunking",
        },
      })

      try {
        const eng = getEngine()

        const chunks = eng.chunkDocument(selectedFile.extractedPages)

        set({
          progress: {
            status: "analyzing",
            progress: 5,
            message: `Processing ${chunks.length} chunks...`,
            currentStep: "analyzing",
          },
        })

        const result = await eng.generateSummary(
          chunks,
          providerConfig,
          summaryType,
          summaryLength,
          summaryLanguage,
          summaryOptions,
          {
            title: selectedFile.metadata?.title,
            author: selectedFile.metadata?.author,
          },
          (progress, message) => {
            set({
              progress: {
                status: "generating",
                progress,
                message,
                currentStep: "generating",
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
            message: "Summary complete",
            currentStep: "completed",
          },
        })
        get().actions.loadHistory()
      } catch (err) {
        const message = formatAiUnknownError(err, "Summary generation failed. Please try again.")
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

    cancelGeneration: () => {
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

    exportSummary: async (format: ExportFormat) => {
      const { currentResult, exportSettings, files, selectedFileId } = get()
      if (!currentResult) return

      try {
        const eng = getEngine()
        const selectedFile = files.find((f) => f.id === selectedFileId)

        const blob = await eng.exportSummary(
          currentResult,
          format,
          exportSettings,
          selectedFile?.metadata
            ? {
                title: selectedFile.metadata.title,
                author: selectedFile.metadata.author,
                pageCount: selectedFile.metadata.pageCount,
                fileSize: selectedFile.metadata.fileSize,
              }
            : undefined
        )

        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        const ext = format === "markdown" ? "md" : format
        a.download = exportSettings.customFileName || `summary.${ext}`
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
        await eng.copyToClipboard(currentResult.content)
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
                  status: "ready" as const,
                  pageCount: loaded.pageCount,
                  extractedPages: loaded.extractedPages,
                  bookmarks: loaded.bookmarks,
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
      set({ ...DEFAULT_AI_SUMMARIZER_STATE })
    },
  },
}))

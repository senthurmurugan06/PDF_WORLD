// ============================================================
// Compare PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import {
  DEFAULT_COMPARE_PDF_STATE,
  type ComparePdfStore,
  type ComparePdfFileInfo,
  type ComparePdfJob,
  type DifferenceCategory,
  type ComparisonMode,
  type ComparisonSettings,
  type CompareExportSettings,
} from "@/types/comparePdf"
import {
  createPdfComparisonEngine,
  type PdfComparisonEngine,
} from "@/lib/pdfComparisonEngine"
import { validatePdfFile } from "@/utils/validation"
import { extractDocumentInfo, getPageCount } from "@/utils/pdfUtils"
import { generateId, filterDifferences, sortDifferencesByPage } from "@/utils/comparisonUtils"

let engine: PdfComparisonEngine | null = null
function getEngine(): PdfComparisonEngine {
  if (!engine) engine = createPdfComparisonEngine()
  return engine
}

export const useComparePdfStore = create<ComparePdfStore>((set, get) => ({
  ...DEFAULT_COMPARE_PDF_STATE,

  actions: {
    setOriginalFile: async (file: File) => {
      const validation = validatePdfFile(file)
      if (!validation.isValid) {
        set({ error: validation.error })
        return
      }

      const fileInfo: ComparePdfFileInfo = {
        id: `orig_${generateId()}`,
        file,
        name: file.name,
        size: file.size,
        status: "loading",
        error: null,
        documentInfo: null,
        pageImages: [],
      }

      set({ originalFile: fileInfo, error: null })

      try {
        const [docInfo, pageCount] = await Promise.all([
          extractDocumentInfo(file),
          getPageCount(file),
        ])

        set((state) => ({
          originalFile: state.originalFile
            ? {
                ...state.originalFile,
                status: "loaded" as const,
                documentInfo: { ...docInfo, pageCount },
              }
            : null,
        }))
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load PDF"
        set((state) => ({
          originalFile: state.originalFile
            ? { ...state.originalFile, status: "error" as const, error: message }
            : null,
          error: message,
        }))
      }
    },

    setRevisedFile: async (file: File) => {
      const validation = validatePdfFile(file)
      if (!validation.isValid) {
        set({ error: validation.error })
        return
      }

      const fileInfo: ComparePdfFileInfo = {
        id: `rev_${generateId()}`,
        file,
        name: file.name,
        size: file.size,
        status: "loading",
        error: null,
        documentInfo: null,
        pageImages: [],
      }

      set({ revisedFile: fileInfo, error: null })

      try {
        const [docInfo, pageCount] = await Promise.all([
          extractDocumentInfo(file),
          getPageCount(file),
        ])

        set((state) => ({
          revisedFile: state.revisedFile
            ? {
                ...state.revisedFile,
                status: "loaded" as const,
                documentInfo: { ...docInfo, pageCount },
              }
            : null,
        }))
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load PDF"
        set((state) => ({
          revisedFile: state.revisedFile
            ? { ...state.revisedFile, status: "error" as const, error: message }
            : null,
          error: message,
        }))
      }
    },

    removeOriginalFile: () => {
      set({ originalFile: null, comparisonResult: null })
    },

    removeRevisedFile: () => {
      set({ revisedFile: null, comparisonResult: null })
    },

    clearFiles: () => {
      set({
        originalFile: null,
        revisedFile: null,
        comparisonResult: null,
        jobs: [],
        error: null,
      })
    },

    swapDocuments: () => {
      const { originalFile, revisedFile } = get()
      set({ originalFile: revisedFile, revisedFile: originalFile, comparisonResult: null })
    },

    runComparison: async () => {
      if (get().isProcessing) return
      const { originalFile, revisedFile, settings } = get()
      if (!originalFile || !revisedFile) {
        set({ error: "Both files must be loaded" })
        return
      }

      const jobId = generateId()
      const job: ComparePdfJob = {
        id: jobId,
        originalFileId: originalFile.id,
        revisedFileId: revisedFile.id,
        status: "comparing",
        progress: 0,
        message: "Starting comparison...",
        error: null,
        result: null,
      }

      set((state) => ({
        jobs: [...state.jobs, job],
        isProcessing: true,
        currentMessage: "Comparing documents...",
        totalProgress: 0,
        error: null,
      }))

      try {
        const eng = getEngine()
        const result = await eng.compare(
          originalFile.file,
          revisedFile.file,
          settings,
          (progress, message) => {
            set((state) => ({
              totalProgress: progress,
              currentMessage: message,
              jobs: state.jobs.map((j) =>
                j.id === jobId ? { ...j, progress, message } : j
              ),
            }))
          }
        )

        const sortedDiffs = sortDifferencesByPage(result.differences)

        set((state) => ({
          comparisonResult: { ...result, differences: sortedDiffs },
          jobs: state.jobs.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  status: "completed" as const,
                  progress: 100,
                  message: "Comparison complete",
                  result,
                }
              : j
          ),
          currentDifferenceIndex: 0,
          isProcessing: false,
          currentMessage: "Comparison complete",
          totalProgress: 100,
        }))
      } catch (err) {
        const message = err instanceof Error ? err.message : "Comparison failed"
        set((state) => ({
          jobs: state.jobs.map((j) =>
            j.id === jobId
              ? { ...j, status: "failed" as const, error: message }
              : j
          ),
          isProcessing: false,
          error: message,
          currentMessage: "",
        }))
      }
    },

    cancelComparison: () => {
      getEngine().cancel()
      set((state) => ({
        isProcessing: false,
        currentMessage: "",
        jobs: state.jobs.map((j) =>
          j.status === "comparing"
            ? { ...j, status: "cancelled" as const, message: "Cancelled" }
            : j
        ),
      }))
    },

    retryComparison: async () => {
      await get().actions.runComparison()
    },

    downloadReport: async () => {
      const { comparisonResult, exportSettings } = get()
      if (!comparisonResult) return

      try {
        const eng = getEngine()
        const blob = await eng.generateReport(
          comparisonResult,
          exportSettings.format,
          exportSettings
        )
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = exportSettings.customFileName || `comparison-report.${exportSettings.format === "pdf" ? "pdf" : exportSettings.format === "markdown" ? "md" : exportSettings.format}`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      } catch (err) {
        set({ error: err instanceof Error ? err.message : "Export failed" })
      }
    },

    downloadComparisonPdf: async () => {
      const { comparisonResult } = get()
      if (!comparisonResult) return

      try {
        const eng = getEngine()
        const blob = await eng.exportComparison(comparisonResult, {
          format: "pdf",
          includeScreenshots: false,
          includeSummary: true,
          includeDetails: true,
          includeOriginal: true,
          includeRevised: true,
          pageSize: "letter",
          orientation: "portrait",
          customFileName: "",
        })
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "comparison-package.zip"
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      } catch (err) {
        set({ error: err instanceof Error ? err.message : "Export failed" })
      }
    },

    setComparisonMode: (mode: ComparisonMode) => {
      set({ comparisonMode: mode })
    },

    setActiveFilters: (filters: readonly DifferenceCategory[]) => {
      set({ activeFilters: filters })
    },

    toggleFilter: (filter: DifferenceCategory) => {
      set((state) => {
        const active = state.activeFilters.includes(filter)
          ? state.activeFilters.filter((f) => f !== filter)
          : [...state.activeFilters, filter]
        return { activeFilters: active }
      })
    },

    setSettings: (settings: Partial<ComparisonSettings>) => {
      set((state) => ({
        settings: { ...state.settings, ...settings },
      }))
    },

    setExportSettings: (settings: Partial<CompareExportSettings>) => {
      set((state) => ({
        exportSettings: { ...state.exportSettings, ...settings },
      }))
    },

    setCurrentDifferenceIndex: (index: number) => {
      const { comparisonResult, activeFilters } = get()
      if (!comparisonResult) return
      const filtered = filterDifferences(comparisonResult.differences, activeFilters)
      const clamped = Math.max(0, Math.min(index, filtered.length - 1))
      set({ currentDifferenceIndex: clamped })
    },

    nextDifference: () => {
      const { comparisonResult, activeFilters, currentDifferenceIndex } = get()
      if (!comparisonResult) return
      const filtered = filterDifferences(comparisonResult.differences, activeFilters)
      if (currentDifferenceIndex < filtered.length - 1) {
        set({ currentDifferenceIndex: currentDifferenceIndex + 1 })
      }
    },

    previousDifference: () => {
      const { currentDifferenceIndex } = get()
      if (currentDifferenceIndex > 0) {
        set({ currentDifferenceIndex: currentDifferenceIndex - 1 })
      }
    },

    jumpToDifference: (id: string) => {
      const { comparisonResult, activeFilters } = get()
      if (!comparisonResult) return
      const filtered = filterDifferences(comparisonResult.differences, activeFilters)
      const idx = filtered.findIndex((d) => d.id === id)
      if (idx >= 0) {
        set({ currentDifferenceIndex: idx })
      }
    },

    toggleShowOriginal: () => {
      set((state) => ({ showOriginal: !state.showOriginal }))
    },

    toggleShowRevised: () => {
      set((state) => ({ showRevised: !state.showRevised }))
    },

    toggleShowOverlay: () => {
      set((state) => ({ showOverlay: !state.showOverlay }))
    },

    toggleShowDifferences: () => {
      set((state) => ({ showDifferences: !state.showDifferences }))
    },

    reset: () => {
      if (engine) {
        engine.dispose()
        engine = null
      }
      set({ ...DEFAULT_COMPARE_PDF_STATE })
    },
  },
}))

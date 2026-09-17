// ============================================================
// PDF to Word - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  ConversionSettings,
  ConversionJob,
  PdfFileInfo,
  PdfPageInfo,
  DocumentAnalysis,
  BatchProgress,
} from "@/types/pdfToWord"
import { DEFAULT_CONVERSION_SETTINGS } from "@/types/pdfToWord"
import {
  createPdfWordConversionEngine,
  type PdfWordConversionEngine,
} from "@/lib/pdfWordConversionEngine"
import { PdfJsDocumentAnalyzer } from "@/lib/documentAnalyzer"
import { validatePdfFile } from "@/lib/fileValidation"

// --- Internal Engine State ---
let engine: PdfWordConversionEngine | null = null

function getEngine(): PdfWordConversionEngine {
  if (!engine) engine = createPdfWordConversionEngine()
  return engine
}

// --- Store State ---
interface PdfToWordState {
  files: PdfFileInfo[]
  selectedFileIds: readonly string[]
  settings: ConversionSettings
  jobs: ConversionJob[]
  isConverting: boolean
  isAnalyzing: boolean
  totalProgress: number
  currentMessage: string
  showSettings: boolean
  previewFileId: string | null
  previewPageIndex: number
  viewMode: "grid" | "list"
  error: string | null
  batchProgress: BatchProgress | null
  analysisResults: Record<string, readonly DocumentAnalysis[]>
}

interface PdfToWordActions {
  // File management
  addFile: (file: File, password?: string) => Promise<void>
  removeFile: (id: string) => void
  clearFiles: () => void
  setSelectedFileIds: (ids: readonly string[]) => void
  toggleFileSelect: (id: string) => void
  selectAll: () => void
  deselectAll: () => void
  moveFile: (fromIndex: number, toIndex: number) => void
  renameFile: (id: string, newName: string) => void
  duplicateFile: (id: string) => void
  setFilePassword: (id: string, password: string) => void

  // Page selection
  togglePageSelection: (fileId: string, pageIndex: number) => void
  selectAllPages: (fileId: string) => void
  deselectAllPages: (fileId: string) => void
  setPageSelectionMode: (fileId: string, mode: string) => void

  // Settings
  updateSettings: (patch: Partial<ConversionSettings>) => void
  resetSettings: () => void
  toggleSettings: () => void

  // Preview
  openPreview: (fileId: string, pageIndex?: number) => void
  closePreview: () => void
  setPreviewPage: (index: number) => void
  setViewMode: (mode: "grid" | "list") => void

  // Analysis
  analyzeFile: (fileId: string) => Promise<void>

  // Conversion
  startConversion: () => Promise<void>
  cancelConversion: () => void
  downloadResult: (jobId: string) => void
  retryJob: (jobId: string) => void

  // Jobs
  clearCompletedJobs: () => void

  // Error
  clearError: () => void

  // Reset
  reset: () => void
}

type PdfToWordStore = PdfToWordState & { actions: PdfToWordActions }

function generateId(): string {
  return `pw_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export const usePdfToWordStore = create<PdfToWordStore>((set, get) => ({
  files: [],
  selectedFileIds: [],
  settings: { ...DEFAULT_CONVERSION_SETTINGS },
  jobs: [],
  isConverting: false,
  isAnalyzing: false,
  totalProgress: 0,
  currentMessage: "",
  showSettings: false,
  previewFileId: null,
  previewPageIndex: 0,
  viewMode: "grid",
  error: null,
  batchProgress: null,
  analysisResults: {},

  actions: {
    addFile: async (file: File, password?: string) => {
      const validation = validatePdfFile(file)
      if (!validation.valid) {
        set({ error: validation.error || "Invalid file" })
        return
      }

      const id = generateId()
      const newFile: PdfFileInfo = {
        id,
        file,
        name: file.name,
        size: file.size,
        pageCount: 0,
        pages: [],
        selectedPages: [],
        status: "loading",
        analysis: [],
        uploadedAt: Date.now(),
        error: null,
        password: password || null,
      }
      set((s) => ({ files: [...s.files, newFile] }))

      try {
        const engineInstance = getEngine()
        const data = await engineInstance.loadPdf(file, password || undefined)

        // Generate thumbnails using a single analyzer instance
        const pages: PdfPageInfo[] = []
        let analyzer: PdfJsDocumentAnalyzer | null = null
        try {
          analyzer = new PdfJsDocumentAnalyzer()
          await analyzer.loadPdf(file, password || undefined)

          for (let i = 0; i < data.pageCount; i++) {
            let thumbnail: string | null = null
            if (i < 10) {
              try {
                thumbnail = await analyzer.renderThumbnail(i, 160, 220)
              } catch {
                thumbnail = null
              }
            }
            pages.push({
              index: i,
              width: data.pageWidths[i] || 0,
              height: data.pageHeights[i] || 0,
              thumbnail,
            })
          }
        } catch {
          // If thumbnail generation fails, still create pages without thumbnails
          for (let i = 0; i < data.pageCount; i++) {
            pages.push({
              index: i,
              width: data.pageWidths[i] || 0,
              height: data.pageHeights[i] || 0,
              thumbnail: null,
            })
          }
        } finally {
          try { analyzer?.dispose() } catch { /* ignore */ }
        }

        const allPageIndices = Array.from({ length: data.pageCount }, (_, i) => i)

        set((s) => ({
          files: s.files.map((f) =>
            f.id === id
              ? {
                  ...f,
                  status: "loaded" as const,
                  pageCount: data.pageCount,
                  pages,
                  selectedPages: allPageIndices,
                }
              : f
          ),
        }))
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load PDF"
        const isPasswordRequired = msg.toLowerCase().includes("password")
        set((s) => ({
          files: s.files.map((f) =>
            f.id === id
              ? {
                  ...f,
                  status: isPasswordRequired ? ("pending" as const) : ("error" as const),
                  error: isPasswordRequired ? "Password required" : msg,
                }
              : f
          ),
        }))
      }
    },

    removeFile: (id: string) => {
      set((s) => ({
        files: s.files.filter((f) => f.id !== id),
        selectedFileIds: s.selectedFileIds.filter((sid) => sid !== id),
        analysisResults: Object.fromEntries(
          Object.entries(s.analysisResults).filter(([key]) => key !== id)
        ),
      }))
    },

    clearFiles: () => {
      set({ files: [], selectedFileIds: [], jobs: [], analysisResults: {}, batchProgress: null })
    },

    setSelectedFileIds: (ids: readonly string[]) => {
      set({ selectedFileIds: [...ids] })
    },

    toggleFileSelect: (id: string) => {
      set((s) => ({
        selectedFileIds: s.selectedFileIds.includes(id)
          ? s.selectedFileIds.filter((sid) => sid !== id)
          : [...s.selectedFileIds, id],
      }))
    },

    selectAll: () => {
      set((s) => ({
        selectedFileIds: s.files.filter((f) => f.status === "loaded").map((f) => f.id),
      }))
    },

    deselectAll: () => {
      set({ selectedFileIds: [] })
    },

    moveFile: (fromIndex: number, toIndex: number) => {
      set((s) => {
        const arr = [...s.files]
        if (fromIndex < 0 || fromIndex >= arr.length || toIndex < 0 || toIndex >= arr.length || fromIndex === toIndex) return s
        const [item] = arr.splice(fromIndex, 1)
        arr.splice(toIndex, 0, item)
        return { files: arr }
      })
    },

    renameFile: (id: string, newName: string) => {
      set((s) => ({
        files: s.files.map((f) => (f.id === id ? { ...f, name: newName } : f)),
      }))
    },

    duplicateFile: (id: string) => {
      set((s) => {
        const original = s.files.find((f) => f.id === id)
        if (!original) return s
        const newId = generateId()
        const duplicate: PdfFileInfo = {
          ...original,
          id: newId,
          name: `${original.name.replace(/\.pdf$/i, "")} (copy).pdf`,
          uploadedAt: Date.now(),
          status: "loaded",
        }
        return { files: [...s.files, duplicate] }
      })
    },

    setFilePassword: (id: string, password: string) => {
      set((s) => ({
        files: s.files.map((f) =>
          f.id === id ? { ...f, password, status: "loading" as const, error: null } : f
        ),
      }))
      // Re-attempt loading with password
      const file = get().files.find((f) => f.id === id)
      if (file) {
        get().actions.addFile(file.file, password)
      }
    },

    togglePageSelection: (fileId: string, pageIndex: number) => {
      set((s) => ({
        files: s.files.map((f) =>
          f.id === fileId
            ? {
                ...f,
                selectedPages: f.selectedPages.includes(pageIndex)
                  ? f.selectedPages.filter((p) => p !== pageIndex)
                  : [...f.selectedPages, pageIndex].sort((a, b) => a - b),
              }
            : f
        ),
      }))
    },

    selectAllPages: (fileId: string) => {
      set((s) => ({
        files: s.files.map((f) =>
          f.id === fileId
            ? { ...f, selectedPages: Array.from({ length: f.pageCount }, (_, i) => i) }
            : f
        ),
      }))
    },

    deselectAllPages: (fileId: string) => {
      set((s) => ({
        files: s.files.map((f) =>
          f.id === fileId ? { ...f, selectedPages: [] } : f
        ),
      }))
    },

    setPageSelectionMode: (fileId: string, mode: string) => {
      set((s) => {
        const file = s.files.find((f) => f.id === fileId)
        if (!file) return s
        const selectedPages = getSelectedPagesFromMode(mode, "", file.pageCount)
        return {
          files: s.files.map((f) =>
            f.id === fileId ? { ...f, selectedPages: selectedPages } : f
          ),
        }
      })
    },

    updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    resetSettings: () => set({ settings: { ...DEFAULT_CONVERSION_SETTINGS } }),
    toggleSettings: () => set((s) => ({ showSettings: !s.showSettings })),

    openPreview: (fileId: string, pageIndex: number = 0) => {
      set({ previewFileId: fileId, previewPageIndex: pageIndex })
    },

    closePreview: () => {
      set({ previewFileId: null, previewPageIndex: 0 })
    },

    setPreviewPage: (index: number) => {
      set({ previewPageIndex: index })
    },

    setViewMode: (mode: "grid" | "list") => {
      set({ viewMode: mode })
    },

    analyzeFile: async (fileId: string) => {
      const file = get().files.find((f) => f.id === fileId)
      if (!file || file.status !== "loaded") return

      set((s) => ({
        isAnalyzing: true,
        files: s.files.map((f) =>
          f.id === fileId ? { ...f, status: "analyzing" as const } : f
        ),
      }))

      try {
        const engineInstance = getEngine()
        const analysis = await engineInstance.analyzeDocument(
          file.file,
          file.selectedPages,
          file.password || undefined
        )

        set((s) => ({
          isAnalyzing: false,
          files: s.files.map((f) =>
            f.id === fileId
              ? { ...f, status: "analyzed" as const, analysis }
              : f
          ),
          analysisResults: { ...s.analysisResults, [fileId]: analysis },
        }))
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Analysis failed"
        set((s) => ({
          isAnalyzing: false,
          files: s.files.map((f) =>
            f.id === fileId
              ? { ...f, status: "loaded" as const, error: msg }
              : f
          ),
        }))
      }
    },

    startConversion: async () => {
      const state = get()
      if (state.isConverting) return

      if (state.files.length === 0) {
        set({ error: "No files added. Please upload PDF files first." })
        return
      }

      const stillLoading = state.files.filter((f) => f.status === "loading")
      if (stillLoading.length > 0) {
        set({ error: "Some files are still loading. Please wait..." })
        return
      }

      const errorFiles = state.files.filter((f) => f.status === "error")
      if (errorFiles.length > 0) {
        set({ error: "Some files have errors. Please remove or fix them." })
        return
      }

      const filesToConvert = state.files.filter(
        (f) => f.status === "loaded" || f.status === "analyzed" || f.status === "analyzing"
      )
      if (filesToConvert.length === 0) {
        set({ error: "No pages selected for conversion." })
        return
      }

      set({
        isConverting: true,
        totalProgress: 0,
        currentMessage: "Preparing...",
        error: null,
      })

      const allJobs: ConversionJob[] = []
      const totalFiles = filesToConvert.length

      // Create jobs for all files
      for (const file of filesToConvert) {
        const job: ConversionJob = {
          id: generateId(),
          fileId: file.id,
          fileName: file.name,
          status: "queued",
          progress: 0,
          message: "Waiting...",
          result: null,
          error: null,
          startedAt: null,
          completedAt: null,
        }
        allJobs.push(job)
      }

      set((s) => ({ jobs: [...s.jobs, ...allJobs] }))

      let completedFiles = 0

      for (let i = 0; i < allJobs.length; i++) {
        const job = allJobs[i]
        const file = filesToConvert[i]

        if (!file) continue

        set((s) => ({
          jobs: s.jobs.map((j) =>
            j.id === job.id
              ? { ...j, status: "converting" as const, startedAt: Date.now(), message: "Converting..." }
              : j
          ),
          batchProgress: {
            totalFiles,
            completedFiles,
            currentFileIndex: i,
            currentFileName: file.name,
            overallProgress: (completedFiles / totalFiles) * 100,
            fileProgress: 0,
          },
        }))

        try {
          const engineInstance = getEngine()
          const result = await engineInstance.convertToWord(
            file.file,
            file.selectedPages,
            state.settings,
            file.name,
            file.password || undefined,
            (progress, message) => {
              const overallProgress = ((completedFiles + progress / 100) / totalFiles) * 100
              set((s) => ({
                totalProgress: overallProgress,
                currentMessage: message,
                jobs: s.jobs.map((j) =>
                  j.id === job.id ? { ...j, progress, message } : j
                ),
                batchProgress: s.batchProgress
                  ? {
                      ...s.batchProgress,
                      overallProgress,
                      fileProgress: progress,
                    }
                  : null,
              }))
            }
          )

          set((s) => ({
            jobs: s.jobs.map((j) =>
              j.id === job.id
                ? {
                    ...j,
                    status: "completed" as const,
                    progress: 100,
                    message: "Done",
                    result,
                    completedAt: Date.now(),
                  }
                : j
            ),
          }))
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Conversion failed"
          set((s) => ({
            jobs: s.jobs.map((j) =>
              j.id === job.id
                ? {
                    ...j,
                    status: "failed" as const,
                    error: msg,
                    completedAt: Date.now(),
                  }
                : j
            ),
          }))
        }

        completedFiles++
      }

      set({
        isConverting: false,
        totalProgress: 100,
        currentMessage: "All conversions complete!",
        batchProgress: null,
      })
    },

    cancelConversion: () => {
      const engineInstance = getEngine()
      engineInstance.cancel()

      set((s) => ({
        isConverting: false,
        totalProgress: 0,
        currentMessage: "Cancelled",
        batchProgress: null,
        jobs: s.jobs.map((j) =>
          j.status === "queued" || j.status === "converting"
            ? { ...j, status: "cancelled" as const, error: "Cancelled", completedAt: Date.now() }
            : j
        ),
      }))
    },

    downloadResult: (jobId: string) => {
      const job = get().jobs.find((j) => j.id === jobId)
      if (!job?.result) return

      const url = job.result.url
      const a = document.createElement("a")
      a.href = url
      a.download = job.result.filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
    },

    retryJob: (jobId: string) => {
      const job = get().jobs.find((j) => j.id === jobId)
      if (!job || job.status !== "failed") return

      set((s) => ({
        jobs: s.jobs.filter((j) => j.id !== jobId),
      }))

      // Re-add the file and start conversion
      const file = get().files.find((f) => f.id === job.fileId)
      if (file) {
        get().actions.startConversion()
      }
    },

    clearCompletedJobs: () => {
      set((s) => ({
        jobs: s.jobs.filter(
          (j) => j.status !== "completed" && j.status !== "failed" && j.status !== "cancelled"
        ),
      }))
    },

    clearError: () => set({ error: null }),

    reset: () => set({
      files: [],
      selectedFileIds: [],
      jobs: [],
      isConverting: false,
      isAnalyzing: false,
      totalProgress: 0,
      currentMessage: "",
      error: null,
      batchProgress: null,
      analysisResults: {},
      previewFileId: null,
      previewPageIndex: 0,
    }),
  },
}))

// --- Helper: get selected pages from mode ---
function getSelectedPagesFromMode(mode: string, _customRange: string, totalPages: number): number[] {
  switch (mode) {
    case "all":
      return Array.from({ length: totalPages }, (_, i) => i)
    case "first":
      return [0]
    case "last":
      return [totalPages - 1]
    case "odd":
      return Array.from({ length: totalPages }, (_, i) => i).filter((i) => (i + 1) % 2 === 1)
    case "even":
      return Array.from({ length: totalPages }, (_, i) => i).filter((i) => (i + 1) % 2 === 0)
    default:
      return Array.from({ length: totalPages }, (_, i) => i)
  }
}



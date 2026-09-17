// ============================================================
// PDF to PDF/A - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  ConversionSettings,
  ConversionJob,
  PdfFileInfo,
  PdfPageInfo,
  BatchProgress,
  ValidationReport,
  RepairAction,
} from "@/types/pdfA"
import { DEFAULT_CONVERSION_SETTINGS } from "@/types/pdfA"
import {
  ClientPdfAComplianceEngine,
} from "@/lib/pdfAComplianceEngine"
import { PdfJsDocumentAnalyzer } from "@/lib/documentAnalyzer"
import { validatePdfFile } from "@/lib/fileValidation"

let engine: ClientPdfAComplianceEngine | null = null

function getEngine(): ClientPdfAComplianceEngine {
  if (!engine) engine = new ClientPdfAComplianceEngine()
  return engine
}

interface PdfAToPdfState {
  files: PdfFileInfo[]
  selectedFileIds: readonly string[]
  settings: ConversionSettings
  jobs: ConversionJob[]
  isConverting: boolean
  isAnalyzing: boolean
  isValidating: boolean
  totalProgress: number
  currentMessage: string
  showSettings: boolean
  showMetadata: boolean
  previewFileId: string | null
  previewPageIndex: number
  viewMode: "grid" | "list"
  error: string | null
  batchProgress: BatchProgress | null
  currentValidationReport: ValidationReport | null
}

interface PdfAToPdfActions {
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
  togglePageSelection: (fileId: string, pageIndex: number) => void
  selectAllPages: (fileId: string) => void
  deselectAllPages: (fileId: string) => void
  setPageSelectionMode: (fileId: string, mode: string) => void
  updateSettings: (patch: Partial<ConversionSettings>) => void
  resetSettings: () => void
  toggleSettings: () => void
  toggleMetadata: () => void
  openPreview: (fileId: string, pageIndex?: number) => void
  closePreview: () => void
  setPreviewPage: (index: number) => void
  setViewMode: (mode: "grid" | "list") => void
  validateFile: (fileId: string) => Promise<void>
  repairFile: (fileId: string) => Promise<void>
  startConversion: () => Promise<void>
  cancelConversion: () => void
  downloadResult: (jobId: string) => void
  downloadReport: (jobId: string) => void
  retryJob: (jobId: string) => void
  clearCompletedJobs: () => void
  clearError: () => void
  reset: () => void
}

type PdfAToPdfStore = PdfAToPdfState & { actions: PdfAToPdfActions }

function generateId(): string {
  return `pdfa_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function getSelectedPagesFromMode(mode: string, _customRange: string, totalPages: number): number[] {
  switch (mode) {
    case "all": return Array.from({ length: totalPages }, (_, i) => i)
    case "odd": return Array.from({ length: totalPages }, (_, i) => i).filter((i) => (i + 1) % 2 === 1)
    case "even": return Array.from({ length: totalPages }, (_, i) => i).filter((i) => (i + 1) % 2 === 0)
    default: return Array.from({ length: totalPages }, (_, i) => i)
  }
}

export const usePdfAToPdfStore = create<PdfAToPdfStore>((set, get) => ({
  files: [],
  selectedFileIds: [],
  settings: { ...DEFAULT_CONVERSION_SETTINGS },
  jobs: [],
  isConverting: false,
  isAnalyzing: false,
  isValidating: false,
  totalProgress: 0,
  currentMessage: "",
  showSettings: false,
  showMetadata: false,
  previewFileId: null,
  previewPageIndex: 0,
  viewMode: "grid",
  error: null,
  batchProgress: null,
  currentValidationReport: null,

  actions: {
    addFile: async (file: File, password?: string) => {
      const validation = validatePdfFile(file)
      if (!validation.valid) {
        set({ error: validation.error || "Invalid file" })
        return
      }

      const id = generateId()
      const newFile: PdfFileInfo = {
        id, file, name: file.name, size: file.size, pageCount: 0,
        pages: [], selectedPages: [], status: "loading",
        validationReport: null, metadata: null, fonts: [], security: null,
        uploadedAt: Date.now(), error: null, password: password || null,
      }
      set((s) => ({ files: [...s.files, newFile] }))

      try {
        const engineInstance = getEngine()
        const data = await engineInstance.loadPdf(file, password || undefined)

        const pages: PdfPageInfo[] = []
        let analyzer: PdfJsDocumentAnalyzer | null = null
        try {
          analyzer = new PdfJsDocumentAnalyzer()
          await analyzer.loadPdf(file, password || undefined)
          for (let i = 0; i < data.pageCount; i++) {
            let thumbnail: string | null = null
            if (i < 10) {
              try { thumbnail = await analyzer.renderThumbnail(i, 160, 220) } catch { thumbnail = null }
            }
            pages.push({ index: i, width: data.pageWidths[i] || 0, height: data.pageHeights[i] || 0, thumbnail })
          }
        } catch {
          for (let i = 0; i < data.pageCount; i++) {
            pages.push({ index: i, width: data.pageWidths[i] || 0, height: data.pageHeights[i] || 0, thumbnail: null })
          }
        } finally {
          try { analyzer?.dispose() } catch { /* ignore */ }
        }

        const allPageIndices = Array.from({ length: data.pageCount }, (_, i) => i)
        set((s) => ({
          files: s.files.map((f) =>
            f.id === id ? { ...f, status: "loaded" as const, pageCount: data.pageCount, pages, selectedPages: allPageIndices } : f
          ),
        }))
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load PDF"
        const isPasswordRequired = msg.toLowerCase().includes("password")
        set((s) => ({
          files: s.files.map((f) =>
            f.id === id ? { ...f, status: isPasswordRequired ? ("pending" as const) : ("error" as const), error: isPasswordRequired ? "Password required" : msg } : f
          ),
        }))
      }
    },

    removeFile: (id) => set((s) => ({
      files: s.files.filter((f) => f.id !== id),
      selectedFileIds: s.selectedFileIds.filter((sid) => sid !== id),
    })),

    clearFiles: () => set({ files: [], selectedFileIds: [], jobs: [], batchProgress: null }),

    setSelectedFileIds: (ids) => set({ selectedFileIds: [...ids] }),

    toggleFileSelect: (id) => set((s) => ({
      selectedFileIds: s.selectedFileIds.includes(id) ? s.selectedFileIds.filter((sid) => sid !== id) : [...s.selectedFileIds, id],
    })),

    selectAll: () => set((s) => ({
      selectedFileIds: s.files.filter((f) => f.status === "loaded").map((f) => f.id),
    })),

    deselectAll: () => set({ selectedFileIds: [] }),

    moveFile: (fromIndex, toIndex) => set((s) => {
      const arr = [...s.files]
      if (fromIndex < 0 || fromIndex >= arr.length || toIndex < 0 || toIndex >= arr.length || fromIndex === toIndex) return s
      const [item] = arr.splice(fromIndex, 1)
      arr.splice(toIndex, 0, item)
      return { files: arr }
    }),

    renameFile: (id, newName) => set((s) => ({
      files: s.files.map((f) => (f.id === id ? { ...f, name: newName } : f)),
    })),

    duplicateFile: (id) => set((s) => {
      const original = s.files.find((f) => f.id === id)
      if (!original) return s
      const newId = generateId()
      return { files: [...s.files, { ...original, id: newId, name: `${original.name.replace(/\.pdf$/i, "")} (copy).pdf`, uploadedAt: Date.now() }] }
    }),

    setFilePassword: (id, password) => {
      const file = get().files.find((f) => f.id === id)
      if (!file) return
      // Remove the old file entry first, then re-add with password
      set((s) => ({
        files: s.files.filter((f) => f.id !== id),
      }))
      get().actions.addFile(file.file, password)
    },

    togglePageSelection: (fileId, pageIndex) => set((s) => ({
      files: s.files.map((f) =>
        f.id === fileId ? { ...f, selectedPages: f.selectedPages.includes(pageIndex) ? f.selectedPages.filter((p) => p !== pageIndex) : [...f.selectedPages, pageIndex].sort((a, b) => a - b) } : f
      ),
    })),

    selectAllPages: (fileId) => set((s) => ({
      files: s.files.map((f) => f.id === fileId ? { ...f, selectedPages: Array.from({ length: f.pageCount }, (_, i) => i) } : f),
    })),

    deselectAllPages: (fileId) => set((s) => ({
      files: s.files.map((f) => (f.id === fileId ? { ...f, selectedPages: [] } : f)),
    })),

    setPageSelectionMode: (fileId, mode) => set((s) => {
      const file = s.files.find((f) => f.id === fileId)
      if (!file) return s
      return { files: s.files.map((f) => f.id === fileId ? { ...f, selectedPages: getSelectedPagesFromMode(mode, "", file.pageCount) } : f) }
    }),

    updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    resetSettings: () => set({ settings: { ...DEFAULT_CONVERSION_SETTINGS } }),
    toggleSettings: () => set((s) => ({ showSettings: !s.showSettings })),
    toggleMetadata: () => set((s) => ({ showMetadata: !s.showMetadata })),

    openPreview: (fileId, pageIndex = 0) => set({ previewFileId: fileId, previewPageIndex: pageIndex }),
    closePreview: () => set({ previewFileId: null, previewPageIndex: 0 }),
    setPreviewPage: (index) => set({ previewPageIndex: index }),
    setViewMode: (mode) => set({ viewMode: mode }),

    validateFile: async (fileId) => {
      const file = get().files.find((f) => f.id === fileId)
      if (!file || file.status !== "loaded") return

      set((s) => ({
        isValidating: true,
        files: s.files.map((f) => f.id === fileId ? { ...f, status: "validating" as const } : f),
      }))

      try {
        const engineInstance = getEngine()
        const report = await engineInstance.analyzeCompliance(
          file.file,
          get().settings.standard,
          file.password || undefined
        )

        const reportWithId = { ...report, fileId }

        set((s) => ({
          isValidating: false,
          currentValidationReport: reportWithId,
          files: s.files.map((f) => f.id === fileId ? { ...f, status: "validated" as const, validationReport: reportWithId } : f),
        }))
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Validation failed"
        set((s) => ({
          isValidating: false,
          files: s.files.map((f) => f.id === fileId ? { ...f, status: "loaded" as const, error: msg } : f),
        }))
      }
    },

    repairFile: async (fileId) => {
      const file = get().files.find((f) => f.id === fileId)
      if (!file || file.status !== "validated" || !file.validationReport) return

      set((s) => ({
        files: s.files.map((f) => f.id === fileId ? { ...f, status: "converting" as const } : f),
      }))

      try {
        const engineInstance = getEngine()
        const repairActions: RepairAction[] = []

        // Simple repair: just regenerate with settings
        const result = await engineInstance.generatePdfA(
          file.file,
          get().settings,
          file.password || undefined
        )

        set((s) => ({
          files: s.files.map((f) => f.id === fileId ? { ...f, status: "converted" as const } : f),
          jobs: [...s.jobs, {
            id: generateId(),
            fileId,
            fileName: file.name,
            status: "completed" as const,
            progress: 100,
            message: "Repaired and converted",
            result,
            validationReport: file.validationReport,
            repairActions,
            error: null,
            startedAt: Date.now(),
            completedAt: Date.now(),
          }],
        }))
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Repair failed"
        set((s) => ({
          files: s.files.map((f) => f.id === fileId ? { ...f, status: "validated" as const, error: msg } : f),
        }))
      }
    },

    startConversion: async () => {
      const state = get()
      if (state.isConverting) return
      if (state.files.length === 0) { set({ error: "No files added." }); return }

      const filesToConvert = state.files.filter((f) => f.status === "loaded" || f.status === "validated")
      if (filesToConvert.length === 0) { set({ error: "No files ready for conversion." }); return }

      set({ isConverting: true, totalProgress: 0, currentMessage: "Preparing...", error: null })

      const allJobs: ConversionJob[] = []
      for (const file of filesToConvert) {
        allJobs.push({
          id: generateId(), fileId: file.id, fileName: file.name,
          status: "queued", progress: 0, message: "Waiting...",
          result: null, validationReport: null, repairActions: [],
          error: null, startedAt: null, completedAt: null,
        })
      }
      set((s) => ({ jobs: [...s.jobs, ...allJobs] }))

      let completedFiles = 0
      for (let i = 0; i < allJobs.length; i++) {
        const job = allJobs[i]
        const file = filesToConvert[i]
        if (!file) continue

        set((s) => ({
          jobs: s.jobs.map((j) => j.id === job.id ? { ...j, status: "converting" as const, startedAt: Date.now() } : j),
          batchProgress: { totalFiles: allJobs.length, completedFiles, currentFileIndex: i, currentFileName: file.name, overallProgress: (completedFiles / allJobs.length) * 100, fileProgress: 0 },
        }))

        try {
          const engineInstance = getEngine()
          const result = await engineInstance.generatePdfA(
            file.file, state.settings, file.password || undefined,
            (progress, message) => {
              const overallProgress = ((completedFiles + progress / 100) / allJobs.length) * 100
              set((s) => ({
                totalProgress: overallProgress, currentMessage: message,
                jobs: s.jobs.map((j) => j.id === job.id ? { ...j, progress, message } : j),
                batchProgress: s.batchProgress ? { ...s.batchProgress, fileProgress: progress } : null,
              }))
            }
          )
          set((s) => ({
            jobs: s.jobs.map((j) => j.id === job.id ? { ...j, status: "completed" as const, progress: 100, message: "Done", result, completedAt: Date.now() } : j),
          }))
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Conversion failed"
          set((s) => ({
            jobs: s.jobs.map((j) => j.id === job.id ? { ...j, status: "failed" as const, error: msg, completedAt: Date.now() } : j),
          }))
        }
        completedFiles++
      }

      set({ isConverting: false, totalProgress: 100, currentMessage: "All done!", batchProgress: null })
    },

    cancelConversion: () => {
      getEngine().cancel()
      set((s) => ({
        isConverting: false, totalProgress: 0, batchProgress: null,
        jobs: s.jobs.map((j) => j.status === "queued" || j.status === "converting" ? { ...j, status: "cancelled" as const, error: "Cancelled", completedAt: Date.now() } : j),
      }))
    },

    downloadResult: (jobId) => {
      const job = get().jobs.find((j) => j.id === jobId)
      if (!job?.result) return
      const a = document.createElement("a")
      a.href = job.result.url
      a.download = job.result.filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
    },

    downloadReport: (jobId) => {
      const job = get().jobs.find((j) => j.id === jobId)
      if (!job?.validationReport) return
      const { generateReportHtml } = require("@/lib/validationReport")
      const html = generateReportHtml(job.validationReport)
      const blob = new Blob([html], { type: "text/html" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${job.fileName.replace(/\.pdf$/i, "")}_validation_report.html`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    },

    retryJob: (jobId) => {
      const job = get().jobs.find((j) => j.id === jobId)
      if (!job || job.status !== "failed") return
      set((s) => ({ jobs: s.jobs.filter((j) => j.id !== jobId) }))
      get().actions.startConversion()
    },

    clearCompletedJobs: () => set((s) => ({
      jobs: s.jobs.filter((j) => j.status !== "completed" && j.status !== "failed" && j.status !== "cancelled"),
    })),

    clearError: () => set({ error: null }),

    reset: () => set({
      files: [],
      selectedFileIds: [],
      jobs: [],
      isConverting: false,
      isAnalyzing: false,
      isValidating: false,
      totalProgress: 0,
      currentMessage: "",
      error: null,
      batchProgress: null,
      currentValidationReport: null,
      previewFileId: null,
      previewPageIndex: 0,
    }),
  },
}))

// ============================================================
// PDF to PowerPoint - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  ConversionSettings,
  ConversionJob,
  PdfFileInfo,
  PdfPageInfo,
  DocumentAnalysis,
  BatchProgress,
  ConversionResult,
} from "@/types/pdfToPpt"
import { DEFAULT_CONVERSION_SETTINGS } from "@/types/pdfToPpt"
import { PdfJsDocumentAnalyzer } from "@/lib/documentAnalyzer"
import {
  convertPdfOnServer,
  checkConversionHealth,
  serverNoticeForTarget,
  ConversionApiError,
  type ConversionTargetFormat,
} from "@/lib/conversionApi"
import { validatePdfFile } from "@/lib/fileValidation"

// Conversion runs on the server (Phase 52). The old in-browser
// engine produced a CORRUPT .pptx (pptxgenjs writeFile() filename
// string wrapped in a Blob, presentationExporter.ts) with mirrored
// layout, so it is no longer used and there is no silent fallback
// to it. PdfJsDocumentAnalyzer remains only for local preview
// thumbnails / page info / analysis display.
//
// Two explicit, user-visible modes (no silent degradation):
//  - "visual"   (default): each page rendered as an image on a
//               slide. Pixel-perfect, but NOT editable and NOT
//               text-searchable.
//  - "editable": text boxes reconstructed on the server.
//               Editable, but fonts/shapes/backgrounds are
//               approximate.
export type PptConversionMode = "visual" | "editable"

let activeConversion: AbortController | null = null

interface PdfToPptState {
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
  pptMode: PptConversionMode
  serverNotice: string | null
  warnings: readonly string[]
}

interface PdfToPptActions {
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
  openPreview: (fileId: string, pageIndex?: number) => void
  closePreview: () => void
  setPreviewPage: (index: number) => void
  setViewMode: (mode: "grid" | "list") => void
  analyzeFile: (fileId: string) => Promise<void>
  startConversion: () => Promise<void>
  cancelConversion: () => void
  downloadResult: (jobId: string) => void
  retryJob: (jobId: string) => void
  clearCompletedJobs: () => void
  clearError: () => void
  setPptMode: (mode: PptConversionMode) => void
  checkServerHealth: () => Promise<void>
  reset: () => void
}

type PdfToPptStore = PdfToPptState & { actions: PdfToPptActions }

function generateId(): string {
  return `ppt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function getSelectedPagesFromMode(mode: string, _customRange: string, totalPages: number): number[] {
  switch (mode) {
    case "all": return Array.from({ length: totalPages }, (_, i) => i)
    case "first": return [0]
    case "last": return [totalPages - 1]
    case "odd": return Array.from({ length: totalPages }, (_, i) => i).filter((i) => (i + 1) % 2 === 1)
    case "even": return Array.from({ length: totalPages }, (_, i) => i).filter((i) => (i + 1) % 2 === 0)
    default: return Array.from({ length: totalPages }, (_, i) => i)
  }
}

export const usePdfToPptStore = create<PdfToPptStore>((set, get) => ({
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
  pptMode: "visual",
  serverNotice: null,
  warnings: [],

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
        pages: [], selectedPages: [], status: "loading", analysis: [],
        uploadedAt: Date.now(), error: null, password: password || null,
      }
      set((s) => ({ files: [...s.files, newFile] }))

      try {
        const analyzer = new PdfJsDocumentAnalyzer()
        let pageCount = 0
        const pages: PdfPageInfo[] = []
        try {
          await analyzer.loadPdf(file, password || undefined)
          pageCount = analyzer.getPageCount()
          for (let i = 0; i < pageCount; i++) {
            let thumbnail: string | null = null
            if (i < 10) {
              try { thumbnail = await analyzer.renderThumbnail(i, 160, 220) } catch { thumbnail = null }
            }
            const dims = analyzer.getPageDimensions(i)
            pages.push({ index: i, width: dims.width, height: dims.height, thumbnail })
          }
        } finally {
          try { analyzer.dispose() } catch { /* ignore */ }
        }
        const data = { pageCount, pages }

        const allPageIndices = Array.from({ length: data.pageCount }, (_, i) => i)
        set((s) => ({
          files: s.files.map((f) =>
            f.id === id ? { ...f, status: "loaded" as const, pageCount: data.pageCount, pages: data.pages, selectedPages: allPageIndices } : f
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
      set((s) => ({
        files: s.files.map((f) => (f.id === id ? { ...f, password, status: "loading" as const, error: null } : f)),
      }))
      const file = get().files.find((f) => f.id === id)
      if (file) get().actions.addFile(file.file, password)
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

    openPreview: (fileId, pageIndex = 0) => set({ previewFileId: fileId, previewPageIndex: pageIndex }),
    closePreview: () => set({ previewFileId: null, previewPageIndex: 0 }),
    setPreviewPage: (index) => set({ previewPageIndex: index }),
    setViewMode: (mode) => set({ viewMode: mode }),

    analyzeFile: async (fileId) => {
      const file = get().files.find((f) => f.id === fileId)
      if (!file || file.status !== "loaded") return
      set((s) => ({ isAnalyzing: true, files: s.files.map((f) => f.id === fileId ? { ...f, status: "analyzing" as const } : f) }))
      try {
        const analyzer = new PdfJsDocumentAnalyzer()
        let analysis: readonly DocumentAnalysis[]
        try {
          await analyzer.loadPdf(file.file, file.password || undefined)
          // Analyzer returns the pdfToWord DocumentAnalysis shape;
          // the ppt copy differs only in element typing. Preview-only.
          analysis = (await analyzer.analyzePages(
            file.selectedPages
          )) as unknown as readonly DocumentAnalysis[]
        } finally {
          try { analyzer.dispose() } catch { /* ignore */ }
        }
        set((s) => ({
          isAnalyzing: false,
          files: s.files.map((f) => f.id === fileId ? { ...f, status: "analyzed" as const, analysis } : f),
        }))
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Analysis failed"
        set((s) => ({ isAnalyzing: false, files: s.files.map((f) => f.id === fileId ? { ...f, status: "loaded" as const, error: msg } : f) }))
      }
    },

    startConversion: async () => {
      const state = get()
      if (state.isConverting) return
      if (state.files.length === 0) { set({ error: "No files added." }); return }

      const filesToConvert = state.files.filter((f) => f.status === "loaded" || f.status === "analyzed")
      if (filesToConvert.length === 0) { set({ error: "No files ready for conversion." }); return }

      set({ isConverting: true, totalProgress: 0, currentMessage: "Preparing...", error: null })

      const allJobs: ConversionJob[] = []
      for (const file of filesToConvert) {
        allJobs.push({
          id: generateId(), fileId: file.id, fileName: file.name,
          status: "queued", progress: 0, message: "Waiting...",
          result: null, error: null, startedAt: null, completedAt: null,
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

        const targetFormat: ConversionTargetFormat =
          state.pptMode === "editable" ? "pptx-editable" : "pptx-visual"
        const localWarnings: string[] = []
        if (file.selectedPages.length < file.pageCount) {
          localWarnings.push(
            "Page selection is not applied by server conversion yet: the full document was converted."
          )
        }
        if (state.settings.outputFormat !== "pptx") {
          localWarnings.push(
            `Output format "${state.settings.outputFormat}" is not produced by the server; a real .pptx file was created instead (no renamed files).`
          )
        }
        if (state.settings.conversionMode === "ocr") {
          localWarnings.push(
            "OCR mode is not available on the conversion server; scanned PDFs will be reported as an error instead of producing empty slides."
          )
        }
        localWarnings.push(
          state.pptMode === "visual"
            ? "Visual mode: slides are page images — pixel-perfect, but not editable or text-searchable."
            : "Editable mode: text boxes are reconstructed — fonts, shapes and backgrounds are approximate."
        )

        try {
          activeConversion = new AbortController()
          set((s) => ({
            jobs: s.jobs.map((j) => j.id === job.id ? { ...j, progress: 20, message: "Uploading to conversion server..." } : j),
            currentMessage: "Converting on server...",
          }))
          const serverResult = await convertPdfOnServer(
            file.file,
            file.name,
            targetFormat,
            { signal: activeConversion.signal }
          )
          const pageCount = serverResult.pageCount ?? file.pageCount
          const result: ConversionResult = {
            blob: serverResult.blob,
            filename: serverResult.fileName,
            format: "pptx",
            pageCount,
            slideCount: pageCount,
            elementCount: 0,
            url: URL.createObjectURL(serverResult.blob),
          }
          const jobWarnings = [...localWarnings, ...serverResult.warnings]
          set((s) => ({
            warnings: jobWarnings,
            jobs: s.jobs.map((j) => j.id === job.id ? { ...j, status: "completed" as const, progress: 100, message: "Done", result, warnings: jobWarnings, engine: serverResult.engine, qualityScore: serverResult.qualityScore, completedAt: Date.now() } : j),
          }))
        } catch (err) {
          const msg =
            err instanceof ConversionApiError
              ? err.userMessage
              : err instanceof Error
                ? err.message
                : "Conversion failed"
          const cancelled =
            err instanceof ConversionApiError && err.errorCode === "CANCELLED"
          set((s) => ({
            error: cancelled ? s.error : msg,
            jobs: s.jobs.map((j) => j.id === job.id ? { ...j, status: cancelled ? ("cancelled" as const) : ("failed" as const), error: msg, warnings: localWarnings, completedAt: Date.now() } : j),
          }))
          if (cancelled) break
        } finally {
          activeConversion = null
        }
        completedFiles++
      }

      set({ isConverting: false, totalProgress: 100, currentMessage: "All done!", batchProgress: null })
    },

    cancelConversion: () => {
      activeConversion?.abort()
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

    setPptMode: (mode) => {
      set({ pptMode: mode })
      // Refresh the engine notice for the newly chosen mode.
      void get().actions.checkServerHealth()
    },

    checkServerHealth: async () => {
      const health = await checkConversionHealth()
      const target: ConversionTargetFormat =
        get().pptMode === "editable" ? "pptx-editable" : "pptx-visual"
      set({ serverNotice: serverNoticeForTarget(health, target) })
    },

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
      serverNotice: null,
      warnings: [],
      previewFileId: null,
      previewPageIndex: 0,
    }),
  },
}))

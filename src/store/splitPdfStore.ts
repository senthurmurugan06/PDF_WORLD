// ============================================================
// Split PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  SplitSettings,
  ConversionJob,
  PdfFileInfo,
  PageInfo,
  SplitGroup,
  ConversionResult,
  BatchProgress,
} from "@/types/splitPdf"
import { DEFAULT_SPLIT_SETTINGS } from "@/types/splitPdf"
import {
  ClientPdfSplitEngine,
  type PdfSplitEngine,
} from "@/lib/pdfSplitEngine"
import { PdfJsDocumentAnalyzer } from "@/lib/documentAnalyzer"
import { validatePdfFile } from "@/lib/fileValidation"

let engine: PdfSplitEngine | null = null

function getEngine(): PdfSplitEngine {
  if (!engine) engine = new ClientPdfSplitEngine()
  return engine
}

interface SplitPdfState {
  files: PdfFileInfo[]
  selectedFileIds: readonly string[]
  settings: SplitSettings
  jobs: ConversionJob[]
  isProcessing: boolean
  totalProgress: number
  currentMessage: string
  showSettings: boolean
  previewFileId: string | null
  previewPageIndex: number
  viewMode: "grid" | "list"
  error: string | null
  batchProgress: BatchProgress | null
  splitGroups: readonly SplitGroup[]
  currentResult: ConversionResult | null
}

interface SplitPdfActions {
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
  rotatePage: (fileId: string, pageIndex: number, direction: "left" | "right") => void
  updateSettings: (patch: Partial<SplitSettings>) => void
  resetSettings: () => void
  toggleSettings: () => void
  openPreview: (fileId: string, pageIndex?: number) => void
  closePreview: () => void
  setPreviewPage: (index: number) => void
  setViewMode: (mode: "grid" | "list") => void
  addSplitGroup: (fileId: string, name: string, pageIndices: readonly number[]) => void
  removeSplitGroup: (fileId: string, groupId: string) => void
  renameSplitGroup: (fileId: string, groupId: string, name: string) => void
  movePagesToGroup: (fileId: string, pageIndices: readonly number[], groupId: string) => void
  startSplit: () => Promise<void>
  cancelSplit: () => void
  downloadResult: (jobId: string) => void
  retryJob: (jobId: string) => void
  clearCompletedJobs: () => void
  clearError: () => void
  reset: () => void
}

type SplitPdfStore = SplitPdfState & { actions: SplitPdfActions }

function generateId(): string {
  return `split_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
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

const GROUP_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16"]

export const useSplitPdfStore = create<SplitPdfStore>((set, get) => ({
  files: [],
  selectedFileIds: [],
  settings: { ...DEFAULT_SPLIT_SETTINGS },
  jobs: [],
  isProcessing: false,
  totalProgress: 0,
  currentMessage: "",
  showSettings: false,
  previewFileId: null,
  previewPageIndex: 0,
  viewMode: "grid",
  error: null,
  batchProgress: null,
  splitGroups: [],
  currentResult: null,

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
        pages: [], selectedPages: [], groups: [], bookmarks: [],
        status: "loading", uploadedAt: Date.now(), error: null, password: password || null,
      }
      set((s) => ({ files: [...s.files, newFile] }))

      try {
        const engineInstance = getEngine()
        const data = await engineInstance.loadPdf(file, password || undefined)

        const pages: PageInfo[] = data.pages.map((p) => ({
          ...p,
          thumbnail: null,
          rotation: 0,
          isSelected: false,
          groupId: null,
        }))

        // Generate thumbnails for first 20 pages
        let analyzer: PdfJsDocumentAnalyzer | null = null
        try {
          analyzer = new PdfJsDocumentAnalyzer()
          await analyzer.loadPdf(file, password || undefined)
          for (let i = 0; i < Math.min(data.pageCount, 20); i++) {
            try {
              const thumbnail = await analyzer.renderThumbnail(i, 160, 220)
              pages[i] = { ...pages[i], thumbnail }
            } catch {
              // Skip thumbnail
            }
          }
        } catch {
          // Skip thumbnails
        } finally {
          try { analyzer?.dispose() } catch { /* ignore */ }
        }

        const allPageIndices = Array.from({ length: data.pageCount }, (_, i) => i)
        set((s) => ({
          files: s.files.map((f) =>
            f.id === id ? {
              ...f, status: "loaded" as const, pageCount: data.pageCount,
              pages, selectedPages: allPageIndices, bookmarks: data.bookmarks,
            } : f
          ),
        }))
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load PDF"
        const isPasswordRequired = msg.toLowerCase().includes("password")
        set((s) => ({
          files: s.files.map((f) =>
            f.id === id ? {
              ...f, status: isPasswordRequired ? ("pending" as const) : ("error" as const),
              error: isPasswordRequired ? "Password required" : msg,
            } : f
          ),
        }))
      }
    },

    removeFile: (id) => set((s) => ({
      files: s.files.filter((f) => f.id !== id),
      selectedFileIds: s.selectedFileIds.filter((sid) => sid !== id),
    })),

    clearFiles: () => set({ files: [], selectedFileIds: [], jobs: [], batchProgress: null, currentResult: null, splitGroups: [] }),

    setSelectedFileIds: (ids) => set({ selectedFileIds: [...ids] }),

    toggleFileSelect: (id) => set((s) => ({
      selectedFileIds: s.selectedFileIds.includes(id)
        ? s.selectedFileIds.filter((sid) => sid !== id)
        : [...s.selectedFileIds, id],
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
      return {
        files: [...s.files, {
          ...original, id: newId,
          name: `${original.name.replace(/\.pdf$/i, "")} (copy).pdf`,
          uploadedAt: Date.now(),
        }],
      }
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
        f.id === fileId ? {
          ...f,
          selectedPages: f.selectedPages.includes(pageIndex)
            ? f.selectedPages.filter((p) => p !== pageIndex)
            : [...f.selectedPages, pageIndex].sort((a, b) => a - b),
        } : f
      ),
    })),

    selectAllPages: (fileId) => set((s) => ({
      files: s.files.map((f) =>
        f.id === fileId ? { ...f, selectedPages: Array.from({ length: f.pageCount }, (_, i) => i) } : f
      ),
    })),

    deselectAllPages: (fileId) => set((s) => ({
      files: s.files.map((f) => (f.id === fileId ? { ...f, selectedPages: [] } : f)),
    })),

    setPageSelectionMode: (fileId, mode) => set((s) => {
      const file = s.files.find((f) => f.id === fileId)
      if (!file) return s
      return {
        files: s.files.map((f) =>
          f.id === fileId ? { ...f, selectedPages: getSelectedPagesFromMode(mode, "", file.pageCount) } : f
        ),
      }
    }),

    rotatePage: (fileId, pageIndex, direction) => set((s) => ({
      files: s.files.map((f) =>
        f.id === fileId ? {
          ...f,
          pages: f.pages.map((p) =>
            p.index === pageIndex
              ? { ...p, rotation: direction === "right" ? (p.rotation + 90) % 360 : (p.rotation + 270) % 360 }
              : p
          ),
        } : f
      ),
    })),

    updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    resetSettings: () => set({ settings: { ...DEFAULT_SPLIT_SETTINGS } }),
    toggleSettings: () => set((s) => ({ showSettings: !s.showSettings })),

    openPreview: (fileId, pageIndex = 0) => set({ previewFileId: fileId, previewPageIndex: pageIndex }),
    closePreview: () => set({ previewFileId: null, previewPageIndex: 0 }),
    setPreviewPage: (index) => set({ previewPageIndex: index }),
    setViewMode: (mode) => set({ viewMode: mode }),

    addSplitGroup: (fileId, name, pageIndices) => set((s) => {
      const colorIndex = s.splitGroups.length % GROUP_COLORS.length
      const newGroup: SplitGroup = {
        id: generateId(),
        name,
        pageIndices,
        color: GROUP_COLORS[colorIndex],
      }
      return {
        splitGroups: [...s.splitGroups, newGroup],
        files: s.files.map((f) =>
          f.id === fileId ? {
            ...f,
            pages: f.pages.map((p) =>
              pageIndices.includes(p.index) ? { ...p, groupId: newGroup.id } : p
            ),
          } : f
        ),
      }
    }),

    removeSplitGroup: (fileId, groupId) => set((s) => ({
      splitGroups: s.splitGroups.filter((g) => g.id !== groupId),
      files: s.files.map((f) =>
        f.id === fileId ? {
          ...f,
          pages: f.pages.map((p) =>
            p.groupId === groupId ? { ...p, groupId: null } : p
          ),
        } : f
      ),
    })),

    renameSplitGroup: (_fileId, groupId, name) => set((s) => ({
      splitGroups: s.splitGroups.map((g) => (g.id === groupId ? { ...g, name } : g)),
    })),

    movePagesToGroup: (fileId, pageIndices, groupId) => set((s) => ({
      files: s.files.map((f) =>
        f.id === fileId ? {
          ...f,
          pages: f.pages.map((p) =>
            pageIndices.includes(p.index) ? { ...p, groupId } : p
          ),
        } : f
      ),
    })),

    startSplit: async () => {
      const state = get()
      if (state.isProcessing) return
      if (state.files.length === 0) { set({ error: "No files added." }); return }

      const filesToProcess = state.files.filter((f) => f.status === "loaded")
      if (filesToProcess.length === 0) { set({ error: "No files ready for processing." }); return }

      set({ isProcessing: true, totalProgress: 0, currentMessage: "Preparing...", error: null, currentResult: null })

      const allJobs: ConversionJob[] = []
      for (const file of filesToProcess) {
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
        const file = filesToProcess[i]
        if (!file) continue

        set((s) => ({
          jobs: s.jobs.map((j) => j.id === job.id ? { ...j, status: "processing" as const, startedAt: Date.now() } : j),
          batchProgress: {
            totalFiles: allJobs.length, completedFiles, currentFileIndex: i,
            currentFileName: file.name, overallProgress: (completedFiles / allJobs.length) * 100,
            fileProgress: 0,
          },
        }))

        try {
          const engineInstance = getEngine()
          const settings = state.settings

          let result: ConversionResult

          // Determine split mode
          if (settings.splitMode === "everyNPages") {
            result = await engineInstance.splitByInterval(
              file.file, settings.everyNPages, settings, file.password || undefined
            )
          } else if (settings.splitMode === "equalParts") {
            result = await engineInstance.splitIntoEqualParts(
              file.file, settings.equalParts, settings, file.password || undefined
            )
          } else if (settings.splitMode === "oddPages") {
            const oddPages = file.selectedPages.filter((p) => (p + 1) % 2 === 1)
            result = await engineInstance.extractPages(
              file.file, oddPages, settings, file.password || undefined
            )
          } else if (settings.splitMode === "evenPages") {
            const evenPages = file.selectedPages.filter((p) => (p + 1) % 2 === 0)
            result = await engineInstance.extractPages(
              file.file, evenPages, settings, file.password || undefined
            )
          } else if (settings.splitMode === "firstPage") {
            result = await engineInstance.extractPages(file.file, [0], settings, file.password || undefined)
          } else if (settings.splitMode === "lastPage") {
            result = await engineInstance.extractPages(
              file.file, [file.pageCount - 1], settings, file.password || undefined
            )
          } else if (settings.splitMode === "byGroups" && state.splitGroups.length > 0) {
            result = await engineInstance.splitByGroups(
              file.file, state.splitGroups, settings, file.password || undefined
            )
          } else if (settings.splitMode === "byRange" && settings.splitRanges.length > 0) {
            result = await engineInstance.splitByRange(
              file.file, settings.splitRanges, settings, file.password || undefined
            )
          } else {
            // Default / custom mode: extract selected pages as individual files
            result = await engineInstance.extractPages(
              file.file, file.selectedPages, settings, file.password || undefined
            )
          }

          set((s) => ({
            jobs: s.jobs.map((j) => j.id === job.id ? {
              ...j, status: "completed" as const, progress: 100,
              message: "Done", result, completedAt: Date.now(),
            } : j),
            currentResult: result,
          }))
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Processing failed"
          set((s) => ({
            jobs: s.jobs.map((j) => j.id === job.id ? {
              ...j, status: "failed" as const, error: msg, completedAt: Date.now(),
            } : j),
          }))
        }
        completedFiles++
      }

      set({ isProcessing: false, totalProgress: 100, currentMessage: "All done!", batchProgress: null })
    },

    cancelSplit: () => {
      getEngine().cancel()
      set((s) => ({
        isProcessing: false, totalProgress: 0, batchProgress: null,
        jobs: s.jobs.map((j) =>
          j.status === "queued" || j.status === "processing"
            ? { ...j, status: "cancelled" as const, error: "Cancelled", completedAt: Date.now() }
            : j
        ),
      }))
    },

    downloadResult: (jobId) => {
      const state = get()
      const job = state.jobs.find((j) => j.id === jobId)
      if (!job?.result) return

      const outputFormat = state.settings.outputFormat

      if (outputFormat === "zip" && job.result.files.length > 1) {
        // Download as ZIP
        import("jszip").then(({ default: JSZip }) => {
          const zip = new JSZip()
          for (const file of job.result!.files) {
            if (file.blob) {
              zip.file(file.name, file.blob)
            }
          }
          zip.generateAsync({ type: "blob" }).then((zipBlob: Blob) => {
            const url = URL.createObjectURL(zipBlob)
            const a = document.createElement("a")
            a.href = url
            a.download = "split_output.zip"
            document.body.appendChild(a)
            a.click()
            document.body.removeChild(a)
            URL.revokeObjectURL(url)
          })
        })
      } else {
        // Download individually
        for (const file of job.result.files) {
          if (file.blob) {
            const url = URL.createObjectURL(file.blob)
            const a = document.createElement("a")
            a.href = url
            a.download = file.name
            document.body.appendChild(a)
            a.click()
            document.body.removeChild(a)
            URL.revokeObjectURL(url)
          }
        }
      }
    },

    retryJob: (jobId) => {
      const job = get().jobs.find((j) => j.id === jobId)
      if (!job || job.status !== "failed") return
      set((s) => ({ jobs: s.jobs.filter((j) => j.id !== jobId) }))
      get().actions.startSplit()
    },

    clearCompletedJobs: () => set((s) => ({
      jobs: s.jobs.filter((j) =>
        j.status !== "completed" && j.status !== "failed" && j.status !== "cancelled"
      ),
    })),

    clearError: () => set({ error: null }),

    reset: () => set({
      files: [],
      selectedFileIds: [],
      jobs: [],
      isProcessing: false,
      totalProgress: 0,
      currentMessage: "",
      error: null,
      batchProgress: null,
      splitGroups: [],
      currentResult: null,
      previewFileId: null,
      previewPageIndex: 0,
    }),
  },
}))

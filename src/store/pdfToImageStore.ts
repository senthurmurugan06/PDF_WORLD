// ============================================================
// PDF to Image - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  ConversionSettings,
  ConversionJob,
  PdfFileInfo,
  PdfPageInfo,
  ConvertedImage,
} from "@/types/pdfToImage"
import { DEFAULT_CONVERSION_SETTINGS, getSelectedPages } from "@/types/pdfToImage"
import {
  createPdfImageEngine,
  type PdfImageConversionEngine,
} from "@/lib/pdfImageConversionEngine"

// --- Internal Engine State ---
let engine: PdfImageConversionEngine | null = null
let activeController: AbortController | null = null

function getEngine(): PdfImageConversionEngine {
  if (!engine) engine = createPdfImageEngine()
  return engine
}

// --- Store State ---
interface PdfToImageState {
  files: PdfFileInfo[]
  selectedFileIds: readonly string[]
  settings: ConversionSettings
  jobs: ConversionJob[]
  isConverting: boolean
  totalProgress: number
  currentMessage: string
  showSettings: boolean
  previewFileId: string | null
  previewPageIndex: number
  viewMode: "grid" | "list"
  error: string | null
}

interface PdfToImageActions {
  // File management
  addFile: (file: File) => Promise<void>
  removeFile: (id: string) => void
  clearFiles: () => void
  setSelectedFileIds: (ids: readonly string[]) => void
  toggleFileSelect: (id: string) => void
  selectAll: () => void
  deselectAll: () => void
  moveFile: (fromIndex: number, toIndex: number) => void

  // Page selection
  togglePageSelection: (fileId: string, pageIndex: number) => void
  selectAllPages: (fileId: string) => void
  deselectAllPages: (fileId: string) => void
  setPageSelectionMode: (fileId: string, mode: string) => void
  movePage: (fileId: string, fromIndex: number, toIndex: number) => void

  // Settings
  updateSettings: (patch: Partial<ConversionSettings>) => void
  resetSettings: () => void
  toggleSettings: () => void

  // Preview
  openPreview: (fileId: string, pageIndex?: number) => void
  closePreview: () => void
  setPreviewPage: (index: number) => void
  setViewMode: (mode: "grid" | "list") => void

  // Conversion
  startConversion: () => Promise<void>
  cancelConversion: () => void
  downloadResult: (jobId: string) => void

  // Jobs
  clearCompletedJobs: () => void

  // Error
  clearError: () => void

  // Reset
  reset: () => void
}

type PdfToImageStore = PdfToImageState & { actions: PdfToImageActions }

function generateId(): string {
  return `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export const usePdfToImageStore = create<PdfToImageStore>((set, get) => ({
  files: [],
  selectedFileIds: [],
  settings: { ...DEFAULT_CONVERSION_SETTINGS },
  jobs: [],
  isConverting: false,
  totalProgress: 0,
  currentMessage: "",
  showSettings: false,
  previewFileId: null,
  previewPageIndex: 0,
  viewMode: "grid",
  error: null,

  actions: {
    addFile: async (file: File) => {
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
        uploadedAt: Date.now(),
        error: null,
      }
      set((s) => ({ files: [...s.files, newFile] }))

      try {
        const engineInstance = getEngine()
        const data = await engineInstance.loadPdf(file)

        // Generate thumbnails for first 10 pages
        const pages: PdfPageInfo[] = []
        for (let i = 0; i < data.pageCount; i++) {
          let thumbnail: string | null = null
          if (i < 10) {
            try {
              thumbnail = await engineInstance.renderThumbnail(i, 160, 220)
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
        set((s) => ({
          files: s.files.map((f) =>
            f.id === id ? { ...f, status: "error" as const, error: msg } : f
          ),
        }))
      }
    },

    removeFile: (id: string) => {
      set((s) => ({
        files: s.files.filter((f) => f.id !== id),
        selectedFileIds: s.selectedFileIds.filter((sid) => sid !== id),
      }))
    },

    clearFiles: () => {
      set({ files: [], selectedFileIds: [], jobs: [] })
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
        const selectedPages = getSelectedPages(mode, "", file.pageCount)
        const zeroBased = selectedPages.map((p) => p - 1)
        return {
          files: s.files.map((f) =>
            f.id === fileId ? { ...f, selectedPages: zeroBased } : f
          ),
        }
      })
    },

    movePage: (fileId: string, fromIndex: number, toIndex: number) => {
      set((s) => {
        const file = s.files.find((f) => f.id === fileId)
        if (!file || fromIndex === toIndex) return s
        if (fromIndex < 0 || fromIndex >= file.pages.length || toIndex < 0 || toIndex >= file.pages.length) return s
        const pages = [...file.pages]
        const [moved] = pages.splice(fromIndex, 1)
        pages.splice(toIndex, 0, moved)
        // selectedPages stores page indices, not positions — reordering pages doesn't change which are selected
        return {
          files: s.files.map((f) =>
            f.id === fileId ? { ...f, pages } : f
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

      const filesToConvert = state.files.filter((f) => f.status === "loaded" && f.selectedPages.length > 0)
      if (filesToConvert.length === 0) {
        set({ error: "No pages selected for conversion." })
        return
      }

      set({ isConverting: true, totalProgress: 0, currentMessage: "Preparing...", error: null })
      activeController = new AbortController()

      const job: ConversionJob = {
        id: generateId(),
        fileId: filesToConvert[0].id,
        fileName: filesToConvert.map((f) => f.name).join(", "),
        status: "processing",
        progress: 0,
        message: "Starting...",
        result: null,
        error: null,
        startedAt: Date.now(),
        completedAt: null,
      }

      set((s) => ({ jobs: [...s.jobs, job] }))

      try {
        const engineInstance = getEngine()
        const settings = state.settings
        const allImages: ConvertedImage[] = []

        let totalPageCount = 0
        for (const f of filesToConvert) totalPageCount += f.selectedPages.length

        let processedPages = 0

        for (const file of filesToConvert) {
          if (activeController.signal.aborted) break

          // Reload the PDF for this file
          await engineInstance.loadPdf(file.file)

          const images = await engineInstance.convertPagesToImages(
            file.selectedPages,
            settings,
            file.name.replace(/\.pdf$/i, ""),
            (fileProgress, msg) => {
              const overallProgress = ((processedPages + fileProgress / 100 * file.selectedPages.length) / totalPageCount) * 100
              set((s) => ({
                totalProgress: overallProgress,
                currentMessage: msg,
                jobs: s.jobs.map((j) =>
                  j.id === job.id ? { ...j, progress: overallProgress, message: msg } : j
                ),
              }))
            },
            activeController.signal
          )

          allImages.push(...images)
          processedPages += file.selectedPages.length
        }

        const result = {
          images: allImages,
          zipBlob: null,
          filename: allImages[0]?.filename || "images",
        }

        set((s) => ({
          jobs: s.jobs.map((j) =>
            j.id === job.id
              ? { ...j, status: "completed" as const, progress: 100, message: "Done", result, completedAt: Date.now() }
              : j
          ),
        }))

        // Auto-download
        if (allImages.length === 1) {
          const url = URL.createObjectURL(allImages[0].blob)
          const a = document.createElement("a")
          a.href = url
          a.download = allImages[0].filename
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
        } else if (allImages.length > 1) {
          const JSZip = (await import("jszip")).default
          const zip = new JSZip()
          for (const img of allImages) zip.file(img.filename, img.blob)
          const zipBlob = await zip.generateAsync({ type: "blob" })
          const url = URL.createObjectURL(zipBlob)
          const a = document.createElement("a")
          a.href = url
          a.download = "converted_images.zip"
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
        }
      } catch (err) {
        if (activeController?.signal.aborted) {
          set((s) => ({
            jobs: s.jobs.map((j) =>
              j.id === job.id
                ? { ...j, status: "cancelled" as const, error: "Cancelled", completedAt: Date.now() }
                : j
            ),
          }))
        } else {
          const msg = err instanceof Error ? err.message : "Conversion failed"
          set((s) => ({
            jobs: s.jobs.map((j) =>
              j.id === job.id
                ? { ...j, status: "failed" as const, error: msg, completedAt: Date.now() }
                : j
            ),
          }))
        }
      } finally {
        set({ isConverting: false, totalProgress: 0, currentMessage: "" })
        activeController = null
      }
    },

    cancelConversion: () => {
      if (activeController) {
        activeController.abort()
        activeController = null
      }
      engine?.cancel()
      set({ isConverting: false, totalProgress: 0, currentMessage: "Cancelled" })
    },

    downloadResult: (jobId: string) => {
      const job = get().jobs.find((j) => j.id === jobId)
      if (!job?.result) return
      const images = job.result.images
      if (images.length === 1) {
        const url = URL.createObjectURL(images[0].blob)
        const a = document.createElement("a")
        a.href = url
        a.download = images[0].filename
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      }
    },

    clearCompletedJobs: () => {
      set((s) => ({
        jobs: s.jobs.filter((j) => j.status !== "completed" && j.status !== "failed" && j.status !== "cancelled"),
      }))
    },

    clearError: () => set({ error: null }),

    reset: () => set({
      files: [],
      selectedFileIds: [],
      jobs: [],
      isConverting: false,
      totalProgress: 0,
      currentMessage: "",
      error: null,
      previewFileId: null,
      previewPageIndex: 0,
    }),
  },
}))

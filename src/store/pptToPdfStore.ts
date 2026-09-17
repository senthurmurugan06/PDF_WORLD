// ============================================================
// PPT to PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  ConversionSettings,
  ConversionJob,
  HistoryEntry,
  PresentationFile,
  SlideInfo,
} from "@/types/ppt"
import { DEFAULT_CONVERSION_SETTINGS } from "@/types/ppt"
import {
  createPresentationEngine,
  type PresentationConversionEngine,
} from "@/lib/presentationEngine"

// --- Internal Engine State ---
let engine: PresentationConversionEngine | null = null
let activeController: AbortController | null = null

function getEngine(): PresentationConversionEngine {
  if (!engine) engine = createPresentationEngine()
  return engine
}

// --- Store State ---
interface PptToPdfState {
  presentations: PresentationFile[]
  selectedIds: readonly string[]
  settings: ConversionSettings
  jobs: ConversionJob[]
  history: HistoryEntry[]
  isConverting: boolean
  totalProgress: number
  currentMessage: string
  showSettings: boolean
  showPreview: boolean
  previewSlideIndex: number
  previewFileId: string | null
  error: string | null
}

interface PptToPdfActions {
  // Presentation management
  addPresentation: (file: File) => Promise<void>
  removePresentation: (id: string) => void
  clearPresentations: () => void
  setSelectedIds: (ids: readonly string[]) => void
  toggleSelect: (id: string) => void
  selectAll: () => void
  deselectAll: () => void

  // Settings
  updateSettings: (patch: Partial<ConversionSettings>) => void
  resetSettings: () => void
  toggleSettings: () => void

  // Preview
  openPreview: (fileId: string, slideIndex?: number) => void
  closePreview: () => void
  setPreviewSlide: (index: number) => void

  // Conversion
  startConversion: () => Promise<void>
  cancelConversion: () => void

  // Jobs
  clearCompletedJobs: () => void

  // History
  clearHistory: () => void

  // Error
  clearError: () => void
}

type PptToPdfStore = PptToPdfState & { actions: PptToPdfActions }

function generateId(): string {
  return `ppt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

async function generateThumbnails(
  engineInstance: PresentationConversionEngine,
  slides: readonly SlideInfo[],
  _width: number = 200,
  _height: number = 150
): Promise<(string | null)[]> {
  const results: (string | null)[] = []
  for (const slide of slides) {
    try {
      const thumb = await engineInstance.generateSlidePreview(slide.index, _width, _height)
      results.push(thumb)
    } catch {
      results.push(null)
    }
  }
  return results
}

export const usePptToPdfStore = create<PptToPdfStore>((set, get) => ({
  presentations: [],
  selectedIds: [],
  settings: { ...DEFAULT_CONVERSION_SETTINGS },
  jobs: [],
  history: [],
  isConverting: false,
  totalProgress: 0,
  currentMessage: "",
  showSettings: false,
  showPreview: false,
  previewSlideIndex: 0,
  previewFileId: null,
  error: null,

  actions: {
    addPresentation: async (file: File) => {
      const id = generateId()
      const newFile: PresentationFile = {
        id,
        file,
        name: file.name,
        size: file.size,
        type: file.type,
        slideCount: 0,
        slides: [],
        status: "loading",
        uploadedAt: Date.now(),
        error: null,
      }
      set((s) => ({ presentations: [...s.presentations, newFile] }))

      try {
        const engineInstance = getEngine()
        const data = await engineInstance.loadPresentation(file)

        // Generate thumbnails
        const thumbnails = await generateThumbnails(engineInstance, data.slides)

        const slidesWithThumbs: SlideInfo[] = data.slides.map((slide, i) => ({
          ...slide,
          thumbnail: thumbnails[i] ?? null,
        }))

        set((s) => ({
          presentations: s.presentations.map((p) =>
            p.id === id
              ? {
                  ...p,
                  status: "loaded" as const,
                  slideCount: data.slideCount,
                  slides: slidesWithThumbs,
                }
              : p
          ),
        }))
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load presentation"
        set((s) => ({
          presentations: s.presentations.map((p) =>
            p.id === id ? { ...p, status: "error" as const, error: msg } : p
          ),
        }))
      }
    },

    removePresentation: (id: string) => {
      set((s) => ({
        presentations: s.presentations.filter((p) => p.id !== id),
        selectedIds: s.selectedIds.filter((sid) => sid !== id),
      }))
    },

    clearPresentations: () => {
      set({ presentations: [], selectedIds: [], jobs: [] })
    },

    setSelectedIds: (ids: readonly string[]) => {
      set({ selectedIds: [...ids] })
    },

    toggleSelect: (id: string) => {
      set((s) => {
        const exists = s.selectedIds.includes(id)
        return {
          selectedIds: exists
            ? s.selectedIds.filter((sid) => sid !== id)
            : [...s.selectedIds, id],
        }
      })
    },

    selectAll: () => {
      set((s) => ({
        selectedIds: s.presentations
          .filter((p) => p.status === "loaded")
          .map((p) => p.id),
      }))
    },

    deselectAll: () => {
      set({ selectedIds: [] })
    },

    updateSettings: (patch) => {
      set((s) => ({
        settings: { ...s.settings, ...patch },
      }))
    },

    resetSettings: () => {
      set({ settings: { ...DEFAULT_CONVERSION_SETTINGS } })
    },

    toggleSettings: () => {
      set((s) => ({ showSettings: !s.showSettings }))
    },

    openPreview: (fileId: string, slideIndex: number = 0) => {
      set({ showPreview: true, previewFileId: fileId, previewSlideIndex: slideIndex })
    },

    closePreview: () => {
      set({ showPreview: false, previewFileId: null, previewSlideIndex: 0 })
    },

    setPreviewSlide: (index: number) => {
      set({ previewSlideIndex: index })
    },

    startConversion: async () => {
      const state = get()
      if (state.isConverting) return

      if (state.presentations.length === 0) {
        set({ error: "No files added. Please upload PPT/PPTX files first." })
        return
      }

      const stillLoading = state.presentations.filter((p) => p.status === "loading")
      if (stillLoading.length > 0) {
        set({ error: "Some files are still loading. Please wait a moment and try again." })
        return
      }

      const filesToConvert = state.presentations.filter(
        (p) => p.status === "loaded"
      )
      if (filesToConvert.length === 0) {
        const errored = state.presentations.filter((p) => p.status === "error")
        if (errored.length > 0) {
          const msgs = errored.map((p) => `${p.name}: ${p.error || "Failed to load"}`).join("; ")
          set({ error: `All files failed to load: ${msgs}` })
        } else {
          set({ error: "No presentations loaded. Please add valid PPTX files." })
        }
        return
      }

      set({
        isConverting: true,
        totalProgress: 0,
        currentMessage: "Preparing conversion...",
        error: null,
      })

      activeController = new AbortController()

      const newJobs: ConversionJob[] = filesToConvert.map((f) => ({
        id: generateId(),
        fileId: f.id,
        status: "queued" as const,
        progress: 0,
        message: "Queued",
        result: null,
        error: null,
        startedAt: null,
        completedAt: null,
      }))

      set((s) => ({ jobs: [...s.jobs, ...newJobs] }))

      try {
        // Import the unified conversion pipeline
        const { executeConversionPipeline } = await import("@/lib/conversionPipeline/ConversionPipeline")
        // Import client-side fallback
        const { createPresentationEngine } = await import("@/lib/presentationEngine")
        const clientEngine = createPresentationEngine()
        const settings = state.settings

        // Convert each file sequentially
        for (let i = 0; i < filesToConvert.length; i++) {
          if (activeController.signal.aborted) break

          const file = filesToConvert[i]
          const job = newJobs[i]

          set((s) => ({
            jobs: s.jobs.map((j) =>
              j.id === job.id
                ? { ...j, status: "processing" as const, startedAt: Date.now() }
                : j
            ),
            currentMessage: `Converting ${file.name} (${i + 1}/${filesToConvert.length})`,
          }))

          try {
            // Use the unified pipeline: LibreOffice primary, client fallback
            const pipelineResult = await executeConversionPipeline(
              { file: file.file },
              async (f) => {
                // Client-side fallback: use the presentation engine
                const blob = await clientEngine.convertToPDF(
                  settings,
                  () => {},
                  activeController?.signal
                )
                return blob
              }
            )

            if (!pipelineResult.success || !pipelineResult.blob) {
              throw new Error(pipelineResult.errors.join('; ') || 'Conversion failed')
            }

            const result = {
              blob: pipelineResult.blob,
              filename: file.name.replace(/\.(pptx?)$/i, ".pdf"),
              pageCount: pipelineResult.pageCount || file.slideCount,
            }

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

            // Auto-download if single file
            if (filesToConvert.length === 1 && settings.outputMode === "singlePdf") {
              const url = URL.createObjectURL(pipelineResult.blob)
              const a = document.createElement("a")
              a.href = url
              a.download = result.filename
              document.body.appendChild(a)
              a.click()
              document.body.removeChild(a)
              URL.revokeObjectURL(url)
            }
          } catch (err) {
            if (activeController.signal.aborted) {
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
          }
        }

        // Download all as zip if multiple files
        if (filesToConvert.length > 1 && settings.outputMode === "zipDownload") {
          const JSZip = (await import("jszip")).default
          const zip = new JSZip()
          const completedJobs = get().jobs.filter(
            (j) => j.status === "completed" && j.result
          )
          for (const j of completedJobs) {
            if (j.result) {
              zip.file(j.result.filename, j.result.blob)
            }
          }
          const zipBlob = await zip.generateAsync({ type: "blob" })
          const url = URL.createObjectURL(zipBlob)
          const a = document.createElement("a")
          a.href = url
          a.download = "converted_presentations.zip"
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
        }

        // Save to history
        const completedJobs = get().jobs.filter(
          (j) => j.status === "completed" && j.result
        )
        if (completedJobs.length > 0) {
          set((s) => ({
            history: [
              {
                presentations: filesToConvert,
                timestamp: Date.now(),
              },
              ...s.history.slice(0, 19),
            ],
          }))
        }
      } catch (err) {
        if (!activeController.signal.aborted) {
          const msg = err instanceof Error ? err.message : "Conversion failed"
          set({ error: msg })
        }
      } finally {
        set({
          isConverting: false,
          totalProgress: 0,
          currentMessage: "",
        })
        activeController = null
      }
    },

    cancelConversion: () => {
      if (activeController) {
        activeController.abort()
        activeController = null
      }
      engine?.cancel()
      set({
        isConverting: false,
        totalProgress: 0,
        currentMessage: "Conversion cancelled",
      })
    },

    clearCompletedJobs: () => {
      set((s) => ({
        jobs: s.jobs.filter((j) => j.status !== "completed" && j.status !== "failed" && j.status !== "cancelled"),
      }))
    },

    clearHistory: () => {
      set({ history: [] })
    },

    clearError: () => {
      set({ error: null })
    },
  },
}))

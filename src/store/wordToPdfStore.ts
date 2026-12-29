// ============================================================
// Word to PDF - Zustand Store
// ============================================================

import { create } from "zustand"

export interface WordFile {
  id: string
  file: File
  name: string
  size: number
  status: "pending" | "converting" | "completed" | "failed"
  progress: number
  result?: Blob
  error?: string
}

export interface ConversionSettings {
  pageSize: "a4" | "letter" | "legal"
  margins: "normal" | "narrow" | "wide"
  fitContent: boolean
  includeImages: boolean
  preserveFormatting: boolean
}

const DEFAULT_SETTINGS: ConversionSettings = {
  pageSize: "a4",
  margins: "normal",
  fitContent: true,
  includeImages: true,
  preserveFormatting: true,
}

interface WordToPdfState {
  files: WordFile[]
  settings: ConversionSettings
  isConverting: boolean
  totalProgress: number
  currentMessage: string
  showSettings: boolean
  error: string | null
}

interface WordToPdfActions {
  addFiles: (files: File[]) => void
  removeFile: (id: string) => void
  clearFiles: () => void
  updateSettings: (patch: Partial<ConversionSettings>) => void
  resetSettings: () => void
  toggleSettings: () => void
  startConversion: () => Promise<void>
}

export const useWordToPdfStore = create<WordToPdfState & { actions: WordToPdfActions }>((set, get) => ({
  files: [],
  settings: { ...DEFAULT_SETTINGS },
  isConverting: false,
  totalProgress: 0,
  currentMessage: "",
  showSettings: false,
  error: null,

  actions: {
    addFiles: (newFiles) => {
      const wordFiles: WordFile[] = newFiles.map((file) => ({
        id: `word_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        file,
        name: file.name,
        size: file.size,
        status: "pending",
        progress: 0,
      }))
      set((s) => ({ files: [...s.files, ...wordFiles] }))
    },

    removeFile: (id) => set((s) => ({ files: s.files.filter((f) => f.id !== id) })),
    clearFiles: () => set({ files: [], totalProgress: 0, currentMessage: "", error: null }),
    updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    resetSettings: () => set({ settings: { ...DEFAULT_SETTINGS } }),
    toggleSettings: () => set((s) => ({ showSettings: !s.showSettings })),

    startConversion: async () => {
      const { files, isConverting } = get()
      if (files.length === 0 || isConverting) return

      set({ isConverting: true, totalProgress: 0, currentMessage: "Starting conversion...", error: null })

      // Import the unified conversion pipeline
      const { executeConversionPipeline } = await import("@/lib/conversionPipeline/ConversionPipeline")
      // Import client-side fallback
      const { convertWordToPdf } = await import("@/lib/wordToPdfEngine")

      let completed = 0
      const total = files.length

      // Mark all as converting
      set((s) => ({
        files: s.files.map((f) => ({ ...f, status: "converting" as const, progress: 0 })),
      }))

      for (const file of get().files) {
        if (file.status !== "converting") continue

        try {
          set({ currentMessage: `Converting ${file.name}...` })

          // Use the unified pipeline: LibreOffice primary, client fallback
          const pipelineResult = await executeConversionPipeline(
            { file: file.file },
            async (f) => convertWordToPdf(f)
          )

          if (!pipelineResult.success || !pipelineResult.blob) {
            throw new Error(pipelineResult.errors.join('; ') || 'Conversion failed')
          }

          completed++
          set((s) => ({
            files: s.files.map((f) =>
              f.id === file.id ? { ...f, status: "completed", progress: 100, result: pipelineResult.blob } : f,
            ),
            totalProgress: Math.round((completed / total) * 100),
          }))
        } catch (err) {
          set((s) => ({
            files: s.files.map((f) =>
              f.id === file.id
                ? { ...f, status: "failed", error: err instanceof Error ? err.message : "Conversion failed" }
                : f,
            ),
          }))
        }
      }

      set((s) => {
        const allCompleted = s.files.every((f) => f.status === "completed" || f.status === "failed")
        const anyCompleted = s.files.some((f) => f.status === "completed")
        return {
          isConverting: !allCompleted,
          currentMessage: allCompleted
            ? anyCompleted
              ? "Conversion complete!"
              : "All conversions failed"
            : s.currentMessage,
        }
      })
    },
  },
}))

// ============================================================
// HTML to PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  ConversionSettings,
  ConversionJob,
  ProjectFile,
} from "@/types/html"
import { DEFAULT_CONVERSION_SETTINGS } from "@/types/html"
import {
  createHtmlRenderingEngine,
  type HtmlRenderingEngine,
} from "@/lib/htmlRenderingEngine"

// --- Internal Engine State ---
let engine: HtmlRenderingEngine | null = null
let activeController: AbortController | null = null

function getEngine(): HtmlRenderingEngine {
  if (!engine) engine = createHtmlRenderingEngine()
  return engine
}

// --- Store State ---
interface HtmlToPdfState {
  // Content
  htmlContent: string
  cssContent: string
  jsContent: string
  projectFiles: readonly ProjectFile[]
  sourceUrl: string

  // Editor
  editorFontSize: number
  editorTabSize: number
  editorWordWrap: boolean

  // Preview
  previewWidth: number
  previewHeight: number
  previewZoom: number

  // Settings
  settings: ConversionSettings
  showSettings: boolean

  // Jobs
  jobs: ConversionJob[]
  isConverting: boolean
  totalProgress: number
  currentMessage: string

  // Error
  error: string | null
}

interface HtmlToPdfActions {
  // Content
  setHtmlContent: (html: string) => void
  setCssContent: (css: string) => void
  setJsContent: (js: string) => void
  setSourceUrl: (url: string) => void
  loadHtmlFile: (content: string, filename: string) => void
  loadUrl: (url: string) => Promise<void>
  loadZipContent: (files: Map<string, string>) => void
  removeProjectFile: (id: string) => void
  clearProject: () => void

  // Editor
  setEditorFontSize: (size: number) => void
  setEditorTabSize: (size: number) => void
  setEditorWordWrap: (wrap: boolean) => void

  // Preview
  setPreviewSize: (width: number, height: number) => void
  setPreviewZoom: (zoom: number) => void

  // Settings
  updateSettings: (patch: Partial<ConversionSettings>) => void
  resetSettings: () => void
  toggleSettings: () => void

  // Conversion
  startConversion: () => Promise<void>
  cancelConversion: () => void
  downloadResult: (jobId: string) => void

  // Jobs
  clearCompletedJobs: () => void

  // Error
  clearError: () => void
}

type HtmlToPdfStore = HtmlToPdfState & { actions: HtmlToPdfActions }

function generateId(): string {
  return `html_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

const DEFAULT_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My Page</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      margin: 40px;
      color: #1f2937;
      line-height: 1.6;
    }
    h1 { color: #2563eb; margin-bottom: 16px; }
    p { margin-bottom: 12px; }
    .card {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 24px;
      background: #f9fafb;
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>Hello World</h1>
    <p>Edit this HTML and see a live preview. Then generate a PDF.</p>
    <p>You can also load HTML files, paste code, or fetch a URL.</p>
  </div>
</body>
</html>`

export const useHtmlToPdfStore = create<HtmlToPdfStore>((set, get) => ({
  htmlContent: DEFAULT_HTML,
  cssContent: "",
  jsContent: "",
  projectFiles: [],
  sourceUrl: "",

  editorFontSize: 14,
  editorTabSize: 2,
  editorWordWrap: false,

  previewWidth: 800,
  previewHeight: 600,
  previewZoom: 100,

  settings: { ...DEFAULT_CONVERSION_SETTINGS },
  showSettings: false,

  jobs: [],
  isConverting: false,
  totalProgress: 0,
  currentMessage: "",

  error: null,

  actions: {
    setHtmlContent: (html: string) => {
      set({ htmlContent: html })
    },

    setCssContent: (css: string) => {
      set({ cssContent: css })
    },

    setJsContent: (js: string) => {
      set({ jsContent: js })
    },

    setSourceUrl: (url: string) => {
      set({ sourceUrl: url })
    },

    loadHtmlFile: (content: string, filename: string) => {
      const id = generateId()
      const file: ProjectFile = {
        id,
        name: filename,
        type: "html",
        content,
        size: new Blob([content]).size,
      }
      set((s) => ({
        projectFiles: [...s.projectFiles, file],
        htmlContent: content,
      }))
    },

    loadUrl: async (url: string) => {
      set({ sourceUrl: url, error: null })
      try {
        const response = await fetch(url, {
          mode: "cors",
          headers: { Accept: "text/html" },
        })
        if (!response.ok) throw new Error(`Failed to fetch: ${response.status}`)
        const html = await response.text()
        set({ htmlContent: html })
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load URL"
        set({ error: `Could not load URL: ${msg}` })
      }
    },

    loadZipContent: (files: Map<string, string>) => {
      const projectFiles: ProjectFile[] = []
      let mainHtml = ""

      files.forEach((content, name) => {
        const ext = name.split(".").pop()?.toLowerCase() || ""
        let type: ProjectFile["type"] = "other"
        if (["html", "htm"].includes(ext)) type = "html"
        else if (ext === "css") type = "css"
        else if (ext === "js") type = "js"
        else if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext)) type = "image"

        projectFiles.push({
          id: generateId(),
          name,
          type,
          content,
          size: new Blob([content]).size,
        })

        if (type === "html" && !mainHtml) {
          mainHtml = content
        }
      })

      set((s) => ({
        projectFiles: [...s.projectFiles, ...projectFiles],
        htmlContent: mainHtml || s.htmlContent,
      }))
    },

    removeProjectFile: (id: string) => {
      set((s) => ({
        projectFiles: s.projectFiles.filter((f) => f.id !== id),
      }))
    },

    clearProject: () => {
      set({
        htmlContent: DEFAULT_HTML,
        cssContent: "",
        jsContent: "",
        projectFiles: [],
        sourceUrl: "",
      })
    },

    setEditorFontSize: (size: number) => set({ editorFontSize: size }),
    setEditorTabSize: (size: number) => set({ editorTabSize: size }),
    setEditorWordWrap: (wrap: boolean) => set({ editorWordWrap: wrap }),

    setPreviewSize: (width: number, height: number) => set({ previewWidth: width, previewHeight: height }),
    setPreviewZoom: (zoom: number) => set({ previewZoom: zoom }),

    updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    resetSettings: () => set({ settings: { ...DEFAULT_CONVERSION_SETTINGS } }),
    toggleSettings: () => set((s) => ({ showSettings: !s.showSettings })),

    startConversion: async () => {
      const state = get()
      if (state.isConverting) return

      if (!state.htmlContent.trim()) {
        set({ error: "No HTML content to convert. Add HTML code, load a file, or enter a URL." })
        return
      }

      set({
        isConverting: true,
        totalProgress: 0,
        currentMessage: "Preparing render...",
        error: null,
      })

      activeController = new AbortController()
      const jobId = generateId()

      const job: ConversionJob = {
        id: jobId,
        fileName: state.sourceUrl || "document.html",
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
        const { generateFullHtml } = await import("@/lib/htmlUtils")

        const fullHtml = generateFullHtml(
          state.htmlContent,
          state.cssContent || undefined,
          state.jsContent || undefined
        )

        await engineInstance.loadHtml(fullHtml)

        onProgress(10, "Rendering page...")

        const blob = await engineInstance.generatePdf(
          state.settings,
          (progress, msg) => {
            onProgress(progress, msg)
          },
          activeController.signal
        )

        const result = {
          blob,
          filename: `${state.sourceUrl || "document"}.pdf`,
          pageCount: 1,
        }

        set((s) => ({
          jobs: s.jobs.map((j) =>
            j.id === jobId
              ? { ...j, status: "completed" as const, progress: 100, message: "Done", result, completedAt: Date.now() }
              : j
          ),
        }))

        // Auto-download
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = result.filename
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)

        function onProgress(progress: number, message: string) {
          set((s) => ({
            totalProgress: progress,
            currentMessage: message,
            jobs: s.jobs.map((j) =>
              j.id === jobId ? { ...j, progress, message } : j
            ),
          }))
        }
      } catch (err) {
        if (activeController?.signal.aborted) {
          set((s) => ({
            jobs: s.jobs.map((j) =>
              j.id === jobId
                ? { ...j, status: "cancelled" as const, error: "Cancelled", completedAt: Date.now() }
                : j
            ),
          }))
        } else {
          const msg = err instanceof Error ? err.message : "Conversion failed"
          set((s) => ({
            jobs: s.jobs.map((j) =>
              j.id === jobId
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
      const url = URL.createObjectURL(job.result.blob)
      const a = document.createElement("a")
      a.href = url
      a.download = job.result.filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    },

    clearCompletedJobs: () => {
      set((s) => ({
        jobs: s.jobs.filter((j) => j.status !== "completed" && j.status !== "failed" && j.status !== "cancelled"),
      }))
    },

    clearError: () => set({ error: null }),
  },
}))

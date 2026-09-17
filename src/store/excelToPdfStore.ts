// ============================================================
// Excel to PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  ConversionSettings,
  ConversionJob,
  HistoryEntry,
  WorkbookFile,
  WorksheetInfo,
} from "@/types/excel"
import { DEFAULT_CONVERSION_SETTINGS } from "@/types/excel"
import {
  createSpreadsheetEngine,
  type SpreadsheetConversionEngine,
} from "@/lib/spreadsheetConversionEngine"

// --- Internal Engine State ---
let engine: SpreadsheetConversionEngine | null = null
let activeController: AbortController | null = null
let libreOfficeAvailable: boolean | null = null

function getEngine(): SpreadsheetConversionEngine {
  if (!engine) engine = createSpreadsheetEngine()
  return engine
}

/**
 * Detect legacy .xls format (BIFF) vs modern .xlsx (OOXML).
 * Legacy .xls cannot be rendered by pdf-lib/SheetJS client engine
 * and MUST go through LibreOffice.
 */
export function isLegacyXls(file: File): boolean {
  const name = file.name.toLowerCase()
  return name.endsWith(".xls") && !name.endsWith(".xlsx")
}

/**
 * Check LibreOffice server availability (cached after first check).
 */
export async function checkLibreOfficeAvailable(): Promise<boolean> {
  if (libreOfficeAvailable !== null) return libreOfficeAvailable
  try {
    const { checkServerAvailability } = await import(
      "@/lib/conversionPipeline/ConversionPipeline"
    )
    libreOfficeAvailable = await checkServerAvailability()
  } catch {
    libreOfficeAvailable = false
  }
  return libreOfficeAvailable
}

// --- Store State ---
interface ExcelToPdfState {
  workbooks: WorkbookFile[]
  selectedIds: readonly string[]
  settings: ConversionSettings
  jobs: ConversionJob[]
  history: HistoryEntry[]
  isConverting: boolean
  totalProgress: number
  currentMessage: string
  showSettings: boolean
  showPreview: boolean
  previewSheetIndex: number
  previewWorkbookId: string | null
  error: string | null
}

interface ExcelToPdfActions {
  // Workbook management
  addWorkbook: (file: File) => Promise<void>
  removeWorkbook: (id: string) => void
  clearWorkbooks: () => void
  setSelectedIds: (ids: readonly string[]) => void
  toggleSelect: (id: string) => void
  selectAll: () => void
  deselectAll: () => void
  toggleWorksheet: (workbookId: string, sheetIndex: number) => void
  selectAllWorksheets: (workbookId: string) => void
  deselectAllWorksheets: (workbookId: string) => void

  // Settings
  updateSettings: (patch: Partial<ConversionSettings>) => void
  resetSettings: () => void
  toggleSettings: () => void

  // Preview
  openPreview: (workbookId: string, sheetIndex?: number) => void
  closePreview: () => void
  setPreviewSheet: (index: number) => void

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

type ExcelToPdfStore = ExcelToPdfState & { actions: ExcelToPdfActions }

function generateId(): string {
  return `xls_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export const useExcelToPdfStore = create<ExcelToPdfStore>((set, get) => ({
  workbooks: [],
  selectedIds: [],
  settings: { ...DEFAULT_CONVERSION_SETTINGS },
  jobs: [],
  history: [],
  isConverting: false,
  totalProgress: 0,
  currentMessage: "",
  showSettings: false,
  showPreview: false,
  previewSheetIndex: 0,
  previewWorkbookId: null,
  error: null,

  actions: {
    addWorkbook: async (file: File) => {
      const id = generateId()
      const newFile: WorkbookFile = {
        id,
        file,
        name: file.name,
        size: file.size,
        type: file.type,
        sheetCount: 0,
        worksheets: [],
        status: "loading",
        uploadedAt: Date.now(),
        error: null,
      }
      set((s) => ({ workbooks: [...s.workbooks, newFile] }))

      try {
        const engineInstance = getEngine()
        const data = await engineInstance.loadWorkbook(file)

        // Generate previews for first 5 sheets
        const worksheets: WorksheetInfo[] = []
        for (let i = 0; i < data.worksheets.length; i++) {
          const ws = data.worksheets[i]
          let preview: string | null = null
          if (i < 5) {
            try {
              preview = await engineInstance.generateWorksheetPreview(i, 200, 150)
            } catch {
              preview = null
            }
          }
          worksheets.push({ ...ws, preview })
        }

        set((s) => ({
          workbooks: s.workbooks.map((wb) =>
            wb.id === id
              ? {
                  ...wb,
                  status: "loaded" as const,
                  sheetCount: data.sheetCount,
                  worksheets,
                }
              : wb
          ),
        }))
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load workbook"
        set((s) => ({
          workbooks: s.workbooks.map((wb) =>
            wb.id === id ? { ...wb, status: "error" as const, error: msg } : wb
          ),
        }))
      }
    },

    removeWorkbook: (id: string) => {
      set((s) => ({
        workbooks: s.workbooks.filter((wb) => wb.id !== id),
        selectedIds: s.selectedIds.filter((sid) => sid !== id),
      }))
    },

    clearWorkbooks: () => {
      set({ workbooks: [], selectedIds: [], jobs: [] })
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
        selectedIds: s.workbooks
          .filter((wb) => wb.status === "loaded")
          .map((wb) => wb.id),
      }))
    },

    deselectAll: () => {
      set({ selectedIds: [] })
    },

    toggleWorksheet: (workbookId: string, sheetIndex: number) => {
      set((s) => ({
        workbooks: s.workbooks.map((wb) =>
          wb.id === workbookId
            ? {
                ...wb,
                worksheets: wb.worksheets.map((ws) =>
                  ws.index === sheetIndex ? { ...ws, selected: !ws.selected } : ws
                ),
              }
            : wb
        ),
      }))
    },

    selectAllWorksheets: (workbookId: string) => {
      set((s) => ({
        workbooks: s.workbooks.map((wb) =>
          wb.id === workbookId
            ? {
                ...wb,
                worksheets: wb.worksheets.map((ws) => ({ ...ws, selected: true })),
              }
            : wb
        ),
      }))
    },

    deselectAllWorksheets: (workbookId: string) => {
      set((s) => ({
        workbooks: s.workbooks.map((wb) =>
          wb.id === workbookId
            ? {
                ...wb,
                worksheets: wb.worksheets.map((ws) => ({ ...ws, selected: false })),
              }
            : wb
        ),
      }))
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

    openPreview: (workbookId: string, sheetIndex: number = 0) => {
      set({ showPreview: true, previewWorkbookId: workbookId, previewSheetIndex: sheetIndex })
    },

    closePreview: () => {
      set({ showPreview: false, previewWorkbookId: null, previewSheetIndex: 0 })
    },

    setPreviewSheet: (index: number) => {
      set({ previewSheetIndex: index })
    },

    startConversion: async () => {
      const state = get()
      if (state.isConverting) return

      if (state.workbooks.length === 0) {
        set({ error: "No files added. Please upload Excel/CSV files first." })
        return
      }

      const stillLoading = state.workbooks.filter((wb) => wb.status === "loading")
      if (stillLoading.length > 0) {
        set({ error: "Some files are still loading. Please wait a moment and try again." })
        return
      }

      const filesToConvert = state.workbooks.filter((wb) => wb.status === "loaded")
      if (filesToConvert.length === 0) {
        const errored = state.workbooks.filter((wb) => wb.status === "error")
        if (errored.length > 0) {
          const msgs = errored.map((wb) => `${wb.name}: ${wb.error || "Failed to load"}`).join("; ")
          set({ error: `All files failed to load: ${msgs}` })
        } else {
          set({ error: "No workbooks loaded. Please add valid Excel/CSV files." })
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

      const newJobs: ConversionJob[] = []
      for (const wb of filesToConvert) {
        const selectedSheets = wb.worksheets.filter((ws) => ws.selected)
        if (selectedSheets.length === 0) continue
        for (const ws of selectedSheets) {
          newJobs.push({
            id: generateId(),
            fileId: wb.id,
            sheetName: ws.name,
            status: "queued",
            progress: 0,
            message: "Queued",
            result: null,
            error: null,
            startedAt: null,
            completedAt: null,
          })
        }
      }

      if (newJobs.length === 0) {
        set({
          isConverting: false,
          error: "No worksheets selected. Please select worksheets to convert.",
        })
        return
      }

      set((s) => ({ jobs: [...s.jobs, ...newJobs] }))

      try {
        const settings = state.settings

        // Check if any workbooks are Excel files (all should use LibreOffice when available)
        const hasExcelFiles = filesToConvert.some((wb) => isLegacyXls(wb.file) || wb.file.name.toLowerCase().endsWith(".xlsx"))
        const loAvailable = hasExcelFiles ? await checkLibreOfficeAvailable() : false

        // Group jobs by workbook for efficient routing
        const jobsByWorkbook = new Map<string, typeof newJobs>()
        for (const job of newJobs) {
          const existing = jobsByWorkbook.get(job.fileId) || []
          existing.push(job)
          jobsByWorkbook.set(job.fileId, existing)
        }

        for (const [fileId, workbookJobs] of jobsByWorkbook) {
          if (activeController.signal.aborted) break

          const wb = filesToConvert.find((w) => w.id === fileId)
          if (!wb) continue

          const useLibreOffice = loAvailable && (isLegacyXls(wb.file) || wb.file.name.toLowerCase().endsWith(".xlsx"))

          if (useLibreOffice) {
            // ── LibreOffice path: convert entire Excel file (.xls or .xlsx) ─
            for (const job of workbookJobs) {
              if (activeController.signal.aborted) break

              set((s) => ({
                jobs: s.jobs.map((j) =>
                  j.id === job.id
                    ? { ...j, status: "processing" as const, startedAt: Date.now() }
                    : j
                ),
                currentMessage: `Converting ${wb.name} via LibreOffice...`,
              }))

              try {
                const { executeConversionPipeline } = await import(
                  "@/lib/conversionPipeline/ConversionPipeline"
                )
                const pipelineResult = await executeConversionPipeline(
                  { file: wb.file },
                  undefined // no client fallback — LibreOffice is required for .xls
                )

                if (!pipelineResult.success || !pipelineResult.blob) {
                  throw new Error(
                    pipelineResult.errors.join("; ") || "LibreOffice conversion failed"
                  )
                }

                const baseName = wb.name.replace(/\.[^.]+$/, "")
                const result = {
                  blob: pipelineResult.blob,
                  filename: `${baseName}.pdf`,
                  pageCount: pipelineResult.pageCount,
                }

                set((s) => ({
                  jobs: s.jobs.map((j) =>
                    j.id === job.id
                      ? {
                          ...j,
                          status: "completed" as const,
                          progress: 100,
                          message: `Done (${pipelineResult.pageCount} pages, engine: libreoffice)`,
                          result,
                          completedAt: Date.now(),
                        }
                      : j
                  ),
                }))

                // .xls converts the whole file — mark remaining jobs for this workbook as completed
                for (const remaining of workbookJobs) {
                  if (remaining.id !== job.id) {
                    set((s) => ({
                      jobs: s.jobs.map((j) =>
                        j.id === remaining.id
                          ? {
                              ...j,
                              status: "completed" as const,
                              progress: 100,
                              message: "Included in LibreOffice conversion",
                              result: {
                                blob: result.blob,
                                filename: `${baseName}.pdf`,
                                pageCount: pipelineResult.pageCount,
                              },
                              completedAt: Date.now(),
                            }
                          : j
                      ),
                    }))
                  }
                }
                break // one LibreOffice conversion covers all sheets
              } catch (err) {
                const msg = err instanceof Error ? err.message : "LibreOffice conversion failed"
                set((s) => ({
                  jobs: s.jobs.map((j) =>
                    j.id === job.id
                      ? { ...j, status: "failed" as const, error: msg, completedAt: Date.now() }
                      : j
                  ),
                }))
              }
            }
          } else {
            // ── Client engine path: convert per-sheet (.xlsx, .csv) ─────
            const engineInstance = getEngine()

            for (let i = 0; i < workbookJobs.length; i++) {
              if (activeController.signal.aborted) break

              const job = workbookJobs[i]
              const sheetIndex = wb.worksheets.findIndex((ws) => ws.name === job.sheetName)
              if (sheetIndex < 0) continue

              set((s) => ({
                jobs: s.jobs.map((j) =>
                  j.id === job.id
                    ? { ...j, status: "processing" as const, startedAt: Date.now() }
                    : j
                ),
                currentMessage: `Converting ${wb.name} > ${job.sheetName}...`,
              }))

              try {
                const blob = await engineInstance.convertWorksheetToPDF(
                  sheetIndex,
                  settings,
                  (progress, msg) => {
                    set((s) => ({
                      totalProgress: ((i + progress / 100) / workbookJobs.length) / jobsByWorkbook.size * 100,
                      currentMessage: msg,
                      jobs: s.jobs.map((j) =>
                        j.id === job.id ? { ...j, progress, message: msg } : j
                      ),
                    }))
                  },
                  activeController.signal
                )

                const baseName = wb.name.replace(/\.[^.]+$/, "")
                const result = {
                  blob,
                  filename: `${baseName}_${job.sheetName}.pdf`,
                  pageCount: 1,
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
          }
        }

        // Download as ZIP if multiple results
        const completedJobs = get().jobs.filter((j) => j.status === "completed" && j.result)
        if (completedJobs.length > 1 && settings.outputMode === "zipDownload") {
          const JSZip = (await import("jszip")).default
          const zip = new JSZip()
          for (const j of completedJobs) {
            if (j.result) zip.file(j.result.filename, j.result.blob)
          }
          const zipBlob = await zip.generateAsync({ type: "blob" })
          const url = URL.createObjectURL(zipBlob)
          const a = document.createElement("a")
          a.href = url
          a.download = "converted_sheets.zip"
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
        } else if (completedJobs.length === 1 && completedJobs[0].result) {
          // Single file: auto-download
          const r = completedJobs[0].result!
          const url = URL.createObjectURL(r.blob)
          const a = document.createElement("a")
          a.href = url
          a.download = r.filename
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
        }

        // Save to history
        if (completedJobs.length > 0) {
          set((s) => ({
            history: [
              { workbooks: filesToConvert, timestamp: Date.now() },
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

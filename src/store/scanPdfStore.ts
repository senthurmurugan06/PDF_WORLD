// ============================================================
// Scan to PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  ScanPageInfo,
  ScanDocument,
  ScanSettings,
  ScanProcessingStatus,
  ScanHistoryEntry,
  ScanOcrSettings,
  ScanOutputSettings,
  EnhancementSettings,
  CaptureSource,
  ImageFilter,
  CameraState,
  CameraFacingMode,
} from "@/types/scanToPdf"
import {
  DEFAULT_SCAN_SETTINGS,
  DEFAULT_PROCESSING_STATUS,
} from "@/types/scanToPdf"
import {
  type CapturedImage,
} from "@/lib/documentCaptureEngine"
import {
  ClientImageProcessingEngine,
  type ImageProcessingEngine,
} from "@/lib/imageProcessingEngine"
import { getOcrEngine, type ScanOcrResult } from "@/lib/ocrProcessingEngine"
import {
  ClientPdfGenerationEngine,
  type PdfGenerationEngine,
} from "@/lib/pdfGenerationEngine"
import { generateScanId } from "@/utils/imageUtils"

// --- Engine singletons ---

let processingEngine: ImageProcessingEngine | null = null
let pdfEngine: PdfGenerationEngine | null = null

function getProcessingEngine(): ImageProcessingEngine {
  if (!processingEngine) processingEngine = new ClientImageProcessingEngine()
  return processingEngine
}

function getPdfEngine(): PdfGenerationEngine {
  if (!pdfEngine) pdfEngine = new ClientPdfGenerationEngine()
  return pdfEngine
}

// --- State ---

interface ScanPdfState {
  // Document
  readonly document: ScanDocument | null
  readonly pages: readonly ScanPageInfo[]
  readonly activePageId: string | null
  readonly selectedPageIds: readonly string[]

  // Settings
  readonly settings: ScanSettings

  // Camera
  readonly cameraState: CameraState
  readonly facingMode: CameraFacingMode
  readonly cameraError: string | null

  // Processing
  readonly processingStatus: ScanProcessingStatus
  readonly isProcessing: boolean

  // OCR
  readonly ocrResults: Record<string, ScanOcrResult>

  // History
  readonly history: readonly ScanHistoryEntry[]

  // UI
  readonly viewMode: "grid" | "single"
  readonly showSettings: boolean
  readonly showOcrPanel: boolean
  readonly showCamera: boolean
  readonly error: string | null
  readonly zoom: number

  // Results
  readonly lastResult: { blob: Blob; url: string } | null
}

// --- Actions ---

interface ScanPdfActions {
  // Page operations
  addPage: (capturedImage: CapturedImage, source: CaptureSource) => void
  removePage: (pageId: string) => void
  removePages: (pageIds: readonly string[]) => void
  clearPages: () => void
  reorderPages: (fromIndex: number, toIndex: number) => void
  duplicatePage: (pageId: string) => void
  rotatePage: (pageId: string, degrees: number) => void

  // Selection
  selectPage: (pageId: string) => void
  deselectPage: (pageId: string) => void
  selectAllPages: () => void
  deselectAllPages: () => void
  togglePageSelection: (pageId: string) => void

  // Page editing
  updatePageEnhancement: (pageId: string, enhancement: EnhancementSettings) => void
  updatePageFilter: (pageId: string, filter: ImageFilter) => void
  applyCrop: (pageId: string) => void
  updatePageDetection: (
    pageId: string,
    corners: import("@/types/scanToPdf").DocumentCorners | null,
    status: import("@/types/scanToPdf").DetectionStatus
  ) => void
  setProcessedImage: (pageId: string, processedImage: string) => void
  incrementPageRotation: (pageId: string, degrees: number) => void

  // Settings
  updateSettings: (patch: Partial<ScanSettings>) => void
  updateOcrSettings: (patch: Partial<ScanOcrSettings>) => void
  updateOutputSettings: (patch: Partial<ScanOutputSettings>) => void
  updateEnhancement: (patch: Partial<EnhancementSettings>) => void
  updateCameraSettings: (patch: Partial<ScanSettings["camera"]>) => void
  resetSettings: () => void

  // Camera
  setCameraState: (state: CameraState) => void
  setFacingMode: (mode: CameraFacingMode) => void
  setCameraError: (error: string | null) => void

  // Processing
  startProcessing: () => Promise<void>
  cancelProcessing: () => void
  updateProcessingStatus: (status: Partial<ScanProcessingStatus>) => void

  // OCR
  runOcrOnPage: (pageId: string) => Promise<void>
  runOcrOnAllPages: () => Promise<void>
  cancelOcr: () => void

  // UI
  setViewMode: (mode: "grid" | "single") => void
  toggleSettings: () => void
  toggleOcrPanel: () => void
  toggleCamera: () => void
  setActivePage: (pageId: string | null) => void
  setZoom: (zoom: number) => void
  clearError: () => void

  // History
  addHistoryEntry: (entry: ScanHistoryEntry) => void
  clearHistory: () => void

  // Result
  setResult: (result: { blob: Blob; url: string } | null) => void
  clearResult: () => void

  // Reset
  reset: () => void
}

// --- Initial State ---

const initialState: ScanPdfState = {
  document: null,
  pages: [],
  activePageId: null,
  selectedPageIds: [],
  settings: DEFAULT_SCAN_SETTINGS,
  cameraState: "idle",
  facingMode: "environment",
  cameraError: null,
  processingStatus: DEFAULT_PROCESSING_STATUS,
  isProcessing: false,
  ocrResults: {},
  history: [],
  viewMode: "grid",
  showSettings: false,
  showOcrPanel: false,
  showCamera: true,
  error: null,
  zoom: 1,
  lastResult: null,
}

// --- Store ---

export const useScanPdfStore = create<ScanPdfState & { actions: ScanPdfActions }>(
  (set, get) => ({
    ...initialState,

    actions: {
      // --- Page Operations ---

      addPage: (capturedImage, source) => {
        const state = get()
        if (state.pages.some((pg) => pg.id === capturedImage.id)) return
        const existingCount = state.pages.length

        const page: ScanPageInfo = {
          id: capturedImage.id,
          index: existingCount,
          source,
          originalImage: capturedImage.originalDataUrl,
          processedImage: null,
          thumbnail: capturedImage.thumbnail,
          width: capturedImage.width,
          height: capturedImage.height,
          rotation: 0,
          filter: state.settings.enhancement.filter,
          enhancement: state.settings.enhancement,
          detectionCorners: null,
          detectionStatus: "none",
          ocrText: null,
          ocrConfidence: 0,
          ocrStatus: "pending",
          isSelected: false,
          isBlank: false,
          capturedAt: capturedImage.capturedAt,
        }

        set((s) => ({
          pages: [...s.pages, page],
          activePageId: page.id,
          document: s.document ?? {
            id: generateScanId(),
            name: `Scan ${new Date().toLocaleDateString()}`,
            pages: [],
            status: "scanning",
            createdAt: Date.now(),
            error: null,
          },
        }))

        // Auto-detect document borders if enabled
        if (state.settings.camera.autoDetect) {
          get().actions.updatePageDetection(page.id, null, "none")
        }
      },

      removePage: (pageId) => {
        set((s) => {
          const newPages = s.pages.filter((p) => p.id !== pageId)
          const newSelected = s.selectedPageIds.filter((id) => id !== pageId)
          return {
            pages: newPages.map((p, i) => ({ ...p, index: i })),
            selectedPageIds: newSelected,
            activePageId:
              s.activePageId === pageId
                ? newPages[0]?.id ?? null
                : s.activePageId,
          }
        })
      },

      removePages: (pageIds) => {
        set((s) => {
          const idSet = new Set(pageIds)
          const newPages = s.pages.filter((p) => !idSet.has(p.id))
          const newSelected = s.selectedPageIds.filter((id) => !idSet.has(id))
          return {
            pages: newPages.map((p, i) => ({ ...p, index: i })),
            selectedPageIds: newSelected,
            activePageId:
              s.activePageId && idSet.has(s.activePageId)
                ? newPages[0]?.id ?? null
                : s.activePageId,
          }
        })
      },

      clearPages: () => {
        set({
          pages: [],
          selectedPageIds: [],
          activePageId: null,
          document: null,
          ocrResults: {},
        })
      },

      reorderPages: (fromIndex, toIndex) => {
        set((s) => {
          const newPages = [...s.pages]
          const [moved] = newPages.splice(fromIndex, 1)
          if (!moved) return s
          newPages.splice(toIndex, 0, moved)
          return {
            pages: newPages.map((p, i) => ({ ...p, index: i })),
          }
        })
      },

      duplicatePage: (pageId) => {
        set((s) => {
          const page = s.pages.find((p) => p.id === pageId)
          if (!page) return s
          const newId = generateScanId()
          const duplicate: ScanPageInfo = {
            ...page,
            id: newId,
            index: page.index + 1,
            capturedAt: Date.now(),
          }
          const newPages = [...s.pages]
          newPages.splice(page.index + 1, 0, duplicate)
          return {
            pages: newPages.map((p, i) => ({ ...p, index: i })),
          }
        })
      },

      rotatePage: (pageId, degrees) => {
        set((s) => ({
          pages: s.pages.map((p) =>
            p.id === pageId
              ? { ...p, rotation: (p.rotation + degrees + 360) % 360 }
              : p
          ),
        }))
      },

      // --- Selection ---

      selectPage: (pageId) => {
        set((s) => ({
          selectedPageIds: s.selectedPageIds.includes(pageId)
            ? s.selectedPageIds
            : [...s.selectedPageIds, pageId],
          pages: s.pages.map((p) =>
            p.id === pageId ? { ...p, isSelected: true } : p
          ),
        }))
      },

      deselectPage: (pageId) => {
        set((s) => ({
          selectedPageIds: s.selectedPageIds.filter((id) => id !== pageId),
          pages: s.pages.map((p) =>
            p.id === pageId ? { ...p, isSelected: false } : p
          ),
        }))
      },

      selectAllPages: () => {
        set((s) => ({
          selectedPageIds: s.pages.map((p) => p.id),
          pages: s.pages.map((p) => ({ ...p, isSelected: true })),
        }))
      },

      deselectAllPages: () => {
        set((s) => ({
          selectedPageIds: [],
          pages: s.pages.map((p) => ({ ...p, isSelected: false })),
        }))
      },

      togglePageSelection: (pageId) => {
        const state = get()
        if (state.selectedPageIds.includes(pageId)) {
          state.actions.deselectPage(pageId)
        } else {
          state.actions.selectPage(pageId)
        }
      },

      // --- Page Editing ---

      updatePageEnhancement: (pageId, enhancement) => {
        set((s) => ({
          pages: s.pages.map((p) =>
            p.id === pageId ? { ...p, enhancement } : p
          ),
        }))
      },

      updatePageFilter: (pageId, filter) => {
        set((s) => ({
          pages: s.pages.map((p) =>
            p.id === pageId ? { ...p, filter } : p
          ),
        }))
      },

      applyCrop: (_pageId) => {
        // Crop is applied via the processing engine
        // The processedImage field is updated after processing
      },

      updatePageDetection: (pageId, corners, status) => {
        set((s) => ({
          pages: s.pages.map((p) =>
            p.id === pageId
              ? { ...p, detectionCorners: corners, detectionStatus: status }
              : p
          ),
        }))
      },

      setProcessedImage: (pageId, processedImage) => {
        set((s) => ({
          pages: s.pages.map((p) =>
            p.id === pageId ? { ...p, processedImage } : p
          ),
        }))
      },

      incrementPageRotation: (pageId, degrees) => {
        set((s) => ({
          pages: s.pages.map((p) =>
            p.id === pageId
              ? { ...p, rotation: (p.rotation + degrees + 360) % 360 }
              : p
          ),
        }))
      },

      // --- Settings ---

      updateSettings: (patch) => {
        set((s) => ({
          settings: { ...s.settings, ...patch },
        }))
      },

      updateOcrSettings: (patch) => {
        set((s) => ({
          settings: {
            ...s.settings,
            ocr: { ...s.settings.ocr, ...patch },
          },
        }))
      },

      updateOutputSettings: (patch) => {
        set((s) => ({
          settings: {
            ...s.settings,
            output: { ...s.settings.output, ...patch },
          },
        }))
      },

      updateEnhancement: (patch) => {
        set((s) => ({
          settings: {
            ...s.settings,
            enhancement: { ...s.settings.enhancement, ...patch },
          },
        }))
      },

      updateCameraSettings: (patch) => {
        set((s) => ({
          settings: {
            ...s.settings,
            camera: { ...s.settings.camera, ...patch },
          },
        }))
      },

      resetSettings: () => {
        set({ settings: DEFAULT_SCAN_SETTINGS })
      },

      // --- Camera ---

      setCameraState: (cameraState) => set({ cameraState }),

      setFacingMode: (facingMode) => set({ facingMode }),

      setCameraError: (cameraError) => set({ cameraError }),

      // --- Processing ---

      startProcessing: async () => {
        const state = get()
        if (state.pages.length === 0 || state.isProcessing) return

        set({
          isProcessing: true,
          processingStatus: {
            stage: "loading",
            progress: 0,
            message: "Starting PDF generation...",
            currentPage: 0,
            totalPages: state.pages.length,
            error: null,
          },
          error: null,
        })

        try {
          const pdfGen = getPdfEngine()
          const procEng = getProcessingEngine()

          const images: { dataUrl: string; width: number; height: number; ocrText?: string | null }[] = []

          for (let i = 0; i < state.pages.length; i++) {
            const page = state.pages[i]

            set({
              processingStatus: {
                stage: "enhancing",
                progress: Math.round(((i + 0.5) / state.pages.length) * 100),
                message: `Processing page ${i + 1} of ${state.pages.length}...`,
                currentPage: i + 1,
                totalPages: state.pages.length,
                error: null,
              },
            })

            // Process image (apply enhancements)
            let processedUrl = page.originalImage
            if (
              page.enhancement.filter !== "none" ||
              page.enhancement.brightness !== 0 ||
              page.enhancement.contrast !== 0 ||
              page.enhancement.saturation !== 0 ||
              page.enhancement.sharpness > 0
            ) {
              processedUrl = await procEng.enhance(
                page.originalImage,
                page.enhancement
              )
            }

            // Apply rotation if needed
            if (page.rotation !== 0) {
              processedUrl = await procEng.rotate(processedUrl, page.rotation)
            }

            images.push({
              dataUrl: processedUrl,
              width: page.width,
              height: page.height,
              ocrText: page.ocrText,
            })
          }

          // Generate PDF
          set({
            processingStatus: {
              stage: "generating",
              progress: 90,
              message: "Generating PDF...",
              currentPage: state.pages.length,
              totalPages: state.pages.length,
              error: null,
            },
          })

          const result = await pdfGen.createPdf({
            images,
            pageSize: state.settings.output.pageSize,
            orientation: state.settings.output.orientation,
            compression: state.settings.output.compression,
            quality: state.settings.output.quality,
            title: state.settings.output.title,
            author: state.settings.output.author,
            subject: state.settings.output.subject,
            keywords: [...state.settings.output.keywords],
            addTextLayer: state.settings.output.addTextLayer,
          })

          set({
            isProcessing: false,
            processingStatus: {
              stage: "completed",
              progress: 100,
              message: "PDF generated successfully",
              currentPage: state.pages.length,
              totalPages: state.pages.length,
              error: null,
            },
            lastResult: { blob: result.blob, url: result.url },
          })
        } catch (err) {
          set({
            isProcessing: false,
            processingStatus: {
              stage: "error",
              progress: 0,
              message: "",
              currentPage: 0,
              totalPages: 0,
              error: err instanceof Error ? err.message : "PDF generation failed",
            },
            error: err instanceof Error ? err.message : "PDF generation failed",
          })
        }
      },

      cancelProcessing: () => {
        getPdfEngine().cancel()
        getProcessingEngine().cancel()
        set({
          isProcessing: false,
          processingStatus: DEFAULT_PROCESSING_STATUS,
        })
      },

      updateProcessingStatus: (status) => {
        set((s) => ({
          processingStatus: { ...s.processingStatus, ...status },
        }))
      },

      // --- OCR ---

      runOcrOnPage: async (pageId) => {
        const state = get()
        const page = state.pages.find((p) => p.id === pageId)
        if (!page || page.ocrStatus === "running") return

        set((s) => ({
          pages: s.pages.map((p) =>
            p.id === pageId ? { ...p, ocrStatus: "running" as const } : p
          ),
        }))

        try {
          const ocr = getOcrEngine()
          if (!ocr.isInitialized) {
            await ocr.initialize(state.settings.ocr.language)
          }

          const result = await ocr.recognizeText(page.originalImage, page.index)

          set((s) => ({
            pages: s.pages.map((p) =>
              p.id === pageId
                ? {
                    ...p,
                    ocrText: result.text,
                    ocrConfidence: result.confidence,
                    ocrStatus: "done" as const,
                  }
                : p
            ),
            ocrResults: { ...s.ocrResults, [pageId]: result },
          }))
        } catch {
          set((s) => ({
            pages: s.pages.map((p) =>
              p.id === pageId ? { ...p, ocrStatus: "error" as const } : p
            ),
          }))
        }
      },

      runOcrOnAllPages: async () => {
        const state = get()
        const ocr = getOcrEngine()

        if (!ocr.isInitialized) {
          await ocr.initialize(state.settings.ocr.language)
        }

        for (const page of state.pages) {
          if (page.ocrStatus === "running") continue
          await get().actions.runOcrOnPage(page.id)
        }
      },

      cancelOcr: () => {
        getOcrEngine().cancel()
      },

      // --- UI ---

      setViewMode: (viewMode) => set({ viewMode }),

      toggleSettings: () => set((s) => ({ showSettings: !s.showSettings })),

      toggleOcrPanel: () => set((s) => ({ showOcrPanel: !s.showOcrPanel })),

      toggleCamera: () => set((s) => ({ showCamera: !s.showCamera })),

      setActivePage: (activePageId) => set({ activePageId }),

      setZoom: (zoom) => set({ zoom: Math.max(0.25, Math.min(3, zoom)) }),

      clearError: () => set({ error: null }),

      // --- History ---

      addHistoryEntry: (entry) => {
        set((s) => ({
          history: [...s.history, entry],
        }))
      },

      clearHistory: () => set({ history: [] }),

      // --- Result ---

      setResult: (result) => set({ lastResult: result }),

      clearResult: () => {
        const state = get()
        if (state.lastResult?.url) {
          URL.revokeObjectURL(state.lastResult.url)
        }
        set({ lastResult: null })
      },

      // --- Reset ---

      reset: () => {
        const state = get()
        if (state.lastResult?.url) {
          URL.revokeObjectURL(state.lastResult.url)
        }
        getOcrEngine().cancel()
        getProcessingEngine().cancel()
        getPdfEngine().cancel()
        set({ ...initialState })
      },
    },
  })
)

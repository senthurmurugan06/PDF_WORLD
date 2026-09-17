// ============================================================
// Extract Pages - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  ExtractionPagesSettings,
  ExtractionPdfDocument,
  ExtractionConversionJob,
  ExtractionConversionResult,
  ExtractionOutputFile,
  ExtractionBatchProgress,
  ExtractionHistoryEntry,
  ExtractionPageInfo,
  ExtractionGroup,
} from "@/types/extractPages"
import { DEFAULT_EXTRACTION_SETTINGS } from "@/types/extractPages"
import {
  ClientPdfExtractionEngine,
  type PdfExtractionEngine,
} from "@/lib/pdfExtractionEngine"
import { validatePdfFile } from "@/lib/fileValidation"

let engine: PdfExtractionEngine | null = null

function getEngine(): PdfExtractionEngine {
  if (!engine) engine = new ClientPdfExtractionEngine()
  return engine
}

// --- State ---

interface ExtractPagesState {
  documents: readonly ExtractionPdfDocument[]
  activeDocumentId: string | null
  selectedPages: Record<string, number[]>
  groups: Record<string, ExtractionGroup[]>
  settings: ExtractionPagesSettings
  jobs: readonly ExtractionConversionJob[]
  isProcessing: boolean
  totalProgress: number
  currentMessage: string
  error: string | null
  batchProgress: ExtractionBatchProgress | null
  currentResult: ExtractionConversionResult | null
  history: readonly ExtractionHistoryEntry[]
  showSettings: boolean
  viewMode: "grid" | "list" | "single"
  previewPageIndex: number
  zoom: number
}

// --- Actions ---

interface ExtractPagesActions {
  addDocument: (file: File, password?: string) => Promise<void>
  removeDocument: (id: string) => void
  clearDocuments: () => void
  setActiveDocument: (id: string) => void
  renameDocument: (id: string, name: string) => void
  duplicateDocument: (id: string) => void
  setDocumentPassword: (id: string, password: string) => void

  togglePageSelection: (docId: string, pageIndex: number) => void
  selectPages: (docId: string, indices: readonly number[]) => void
  deselectPages: (docId: string, indices: readonly number[]) => void
  selectAllPages: (docId: string) => void
  deselectAllPages: (docId: string) => void
  invertSelection: (docId: string) => void
  selectOddPages: (docId: string) => void
  selectEvenPages: (docId: string) => void
  selectRange: (docId: string, start: number, end: number) => void

  createGroup: (docId: string, name: string, pageIndices: readonly number[]) => void
  deleteGroup: (docId: string, groupId: string) => void
  renameGroup: (docId: string, groupId: string, name: string) => void
  movePagesToGroup: (docId: string, pageIndices: readonly number[], groupId: string) => void

  updateSettings: (patch: Partial<ExtractionPagesSettings>) => void
  resetSettings: () => void
  toggleSettings: () => void

  setViewMode: (mode: "grid" | "list" | "single") => void
  setPreviewPage: (index: number) => void
  setZoom: (zoom: number) => void

  startProcessing: () => Promise<void>
  cancelProcessing: () => void
  downloadResult: (jobId: string) => void
  retryJob: (jobId: string) => void
  clearCompletedJobs: () => void
  clearError: () => void
  reset: () => void
}

type ExtractPagesStore = ExtractPagesState & { actions: ExtractPagesActions }

// --- Helpers ---

function generateId(): string {
  return `ep_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

const GROUP_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16"]

// --- Store ---

export const useExtractPagesStore = create<ExtractPagesStore>((set, get) => ({
  documents: [],
  activeDocumentId: null,
  selectedPages: {},
  groups: {},
  settings: { ...DEFAULT_EXTRACTION_SETTINGS },
  jobs: [],
  isProcessing: false,
  totalProgress: 0,
  currentMessage: "",
  error: null,
  batchProgress: null,
  currentResult: null,
  history: [],
  showSettings: false,
  viewMode: "grid",
  previewPageIndex: 0,
  zoom: 1,

  actions: {
    // --- Document Management ---

    addDocument: async (file: File, password?: string) => {
      const validation = validatePdfFile(file)
      if (!validation.valid) {
        set({ error: validation.error || "Invalid file" })
        return
      }

      const id = generateId()
      const newDoc: ExtractionPdfDocument = {
        id,
        file,
        name: file.name,
        size: file.size,
        pageCount: 0,
        pages: [],
        selectedPages: [],
        groups: [],
        bookmarks: [],
        metadata: {
          title: null,
          author: null,
          subject: null,
          keywords: [],
          creationDate: null,
          modificationDate: null,
        },
        status: "loading",
        uploadedAt: Date.now(),
        error: null,
        password: password || null,
      }

      set((s) => ({ documents: [...s.documents, newDoc] }))

      try {
        const engineInstance = getEngine()
        const data = await engineInstance.loadPdf(file, password || undefined)

        const pages: ExtractionPageInfo[] = Array.from(
          { length: data.pageCount },
          (_, i) => ({
            index: i,
            width: data.pageWidths[i] || 0,
            height: data.pageHeights[i] || 0,
            thumbnail: null,
            rotation: 0,
            isSelected: false,
            state: "active" as const,
            isBlank: false,
            originalIndex: i,
          })
        )

        // Generate thumbnails for first 20 pages
        const thumbnailCount = Math.min(data.pageCount, 20)
        const indices = Array.from({ length: thumbnailCount }, (_, i) => i)
        try {
          const thumbnails = await engineInstance.renderThumbnails(
            file,
            indices,
            160,
            220,
            password || undefined
          )
          for (let i = 0; i < thumbnails.length; i++) {
            pages[i] = { ...pages[i], thumbnail: thumbnails[i] }
          }
        } catch {
          // Thumbnails not critical
        }

        const allSelected = Array.from({ length: data.pageCount }, (_, i) => i)

        set((s) => ({
          documents: s.documents.map((doc) =>
            doc.id === id
              ? {
                  ...doc,
                  status: "loaded",
                  pageCount: data.pageCount,
                  pages,
                  selectedPages: allSelected,
                  bookmarks: data.bookmarks,
                  metadata: data.metadata,
                }
              : doc
          ),
          selectedPages: { ...s.selectedPages, [id]: allSelected },
          activeDocumentId: s.activeDocumentId || id,
        }))
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load PDF"
        const isPasswordRequired = msg.toLowerCase().includes("password")
        set((s) => ({
          documents: s.documents.map((doc) =>
            doc.id === id
              ? {
                  ...doc,
                  status: isPasswordRequired ? "pending" : "error",
                  error: isPasswordRequired ? "Password required" : msg,
                }
              : doc
          ),
        }))
      }
    },

    removeDocument: (id) =>
      set((s) => ({
        documents: s.documents.filter((d) => d.id !== id),
        activeDocumentId: s.activeDocumentId === id ? null : s.activeDocumentId,
      })),

    clearDocuments: () =>
      set({
        documents: [],
        activeDocumentId: null,
        selectedPages: {},
        groups: {},
        jobs: [],
        history: [],
        currentResult: null,
        batchProgress: null,
      }),

    setActiveDocument: (id) => set({ activeDocumentId: id, previewPageIndex: 0 }),

    renameDocument: (id, name) =>
      set((s) => ({
        documents: s.documents.map((d) => (d.id === id ? { ...d, name } : d)),
      })),

    duplicateDocument: (id) =>
      set((s) => {
        const doc = s.documents.find((d) => d.id === id)
        if (!doc) return s
        const newId = generateId()
        return {
          documents: [
            ...s.documents,
            { ...doc, id: newId, name: `${doc.name.replace(/\.pdf$/i, "")} (copy).pdf`, uploadedAt: Date.now() },
          ],
          selectedPages: { ...s.selectedPages, [newId]: [...(s.selectedPages[id] || [])] },
          groups: { ...s.groups, [newId]: [...(s.groups[id] || [])] },
        }
      }),

    setDocumentPassword: (id, password) => {
      set((s) => ({
        documents: s.documents.map((d) =>
          d.id === id ? { ...d, password, status: "loading", error: null } : d
        ),
      }))
      const doc = get().documents.find((d) => d.id === id)
      if (doc) get().actions.addDocument(doc.file, password)
    },

    // --- Page Selection ---

    togglePageSelection: (docId, pageIndex) =>
      set((s) => {
        const current = s.selectedPages[docId] || []
        const newSelected = current.includes(pageIndex)
          ? current.filter((p) => p !== pageIndex)
          : [...current, pageIndex].sort((a, b) => a - b)
        return { selectedPages: { ...s.selectedPages, [docId]: newSelected } }
      }),

    selectPages: (docId, indices) =>
      set((s) => {
        const current = s.selectedPages[docId] || []
        const newSelected = [...new Set([...current, ...indices])].sort((a, b) => a - b)
        return { selectedPages: { ...s.selectedPages, [docId]: newSelected } }
      }),

    deselectPages: (docId, indices) =>
      set((s) => {
        const current = s.selectedPages[docId] || []
        const newSelected = current.filter((p) => !indices.includes(p))
        return { selectedPages: { ...s.selectedPages, [docId]: newSelected } }
      }),

    selectAllPages: (docId) =>
      set((s) => {
        const doc = s.documents.find((d) => d.id === docId)
        if (!doc) return s
        const allIndices = Array.from({ length: doc.pageCount }, (_, i) => i)
        return { selectedPages: { ...s.selectedPages, [docId]: allIndices } }
      }),

    deselectAllPages: (docId) =>
      set((s) => ({ selectedPages: { ...s.selectedPages, [docId]: [] } })),

    invertSelection: (docId) =>
      set((s) => {
        const doc = s.documents.find((d) => d.id === docId)
        if (!doc) return s
        const current = s.selectedPages[docId] || []
        const allIndices = Array.from({ length: doc.pageCount }, (_, i) => i)
        const newSelected = allIndices.filter((i) => !current.includes(i))
        return { selectedPages: { ...s.selectedPages, [docId]: newSelected } }
      }),

    selectOddPages: (docId) =>
      set((s) => {
        const doc = s.documents.find((d) => d.id === docId)
        if (!doc) return s
        const oddPages = Array.from({ length: doc.pageCount }, (_, i) => i).filter(
          (i) => (i + 1) % 2 === 1
        )
        return { selectedPages: { ...s.selectedPages, [docId]: oddPages } }
      }),

    selectEvenPages: (docId) =>
      set((s) => {
        const doc = s.documents.find((d) => d.id === docId)
        if (!doc) return s
        const evenPages = Array.from({ length: doc.pageCount }, (_, i) => i).filter(
          (i) => (i + 1) % 2 === 0
        )
        return { selectedPages: { ...s.selectedPages, [docId]: evenPages } }
      }),

    selectRange: (docId, start, end) =>
      set((s) => {
        const min = Math.min(start, end)
        const max = Math.max(start, end)
        const range = Array.from({ length: max - min + 1 }, (_, i) => min + i)
        return { selectedPages: { ...s.selectedPages, [docId]: range } }
      }),

    // --- Groups ---

    createGroup: (docId, name, pageIndices) =>
      set((s) => {
        const docGroups = s.groups[docId] || []
        const colorIndex = docGroups.length % GROUP_COLORS.length
        const newGroup: ExtractionGroup = {
          id: generateId(),
          name,
          pageIndices: [...pageIndices].sort((a, b) => a - b),
          color: GROUP_COLORS[colorIndex],
          createdAt: Date.now(),
        }
        return {
          groups: { ...s.groups, [docId]: [...docGroups, newGroup] },
        }
      }),

    deleteGroup: (docId, groupId) =>
      set((s) => ({
        groups: {
          ...s.groups,
          [docId]: (s.groups[docId] || []).filter((g) => g.id !== groupId),
        },
      })),

    renameGroup: (docId, groupId, name) =>
      set((s) => ({
        groups: {
          ...s.groups,
          [docId]: (s.groups[docId] || []).map((g) =>
            g.id === groupId ? { ...g, name } : g
          ),
        },
      })),

    movePagesToGroup: (docId, pageIndices, groupId) =>
      set((s) => ({
        groups: {
          ...s.groups,
          [docId]: (s.groups[docId] || []).map((g) =>
            g.id === groupId
              ? {
                  ...g,
                  pageIndices: [...new Set([...g.pageIndices, ...pageIndices])].sort(
                    (a, b) => a - b
                  ),
                }
              : g
          ),
        },
      })),

    // --- Settings ---

    updateSettings: (patch) =>
      set((s) => ({ settings: { ...s.settings, ...patch } })),

    resetSettings: () => set({ settings: { ...DEFAULT_EXTRACTION_SETTINGS } }),

    toggleSettings: () => set((s) => ({ showSettings: !s.showSettings })),

    // --- View ---

    setViewMode: (mode) => set({ viewMode: mode }),

    setPreviewPage: (index) => set({ previewPageIndex: index }),

    setZoom: (zoom) => set({ zoom: Math.max(0.5, Math.min(3, zoom)) }),

    // --- Processing ---

    startProcessing: async () => {
      const state = get()
      if (state.isProcessing) return

      const activeDoc = state.documents.find((d) => d.id === state.activeDocumentId)
      if (!activeDoc || activeDoc.status !== "loaded") {
        set({ error: "No document loaded" })
        return
      }

      const selected = state.selectedPages[activeDoc.id] || []
      if (selected.length === 0) {
        set({ error: "No pages selected for extraction" })
        return
      }

      set({ isProcessing: true, totalProgress: 0, currentMessage: "Extracting pages...", error: null, currentResult: null })

      const job: ExtractionConversionJob = {
        id: generateId(),
        documentId: activeDoc.id,
        documentName: activeDoc.name,
        status: "processing",
        progress: 0,
        message: "Extracting...",
        result: null,
        error: null,
        startedAt: Date.now(),
        completedAt: null,
      }

      set((s) => ({ jobs: [...s.jobs, job] }))

      try {
        const engineInstance = getEngine()
        const settings = state.settings
        const docGroups = state.groups[activeDoc.id] || []

        let files: readonly ExtractionOutputFile[] = []

        if (settings.outputMode === "separatePerPage") {
          files = await engineInstance.extractSeparatePerPage(
            activeDoc.file,
            selected,
            settings,
            activeDoc.password || undefined
          )
        } else if (settings.outputMode === "separatePerGroup" && docGroups.length > 0) {
          files = await engineInstance.extractSeparatePerGroup(
            activeDoc.file,
            docGroups,
            settings,
            activeDoc.password || undefined
          )
        } else {
          const output = await engineInstance.extractAsSingle(
            activeDoc.file,
            selected,
            settings,
            activeDoc.password || undefined
          )
          files = [output]
        }

        const result: ExtractionConversionResult = {
          files,
          totalSize: files.reduce((sum, f) => sum + f.estimatedSize, 0),
          totalPages: selected.length,
          extractedCount: selected.length,
        }

        set((s) => ({
          jobs: s.jobs.map((j) =>
            j.id === job.id
              ? { ...j, status: "completed", progress: 100, message: "Done", result, completedAt: Date.now() }
              : j
          ),
          currentResult: result,
        }))

        // Auto-download
        const downloadFormat = state.settings.downloadFormat
        await engineInstance.exportFiles(result.files, downloadFormat)
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Processing failed"
        set((s) => ({
          jobs: s.jobs.map((j) =>
            j.id === job.id
              ? { ...j, status: "failed", error: msg, completedAt: Date.now() }
              : j
          ),
        }))
      }

      set({ isProcessing: false, totalProgress: 100, currentMessage: "Done!", batchProgress: null })
    },

    cancelProcessing: () => {
      getEngine().cancel()
      set((s) => ({
        isProcessing: false,
        jobs: s.jobs.map((j) =>
          j.status === "queued" || j.status === "processing"
            ? { ...j, status: "cancelled", error: "Cancelled", completedAt: Date.now() }
            : j
        ),
      }))
    },

    downloadResult: (jobId) => {
      const state = get()
      const job = state.jobs.find((j) => j.id === jobId)
      if (!job?.result) return

      const format = state.settings.downloadFormat
      getEngine().exportFiles(job.result.files, format)
    },

    retryJob: (jobId) => {
      const job = get().jobs.find((j) => j.id === jobId)
      if (!job || job.status !== "failed") return
      set((s) => ({ jobs: s.jobs.filter((j) => j.id !== jobId) }))
      get().actions.startProcessing()
    },

    clearCompletedJobs: () =>
      set((s) => ({
        jobs: s.jobs.filter(
          (j) => j.status !== "completed" && j.status !== "failed" && j.status !== "cancelled"
        ),
      })),

    clearError: () => set({ error: null }),

    reset: () =>
      set({
        documents: [],
        activeDocumentId: null,
        selectedPages: {},
        groups: {},
        jobs: [],
        isProcessing: false,
        totalProgress: 0,
        currentMessage: "",
        error: null,
        batchProgress: null,
        currentResult: null,
        history: [],
        previewPageIndex: 0,
        zoom: 1,
      }),
  },
}))

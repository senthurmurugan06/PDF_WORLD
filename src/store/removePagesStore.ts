// ============================================================
// Remove Pages - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  RemovePagesSettings,
  RemovePdfDocument,
  RemoveConversionJob,
  RemoveConversionResult,
  RemoveBatchProgress,
  HistoryEntry,
  TrashEntry,
  PageState,
  RemovePageInfo,
} from "@/types/removePages"
import { DEFAULT_REMOVE_PAGES_SETTINGS } from "@/types/removePages"
import {
  ClientPdfPageManagementEngine,
  type PdfPageManagementEngine,
} from "@/lib/pdfPageManagementEngine"
import { validatePdfFile } from "@/lib/fileValidation"
import {
  createInitialStates,
  countActivePages,
  countRemovedPages,
} from "@/lib/pageUtils"

let engine: PdfPageManagementEngine | null = null

function getEngine(): PdfPageManagementEngine {
  if (!engine) engine = new ClientPdfPageManagementEngine()
  return engine
}

// --- State ---

interface RemovePagesState {
  documents: readonly RemovePdfDocument[]
  activeDocumentId: string | null
  pageStates: Record<string, PageState[]>
  selectedPages: Record<string, number[]>
  settings: RemovePagesSettings
  jobs: readonly RemoveConversionJob[]
  isProcessing: boolean
  totalProgress: number
  currentMessage: string
  error: string | null
  batchProgress: RemoveBatchProgress | null
  currentResult: RemoveConversionResult | null
  trash: readonly TrashEntry[]
  history: readonly HistoryEntry[]
  historyIndex: number
  showSettings: boolean
  showTrash: boolean
  viewMode: "grid" | "list" | "single"
  previewPageIndex: number
  zoom: number
}

// --- Actions ---

interface RemovePagesActions {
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

  removeSelectedPages: (docId: string) => void
  restorePage: (docId: string, pageIndex: number) => void
  restoreAllPages: (docId: string) => void
  clearTrash: () => void
  permanentDeletePage: (docId: string, pageIndex: number) => void

  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean

  updateSettings: (patch: Partial<RemovePagesSettings>) => void
  resetSettings: () => void
  toggleSettings: () => void
  toggleTrash: () => void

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

type RemovePagesStore = RemovePagesState & { actions: RemovePagesActions }

// --- Helpers ---

function generateId(): string {
  return `rp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

// --- Store ---

export const useRemovePagesStore = create<RemovePagesStore>((set, get) => ({
  documents: [],
  activeDocumentId: null,
  pageStates: {},
  selectedPages: {},
  settings: { ...DEFAULT_REMOVE_PAGES_SETTINGS },
  jobs: [],
  isProcessing: false,
  totalProgress: 0,
  currentMessage: "",
  error: null,
  batchProgress: null,
  currentResult: null,
  trash: [],
  history: [],
  historyIndex: -1,
  showSettings: false,
  showTrash: false,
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
      const newDoc: RemovePdfDocument = {
        id,
        file,
        name: file.name,
        size: file.size,
        pageCount: 0,
        pages: [],
        selectedPages: [],
        removedPages: [],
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

        const pages: RemovePageInfo[] = Array.from(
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
          pageStates: { ...s.pageStates, [id]: createInitialStates(data.pageCount) },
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
        pageStates: {},
        selectedPages: {},
        jobs: [],
        trash: [],
        history: [],
        historyIndex: -1,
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
          pageStates: { ...s.pageStates, [newId]: [...(s.pageStates[id] || [])] },
          selectedPages: { ...s.selectedPages, [newId]: [...(s.selectedPages[id] || [])] },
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
        const states = s.pageStates[docId] || []
        const allActive = states
          .map((state, index) => (state === "active" ? index : -1))
          .filter((i) => i >= 0)
        return { selectedPages: { ...s.selectedPages, [docId]: allActive } }
      }),

    deselectAllPages: (docId) =>
      set((s) => ({ selectedPages: { ...s.selectedPages, [docId]: [] } })),

    invertSelection: (docId) =>
      set((s) => {
        const doc = s.documents.find((d) => d.id === docId)
        if (!doc) return s
        const states = s.pageStates[docId] || []
        const current = s.selectedPages[docId] || []
        const allActive = states
          .map((state, index) => (state === "active" ? index : -1))
          .filter((i) => i >= 0)
        const newSelected = allActive.filter((i) => !current.includes(i))
        return { selectedPages: { ...s.selectedPages, [docId]: newSelected } }
      }),

    selectOddPages: (docId) =>
      set((s) => {
        const doc = s.documents.find((d) => d.id === docId)
        if (!doc) return s
        const states = s.pageStates[docId] || []
        const oddPages = states
          .map((state, index) => (state === "active" && (index + 1) % 2 === 1 ? index : -1))
          .filter((i) => i >= 0)
        return { selectedPages: { ...s.selectedPages, [docId]: oddPages } }
      }),

    selectEvenPages: (docId) =>
      set((s) => {
        const doc = s.documents.find((d) => d.id === docId)
        if (!doc) return s
        const states = s.pageStates[docId] || []
        const evenPages = states
          .map((state, index) => (state === "active" && (index + 1) % 2 === 0 ? index : -1))
          .filter((i) => i >= 0)
        return { selectedPages: { ...s.selectedPages, [docId]: evenPages } }
      }),

    selectRange: (docId, start, end) =>
      set((s) => {
        const min = Math.min(start, end)
        const max = Math.max(start, end)
        const range = Array.from({ length: max - min + 1 }, (_, i) => min + i)
        return { selectedPages: { ...s.selectedPages, [docId]: range } }
      }),

    // --- Page Removal ---

    removeSelectedPages: (docId) =>
      set((s) => {
        const selected = s.selectedPages[docId] || []
        const states = [...(s.pageStates[docId] || [])]
        const newTrash: TrashEntry[] = []

        for (const pageIndex of selected) {
          if (states[pageIndex] === "active") {
            states[pageIndex] = "removed"
            newTrash.push({
              pageIndex,
              documentId: docId,
              removedAt: Date.now(),
              thumbnail: s.documents.find((d) => d.id === docId)?.pages[pageIndex]?.thumbnail || null,
            })
          }
        }

        // Add history entry
        const historyEntry: HistoryEntry = {
          id: generateId(),
          type: "remove",
          timestamp: Date.now(),
          description: `Removed ${selected.length} page(s)`,
          affectedPages: selected,
          previousStates: selected.map(() => "active" as const),
          newStates: selected.map(() => "removed" as const),
        }

        const newHistory = s.history.slice(0, s.historyIndex + 1)
        newHistory.push(historyEntry)

        return {
          pageStates: { ...s.pageStates, [docId]: states },
          selectedPages: { ...s.selectedPages, [docId]: [] },
          trash: [...s.trash, ...newTrash],
          history: newHistory,
          historyIndex: newHistory.length - 1,
        }
      }),

    restorePage: (docId, pageIndex) =>
      set((s) => {
        const states = [...(s.pageStates[docId] || [])]
        if (states[pageIndex] === "removed") {
          states[pageIndex] = "active"
        }

        const historyEntry: HistoryEntry = {
          id: generateId(),
          type: "restore",
          timestamp: Date.now(),
          description: `Restored page ${pageIndex + 1}`,
          affectedPages: [pageIndex],
          previousStates: ["removed"],
          newStates: ["active"],
        }

        const newHistory = s.history.slice(0, s.historyIndex + 1)
        newHistory.push(historyEntry)

        return {
          pageStates: { ...s.pageStates, [docId]: states },
          trash: s.trash.filter(
            (t) => !(t.documentId === docId && t.pageIndex === pageIndex)
          ),
          history: newHistory,
          historyIndex: newHistory.length - 1,
        }
      }),

    restoreAllPages: (docId) =>
      set((s) => {
        const states = (s.pageStates[docId] || []).map(() => "active" as const)
        const removedCount = s.trash.filter((t) => t.documentId === docId).length

        const historyEntry: HistoryEntry = {
          id: generateId(),
          type: "restore",
          timestamp: Date.now(),
          description: `Restored all ${removedCount} removed page(s)`,
          affectedPages: s.trash.filter((t) => t.documentId === docId).map((t) => t.pageIndex),
          previousStates: Array.from({ length: removedCount }, () => "removed" as const),
          newStates: Array.from({ length: removedCount }, () => "active" as const),
        }

        const newHistory = s.history.slice(0, s.historyIndex + 1)
        newHistory.push(historyEntry)

        return {
          pageStates: { ...s.pageStates, [docId]: states },
          trash: s.trash.filter((t) => t.documentId !== docId),
          history: newHistory,
          historyIndex: newHistory.length - 1,
        }
      }),

    clearTrash: () =>
      set((s) => {
        const docIds = [...new Set(s.trash.map((t) => t.documentId))]
        const newPageStates = { ...s.pageStates }
        for (const docId of docIds) {
          if (newPageStates[docId]) {
            newPageStates[docId] = newPageStates[docId].map(() => "active" as const)
          }
        }
        return { trash: [], pageStates: newPageStates }
      }),

    permanentDeletePage: (docId, pageIndex) =>
      set((s) => ({
        trash: s.trash.filter(
          (t) => !(t.documentId === docId && t.pageIndex === pageIndex)
        ),
      })),

    // --- Undo/Redo ---

    undo: () =>
      set((s) => {
        if (s.historyIndex < 0) return s
        const entry = s.history[s.historyIndex]
        if (!entry) return s

        const newPageStates = { ...s.pageStates }
        const docId = s.activeDocumentId
        if (docId && newPageStates[docId]) {
          const states = [...newPageStates[docId]]
          for (let i = 0; i < entry.affectedPages.length; i++) {
            const pageIndex = entry.affectedPages[i]
            states[pageIndex] = entry.previousStates[i]
          }
          newPageStates[docId] = states
        }

        return {
          pageStates: newPageStates,
          historyIndex: s.historyIndex - 1,
        }
      }),

    redo: () =>
      set((s) => {
        if (s.historyIndex >= s.history.length - 1) return s
        const entry = s.history[s.historyIndex + 1]
        if (!entry) return s

        const newPageStates = { ...s.pageStates }
        const docId = s.activeDocumentId
        if (docId && newPageStates[docId]) {
          const states = [...newPageStates[docId]]
          for (let i = 0; i < entry.affectedPages.length; i++) {
            const pageIndex = entry.affectedPages[i]
            states[pageIndex] = entry.newStates[i]
          }
          newPageStates[docId] = states
        }

        return {
          pageStates: newPageStates,
          historyIndex: s.historyIndex + 1,
        }
      }),

    canUndo: () => {
      const s = get()
      return s.historyIndex >= 0
    },

    canRedo: () => {
      const s = get()
      return s.historyIndex < s.history.length - 1
    },

    // --- Settings ---

    updateSettings: (patch) =>
      set((s) => ({ settings: { ...s.settings, ...patch } })),

    resetSettings: () => set({ settings: { ...DEFAULT_REMOVE_PAGES_SETTINGS } }),

    toggleSettings: () => set((s) => ({ showSettings: !s.showSettings })),

    toggleTrash: () => set((s) => ({ showTrash: !s.showTrash })),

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

      const docStates = state.pageStates[activeDoc.id] || []
      const removedCount = countRemovedPages(docStates)

      if (removedCount === 0) {
        set({ error: "No pages selected for removal" })
        return
      }

      set({ isProcessing: true, totalProgress: 0, currentMessage: "Processing...", error: null, currentResult: null })

      const job: RemoveConversionJob = {
        id: generateId(),
        documentId: activeDoc.id,
        documentName: activeDoc.name,
        status: "processing",
        progress: 0,
        message: "Removing pages...",
        result: null,
        error: null,
        startedAt: Date.now(),
        completedAt: null,
      }

      set((s) => ({ jobs: [...s.jobs, job] }))

      try {
        const engineInstance = getEngine()
        const output = await engineInstance.removePages(
          activeDoc.file,
          docStates,
          state.settings,
          activeDoc.password || undefined
        )

        const result: RemoveConversionResult = {
          files: [output],
          totalSize: output.estimatedSize,
          totalPages: countActivePages(docStates),
          removedCount,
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
        const outputFormat = state.settings.outputFormat
        await engineInstance.exportFiles(result.files, outputFormat)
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

      const format = state.settings.outputFormat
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
        pageStates: {},
        selectedPages: {},
        jobs: [],
        isProcessing: false,
        totalProgress: 0,
        currentMessage: "",
        error: null,
        batchProgress: null,
        currentResult: null,
        trash: [],
        history: [],
        historyIndex: -1,
        previewPageIndex: 0,
        zoom: 1,
      }),
  },
}))

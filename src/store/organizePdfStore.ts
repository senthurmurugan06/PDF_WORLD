// ============================================================
// Organize PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  OrganizePdfSettings,
  OrganizePdfDocument,
  OrganizeConversionJob,
  OrganizeConversionResult,
  OrganizeBatchProgress,
  OrganizeHistoryEntry,
  OrganizePageInfo,
  OrganizeTrashEntry,
  OrganizeContextMenuState,
  OrganizePageState,
  OrganizeDocumentStats,
} from "@/types/organizePdf"
import { DEFAULT_ORGANIZE_SETTINGS } from "@/types/organizePdf"
import {
  ClientPdfDocumentEngine,
  type PdfDocumentEngine,
} from "@/lib/pdfDocumentEngine"
import { validatePdfFile } from "@/lib/fileValidation"

let engine: PdfDocumentEngine | null = null

function getEngine(): PdfDocumentEngine {
  if (!engine) engine = new ClientPdfDocumentEngine()
  return engine
}

// --- State ---

interface OrganizePdfState {
  documents: readonly OrganizePdfDocument[]
  activeDocumentId: string | null
  selectedPages: Record<string, number[]>
  pageStates: Record<string, OrganizePageState[]>
  pageOrder: Record<string, number[]>
  pageRotations: Record<string, number[]>
  settings: OrganizePdfSettings
  jobs: readonly OrganizeConversionJob[]
  isProcessing: boolean
  totalProgress: number
  currentMessage: string
  error: string | null
  batchProgress: OrganizeBatchProgress | null
  currentResult: OrganizeConversionResult | null
  trash: readonly OrganizeTrashEntry[]
  history: readonly OrganizeHistoryEntry[]
  historyIndex: number
  showSettings: boolean
  showTrash: boolean
  showHistory: boolean
  showInspector: boolean
  viewMode: "grid" | "list" | "single"
  previewPageIndex: number
  zoom: number
  contextMenu: OrganizeContextMenuState
  stats: OrganizeDocumentStats
}

// --- Actions ---

interface OrganizePdfActions {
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

  rotateSelectedPages: (docId: string, degrees: number) => void
  deleteSelectedPages: (docId: string) => void
  duplicateSelectedPages: (docId: string) => void
  restorePage: (docId: string, pageIndex: number) => void
  restoreAllPages: (docId: string) => void
  clearTrash: () => void

  reorderPages: (docId: string, fromIndex: number, toIndex: number) => void
  movePages: (docId: string, fromIndices: readonly number[], toIndex: number) => void

  undo: () => void
  redo: () => void

  updateSettings: (patch: Partial<OrganizePdfSettings>) => void
  resetSettings: () => void
  toggleSettings: () => void
  toggleTrash: () => void
  toggleHistory: () => void
  toggleInspector: () => void

  setViewMode: (mode: "grid" | "list" | "single") => void
  setPreviewPage: (index: number) => void
  setZoom: (zoom: number) => void

  openContextMenu: (docId: string, pageIndex: number, x: number, y: number) => void
  closeContextMenu: () => void

  startProcessing: () => Promise<void>
  cancelProcessing: () => void
  downloadResult: (jobId: string) => void
  retryJob: (jobId: string) => void
  clearCompletedJobs: () => void
  clearError: () => void
  reset: () => void
}

type OrganizePdfStore = OrganizePdfState & { actions: OrganizePdfActions }

// --- Helpers ---

function generateId(): string {
  return `org_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function computeStats(
  documents: readonly OrganizePdfDocument[],
  activeDocumentId: string | null,
  pageStates: Record<string, OrganizePageState[]>,
  pageOrder: Record<string, number[]>,
  _pageRotations: Record<string, number[]>
): OrganizeDocumentStats {
  const doc = documents.find((d) => d.id === activeDocumentId)
  if (!doc) {
    return { originalPages: 0, currentPages: 0, deletedPages: 0, insertedPages: 0, duplicatedPages: 0, estimatedOutputSize: 0 }
  }

  const states = pageStates[doc.id] || []
  const order = pageOrder[doc.id] || Array.from({ length: doc.pageCount }, (_, i) => i)
  const deletedPages = states.filter((s) => s === "removed").length
  const currentPages = order.filter((idx) => states[idx] !== "removed").length

  return {
    originalPages: doc.pageCount,
    currentPages,
    deletedPages,
    insertedPages: 0,
    duplicatedPages: Math.max(0, order.length - doc.pageCount),
    estimatedOutputSize: doc.size * (currentPages / Math.max(doc.pageCount, 1)),
  }
}

// --- Store ---

export const useOrganizePdfStore = create<OrganizePdfStore>((set, get) => ({
  documents: [],
  activeDocumentId: null,
  selectedPages: {},
  pageStates: {},
  pageOrder: {},
  pageRotations: {},
  settings: { ...DEFAULT_ORGANIZE_SETTINGS },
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
  showHistory: false,
  showInspector: false,
  viewMode: "grid",
  previewPageIndex: 0,
  zoom: 1,
  contextMenu: { isOpen: false, x: 0, y: 0, pageIndex: -1, docId: "" },
  stats: { originalPages: 0, currentPages: 0, deletedPages: 0, insertedPages: 0, duplicatedPages: 0, estimatedOutputSize: 0 },

  actions: {
    // --- Document Management ---

    addDocument: async (file: File, password?: string) => {
      const validation = validatePdfFile(file)
      if (!validation.valid) {
        set({ error: validation.error || "Invalid file" })
        return
      }

      const id = generateId()
      const newDoc: OrganizePdfDocument = {
        id,
        file,
        name: file.name,
        size: file.size,
        pageCount: 0,
        pages: [],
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

        const pages: OrganizePageInfo[] = Array.from(
          { length: data.pageCount },
          (_, i) => ({
            index: i,
            width: data.pageWidths[i] || 0,
            height: data.pageHeights[i] || 0,
            thumbnail: null,
            rotation: 0,
            originalIndex: i,
            state: "active" as const,
            isBlank: false,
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

        const pageOrder = Array.from({ length: data.pageCount }, (_, i) => i)
        const pageRotations = Array.from({ length: data.pageCount }, () => 0)
        const pageStatesArr: OrganizePageState[] = Array.from({ length: data.pageCount }, () => "active")

        set((s) => {
          const newDocuments = s.documents.map((doc) =>
            doc.id === id
              ? {
                  ...doc,
                  status: "loaded" as const,
                  pageCount: data.pageCount,
                  pages,
                  bookmarks: data.bookmarks,
                  metadata: data.metadata,
                }
              : doc
          )
          return {
            documents: newDocuments,
            pageStates: { ...s.pageStates, [id]: pageStatesArr },
            pageOrder: { ...s.pageOrder, [id]: pageOrder },
            pageRotations: { ...s.pageRotations, [id]: pageRotations },
            selectedPages: { ...s.selectedPages, [id]: [] },
            activeDocumentId: s.activeDocumentId || id,
            stats: computeStats(newDocuments, s.activeDocumentId || id, { ...s.pageStates, [id]: pageStatesArr }, { ...s.pageOrder, [id]: pageOrder }, { ...s.pageRotations, [id]: pageRotations }),
          }
        })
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
      set((s) => {
        const newDocuments = s.documents.filter((d) => d.id !== id)
        const newPageStates = { ...s.pageStates }
        const newPageOrder = { ...s.pageOrder }
        const newPageRotations = { ...s.pageRotations }
        const newSelectedPages = { ...s.selectedPages }
        delete newPageStates[id]
        delete newPageOrder[id]
        delete newPageRotations[id]
        delete newSelectedPages[id]
        const newActiveId = s.activeDocumentId === id ? (newDocuments[0]?.id || null) : s.activeDocumentId
        return {
          documents: newDocuments,
          activeDocumentId: newActiveId,
          pageStates: newPageStates,
          pageOrder: newPageOrder,
          pageRotations: newPageRotations,
          selectedPages: newSelectedPages,
          stats: computeStats(newDocuments, newActiveId, newPageStates, newPageOrder, newPageRotations),
        }
      }),

    clearDocuments: () =>
      set({
        documents: [],
        activeDocumentId: null,
        pageStates: {},
        pageOrder: {},
        pageRotations: {},
        selectedPages: {},
        jobs: [],
        trash: [],
        history: [],
        historyIndex: -1,
        currentResult: null,
        batchProgress: null,
        stats: { originalPages: 0, currentPages: 0, deletedPages: 0, insertedPages: 0, duplicatedPages: 0, estimatedOutputSize: 0 },
      }),

    setActiveDocument: (id) =>
      set((s) => ({
        activeDocumentId: id,
        previewPageIndex: 0,
        stats: computeStats(s.documents, id, s.pageStates, s.pageOrder, s.pageRotations),
      })),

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
          pageOrder: { ...s.pageOrder, [newId]: [...(s.pageOrder[id] || [])] },
          pageRotations: { ...s.pageRotations, [newId]: [...(s.pageRotations[id] || [])] },
          selectedPages: { ...s.selectedPages, [newId]: [] },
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

    // --- Page Operations ---

    rotateSelectedPages: (docId, degrees) =>
      set((s) => {
        const selected = s.selectedPages[docId] || []
        const rotations = [...(s.pageRotations[docId] || [])]
        for (const idx of selected) {
          rotations[idx] = ((rotations[idx] || 0) + degrees + 360) % 360
        }

        const historyEntry: OrganizeHistoryEntry = {
          id: generateId(),
          type: "rotate",
          timestamp: Date.now(),
          description: `Rotated ${selected.length} page(s) ${degrees}°`,
          documentId: docId,
          affectedPageIndices: selected,
          previousPageOrder: [...(s.pageOrder[docId] || [])],
          newPageOrder: [...(s.pageOrder[docId] || [])],
          previousRotations: selected.map((idx) => (s.pageRotations[docId] || [])[idx] || 0),
          newRotations: selected.map((idx) => rotations[idx]),
        }

        const newHistory = s.history.slice(0, s.historyIndex + 1)
        newHistory.push(historyEntry)

        const newPageRotations = { ...s.pageRotations, [docId]: rotations }
        return {
          pageRotations: newPageRotations,
          history: newHistory,
          historyIndex: newHistory.length - 1,
          stats: computeStats(s.documents, s.activeDocumentId, s.pageStates, s.pageOrder, newPageRotations),
        }
      }),

    deleteSelectedPages: (docId) =>
      set((s) => {
        const selected = s.selectedPages[docId] || []
        const states = [...(s.pageStates[docId] || [])]
        const newTrash: OrganizeTrashEntry[] = []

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

        const historyEntry: OrganizeHistoryEntry = {
          id: generateId(),
          type: "delete",
          timestamp: Date.now(),
          description: `Deleted ${selected.length} page(s)`,
          documentId: docId,
          affectedPageIndices: selected,
          previousPageOrder: [...(s.pageOrder[docId] || [])],
          newPageOrder: [...(s.pageOrder[docId] || [])],
          previousRotations: selected.map(() => 0),
          newRotations: selected.map(() => 0),
        }

        const newHistory = s.history.slice(0, s.historyIndex + 1)
        newHistory.push(historyEntry)

        const newPageStates = { ...s.pageStates, [docId]: states }
        return {
          pageStates: newPageStates,
          selectedPages: { ...s.selectedPages, [docId]: [] },
          trash: [...s.trash, ...newTrash],
          history: newHistory,
          historyIndex: newHistory.length - 1,
          stats: computeStats(s.documents, s.activeDocumentId, newPageStates, s.pageOrder, s.pageRotations),
        }
      }),

    duplicateSelectedPages: (docId) =>
      set((s) => {
        const selected = s.selectedPages[docId] || []
        const order = [...(s.pageOrder[docId] || [])]
        const rotations = [...(s.pageRotations[docId] || [])]
        const states = [...(s.pageStates[docId] || [])]

        // Insert duplicates right after each selected page (in reverse to maintain indices)
        const sortedSelected = [...selected].sort((a, b) => b - a)
        for (const idx of sortedSelected) {
          order.splice(idx + 1, 0, idx)
          rotations.splice(idx + 1, 0, rotations[idx] || 0)
          states.splice(idx + 1, 0, states[idx] || "active")
        }

        const historyEntry: OrganizeHistoryEntry = {
          id: generateId(),
          type: "duplicate",
          timestamp: Date.now(),
          description: `Duplicated ${selected.length} page(s)`,
          documentId: docId,
          affectedPageIndices: selected,
          previousPageOrder: [...(s.pageOrder[docId] || [])],
          newPageOrder: order,
          previousRotations: selected.map((idx) => (s.pageRotations[docId] || [])[idx] || 0),
          newRotations: selected.map((idx) => rotations[idx]),
        }

        const newHistory = s.history.slice(0, s.historyIndex + 1)
        newHistory.push(historyEntry)

        const newPageOrder = { ...s.pageOrder, [docId]: order }
        const newPageRotations = { ...s.pageRotations, [docId]: rotations }
        const newPageStates = { ...s.pageStates, [docId]: states }
        return {
          pageOrder: newPageOrder,
          pageRotations: newPageRotations,
          pageStates: newPageStates,
          history: newHistory,
          historyIndex: newHistory.length - 1,
          stats: computeStats(s.documents, s.activeDocumentId, newPageStates, newPageOrder, newPageRotations),
        }
      }),

    restorePage: (docId, pageIndex) =>
      set((s) => {
        const states = [...(s.pageStates[docId] || [])]
        if (states[pageIndex] === "removed") {
          states[pageIndex] = "active"
        }

        const historyEntry: OrganizeHistoryEntry = {
          id: generateId(),
          type: "restore",
          timestamp: Date.now(),
          description: `Restored page ${pageIndex + 1}`,
          documentId: docId,
          affectedPageIndices: [pageIndex],
          previousPageOrder: [...(s.pageOrder[docId] || [])],
          newPageOrder: [...(s.pageOrder[docId] || [])],
          previousRotations: [],
          newRotations: [],
        }

        const newHistory = s.history.slice(0, s.historyIndex + 1)
        newHistory.push(historyEntry)

        const newPageStates = { ...s.pageStates, [docId]: states }
        return {
          pageStates: newPageStates,
          trash: s.trash.filter(
            (t) => !(t.documentId === docId && t.pageIndex === pageIndex)
          ),
          history: newHistory,
          historyIndex: newHistory.length - 1,
          stats: computeStats(s.documents, s.activeDocumentId, newPageStates, s.pageOrder, s.pageRotations),
        }
      }),

    restoreAllPages: (docId) =>
      set((s) => {
        const states = (s.pageStates[docId] || []).map(() => "active" as const)
        const removedCount = s.trash.filter((t) => t.documentId === docId).length

        const historyEntry: OrganizeHistoryEntry = {
          id: generateId(),
          type: "restore",
          timestamp: Date.now(),
          description: `Restored all ${removedCount} removed page(s)`,
          documentId: docId,
          affectedPageIndices: s.trash.filter((t) => t.documentId === docId).map((t) => t.pageIndex),
          previousPageOrder: [...(s.pageOrder[docId] || [])],
          newPageOrder: [...(s.pageOrder[docId] || [])],
          previousRotations: Array.from({ length: removedCount }, () => 0),
          newRotations: Array.from({ length: removedCount }, () => 0),
        }

        const newHistory = s.history.slice(0, s.historyIndex + 1)
        newHistory.push(historyEntry)

        const newPageStates = { ...s.pageStates, [docId]: states }
        return {
          pageStates: newPageStates,
          trash: s.trash.filter((t) => t.documentId !== docId),
          history: newHistory,
          historyIndex: newHistory.length - 1,
          stats: computeStats(s.documents, s.activeDocumentId, newPageStates, s.pageOrder, s.pageRotations),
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

    // --- Reorder ---

    reorderPages: (docId, fromIndex, toIndex) =>
      set((s) => {
        const order = [...(s.pageOrder[docId] || [])]
        if (fromIndex < 0 || fromIndex >= order.length) return s
        const [item] = order.splice(fromIndex, 1)
        order.splice(toIndex > fromIndex ? toIndex - 1 : toIndex, 0, item)

        const historyEntry: OrganizeHistoryEntry = {
          id: generateId(),
          type: "reorder",
          timestamp: Date.now(),
          description: `Moved page from position ${fromIndex + 1} to ${toIndex + 1}`,
          documentId: docId,
          affectedPageIndices: [fromIndex, toIndex],
          previousPageOrder: [...(s.pageOrder[docId] || [])],
          newPageOrder: order,
          previousRotations: [],
          newRotations: [],
        }

        const newHistory = s.history.slice(0, s.historyIndex + 1)
        newHistory.push(historyEntry)

        const newPageOrder = { ...s.pageOrder, [docId]: order }
        return {
          pageOrder: newPageOrder,
          history: newHistory,
          historyIndex: newHistory.length - 1,
          stats: computeStats(s.documents, s.activeDocumentId, s.pageStates, newPageOrder, s.pageRotations),
        }
      }),

    movePages: (docId, fromIndices, toIndex) =>
      set((s) => {
        const order = [...(s.pageOrder[docId] || [])]
        const sortedFrom = [...fromIndices].sort((a, b) => a - b)
        const pagesToMove = sortedFrom.map((i) => order[i]).filter((v) => v !== undefined)

        // Remove from original positions (reverse order to maintain indices)
        const remaining = order.filter((_, i) => !sortedFrom.includes(i))
        // Insert at target
        remaining.splice(toIndex, 0, ...pagesToMove)

        const historyEntry: OrganizeHistoryEntry = {
          id: generateId(),
          type: "move",
          timestamp: Date.now(),
          description: `Moved ${fromIndices.length} page(s) to position ${toIndex + 1}`,
          documentId: docId,
          affectedPageIndices: fromIndices,
          previousPageOrder: [...(s.pageOrder[docId] || [])],
          newPageOrder: remaining,
          previousRotations: [],
          newRotations: [],
        }

        const newHistory = s.history.slice(0, s.historyIndex + 1)
        newHistory.push(historyEntry)

        const newPageOrder = { ...s.pageOrder, [docId]: remaining }
        return {
          pageOrder: newPageOrder,
          history: newHistory,
          historyIndex: newHistory.length - 1,
          stats: computeStats(s.documents, s.activeDocumentId, s.pageStates, newPageOrder, s.pageRotations),
        }
      }),

    // --- Undo/Redo ---

    undo: () =>
      set((s) => {
        if (s.historyIndex < 0) return s
        const entry = s.history[s.historyIndex]
        if (!entry) return s

        const docId = entry.documentId
        const newPageOrder = { ...s.pageOrder }
        const newPageRotations = { ...s.pageRotations }
        const newPageStates = { ...s.pageStates }

        if (entry.type === "reorder" || entry.type === "move" || entry.type === "duplicate") {
          newPageOrder[docId] = [...entry.previousPageOrder]
        }
        if (entry.type === "rotate") {
          const rotations = [...(newPageRotations[docId] || [])]
          for (let i = 0; i < entry.affectedPageIndices.length; i++) {
            const idx = entry.affectedPageIndices[i]
            rotations[idx] = entry.previousRotations[i] as number
          }
          newPageRotations[docId] = rotations
        }
        if (entry.type === "delete") {
          const states = [...(newPageStates[docId] || [])]
          for (const idx of entry.affectedPageIndices) {
            states[idx] = "active"
          }
          newPageStates[docId] = states
        }

        return {
          pageOrder: newPageOrder,
          pageRotations: newPageRotations,
          pageStates: newPageStates,
          historyIndex: s.historyIndex - 1,
          trash: entry.type === "delete"
            ? s.trash.filter((t) => !(t.documentId === docId && entry.affectedPageIndices.includes(t.pageIndex)))
            : s.trash,
          stats: computeStats(s.documents, s.activeDocumentId, newPageStates, newPageOrder, newPageRotations),
        }
      }),

    redo: () =>
      set((s) => {
        if (s.historyIndex >= s.history.length - 1) return s
        const entry = s.history[s.historyIndex + 1]
        if (!entry) return s

        const docId = entry.documentId
        const newPageOrder = { ...s.pageOrder }
        const newPageRotations = { ...s.pageRotations }
        const newPageStates = { ...s.pageStates }

        if (entry.type === "reorder" || entry.type === "move" || entry.type === "duplicate") {
          newPageOrder[docId] = [...entry.newPageOrder]
        }
        if (entry.type === "rotate") {
          const rotations = [...(newPageRotations[docId] || [])]
          for (let i = 0; i < entry.affectedPageIndices.length; i++) {
            const idx = entry.affectedPageIndices[i]
            rotations[idx] = entry.newRotations[i] as number
          }
          newPageRotations[docId] = rotations
        }
        if (entry.type === "delete") {
          const states = [...(newPageStates[docId] || [])]
          for (const idx of entry.affectedPageIndices) {
            states[idx] = "removed"
          }
          newPageStates[docId] = states
        }

        return {
          pageOrder: newPageOrder,
          pageRotations: newPageRotations,
          pageStates: newPageStates,
          historyIndex: s.historyIndex + 1,
          stats: computeStats(s.documents, s.activeDocumentId, newPageStates, newPageOrder, newPageRotations),
        }
      }),

    // --- Settings ---

    updateSettings: (patch) =>
      set((s) => ({ settings: { ...s.settings, ...patch } })),

    resetSettings: () => set({ settings: { ...DEFAULT_ORGANIZE_SETTINGS } }),

    toggleSettings: () => set((s) => ({ showSettings: !s.showSettings })),

    toggleTrash: () => set((s) => ({ showTrash: !s.showTrash })),

    toggleHistory: () => set((s) => ({ showHistory: !s.showHistory })),

    toggleInspector: () => set((s) => ({ showInspector: !s.showInspector })),

    // --- View ---

    setViewMode: (mode) => set({ viewMode: mode }),

    setPreviewPage: (index) => set({ previewPageIndex: index }),

    setZoom: (zoom) => set({ zoom: Math.max(0.25, Math.min(3, zoom)) }),

    // --- Context Menu ---

    openContextMenu: (docId, pageIndex, x, y) =>
      set({ contextMenu: { isOpen: true, x, y, pageIndex, docId } }),

    closeContextMenu: () =>
      set({ contextMenu: { isOpen: false, x: 0, y: 0, pageIndex: -1, docId: "" } }),

    // --- Processing ---

    startProcessing: async () => {
      const state = get()
      if (state.isProcessing) return

      const activeDoc = state.documents.find((d) => d.id === state.activeDocumentId)
      if (!activeDoc || activeDoc.status !== "loaded") {
        set({ error: "No document loaded" })
        return
      }

      set({ isProcessing: true, totalProgress: 0, currentMessage: "Saving document...", error: null, currentResult: null })

      const job: OrganizeConversionJob = {
        id: generateId(),
        documentId: activeDoc.id,
        documentName: activeDoc.name,
        status: "processing",
        progress: 0,
        message: "Saving...",
        result: null,
        error: null,
        startedAt: Date.now(),
        completedAt: null,
      }

      set((s) => ({ jobs: [...s.jobs, job] }))

      try {
        const engineInstance = getEngine()
        const order = state.pageOrder[activeDoc.id] || Array.from({ length: activeDoc.pageCount }, (_, i) => i)
        const rotations = state.pageRotations[activeDoc.id] || Array.from({ length: activeDoc.pageCount }, () => 0)
        const states = state.pageStates[activeDoc.id] || Array.from({ length: activeDoc.pageCount }, () => "active" as const)

        const output = await engineInstance.saveDocument(
          activeDoc.file,
          order,
          rotations,
          states,
          state.settings,
          activeDoc.password || undefined
        )

        const result: OrganizeConversionResult = {
          files: [output],
          totalSize: output.estimatedSize,
          totalPages: order.filter((idx) => states[idx] !== "removed").length,
          documentCount: 1,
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
      getEngine().exportFiles(job.result.files, state.settings.outputFormat)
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
        pageStates: {},
        pageOrder: {},
        pageRotations: {},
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
        contextMenu: { isOpen: false, x: 0, y: 0, pageIndex: -1, docId: "" },
        stats: { originalPages: 0, currentPages: 0, deletedPages: 0, insertedPages: 0, duplicatedPages: 0, estimatedOutputSize: 0 },
      }),
  },
}))

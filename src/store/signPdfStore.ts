// ============================================================
// Sign PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  SignPdfFileInfo,
  SignPdfJob,
  SignExportSettings,
  SignToolbarTool,
  SignPdfStore,
} from "@/types/signPdf"
import {
  DEFAULT_SIGN_PDF_STATE,
} from "@/types/signPdf"
import {
  createPdfSignatureEngine,
  type PdfSignatureEngine,
} from "@/lib/pdfSignatureEngine"

let engine: PdfSignatureEngine | null = null
function getEngine(): PdfSignatureEngine {
  if (!engine) engine = createPdfSignatureEngine()
  return engine
}

function generateId(): string {
  return `sign_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function generateOutputName(originalName: string, settings: SignExportSettings): string {
  if (settings.customFileName) return `${settings.customFileName}.pdf`
  const base = originalName.replace(/\.pdf$/i, "")
  return `${base}_signed.pdf`
}

export const useSignPdfStore = create<SignPdfStore>((set, get) => ({
  ...DEFAULT_SIGN_PDF_STATE,

  actions: {
    addFile: async (file: File) => {
      const id = generateId()
      const newFile: SignPdfFileInfo = {
        id,
        file,
        name: file.name,
        size: file.size,
        pageCount: 0,
        status: "loading",
        error: null,
        signedBlob: null,
        thumbnails: [],
        currentPage: 1,
        zoom: 1,
        renderedPages: new Map(),
      }

      set((state) => ({
        files: [...state.files, newFile],
        selectedFileId: id,
        error: null,
      }))

      try {
        const eng = getEngine()
        const { pageCount } = await eng.loadPdf(file)

        set((state) => ({
          files: state.files.map((f) =>
            f.id === id
              ? { ...f, pageCount, status: "loaded" as const }
              : f
          ),
        }))
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to load PDF"
        set((state) => ({
          files: state.files.map((f) =>
            f.id === id
              ? { ...f, status: "error" as const, error: message }
              : f
          ),
          error: message,
        }))
      }
    },

    removeFile: (id: string) => {
      set((state) => {
        const newFiles = state.files.filter((f) => f.id !== id)
        return {
          files: newFiles,
          selectedFileId:
            state.selectedFileId === id
              ? newFiles[0]?.id ?? null
              : state.selectedFileId,
          placedFields: state.placedFields.filter(() => true),
        }
      })
    },

    clearFiles: () => {
      set({
        files: [],
        jobs: [],
        selectedFileId: null,
        placedFields: [],
        selectedFieldId: null,
        error: null,
      })
    },

    selectFile: (fileId: string | null) => {
      set({ selectedFileId: fileId })
    },

    setActiveTool: (tool: SignToolbarTool) => {
      set({ activeTool: tool, selectedFieldId: null })
    },

    placeField: (field) => {
      const eng = getEngine()
      const newField = eng.placeField(field.type, {
        pageIndex: field.pageIndex,
        x: field.x,
        y: field.y,
        value: field.value,
        imageDataUrl: field.imageDataUrl,
        appearance: field.appearance,
        signerName: field.signerName,
      })
      set((state) => ({
        placedFields: [...state.placedFields, newField],
        selectedFieldId: newField.id,
        undoStack: [...state.undoStack, state.placedFields],
        redoStack: [],
      }))
    },

    updateField: (fieldId, updates) => {
      set((state) => ({
        placedFields: state.placedFields.map((f) =>
          f.id === fieldId ? { ...f, ...updates } : f
        ),
      }))
    },

    moveField: (fieldId, x, y, pageIndex) => {
      set((state) => ({
        placedFields: state.placedFields.map((f) =>
          f.id === fieldId ? { ...f, x, y, pageIndex } : f
        ),
      }))
    },

    resizeField: (fieldId, width, height) => {
      set((state) => ({
        placedFields: state.placedFields.map((f) =>
          f.id === fieldId
            ? { ...f, width: Math.max(20, width), height: Math.max(15, height) }
            : f
        ),
      }))
    },

    rotateField: (fieldId, rotation) => {
      set((state) => ({
        placedFields: state.placedFields.map((f) =>
          f.id === fieldId ? { ...f, rotation: rotation % 360 } : f
        ),
      }))
    },

    deleteField: (fieldId) => {
      set((state) => ({
        placedFields: state.placedFields.filter((f) => f.id !== fieldId),
        selectedFieldId:
          state.selectedFieldId === fieldId ? null : state.selectedFieldId,
        undoStack: [...state.undoStack, state.placedFields],
        redoStack: [],
      }))
    },

    duplicateField: (fieldId) => {
      const state = get()
      const field = state.placedFields.find((f) => f.id === fieldId)
      if (!field) return

      const eng = getEngine()
      const dup = eng.duplicateField(field)
      if (!dup) return
      set((s) => ({
        placedFields: [...s.placedFields, dup],
        selectedFieldId: dup.id,
        undoStack: [...s.undoStack, s.placedFields],
        redoStack: [],
      }))
    },

    selectField: (fieldId) => {
      set({ selectedFieldId: fieldId })
    },

    lockField: (fieldId, locked) => {
      set((state) => ({
        placedFields: state.placedFields.map((f) =>
          f.id === fieldId ? { ...f, locked } : f
        ),
      }))
    },

    moveFieldToPage: (fieldId, pageIndex) => {
      set((state) => ({
        placedFields: state.placedFields.map((f) =>
          f.id === fieldId ? { ...f, pageIndex } : f
        ),
      }))
    },

    alignField: (fieldId, alignment) => {
      const state = get()
      const field = state.placedFields.find((f) => f.id === fieldId)
      if (!field) return

      const eng = getEngine()
      const aligned = eng.alignField(fieldId, alignment)
      if (aligned) {
        set((s) => ({
          placedFields: s.placedFields.map((f) =>
            f.id === fieldId ? aligned : f
          ),
        }))
      }
    },

    clearAllFields: () => {
      set((state) => ({
        placedFields: [],
        selectedFieldId: null,
        undoStack: [...state.undoStack, state.placedFields],
        redoStack: [],
      }))
    },

    saveSignature: (signature) => {
      const eng = getEngine()
      const saved = eng.saveSignature(signature)
      set((state) => ({
        savedSignatures: [...state.savedSignatures, saved],
      }))
    },

    deleteSignature: (id) => {
      const eng = getEngine()
      eng.deleteSavedSignature(id)
      set((state) => ({
        savedSignatures: state.savedSignatures.filter((s) => s.id !== id),
      }))
    },

    setSignatureAppearance: (appearance) => {
      set((state) => ({
        signatureAppearance: { ...state.signatureAppearance, ...appearance },
      }))
    },

    setCurrentSignerName: (name) => {
      set({ currentSignerName: name })
    },

    pushUndo: () => {
      set((state) => ({
        undoStack: [...state.undoStack, state.placedFields],
        redoStack: [],
      }))
    },

    undo: () => {
      const state = get()
      if (state.undoStack.length === 0) return
      const prev = state.undoStack[state.undoStack.length - 1]
      set({
        placedFields: prev,
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, state.placedFields],
      })
    },

    redo: () => {
      const state = get()
      if (state.redoStack.length === 0) return
      const next = state.redoStack[state.redoStack.length - 1]
      set({
        placedFields: next,
        redoStack: state.redoStack.slice(0, -1),
        undoStack: [...state.undoStack, state.placedFields],
      })
    },

    canUndo: () => get().undoStack.length > 0,
    canRedo: () => get().redoStack.length > 0,

    setExportSettings: (settings) => {
      set((state) => ({
        exportSettings: { ...state.exportSettings, ...settings },
      }))
    },

    signAll: async () => {
      const { files } = get()
      const signable = files.filter(
        (f) => f.status === "loaded" || f.status === "error"
      )
      for (const file of signable) {
        await get().actions.signFile(file.id)
      }
    },

    signFile: async (fileId: string) => {
      const { files, placedFields, exportSettings, currentSignerName } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file || file.status === "signing") return

      const jobId = generateId()
      const job: SignPdfJob = {
        id: jobId,
        fileId,
        fileName: file.name,
        status: "processing",
        progress: 0,
        message: "Signing PDF...",
        error: null,
        result: null,
      }

      set((state) => ({
        jobs: [...state.jobs, job],
        files: state.files.map((f) =>
          f.id === fileId
            ? { ...f, status: "signing" as const, error: null }
            : f
        ),
        isProcessing: true,
        currentMessage: `Signing ${file.name}...`,
      }))

      try {
        const eng = getEngine()

        set((state) => ({
          jobs: state.jobs.map((j) =>
            j.id === jobId
              ? { ...j, progress: 30, message: "Applying signatures..." }
              : j
          ),
        }))

        const blob = await eng.exportPdf(
          file.file,
          placedFields,
          exportSettings,
          currentSignerName
        )

        set((state) => ({
          jobs: state.jobs.map((j) =>
            j.id === jobId
              ? { ...j, progress: 80, message: "Finalizing..." }
              : j
          ),
        }))

        const outputName = generateOutputName(file.name, exportSettings)
        const outputUrl = URL.createObjectURL(blob)

        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? { ...f, status: "completed" as const, signedBlob: blob }
              : f
          ),
          jobs: state.jobs.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  status: "completed" as const,
                  progress: 100,
                  message: "Done",
                  result: {
                    files: [
                      {
                        id: generateId(),
                        name: outputName,
                        blob,
                        url: outputUrl,
                        size: blob.size,
                      },
                    ],
                    totalSize: blob.size,
                    totalCount: 1,
                  },
                }
              : j
          ),
          totalProgress: 100,
          currentMessage: `${file.name} signed`,
        }))
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Signing failed"
        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? { ...f, status: "error" as const, error: message }
              : f
          ),
          jobs: state.jobs.map((j) =>
            j.id === jobId
              ? { ...j, status: "failed" as const, error: message }
              : j
          ),
          error: message,
        }))
      } finally {
        const { jobs } = get()
        const activeJobs = jobs.filter(
          (j) =>
            j.status === "processing" || j.status === "exporting"
        )
        if (activeJobs.length === 0) {
          set({ isProcessing: false, currentMessage: "" })
        }
      }
    },

    retryFile: async (fileId: string) => {
      set((state) => ({
        files: state.files.map((f) =>
          f.id === fileId
            ? { ...f, status: "loaded" as const, error: null }
            : f
        ),
      }))
      await get().actions.signFile(fileId)
    },

    cancelAll: () => {
      set((state) => ({
        jobs: state.jobs.map((j) =>
          j.status === "processing" || j.status === "exporting"
            ? { ...j, status: "cancelled" as const, message: "Cancelled" }
            : j
        ),
        isProcessing: false,
        currentMessage: "",
      }))
    },

    downloadFile: (fileId: string) => {
      const { files } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file?.signedBlob) return

      const { exportSettings } = get()
      const outputName = generateOutputName(file.name, exportSettings)
      const url = URL.createObjectURL(file.signedBlob)
      const a = document.createElement("a")
      a.href = url
      a.download = outputName
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    },

    downloadAll: () => {
      const { files } = get()
      const completed = files.filter((f) => f.signedBlob)
      for (const file of completed) {
        get().actions.downloadFile(file.id)
      }
    },

    toggleLeftSidebar: () => {
      set((state) => ({ showLeftSidebar: !state.showLeftSidebar }))
    },

    toggleRightSidebar: () => {
      set((state) => ({ showRightSidebar: !state.showRightSidebar }))
    },

    setPdfDocument: (_fileId, _doc) => {
      // Engine handles PDF documents internally
    },

    setCurrentPage: (fileId, page) => {
      set((state) => ({
        files: state.files.map((f) =>
          f.id === fileId ? { ...f, currentPage: page } : f
        ),
      }))
    },

    setZoom: (fileId, zoom) => {
      set((state) => ({
        files: state.files.map((f) =>
          f.id === fileId ? { ...f, zoom } : f
        ),
      }))
    },

    setRenderedPage: (fileId, pageNum, canvas) => {
      set((state) => ({
        files: state.files.map((f) => {
          if (f.id !== fileId) return f
          const newRendered = new Map(f.renderedPages)
          newRendered.set(pageNum, canvas)
          return { ...f, renderedPages: newRendered }
        }),
      }))
    },

    addAuditEntry: (action, signatureId) => {
      set((state) => ({
        auditTrail: {
          ...state.auditTrail,
          entries: [
            ...state.auditTrail.entries,
            {
              id: generateId(),
              timestamp: Date.now(),
              action,
              signerName: state.currentSignerName || "Unknown",
              signatureId,
              documentHash: state.auditTrail.documentHash,
              metadata: {},
            },
          ],
        },
      }))
    },

    reset: () => {
      if (engine) {
        engine.dispose()
        engine = null
      }
      set({ ...DEFAULT_SIGN_PDF_STATE })
    },
  },
}))

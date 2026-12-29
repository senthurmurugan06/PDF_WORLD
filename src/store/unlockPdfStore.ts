// ============================================================
// Unlock PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  PdfFileInfo,
  ConversionJob,
  ExportSettings,
  UnlockPdfStore,
} from "@/types/unlockPdf"
import { DEFAULT_EXPORT_SETTINGS } from "@/types/unlockPdf"
import {
  createPdfSecurityEngine,
  type PdfSecurityEngine,
} from "@/lib/pdfSecurityEngine"
import { PdfJsDocumentAnalyzer } from "@/lib/documentAnalyzer"

let engine: PdfSecurityEngine | null = null
function getEngine(): PdfSecurityEngine {
  if (!engine) engine = createPdfSecurityEngine()
  return engine
}

function generateId(): string {
  return `unlock_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function generateOutputName(
  originalName: string,
  settings: ExportSettings,
  index: number
): string {
  if (settings.customName) return settings.customName
  const base = originalName.replace(/\.pdf$/i, "")
  const prefix = settings.prefix
  const suffix = settings.suffix
  const seq = settings.sequentialNaming
    ? String(settings.startIndex + index).padStart(3, "0")
    : ""
  return `${prefix}${base}${suffix}${seq}.pdf`
}

export const useUnlockPdfStore = create<UnlockPdfStore>((set, get) => ({
  files: [],
  jobs: [],
  settings: { ...DEFAULT_EXPORT_SETTINGS },
  isProcessing: false,
  totalProgress: 0,
  currentMessage: "",
  error: null,
  selectedFileId: null,
  previewFileId: null,
  passwordPromptFileId: null,
  sessionPasswords: {},

  actions: {
    addFile: async (file: File, password?: string) => {
      const id = generateId()
      const newFile: PdfFileInfo = {
        id,
        file,
        name: file.name,
        size: file.size,
        pageCount: 0,
        status: "pending",
        error: null,
        password: password || null,
        securityInfo: null,
        isUnlocked: false,
        unlockedBlob: null,
        thumbnails: [],
        currentPage: 0,
        zoom: 1,
      }

      set((state) => ({
        files: [...state.files, newFile],
        selectedFileId: id,
        error: null,
      }))

      try {
        set((state) => ({
          files: state.files.map((f) =>
            f.id === id ? { ...f, status: "analyzing" as const } : f
          ),
        }))

        const eng = getEngine()
        const { pageCount } = await eng.loadPdf(file, password || undefined)
        const securityInfo = await eng.inspectSecurity(password || undefined)

        // Generate thumbnails for first 20 pages
        const thumbnails: string[] = []
        let analyzer: PdfJsDocumentAnalyzer | null = null
        try {
          analyzer = new PdfJsDocumentAnalyzer()
          await analyzer.loadPdf(file)
          for (let i = 0; i < Math.min(pageCount, 20); i++) {
            try {
              const thumbnail = await analyzer.renderThumbnail(i, 160, 220)
              thumbnails.push(thumbnail)
            } catch {
              // Skip thumbnail
            }
          }
        } catch {
          // Skip thumbnails
        } finally {
          try { analyzer?.dispose() } catch { /* ignore */ }
        }

        set((state) => ({
          files: state.files.map((f) =>
            f.id === id
              ? {
                  ...f,
                  pageCount,
                  securityInfo,
                  status: "analyzed" as const,
                  thumbnails,
                }
              : f
          ),
        }))

        // The PDF opened with the supplied password (or none, for
        // unencrypted and owner-password-only files), so it can be
        // unlocked right away.
        await get().actions.unlockFile(id)
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to analyze PDF"
        // pdf.js throws PasswordException ("No password given" /
        // "Incorrect Password") for encrypted PDFs. That is not a
        // dead-end error: open the password dialog for this file.
        const needsPassword =
          (err instanceof Error && err.name === "PasswordException") ||
          /password/i.test(message)
        if (needsPassword) {
          set((state) => ({
            files: state.files.map((f) =>
              f.id === id
                ? {
                    ...f,
                    status: "awaitingPassword" as const,
                    error: password ? "Incorrect password" : null,
                  }
                : f
            ),
            passwordPromptFileId: id,
            error: null,
          }))
          return
        }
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
        const file = state.files.find((f) => f.id === id)
        if (file?.unlockedBlob) {
          URL.revokeObjectURL(file.unlockedBlob as unknown as string)
        }
        const newFiles = state.files.filter((f) => f.id !== id)
        const newJobs = state.jobs.filter((j) => j.fileId !== id)
        return {
          files: newFiles,
          jobs: newJobs,
          selectedFileId:
            state.selectedFileId === id ? null : state.selectedFileId,
          previewFileId:
            state.previewFileId === id ? null : state.previewFileId,
          passwordPromptFileId:
            state.passwordPromptFileId === id
              ? null
              : state.passwordPromptFileId,
        }
      })
    },

    clearFiles: () => {
      const { files } = get()
      for (const file of files) {
        if (file.unlockedBlob) {
          URL.revokeObjectURL(file.unlockedBlob as unknown as string)
        }
      }
      set({
        files: [],
        jobs: [],
        selectedFileId: null,
        previewFileId: null,
        passwordPromptFileId: null,
        error: null,
      })
    },

    setFilePassword: (fileId: string, password: string) => {
      set((state) => ({
        files: state.files.map((f) =>
          f.id === fileId ? { ...f, password } : f
        ),
        sessionPasswords: {
          ...state.sessionPasswords,
          [fileId]: password,
        },
      }))
    },

    validatePassword: async (fileId: string) => {
      const { files, sessionPasswords } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file) return false

      const password = file.password || sessionPasswords[fileId] || ""
      if (!password) return false

      set((state) => ({
        files: state.files.map((f) =>
          f.id === fileId ? { ...f, status: "validating" as const } : f
        ),
      }))

      try {
        const eng = getEngine()
        const result = await eng.validatePassword(file.file, password)

        if (result.valid) {
          set((state) => ({
            files: state.files.map((f) =>
              f.id === fileId
                ? { ...f, status: "analyzed" as const, error: null }
                : f
            ),
          }))
          return true
        }

        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  status: "error" as const,
                  error: "Incorrect password",
                }
              : f
          ),
        }))
        return false
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Validation failed"
        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? { ...f, status: "error" as const, error: message }
              : f
          ),
        }))
        return false
      }
    },

    unlockFile: async (fileId: string) => {
      const { files, settings, sessionPasswords } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file || file.status === "unlocking") return

      const password = file.password || sessionPasswords[fileId] || ""

      const jobId = generateId()
      const job: ConversionJob = {
        id: jobId,
        fileId,
        fileName: file.name,
        status: "unlocking",
        progress: 0,
        message: "Unlocking PDF...",
        error: null,
        result: null,
      }

      set((state) => ({
        jobs: [...state.jobs, job],
        files: state.files.map((f) =>
          f.id === fileId
            ? { ...f, status: "unlocking" as const, error: null }
            : f
        ),
        isProcessing: true,
        currentMessage: `Unlocking ${file.name}...`,
      }))

      try {
        const eng = getEngine()

        set((state) => ({
          jobs: state.jobs.map((j) =>
            j.id === jobId
              ? { ...j, progress: 30, message: "Validating password..." }
              : j
          ),
        }))

        const blob = await eng.unlockPdf(file.file, password, {
          preserveMetadata: settings.preserveMetadata,
          preserveBookmarks: settings.preserveBookmarks,
          preserveSignatures: settings.preserveSignatures,
        })

        set((state) => ({
          jobs: state.jobs.map((j) =>
            j.id === jobId
              ? { ...j, progress: 80, message: "Preparing export..." }
              : j
          ),
        }))

        const outputName = generateOutputName(file.name, settings, 0)
        const outputUrl = URL.createObjectURL(blob)

        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  status: "completed" as const,
                  isUnlocked: true,
                  unlockedBlob: blob,
                }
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
          currentMessage: `${file.name} unlocked`,
        }))
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Unlock failed"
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
            j.status === "unlocking" ||
            j.status === "analyzing" ||
            j.status === "exporting"
        )
        if (activeJobs.length === 0) {
          set({ isProcessing: false, currentMessage: "" })
        }
      }
    },

    unlockAll: async () => {
      if (get().isProcessing) return
      const { files } = get()
      const unlockable = files.filter(
        (f) =>
          f.status === "analyzed" ||
          f.status === "awaitingPassword" ||
          f.status === "error"
      )

      for (const file of unlockable) {
        if (file.password) {
          const valid = await get().actions.validatePassword(file.id)
          if (valid) {
            await get().actions.unlockFile(file.id)
          } else {
            // Wrong password: back to the prompt, no download.
            set({ passwordPromptFileId: file.id })
          }
        } else if (
          file.status === "awaitingPassword" ||
          file.error === "Incorrect password"
        ) {
          // Encrypted and no password entered yet: ask for it
          // instead of attempting an empty-password unlock.
          set({ passwordPromptFileId: file.id })
        } else {
          await get().actions.unlockFile(file.id)
        }
      }
    },

    cancelUnlock: (fileId: string) => {
      const { jobs } = get()
      const activeJob = jobs.find(
        (j) =>
          j.fileId === fileId &&
          (j.status === "unlocking" || j.status === "analyzing")
      )

      if (activeJob) {
        set((state) => ({
          jobs: state.jobs.map((j) =>
            j.id === activeJob.id
              ? { ...j, status: "cancelled" as const, message: "Cancelled" }
              : j
          ),
          files: state.files.map((f) =>
            f.id === fileId
              ? { ...f, status: "pending" as const, error: null }
              : f
          ),
        }))
      }
    },

    cancelAll: () => {
      const { jobs } = get()
      const activeJobIds = jobs
        .filter(
          (j) =>
            j.status === "unlocking" ||
            j.status === "analyzing" ||
            j.status === "exporting"
        )
        .map((j) => j.id)

      set((state) => ({
        jobs: state.jobs.map((j) =>
          activeJobIds.includes(j.id)
            ? { ...j, status: "cancelled" as const, message: "Cancelled" }
            : j
        ),
        files: state.files.map((f) =>
          f.status === "unlocking" || f.status === "analyzing"
            ? { ...f, status: "pending" as const, error: null }
            : f
        ),
        isProcessing: false,
        currentMessage: "",
      }))
    },

    retryFile: async (fileId: string) => {
      const { files, sessionPasswords } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file) return

      const password = file.password || sessionPasswords[fileId] || ""

      set((state) => ({
        files: state.files.map((f) =>
          f.id === fileId
            ? { ...f, status: "pending" as const, error: null }
            : f
        ),
      }))

      if (password) {
        await get().actions.validatePassword(fileId)
        const updated = get().files.find((f) => f.id === fileId)
        if (updated?.status === "analyzed") {
          await get().actions.unlockFile(fileId)
        } else {
          set({ passwordPromptFileId: fileId })
        }
      } else if (
        file.status === "awaitingPassword" ||
        file.error === "Incorrect password"
      ) {
        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? { ...f, status: "awaitingPassword" as const }
              : f
          ),
          passwordPromptFileId: fileId,
        }))
      } else {
        await get().actions.unlockFile(fileId)
      }
    },

    downloadFile: (fileId: string) => {
      const { files, settings } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file?.unlockedBlob) return

      const outputName = generateOutputName(file.name, settings, 0)
      const url = URL.createObjectURL(file.unlockedBlob)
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
      const completed = files.filter((f) => f.isUnlocked && f.unlockedBlob)

      if (completed.length === 1) {
        get().actions.downloadFile(completed[0].id)
        return
      }

      for (const file of completed) {
        get().actions.downloadFile(file.id)
      }
    },

    updateSettings: (partial: Partial<ExportSettings>) => {
      set((state) => ({
        settings: { ...state.settings, ...partial },
      }))
    },

    selectFile: (fileId: string | null) => {
      set({ selectedFileId: fileId })
    },

    setPreviewFile: (fileId: string | null) => {
      set({ previewFileId: fileId })
    },

    setPasswordPromptFile: (fileId: string | null) => {
      set({ passwordPromptFileId: fileId })
    },

    setCurrentPage: (fileId: string, page: number) => {
      set((state) => ({
        files: state.files.map((f) =>
          f.id === fileId ? { ...f, currentPage: page } : f
        ),
      }))
    },

    setZoom: (fileId: string, zoom: number) => {
      set((state) => ({
        files: state.files.map((f) =>
          f.id === fileId ? { ...f, zoom } : f
        ),
      }))
    },

    reset: () => {
      const { files } = get()
      for (const file of files) {
        if (file.unlockedBlob) {
          URL.revokeObjectURL(file.unlockedBlob as unknown as string)
        }
      }
      if (engine) {
        engine.dispose()
        engine = null
      }
      set({
        files: [],
        jobs: [],
        settings: { ...DEFAULT_EXPORT_SETTINGS },
        isProcessing: false,
        totalProgress: 0,
        currentMessage: "",
        error: null,
        selectedFileId: null,
        previewFileId: null,
        passwordPromptFileId: null,
        sessionPasswords: {},
      })
    },
  },
}))

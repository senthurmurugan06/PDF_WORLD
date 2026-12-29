// ============================================================
// Protect PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  PdfFileInfo,
  ConversionJob,
  ProtectPdfStore,
  PermissionFlags,
  PermissionPreset,
  EncryptionAlgorithm,
  ExportSettings,
} from "@/types/protectPdf"
import {
  DEFAULT_PROTECTION_SETTINGS,
  PERMISSION_PRESETS,
} from "@/types/protectPdf"
import {
  createProtectPdfSecurityEngine,
  type ProtectPdfSecurityEngine,
} from "@/lib/protectPdfSecurityEngine"
import { PdfJsDocumentAnalyzer } from "@/lib/documentAnalyzer"

let engine: ProtectPdfSecurityEngine | null = null
function getEngine(): ProtectPdfSecurityEngine {
  if (!engine) engine = createProtectPdfSecurityEngine()
  return engine
}

function generateId(): string {
  return `protect_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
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

export const useProtectPdfStore = create<ProtectPdfStore>((set, get) => ({
   files: [],
  jobs: [],
  settings: { ...DEFAULT_PROTECTION_SETTINGS },
  isProcessing: false,
  totalProgress: 0,
  currentMessage: "",
  error: null,
  selectedFileId: null,
  previewFileId: null,
  sourcePasswordPromptFileId: null,


  actions: {
    addFile: async (file: File) => {
      const id = generateId()
      const newFile: PdfFileInfo = {
        id,
        file,
        name: file.name,
        size: file.size,
        pageCount: 0,
        status: "pending",
        error: null,
        protectedBlob: null,
        thumbnails: [],
        currentPage: 0,
        zoom: 1,
        sourcePassword: null,
        hasExistingProtection: false,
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
        let loadResult: {
          pageCount: number
          pageTitle: string
          hasExistingProtection: boolean
        }
        try {
          loadResult = await eng.loadPdf(file)
        } catch (loadErr) {
          const msg =
            loadErr instanceof Error ? loadErr.message : "Failed to analyze PDF"
          if (msg.toLowerCase().includes("password")) {
            const state = get()
            const updatedFiles = state.files.map((f) =>
              f.id === id
                ? ({
                    ...f,
                    status: "awaitingPassword" as const,
                    error: null,
                  } as PdfFileInfo)
                : f
            )
            set({
              files: updatedFiles,
              sourcePasswordPromptFileId: id,
            })
            return
          }
          throw loadErr
        }

        const { pageCount, hasExistingProtection } = loadResult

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
                  status: "analyzed" as const,
                  hasExistingProtection,
                  thumbnails,
                }
              : f
          ),
        }))
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to analyze PDF"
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
        if (file?.protectedBlob) {
          URL.revokeObjectURL(file.protectedBlob as unknown as string)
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
        }
      })
    },

    setSourcePassword: (fileId: string, password: string) => {
      const { files } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file) return

      set((state) => ({
        files: state.files.map((f) =>
          f.id === fileId
            ? {
                ...f,
                sourcePassword: password,
                status: "analyzing" as const,
                error: null,
              }
            : f
        ),
        sourcePasswordPromptFileId: null,
        error: null,
      }))

      get().actions.analyzeFileWithPassword(fileId, password)
    },

    clearSourcePasswordPrompt: () => {
      set({ sourcePasswordPromptFileId: null })
    },

    analyzeFileWithPassword: async (fileId: string, password: string) => {
      const { files } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file) return

      try {
        const eng = getEngine()
        const { pageCount, hasExistingProtection } = await eng.loadPdf(
          file.file,
          password
        )

        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  pageCount,
                  hasExistingProtection,
                  status: "analyzed" as const,
                }
              : f
          ),
        }))
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to analyze PDF"
        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? { ...f, status: "error" as const, error: message }
              : f
          ),
          error: message,
        }))
      }
    },

    clearFiles: () => {
      const { files } = get()
      for (const file of files) {
        if (file.protectedBlob) {
          URL.revokeObjectURL(file.protectedBlob as unknown as string)
        }
      }
      set({
        files: [],
        jobs: [],
        selectedFileId: null,
        previewFileId: null,
        error: null,
      })
    },

    setUserPassword: (password: string) => {
      const eng = getEngine()
      const result = eng.calculatePasswordStrength(password)
      set((state) => ({
        settings: {
          ...state.settings,
          password: {
            ...state.settings.password,
            userPassword: password,
            userPasswordStrength: result.strength,
            userPasswordEntropy: result.entropy,
          },
        },
      }))
    },

     setOwnerPassword: (password: string) => {
      const eng = getEngine()
      const result = eng.calculatePasswordStrength(password)
      set((state) => ({
        settings: {
          ...state.settings,
          password: {
            ...state.settings.password,
            ownerPassword: password,
            ownerPasswordStrength: result.strength,
            ownerPasswordEntropy: result.entropy,
          },
        },
      }))
    },

    setConfirmUserPassword: (password: string) => {
      set((state) => ({
        settings: {
          ...state.settings,
          password: {
            ...state.settings.password,
            confirmUserPassword: password,
          },
        },
      }))
    },

    setConfirmOwnerPassword: (password: string) => {
      set((state) => ({
        settings: {
          ...state.settings,
          password: {
            ...state.settings.password,
            confirmOwnerPassword: password,
          },
        },
      }))
    },

    toggleUserPasswordVisibility: () => {
      set((state) => ({
        settings: {
          ...state.settings,
          password: {
            ...state.settings.password,
            showUserPassword: !state.settings.password.showUserPassword,
          },
        },
      }))
    },

    toggleOwnerPasswordVisibility: () => {
      set((state) => ({
        settings: {
          ...state.settings,
          password: {
            ...state.settings.password,
            showOwnerPassword: !state.settings.password.showOwnerPassword,
          },
        },
      }))
    },

    setPermissionPreset: (preset: PermissionPreset) => {
      const permissions = PERMISSION_PRESETS[preset].permissions
      set((state) => ({
        settings: {
          ...state.settings,
          permissionPreset: preset,
          permissions: { ...permissions },
        },
      }))
    },

    togglePermission: (permission: keyof PermissionFlags) => {
      set((state) => ({
        settings: {
          ...state.settings,
          permissionPreset: "custom",
          permissions: {
            ...state.settings.permissions,
            [permission]: !state.settings.permissions[permission],
          },
        },
      }))
    },

    setAllPermissions: (enabled: boolean) => {
      set((state) => ({
        settings: {
          ...state.settings,
          permissionPreset: "custom",
          permissions: {
            printing: enabled,
            highQualityPrinting: enabled,
            editing: enabled,
            copying: enabled,
            extracting: enabled,
            annotations: enabled,
            formFilling: enabled,
            accessibility: enabled,
            documentAssembly: enabled,
          },
        },
      }))
    },

    setEncryptionAlgorithm: (algorithm: EncryptionAlgorithm) => {
      set((state) => ({
        settings: {
          ...state.settings,
          encryption: {
            ...state.settings.encryption,
            algorithm,
          },
        },
      }))
    },

    setCompatibilityMode: (enabled: boolean) => {
      set((state) => ({
        settings: {
          ...state.settings,
          encryption: {
            ...state.settings.encryption,
            compatibilityMode: enabled,
          },
        },
      }))
    },

    protectFile: async (fileId: string) => {
      const { files, settings } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file || file.status === "encrypting" || file.status === "configuring") return

      const { password, permissions, encryption } = settings

       if (!password.userPassword && !password.ownerPassword) {
        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  status: "error" as const,
                  error: "At least one password is required",
                }
              : f
          ),
          error: "At least one password is required",
        }))
        return
      }

      if (
        password.userPassword &&
        password.userPassword !== password.confirmUserPassword
      ) {
        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  status: "error" as const,
                  error: "Passwords do not match",
                }
              : f
          ),
          error: "Passwords do not match",
        }))
        return
      }

      if (
        password.ownerPassword &&
        password.ownerPassword !== password.confirmOwnerPassword
      ) {
        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  status: "error" as const,
                  error: "Owner passwords do not match",
                }
              : f
          ),
          error: "Owner passwords do not match",
        }))
        return
      }

      const jobId = generateId()
      const job: ConversionJob = {
        id: jobId,
        fileId,
        fileName: file.name,
        status: "encrypting",
        progress: 0,
        message: "Protecting PDF...",
        error: null,
        result: null,
      }

      set((state) => ({
        jobs: [...state.jobs, job],
        files: state.files.map((f) =>
          f.id === fileId
            ? { ...f, status: "encrypting" as const, error: null }
            : f
        ),
        isProcessing: true,
        currentMessage: `Protecting ${file.name}...`,
      }))

      try {
        const eng = getEngine()

        set((state) => ({
          jobs: state.jobs.map((j) =>
            j.id === jobId
              ? { ...j, progress: 30, message: "Encrypting..." }
              : j
          ),
        }))

        const exportOptions = eng.getEncryptionOptions({
          userPassword: password.userPassword,
          ownerPassword: password.ownerPassword,
          sourcePassword: file.sourcePassword,
          permissions,
          algorithm: encryption.algorithm,
        })

        const blob = await eng.protectPdf(file.file, {
          ...exportOptions,
          preserveMetadata: settings.export.preserveMetadata,
          preserveBookmarks: settings.export.preserveBookmarks,
        })

        set((state) => ({
          jobs: state.jobs.map((j) =>
            j.id === jobId
              ? { ...j, progress: 80, message: "Preparing export..." }
              : j
          ),
        }))

        const outputName = generateOutputName(file.name, settings.export, 0)
        const outputUrl = URL.createObjectURL(blob)

        set((state) => ({
          files: state.files.map((f) =>
            f.id === fileId
              ? {
                  ...f,
                  status: "completed" as const,
                  protectedBlob: blob,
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
          currentMessage: `${file.name} protected`,
        }))
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Protection failed"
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
            j.status === "encrypting" ||
            j.status === "configuring" ||
            j.status === "exporting"
        )
        if (activeJobs.length === 0) {
          set({ isProcessing: false, currentMessage: "" })
        }
      }
    },

    protectAll: async () => {
      if (get().isProcessing) return
      const { files } = get()
      const protectable = files.filter(
        (f) => f.status === "analyzed" || f.status === "error"
      )

      for (const file of protectable) {
        await get().actions.protectFile(file.id)
      }
    },

    cancelProtect: (fileId: string) => {
      const { jobs } = get()
      const activeJob = jobs.find(
        (j) =>
          j.fileId === fileId &&
          (j.status === "encrypting" || j.status === "configuring")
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
            j.status === "encrypting" ||
            j.status === "configuring" ||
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
          f.status === "encrypting" || f.status === "configuring"
            ? { ...f, status: "pending" as const, error: null }
            : f
        ),
        isProcessing: false,
        currentMessage: "",
      }))
    },

    retryFile: async (fileId: string) => {
      const { files } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file) return

      set((state) => ({
        files: state.files.map((f) =>
          f.id === fileId
            ? { ...f, status: "analyzed" as const, error: null }
            : f
        ),
      }))

      await get().actions.protectFile(fileId)
    },

    downloadFile: (fileId: string) => {
      const { files, settings } = get()
      const file = files.find((f) => f.id === fileId)
      if (!file?.protectedBlob) return

      const outputName = generateOutputName(file.name, settings.export, 0)
      const url = URL.createObjectURL(file.protectedBlob)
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
      const completed = files.filter((f) => f.protectedBlob)

      if (completed.length === 1) {
        get().actions.downloadFile(completed[0].id)
        return
      }

      for (const file of completed) {
        get().actions.downloadFile(file.id)
      }
    },

    updateExportSettings: (partial: Partial<ExportSettings>) => {
      set((state) => ({
        settings: {
          ...state.settings,
          export: { ...state.settings.export, ...partial },
        },
      }))
    },

    selectFile: (fileId: string | null) => {
      set({ selectedFileId: fileId })
    },

    setPreviewFile: (fileId: string | null) => {
      set({ previewFileId: fileId })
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
        if (file.protectedBlob) {
          URL.revokeObjectURL(file.protectedBlob as unknown as string)
        }
      }
      if (engine) {
        engine.dispose()
        engine = null
      }
      set({
        files: [],
        jobs: [],
        settings: { ...DEFAULT_PROTECTION_SETTINGS },
        isProcessing: false,
        totalProgress: 0,
        currentMessage: "",
        error: null,
        selectedFileId: null,
        previewFileId: null,
        sourcePasswordPromptFileId: null,
      })
    },
  },
}))

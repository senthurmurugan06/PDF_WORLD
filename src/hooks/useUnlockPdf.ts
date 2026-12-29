// ============================================================
// Unlock PDF - Main Orchestrator Hook
// ============================================================

import { useCallback, useEffect, useMemo, useState, useRef } from "react"
import { useUnlockPdfStore } from "@/store/unlockPdfStore"
import { useUnlockPdfUpload } from "./useUnlockPdfUpload"
import { useUnlockPdfUnlock } from "./useUnlockPdfUnlock"
import { useUnlockPdfPreview } from "./useUnlockPdfPreview"
import { useUnlockPdfPassword } from "./useUnlockPdfPassword"
import { useUnlockPdfSecurity } from "./useUnlockPdfSecurity"

export function useUnlockPdf() {
  const reset = useUnlockPdfStore((s) => s.actions.reset)
  const files = useUnlockPdfStore((s) => s.files)
  const settings = useUnlockPdfStore((s) => s.settings)
  const error = useUnlockPdfStore((s) => s.error)
  const updateSettings = useUnlockPdfStore((s) => s.actions.updateSettings)
  const selectedFileId = useUnlockPdfStore((s) => s.selectedFileId)
  const selectFile = useUnlockPdfStore((s) => s.actions.selectFile)

  const upload = useUnlockPdfUpload()
  const unlock = useUnlockPdfUnlock()
  const preview = useUnlockPdfPreview()
  const password = useUnlockPdfPassword()
  const security = useUnlockPdfSecurity()

  const [showSidebar, setShowSidebar] = useState(true)
  const [showSettings, setShowSettings] = useState(false)
  const [viewMode, setViewMode] = useState<"grid" | "preview">("grid")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const toggleSidebar = useCallback(() => {
    setShowSidebar((prev) => !prev)
  }, [])

  const toggleSettings = useCallback(() => {
    setShowSettings((prev) => !prev)
  }, [])

  const toggleViewMode = useCallback(() => {
    setViewMode((prev) => (prev === "grid" ? "preview" : "grid"))
  }, [])

  const handleFileUpload = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const hasFiles = files.length > 0

  const canUnlock = useMemo(() => {
    return files.some(
      (f) =>
        f.status === "analyzed" ||
        f.status === "awaitingPassword" ||
        (f.status === "error" && f.error === "Incorrect password")
    )
  }, [files])

  // Download is only offered when every file actually unlocked;
  // counting pending/error as "completed" showed a Download
  // button that did nothing for password-protected files.
  const allCompleted = useMemo(() => {
    if (files.length === 0) return false
    return files.every((f) => f.status === "completed")
  }, [files])

  const completedCount = useMemo(
    () => files.filter((f) => f.status === "completed").length,
    [files]
  )

  // No reset-on-unmount: StrictMode simulated unmount would wipe the
  // seeded selection (Phase 53.1). Stale files are replaced on the
  // next selection and cleared on tool change (clearSeededStores).

  return {
    files,
    settings,
    error,
    showSidebar,
    showSettings,
    viewMode,
    hasFiles,
    canUnlock,
    allCompleted,
    completedCount,
    fileInputRef,
    toggleSidebar,
    toggleSettings,
    toggleViewMode,
    handleFileUpload,
    updateSettings,
    selectedFileId,
    selectFile,
    // Upload
    isDragging: upload.isDragging,
    handleDragEnter: upload.handleDragEnter,
    handleDragLeave: upload.handleDragLeave,
    handleDragOver: upload.handleDragOver,
    handleDrop: upload.handleDrop,
    handleFileInputChange: upload.handleFileInputChange,
    removeFile: upload.removeFile,
    clearFiles: upload.clearFiles,
    // Unlock
    jobs: unlock.jobs,
    isProcessing: unlock.isProcessing,
    unlockAll: unlock.unlockAll,
    cancelAll: unlock.cancelAll,
    retryFile: unlock.retryFile,
    downloadFile: unlock.downloadFile,
    downloadAll: unlock.downloadAll,
    // Preview
    previewFile: preview.previewFile,
    renderedPages: preview.renderedPages,
    isRendering: preview.isRendering,
    currentPage: preview.currentPage,
    zoom: preview.zoom,
    pageCount: preview.pageCount,
    renderedPageEntries: Object.entries(preview.renderedPages),
    goToPage: preview.goToPage,
    goToNextPage: preview.goToNextPage,
    goToPrevPage: preview.goToPrevPage,
    zoomIn: preview.zoomIn,
    zoomOut: preview.zoomOut,
    zoomReset: preview.zoomReset,
    // Password
    promptFile: password.promptFile,
    currentPassword: password.currentPassword,
    showPassword: password.showPassword,
    isAnimating: password.isAnimating,
    setPassword: password.setPassword,
    validateAndUnlock: password.validateAndUnlock,
    cancel: password.cancel,
    toggleShowPassword: password.toggleShowPassword,
    openPrompt: password.openPrompt,
    // Security
    permissionFlags: security.permissionFlags,
    restrictedPermissions: security.restrictedPermissions,
    hasRestrictions: security.hasRestrictions,
    algorithm: security.algorithm,
    strength: security.strength,
    securityLevel: security.securityLevel,
    getStrengthLabel: security.getStrengthLabel,
  }
}

// ============================================================
// Protect PDF - Main Orchestrator Hook
// ============================================================

import { useEffect, useCallback, useMemo, useState, useRef } from "react"
import { useProtectPdfStore } from "@/store/protectPdfStore"
import { useProtectPdfUpload } from "./useProtectPdfUpload"
import { useProtectPdfProtect } from "./useProtectPdfProtect"
import { useProtectPdfPreview } from "./useProtectPdfPreview"
import { useProtectPdfPassword } from "./useProtectPdfPassword"
import { useProtectPdfPermissions } from "./useProtectPdfPermissions"

export function useProtectPdf() {
  const reset = useProtectPdfStore((s) => s.actions.reset)
  const files = useProtectPdfStore((s) => s.files)
  const settings = useProtectPdfStore((s) => s.settings)
  const error = useProtectPdfStore((s) => s.error)
  const selectedFileId = useProtectPdfStore((s) => s.selectedFileId)
  const selectFile = useProtectPdfStore((s) => s.actions.selectFile)
  const setSourcePassword = useProtectPdfStore(
    (s) => s.actions.setSourcePassword
  )
  const clearSourcePasswordPrompt = useProtectPdfStore(
    (s) => s.actions.clearSourcePasswordPrompt
  )
  const sourcePasswordPromptFileId = useProtectPdfStore(
    (s) => s.sourcePasswordPromptFileId
  )
  const updateExportSettings = useProtectPdfStore(
    (s) => s.actions.updateExportSettings
  )

  const upload = useProtectPdfUpload()
  const protect = useProtectPdfProtect()
  const preview = useProtectPdfPreview()
  const password = useProtectPdfPassword()
  const permissions = useProtectPdfPermissions()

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

  const selectedFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) || null,
    [files, selectedFileId]
  )

   const canProtect = useMemo(() => {
    const analyzedFiles = files.some((f) => f.status === "analyzed")
    const canProcessAll = files.every(
      (f) =>
        f.status === "analyzed" ||
        (f.status === "awaitingPassword" && f.sourcePassword !== null)
    )
    return (
      analyzedFiles &&
      canProcessAll &&
      (password.hasAnyPassword || false) &&
      (password.hasUserPassword ? password.userPasswordsMatch : true) &&
      (password.hasOwnerPassword ? password.ownerPasswordsMatch : true)
    )
  }, [files, password.hasAnyPassword, password.hasUserPassword, password.userPasswordsMatch, password.hasOwnerPassword, password.ownerPasswordsMatch])

  const completedCount = useMemo(
    () => files.filter((f) => f.status === "completed").length,
    [files]
  )

  // No reset-on-unmount: StrictMode simulated unmount would wipe the
  // seeded selection (Phase 53.1). Stale files are replaced on the
  // next selection and cleared on tool change (clearSeededStores).

   return {
    settings,
    error,
    showSidebar,
    showSettings,
    viewMode,
    hasFiles,
    canProtect,
    completedCount,
    selectedFileId,
    selectedFile,
    sourcePasswordPromptFileId,
    setSourcePassword,
    clearSourcePasswordPrompt,
    fileInputRef,
    toggleSidebar,
    toggleSettings,
    toggleViewMode,
    handleFileUpload,
    selectFile,
    updateExportSettings,
    ...upload,
    ...protect,
    ...preview,
    ...password,
    ...permissions,
  }
}

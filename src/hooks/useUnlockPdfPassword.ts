// ============================================================
// Unlock PDF - Password Management Hook
// ============================================================

import { useCallback, useState } from "react"
import { useUnlockPdfStore } from "@/store/unlockPdfStore"

export function useUnlockPdfPassword() {
  const files = useUnlockPdfStore((s) => s.files)
  const passwordPromptFileId = useUnlockPdfStore(
    (s) => s.passwordPromptFileId
  )
  const setFilePassword = useUnlockPdfStore((s) => s.actions.setFilePassword)
  const validatePassword = useUnlockPdfStore(
    (s) => s.actions.validatePassword
  )
  const unlockFile = useUnlockPdfStore((s) => s.actions.unlockFile)
  const setPasswordPromptFile = useUnlockPdfStore(
    (s) => s.actions.setPasswordPromptFile
  )

  const [showPassword, setShowPassword] = useState(false)
  const [isAnimating, setIsAnimating] = useState(false)

  const promptFile = files.find((f) => f.id === passwordPromptFileId) || null
  const currentPassword = promptFile?.password || ""

  const handleSetPassword = useCallback(
    (fileId: string, password: string) => {
      setFilePassword(fileId, password)
    },
    [setFilePassword]
  )

  const handleValidateAndUnlock = useCallback(
    async (fileId: string) => {
      setIsAnimating(true)
      try {
        const valid = await validatePassword(fileId)
        if (valid) {
          setPasswordPromptFile(null)
          await unlockFile(fileId)
        }
      } finally {
        setIsAnimating(false)
      }
    },
    [validatePassword, unlockFile, setPasswordPromptFile]
  )

  const handleCancel = useCallback(() => {
    setPasswordPromptFile(null)
    setShowPassword(false)
  }, [setPasswordPromptFile])

  const toggleShowPassword = useCallback(() => {
    setShowPassword((prev) => !prev)
  }, [])

  const openPrompt = useCallback(
    (fileId: string) => {
      setPasswordPromptFile(fileId)
      setShowPassword(false)
    },
    [setPasswordPromptFile]
  )

  return {
    promptFile,
    currentPassword,
    showPassword,
    isAnimating,
    setPassword: handleSetPassword,
    validateAndUnlock: handleValidateAndUnlock,
    cancel: handleCancel,
    toggleShowPassword,
    openPrompt,
  }
}

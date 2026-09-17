// ============================================================
// Protect PDF - Password Management Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useProtectPdfStore } from "@/store/protectPdfStore"
import { createPasswordManager } from "@/lib/passwordManager"
import type { PasswordStrength } from "@/types/protectPdf"

const passwordManager = createPasswordManager()

export function useProtectPdfPassword() {
  const settings = useProtectPdfStore((s) => s.settings)
  const setUserPassword = useProtectPdfStore((s) => s.actions.setUserPassword)
  const setConfirmUserPassword = useProtectPdfStore(
    (s) => s.actions.setConfirmUserPassword
  )
  const setOwnerPassword = useProtectPdfStore((s) => s.actions.setOwnerPassword)
  const setConfirmOwnerPassword = useProtectPdfStore(
    (s) => s.actions.setConfirmOwnerPassword
  )
  const toggleUserPasswordVisibility = useProtectPdfStore(
    (s) => s.actions.toggleUserPasswordVisibility
  )
  const toggleOwnerPasswordVisibility = useProtectPdfStore(
    (s) => s.actions.toggleOwnerPasswordVisibility
  )

  const { password } = settings

  const userStrength = useMemo(
    () => passwordManager.calculateStrength(password.userPassword),
    [password.userPassword]
  )

  const ownerStrength = useMemo(
    () => passwordManager.calculateStrength(password.ownerPassword),
    [password.ownerPassword]
  )

  const hasUserPassword = password.userPassword.length > 0
  const hasOwnerPassword = password.ownerPassword.length > 0
  const hasAnyPassword = hasUserPassword || hasOwnerPassword

  const userPasswordsMatch = useMemo(
    () =>
      password.userPassword === password.confirmUserPassword ||
      password.confirmUserPassword === "",
    [password.userPassword, password.confirmUserPassword]
  )

  const ownerPasswordsMatch = useMemo(
    () =>
      password.ownerPassword === password.confirmOwnerPassword ||
      password.confirmOwnerPassword === "",
    [password.ownerPassword, password.confirmOwnerPassword]
  )

  const generateUserPassword = useCallback(
    (options?: {
      length?: number
      includeUppercase?: boolean
      includeLowercase?: boolean
      includeNumbers?: boolean
      includeSymbols?: boolean
    }) => {
      const generated = passwordManager.generatePassword(options)
      setUserPassword(generated)
    },
    [setUserPassword]
  )

  const generateOwnerPassword = useCallback(
    (options?: {
      length?: number
      includeUppercase?: boolean
      includeLowercase?: boolean
      includeNumbers?: boolean
      includeSymbols?: boolean
    }) => {
      const generated = passwordManager.generatePassword(options)
      setOwnerPassword(generated)
    },
    [setOwnerPassword]
  )

  const getStrengthColor = useCallback((strength: PasswordStrength) => {
    switch (strength) {
      case "none":
        return "text-muted-foreground"
      case "weak":
        return "text-red-500"
      case "fair":
        return "text-orange-500"
      case "good":
        return "text-yellow-500"
      case "strong":
        return "text-blue-500"
      case "very-strong":
        return "text-green-500"
      default:
        return "text-muted-foreground"
    }
  }, [])

  const getStrengthLabel = useCallback((strength: PasswordStrength) => {
    switch (strength) {
      case "none":
        return "No Password"
      case "weak":
        return "Weak"
      case "fair":
        return "Fair"
      case "good":
        return "Good"
      case "strong":
        return "Strong"
      case "very-strong":
        return "Very Strong"
      default:
        return "Unknown"
    }
  }, [])

  const getStrengthBarColor = useCallback((strength: PasswordStrength) => {
    switch (strength) {
      case "weak":
        return "bg-red-500"
      case "fair":
        return "bg-orange-500"
      case "good":
        return "bg-yellow-500"
      case "strong":
        return "bg-blue-500"
      case "very-strong":
        return "bg-green-500"
      default:
        return "bg-muted"
    }
  }, [])

  return {
    password,
    userStrength,
    ownerStrength,
    hasUserPassword,
    hasOwnerPassword,
    hasAnyPassword,
    userPasswordsMatch,
    ownerPasswordsMatch,
     setUserPassword,
    setConfirmUserPassword,
    setOwnerPassword,
    setConfirmOwnerPassword,
    toggleUserPasswordVisibility,
    toggleOwnerPasswordVisibility,
    generateUserPassword,
    generateOwnerPassword,
    getStrengthColor,
    getStrengthLabel,
    getStrengthBarColor,
  }
}

// ============================================================
// Unlock PDF - Security Inspection Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useUnlockPdfStore } from "@/store/unlockPdfStore"
import type {
  SecurityInfo,
  PermissionFlags,
  DigitalSignatureStatus,
  EncryptionAlgorithm,
  EncryptionStrength,
} from "@/types/unlockPdf"
import { DEFAULT_PERMISSIONS } from "@/types/unlockPdf"

export function useUnlockPdfSecurity() {
  const files = useUnlockPdfStore((s) => s.files)
  const selectedFileId = useUnlockPdfStore((s) => s.selectedFileId)

  const selectedFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) || null,
    [files, selectedFileId]
  )

  const securityInfo: SecurityInfo | null = selectedFile?.securityInfo || null

  const permissionFlags: PermissionFlags = securityInfo?.permissionFlags || {
    ...DEFAULT_PERMISSIONS,
  }

  const restrictedPermissions = useMemo(() => {
    if (!securityInfo) return []
    const flags = securityInfo.permissionFlags
    const restricted: string[] = []
    const labels: Record<string, string> = {
      printing: "Printing",
      highQualityPrinting: "High Quality Printing",
      editing: "Editing",
      copying: "Copy Text",
      extracting: "Extract Pages",
      annotations: "Annotations",
      formFilling: "Form Filling",
      accessibility: "Accessibility",
      documentAssembly: "Document Assembly",
    }
    for (const [key, value] of Object.entries(flags)) {
      if (!value) {
        restricted.push(labels[key] || key)
      }
    }
    return restricted
  }, [securityInfo])

  const hasRestrictions = restrictedPermissions.length > 0

  const algorithm: EncryptionAlgorithm =
    securityInfo?.algorithm || "none"
  const strength: EncryptionStrength =
    securityInfo?.strength || "none"
  const signatureStatus: DigitalSignatureStatus =
    securityInfo?.signatureStatus || "unsigned"
  const pdfVersion = securityInfo?.pdfVersion || "1.7"
  const securityHandler = securityInfo?.securityHandler || "None"
  const hasUserPassword = securityInfo?.hasUserPassword || false
  const hasOwnerPassword = securityInfo?.hasOwnerPassword || false

  const securityLevel = useMemo(() => {
    if (!securityInfo) return "none"
    if (hasUserPassword) return "encrypted"
    if (hasRestrictions) return "permission"
    return "none"
  }, [securityInfo, hasUserPassword, hasRestrictions])

  const getSecurityColor = useCallback(() => {
    switch (securityLevel) {
      case "encrypted":
        return "text-red-500"
      case "permission":
        return "text-amber-500"
      case "none":
        return "text-green-500"
      default:
        return "text-muted-foreground"
    }
  }, [securityLevel])

  const getStrengthLabel = useCallback(() => {
    switch (strength) {
      case "none":
        return "No Encryption"
      case "weak":
        return "Weak (40-bit)"
      case "medium":
        return "Medium (128-bit)"
      case "strong":
        return "Strong (128-bit AES)"
      case "very-strong":
        return "Very Strong (256-bit AES)"
      default:
        return "Unknown"
    }
  }, [strength])

  return {
    files,
    selectedFile,
    securityInfo,
    permissionFlags,
    restrictedPermissions,
    hasRestrictions,
    algorithm,
    strength,
    signatureStatus,
    pdfVersion,
    securityHandler,
    hasUserPassword,
    hasOwnerPassword,
    securityLevel,
    getSecurityColor,
    getStrengthLabel,
  }
}

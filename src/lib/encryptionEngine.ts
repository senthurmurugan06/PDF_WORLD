// ============================================================
// Encryption Engine - Pluggable Abstraction
// ============================================================
//
// Interface: EncryptionEngine
// Implementation: ClientEncryptionEngine (pdf-lib)
//
// Handles PDF encryption configuration and application.
//
// Future replacement: LibreOffice, Aspose, Cloud-based, etc.
// ============================================================

import type { EncryptionAlgorithm } from "@/types/protectPdf"

export interface EncryptionConfig {
  readonly algorithm: EncryptionAlgorithm
  readonly userPassword: string
  readonly ownerPassword: string
  readonly permissions: {
    readonly printing: boolean
    readonly highQualityPrinting: boolean
    readonly editing: boolean
    readonly copying: boolean
    readonly extracting: boolean
    readonly annotations: boolean
    readonly formFilling: boolean
    readonly accessibility: boolean
    readonly documentAssembly: boolean
  }
}

export interface EncryptionEngine {
  /** Get the pdf-lib encryption options for the given config */
  getEncryptionOptions(config: EncryptionConfig): {
    userPassword: string
    ownerPassword: string
    permissions: {
      printing: "lowResolution" | "highResolution"
      modifying: boolean
      copying: boolean
      annotating: boolean
      fillingForms: boolean
      contentAccessibility: boolean
      documentAssembly: boolean
    }
  }

  /** Validate encryption configuration */
  validateConfig(config: EncryptionConfig): {
    valid: boolean
    errors: readonly string[]
  }

  /** Get compatibility info for the given algorithm */
  getCompatibilityInfo(algorithm: EncryptionAlgorithm): {
    readonly minPdfVersion: string
    readonly minReaderVersion: string
    readonly description: string
  }

  /** Calculate encryption strength label */
  getStrengthLabel(algorithm: EncryptionAlgorithm): string
}

export class ClientEncryptionEngine implements EncryptionEngine {
  getEncryptionOptions(config: EncryptionConfig) {
    const printing = config.permissions.highQualityPrinting
      ? ("highResolution" as const)
      : config.permissions.printing
        ? ("lowResolution" as const)
        : ("lowResolution" as const)

    return {
      userPassword: config.userPassword,
      ownerPassword: config.ownerPassword,
      permissions: {
        printing,
        modifying: config.permissions.editing,
        copying: config.permissions.copying,
        annotating: config.permissions.annotations,
        fillingForms: config.permissions.formFilling,
        contentAccessibility: config.permissions.accessibility,
        documentAssembly: config.permissions.documentAssembly,
      },
    }
  }

  validateConfig(config: EncryptionConfig): {
    valid: boolean
    errors: readonly string[]
  } {
    const errors: string[] = []

    if (!config.userPassword && !config.ownerPassword) {
      errors.push("At least one password is required")
    }

    if (config.userPassword && config.userPassword.length < 1) {
      errors.push("User password cannot be empty")
    }

    if (config.ownerPassword && config.ownerPassword.length < 1) {
      errors.push("Owner password cannot be empty")
    }

    if (
      config.userPassword &&
      config.ownerPassword &&
      config.userPassword === config.ownerPassword
    ) {
      errors.push("User and owner passwords should be different")
    }

    return { valid: errors.length === 0, errors }
  }

  getCompatibilityInfo(algorithm: EncryptionAlgorithm) {
    switch (algorithm) {
      case "aes-128":
        return {
          minPdfVersion: "PDF 1.4",
          minReaderVersion: "Acrobat 6.0",
          description:
            "Compatible with Acrobat 6+ and Reader 6+. Widely supported.",
        }
      case "aes-256":
        return {
          minPdfVersion: "PDF 1.7",
          minReaderVersion: "Acrobat 9.0",
          description:
            "Compatible with Acrobat 9+ and Reader 9+. Highest security.",
        }
    }
  }

  getStrengthLabel(algorithm: EncryptionAlgorithm): string {
    switch (algorithm) {
      case "aes-128":
        return "Strong (128-bit AES)"
      case "aes-256":
        return "Very Strong (256-bit AES)"
    }
  }
}

export function createEncryptionEngine(): EncryptionEngine {
  return new ClientEncryptionEngine()
}

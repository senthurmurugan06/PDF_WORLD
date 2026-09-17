// ============================================================
// Protect PDF - Security Engine (Main Orchestrator)
// ============================================================
//
// Interface: ProtectPdfSecurityEngine
// Implementation: ClientProtectPdfSecurityEngine
//
// Orchestrates password management, permission configuration,
// encryption, and PDF protection.
//
// Future replacement: Swap createProtectPdfSecurityEngine() to
// return a LibreOffice, Aspose, or Cloud-based implementation.
// ============================================================

import { pdfjsLib } from "@/lib/pdfjs"
import type {
  PasswordConfig,
  PermissionFlags,
  EncryptionConfig,
  PasswordStrength,
} from "@/types/protectPdf"
import {
  ClientPasswordManager,
  type PasswordManager,
} from "./passwordManager"
import {
  ClientEncryptionEngine,
  type EncryptionEngine,
} from "./encryptionEngine"
import {
  ClientProtectSecurityValidator,
  type ProtectSecurityValidator,
} from "./protectSecurityValidator"
import {
  ClientProtectExportEngine,
  type ProtectExportEngine,
  type ProtectExportOptions,
} from "./protectExportEngine"

export interface ProtectPdfSecurityEngine {
  /** Load a PDF and return basic info */
  loadPdf(
    file: File,
    password?: string
  ): Promise<{ pageCount: number; pageTitle: string; hasExistingProtection: boolean }>

  /** Calculate password strength */
  calculatePasswordStrength(password: string): {
    strength: PasswordStrength
    entropy: number
    score: number
    feedback: readonly string[]
  }

  /** Generate a random password */
  generatePassword(options?: {
    length?: number
    includeUppercase?: boolean
    includeLowercase?: boolean
    includeNumbers?: boolean
    includeSymbols?: boolean
  }): string

  /** Validate protection configuration */
  validateConfig(config: {
    password: PasswordConfig
    permissions: PermissionFlags
    encryption: EncryptionConfig
  }): { valid: boolean; errors: readonly string[]; warnings: readonly string[] }

   /** Get encryption options for pdf-lib */
  getEncryptionOptions(config: {
    userPassword: string
    ownerPassword: string
    sourcePassword: string | null
    permissions: PermissionFlags
    algorithm: EncryptionAlgorithm
  }): ProtectExportOptions

  /** Get compatibility info */
  getCompatibilityInfo(algorithm: EncryptionAlgorithm): {
    readonly minPdfVersion: string
    readonly minReaderVersion: string
    readonly description: string
  }

  /** Protect the PDF with encryption and permissions */
  protectPdf(
    file: File,
    options: ProtectExportOptions
  ): Promise<Blob>

  /** Cancel ongoing operations */
  cancel(): void

  /** Release all resources */
  dispose(): void
}

type EncryptionAlgorithm = "aes-128" | "aes-256"

export class ClientProtectPdfSecurityEngine
  implements ProtectPdfSecurityEngine
{
  private passwordManager: PasswordManager
  private encryptionEngine: EncryptionEngine
  private securityValidator: ProtectSecurityValidator
  private exportEngine: ProtectExportEngine
  private _abortController: AbortController | null = null

  constructor() {
    this.passwordManager = new ClientPasswordManager()
    this.encryptionEngine = new ClientEncryptionEngine()
    this.securityValidator = new ClientProtectSecurityValidator()
    this.exportEngine = new ClientProtectExportEngine()
  }

   async loadPdf(
    file: File,
    password?: string
  ): Promise<{
    pageCount: number
    pageTitle: string
    hasExistingProtection: boolean
  }> {
    const arrayBuffer = await file.arrayBuffer()
    const loadingTask = pdfjsLib.getDocument(
      password ? { data: arrayBuffer, password } : { data: arrayBuffer }
    )
    const doc = await loadingTask.promise
    const metadata = await doc.getMetadata()
    const perm = await doc.getPermissions()
    const title = (metadata.info as Record<string, unknown>)?.Title as
      | string
      | undefined

    const hasExistingProtection =
      perm !== null && perm.length > 0

    if (typeof (doc as unknown as Record<string, unknown>).destroy === "function") {
      (doc as unknown as { destroy: () => void }).destroy()
    }

    return {
      pageCount: doc.numPages,
      pageTitle: title || file.name.replace(/\.pdf$/i, ""),
      hasExistingProtection,
    }
  }

  calculatePasswordStrength(password: string) {
    return this.passwordManager.calculateStrength(password)
  }

  generatePassword(options?: {
    length?: number
    includeUppercase?: boolean
    includeLowercase?: boolean
    includeNumbers?: boolean
    includeSymbols?: boolean
  }): string {
    return this.passwordManager.generatePassword(options)
  }

  validateConfig(config: {
    password: PasswordConfig
    permissions: PermissionFlags
    encryption: EncryptionConfig
  }) {
    return this.securityValidator.validateAll(config)
  }

   getEncryptionOptions(config: {
    userPassword: string
    ownerPassword: string
    sourcePassword: string | null
    permissions: PermissionFlags
    algorithm: EncryptionAlgorithm
  }): ProtectExportOptions {
    return {
      userPassword: config.userPassword,
      ownerPassword: config.ownerPassword,
      algorithm: config.algorithm,
      sourcePassword: config.sourcePassword,
      permissions: config.permissions,
      preserveMetadata: true,
      preserveBookmarks: true,
    }
  }

  getCompatibilityInfo(algorithm: EncryptionAlgorithm) {
    return this.encryptionEngine.getCompatibilityInfo(algorithm)
  }

  async protectPdf(
    file: File,
    options: ProtectExportOptions
  ): Promise<Blob> {
    return this.exportEngine.protectPdf(file, options)
  }

  cancel(): void {
    this._abortController?.abort()
    this._abortController = null
  }

  dispose(): void {
    this.cancel()
    this.exportEngine.dispose()
  }
}

export function createProtectPdfSecurityEngine(): ProtectPdfSecurityEngine {
  return new ClientProtectPdfSecurityEngine()
}

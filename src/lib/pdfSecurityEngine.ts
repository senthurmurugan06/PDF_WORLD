// ============================================================
// PDF Security Engine - Pluggable Abstraction
// ============================================================
//
// Interface: PdfSecurityEngine
// Implementation: ClientPdfSecurityEngine (pdf-lib + pdf.js)
//
// Orchestrates permission analysis, encryption inspection,
// password validation, and PDF unlocking.
//
// Future replacement: LibreOffice, Aspose, Cloud-based, etc.
// ============================================================

import { pdfjsLib } from "@/lib/pdfjs"
import type {
  SecurityInfo,
  SignatureInfo,
  DigitalSignatureStatus,
} from "@/types/unlockPdf"
import { PermissionManager, type PermissionAnalyzer } from "./permissionManager"
import { EncryptionInspector, type EncryptionDetector } from "./encryptionInspector"
import { SecurityValidator, type PasswordValidator } from "./securityValidator"
import { UnlockExportEngine } from "./exportEngine"

export interface PdfSecurityEngine {
  /** Load a PDF and return basic info */
  loadPdf(
    file: File,
    password?: string
  ): Promise<{ pageCount: number; pageTitle: string }>

  /** Inspect security settings of the loaded PDF */
  inspectSecurity(password?: string): Promise<SecurityInfo>

  /** Validate a password against the PDF */
  validatePassword(
    file: File,
    password: string
  ): Promise<{ valid: boolean; hasUserPassword: boolean; hasOwnerPassword: boolean }>

  /** Unlock the PDF using the correct password */
  unlockPdf(
    file: File,
    password: string,
    options?: {
      preserveMetadata?: boolean
      preserveBookmarks?: boolean
      preserveSignatures?: boolean
    }
  ): Promise<Blob>

  /** Remove permission restrictions (requires owner password or no owner password) */
  removePermissions(
    file: File,
    password?: string
  ): Promise<Blob>

  /** Get full security info */
  getSecurityInfo(password?: string): Promise<SecurityInfo>

  /** Cancel ongoing operations */
  cancel(): void

  /** Release all resources */
  dispose(): void
}

export class ClientPdfSecurityEngine implements PdfSecurityEngine {
  private permissionAnalyzer: PermissionAnalyzer
  private encryptionDetector: EncryptionDetector
  private passwordValidator: PasswordValidator
  private exportEngine: UnlockExportEngine
  private _abortController: AbortController | null = null
  private _currentPdfDoc: pdfjsLib.PDFDocumentProxy | null = null
  private _currentFile: File | null = null

  constructor() {
    this.permissionAnalyzer = new PermissionManager()
    this.encryptionDetector = new EncryptionInspector()
    this.passwordValidator = new SecurityValidator()
    this.exportEngine = new UnlockExportEngine()
  }

  async loadPdf(
    file: File,
    password?: string
  ): Promise<{ pageCount: number; pageTitle: string }> {
    this._currentFile = file
    const arrayBuffer = await file.arrayBuffer()
    const loadingTask = pdfjsLib.getDocument(
      password ? { data: arrayBuffer, password } : { data: arrayBuffer }
    )
    this._currentPdfDoc = await loadingTask.promise
    const metadata = await this._currentPdfDoc.getMetadata()
    const title = (metadata.info as Record<string, unknown>)?.Title as string | undefined
    return {
      pageCount: this._currentPdfDoc.numPages,
      pageTitle: title || file.name.replace(/\.pdf$/i, ""),
    }
  }

  async inspectSecurity(password?: string): Promise<SecurityInfo> {
    if (!this._currentFile) throw new Error("No PDF loaded")

    const arrayBuffer = await this._currentFile.arrayBuffer()
    const loadingTask = pdfjsLib.getDocument(
      password ? { data: arrayBuffer, password } : { data: arrayBuffer }
    )
    const doc = await loadingTask.promise
    const metadata = await doc.getMetadata()
    const perm = await doc.getPermissions()
    const info = metadata.info as Record<string, unknown> | null

    const permissionFlags = this.permissionAnalyzer.analyzePermissions(perm)
    const encryption = this.encryptionDetector.inspectEncryption(doc)
    const signatureStatus = this.detectSignature(info)

    const signatureInfo: SignatureInfo | null = signatureStatus !== "unsigned"
      ? {
          signer: (info?.Creator as string) || "Unknown",
          reason: (info?.Subject as string) || "",
          location: "",
          date: (info?.CreationDate as string) || "",
          contactInfo: "",
          certificateValid: signatureStatus === "valid" || signatureStatus === "signed",
          signatureValid: signatureStatus === "valid" || signatureStatus === "certified",
        }
      : null

    const hasUserPassword = this.encryptionDetector.hasUserPassword(doc)
    const hasOwnerPassword = this.encryptionDetector.hasOwnerPassword(doc)

    if (typeof (doc as unknown as Record<string, unknown>).destroy === "function") {
      (doc as unknown as { destroy: () => void }).destroy()
    }

    return {
      hasUserPassword,
      hasOwnerPassword,
      userPasswordLength: 0,
      ownerPasswordLength: 0,
      algorithm: encryption.algorithm,
      strength: encryption.strength,
      pdfVersion: encryption.pdfVersion,
      signatureStatus,
      signatureInfo,
      permissionFlags,
      securityHandler: encryption.securityHandler,
      isFormAcrobat: encryption.isFormAcrobat,
    }
  }

  async validatePassword(
    file: File,
    password: string
  ): Promise<{ valid: boolean; hasUserPassword: boolean; hasOwnerPassword: boolean }> {
    return this.passwordValidator.validatePassword(file, password)
  }

  async unlockPdf(
    file: File,
    password: string,
    options?: {
      preserveMetadata?: boolean
      preserveBookmarks?: boolean
      preserveSignatures?: boolean
    }
  ): Promise<Blob> {
    return this.exportEngine.unlockPdf(file, password, options)
  }

  async removePermissions(
    file: File,
    password?: string
  ): Promise<Blob> {
    return this.exportEngine.removePermissions(file, password)
  }

  async getSecurityInfo(password?: string): Promise<SecurityInfo> {
    return this.inspectSecurity(password)
  }

  cancel(): void {
    this._abortController?.abort()
    this._abortController = null
  }

  dispose(): void {
    this.cancel()
    if (this._currentPdfDoc && typeof (this._currentPdfDoc as unknown as Record<string, unknown>).destroy === "function") {
      (this._currentPdfDoc as unknown as { destroy: () => void }).destroy()
    }
    this._currentPdfDoc = null
    this._currentFile = null
  }

  private detectSignature(
    info: Record<string, unknown> | null
  ): DigitalSignatureStatus {
    if (!info) return "unsigned"
    const creator = (info.Creator as string) || ""
    if (
      creator.toLowerCase().includes("adobe") ||
      creator.toLowerCase().includes("acrobat")
    ) {
      return "signed"
    }
    return "unsigned"
  }
}

export function createPdfSecurityEngine(): PdfSecurityEngine {
  return new ClientPdfSecurityEngine()
}

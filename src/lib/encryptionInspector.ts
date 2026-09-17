// ============================================================
// Encryption Inspector - Pluggable Abstraction
// ============================================================
//
// Interface: EncryptionDetector
// Implementation: EncryptionInspector (pdf.js internals)
//
// Inspects PDF encryption settings, algorithm, and strength.
//
// Future replacement: Cloud-based, custom parser, etc.
// ============================================================

import type { pdfjsLib } from "@/lib/pdfjs"
import type {
  EncryptionAlgorithm,
  EncryptionStrength,
} from "@/types/unlockPdf"

export interface EncryptionResult {
  readonly algorithm: EncryptionAlgorithm
  readonly strength: EncryptionStrength
  readonly pdfVersion: string
  readonly securityHandler: string
  readonly isFormAcrobat: boolean
}

export interface EncryptionDetector {
  /** Inspect encryption settings from a loaded PDF */
  inspectEncryption(doc: pdfjsLib.PDFDocumentProxy): EncryptionResult

  /** Check if the PDF has a user password */
  hasUserPassword(doc: pdfjsLib.PDFDocumentProxy): boolean

  /** Check if the PDF has an owner password */
  hasOwnerPassword(doc: pdfjsLib.PDFDocumentProxy): boolean

  /** Get encryption algorithm from permission mask */
  getAlgorithmFromMask(mask: number): EncryptionAlgorithm

  /** Get encryption strength from algorithm */
  getStrength(algorithm: EncryptionAlgorithm): EncryptionStrength
}

export class EncryptionInspector implements EncryptionDetector {
  inspectEncryption(doc: pdfjsLib.PDFDocumentProxy): EncryptionResult {
    const pdfInfo = (doc as unknown as Record<string, unknown>) as {
      _pdfInfo?: {
        encrypt?: {
          t?: string
          v?: number
          p?: number
          cf?: Record<string, unknown>
          stmF?: string
          strF?: string
        }
      }
    }
    const encrypt = pdfInfo._pdfInfo?.encrypt

    const algorithm = this.detectAlgorithm(encrypt)
    const strength = this.getStrength(algorithm)
    const version = this.extractPdfVersion(doc)
    const handler = this.detectHandler(encrypt)
    const isForm = this.detectFormAcrobat(doc)

    return {
      algorithm,
      strength,
      pdfVersion: version,
      securityHandler: handler,
      isFormAcrobat: isForm,
    }
  }

  hasUserPassword(doc: pdfjsLib.PDFDocumentProxy): boolean {
    const pdfInfo = (doc as unknown as Record<string, unknown>) as {
      _pdfInfo?: { encrypt?: { t?: string } }
    }
    const encrypt = pdfInfo._pdfInfo?.encrypt
    if (!encrypt) return false
    return true
  }

  hasOwnerPassword(doc: pdfjsLib.PDFDocumentProxy): boolean {
    const pdfInfo = (doc as unknown as Record<string, unknown>) as {
      _pdfInfo?: { encrypt?: { p?: number } }
    }
    const encrypt = pdfInfo._pdfInfo?.encrypt
    if (!encrypt) return false
    return true
  }

  getAlgorithmFromMask(mask: number): EncryptionAlgorithm {
    if (mask === 0) return "none"
    const version = (mask >> 4) & 0x0f
    const revision = mask & 0x0f

    if (version <= 1 && revision <= 2) return "RC4-40"
    if (version === 2 && revision === 3) return "RC4-128"
    if (version === 4 && revision === 2) return "AES-128"
    if (version === 5 && revision === 5) return "AES-256"
    if (version === 5 && revision === 6) return "AES-256-CBC"

    return "unknown"
  }

  getStrength(algorithm: EncryptionAlgorithm): EncryptionStrength {
    switch (algorithm) {
      case "none":
        return "none"
      case "RC4-40":
        return "weak"
      case "RC4-128":
        return "medium"
      case "AES-128":
        return "strong"
      case "AES-256":
      case "AES-256-CBC":
        return "very-strong"
      default:
        return "none"
    }
  }

  private detectAlgorithm(
    encrypt: {
      t?: string
      v?: number
      cf?: Record<string, unknown>
      stmF?: string
      strF?: string
    } | undefined
  ): EncryptionAlgorithm {
    if (!encrypt) return "none"

    if (encrypt.stmF?.includes("AES") || encrypt.strF?.includes("AES")) {
      if (encrypt.v && encrypt.v >= 5) return "AES-256"
      return "AES-128"
    }

    if (encrypt.v !== undefined) {
      if (encrypt.v <= 1) return "RC4-40"
      if (encrypt.v === 2) return "RC4-128"
      if (encrypt.v === 4) return "AES-128"
      if (encrypt.v >= 5) return "AES-256"
    }

    return "unknown"
  }

  private detectHandler(
    encrypt: {
      t?: string
      v?: number
    } | undefined
  ): string {
    if (!encrypt) return "None"
    if (encrypt.t) return encrypt.t
    if (encrypt.v !== undefined) {
      if (encrypt.v <= 2) return "Standard"
      if (encrypt.v === 4) return "AESV2"
      if (encrypt.v >= 5) return "AESV3"
    }
    return "Standard"
  }

  private extractPdfVersion(doc: pdfjsLib.PDFDocumentProxy): string {
    try {
      const pdfInfo = (doc as unknown as Record<string, unknown>) as {
        _pdfInfo?: { PDFFormatVersion?: string }
      }
      return pdfInfo._pdfInfo?.PDFFormatVersion || "1.7"
    } catch {
      return "1.7"
    }
  }

  private detectFormAcrobat(doc: pdfjsLib.PDFDocumentProxy): boolean {
    try {
      const pdfInfo = (doc as unknown as Record<string, unknown>) as {
        _pdfInfo?: { Creator?: string }
      }
      const creator = (pdfInfo._pdfInfo?.Creator as string) || ""
      return (
        creator.toLowerCase().includes("acrobat") ||
        creator.toLowerCase().includes("adobe")
      )
    } catch {
      return false
    }
  }
}

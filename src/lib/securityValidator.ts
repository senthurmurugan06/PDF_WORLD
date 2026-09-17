// ============================================================
// Security Validator - Pluggable Abstraction
// ============================================================
//
// Interface: PasswordValidator
// Implementation: SecurityValidator (pdf.js)
//
// Validates passwords against PDF documents.
//
// Future replacement: Cloud-based, custom parser, etc.
// ============================================================

import { pdfjsLib } from "@/lib/pdfjs"

export interface PasswordValidationResult {
  readonly valid: boolean
  readonly hasUserPassword: boolean
  readonly hasOwnerPassword: boolean
  readonly error: string | null
}

export interface PasswordValidator {
  /** Validate a password against a PDF file */
  validatePassword(
    file: File,
    password: string
  ): Promise<PasswordValidationResult>

  /** Try opening with empty password to detect if user password exists */
  detectUserPassword(file: File): Promise<boolean>
}

export class SecurityValidator implements PasswordValidator {
  async validatePassword(
    file: File,
    password: string
  ): Promise<PasswordValidationResult> {
    try {
      const arrayBuffer = await file.arrayBuffer()
      const loadingTask = pdfjsLib.getDocument({
        data: arrayBuffer,
        password,
      })

      const doc = await loadingTask.promise
      const perm = await doc.getPermissions()

      const hasUserPassword = true
      const hasOwnerPassword =
        perm !== null && perm.length > 0

      if (typeof (doc as unknown as Record<string, unknown>).destroy === "function") {
        (doc as unknown as { destroy: () => void }).destroy()
      }

      return {
        valid: true,
        hasUserPassword,
        hasOwnerPassword,
        error: null,
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unknown error"

      if (message.includes("password")) {
        return {
          valid: false,
          hasUserPassword: true,
          hasOwnerPassword: false,
          error: "Incorrect password",
        }
      }

      return {
        valid: false,
        hasUserPassword: false,
        hasOwnerPassword: false,
        error: message,
      }
    }
  }

  async detectUserPassword(file: File): Promise<boolean> {
    try {
      const arrayBuffer = await file.arrayBuffer()
      const loadingTask = pdfjsLib.getDocument({
        data: arrayBuffer,
        password: "",
      })
      const doc = await loadingTask.promise
      if (typeof (doc as unknown as Record<string, unknown>).destroy === "function") {
        (doc as unknown as { destroy: () => void }).destroy()
      }
      return false
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unknown error"
      return message.includes("password")
    }
  }
}

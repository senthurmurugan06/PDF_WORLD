// ============================================================
// Permission Manager - Pluggable Abstraction
// ============================================================
//
// Interface: PermissionAnalyzer
// Implementation: PermissionManager (pdf.js permissions API)
//
// Analyzes PDF permission flags and provides detailed
// permission information.
//
// Future replacement: Cloud-based, custom parser, etc.
// ============================================================

import type { PermissionFlags } from "@/types/unlockPdf"
import { DEFAULT_PERMISSIONS } from "@/types/unlockPdf"

export interface PermissionAnalyzer {
  /** Analyze permissions from pdf.js permissions array */
  analyzePermissions(permissions: number[] | null): PermissionFlags

  /** Check if a specific permission is granted */
  hasPermission(
    permissions: number[] | null,
    permission: keyof PermissionFlags
  ): boolean

  /** Get count of restricted permissions */
  getRestrictedCount(permissions: number[] | null): number

  /** Get list of restricted permission names */
  getRestrictedNames(permissions: number[] | null): string[]

  /** Check if any permissions are restricted */
  hasRestrictions(permissions: number[] | null): boolean
}

// PDF permission flag constants (per PDF spec)
const PDF_PRINT = 4
const PDF_HIGH_QUALITY_PRINT = 8
const PDF_MODIFY_CONTENTS = 16
const PDF_COPY_OR_EXTRACT = 32
const PDF_MODIFY_ANNOTATIONS = 256
const PDF_FILL_FORM = 512
const PDF_EXTRACT_FOR_ACCESSIBILITY = 1024
const PDF_ASSEMBLE_DOCUMENT = 2048

export class PermissionManager implements PermissionAnalyzer {
  analyzePermissions(permissions: number[] | null): PermissionFlags {
    if (!permissions || permissions.length === 0) {
      return { ...DEFAULT_PERMISSIONS }
    }

    const mask = permissions[0] ?? 0

    return {
      printing: (mask & PDF_PRINT) === 0,
      highQualityPrinting: (mask & PDF_HIGH_QUALITY_PRINT) === 0,
      editing: (mask & PDF_MODIFY_CONTENTS) === 0,
      copying: (mask & PDF_COPY_OR_EXTRACT) === 0,
      extracting: (mask & PDF_COPY_OR_EXTRACT) === 0,
      annotations: (mask & PDF_MODIFY_ANNOTATIONS) === 0,
      formFilling: (mask & PDF_FILL_FORM) === 0,
      accessibility: (mask & PDF_EXTRACT_FOR_ACCESSIBILITY) === 0,
      documentAssembly: (mask & PDF_ASSEMBLE_DOCUMENT) === 0,
    }
  }

  hasPermission(
    permissions: number[] | null,
    permission: keyof PermissionFlags
  ): boolean {
    const flags = this.analyzePermissions(permissions)
    return flags[permission]
  }

  getRestrictedCount(permissions: number[] | null): number {
    const flags = this.analyzePermissions(permissions)
    return Object.values(flags).filter((v) => !v).length
  }

  getRestrictedNames(permissions: number[] | null): string[] {
    const flags = this.analyzePermissions(permissions)
    const restricted: string[] = []
    for (const [key, value] of Object.entries(flags)) {
      if (!value) {
        restricted.push(key)
      }
    }
    return restricted
  }

  hasRestrictions(permissions: number[] | null): boolean {
    return this.getRestrictedCount(permissions) > 0
  }
}

// ============================================================
// Protect PDF - Permission Manager (Pluggable Abstraction)
// ============================================================
//
// Interface: ProtectPermissionManager
// Implementation: ClientProtectPermissionManager
//
// Handles permission configuration and preset management
// for the Protect PDF workflow.
//
// Future replacement: Cloud-based, custom parser, etc.
// ============================================================

import type {
  PermissionFlags,
  PermissionPreset,
  PermissionPresetConfig,
} from "@/types/protectPdf"
import {
  PERMISSION_PRESETS,
  PERMISSION_LABELS,
} from "@/types/protectPdf"

// PDF permission flag constants (per PDF spec)
const PDF_PRINT = 4
const PDF_HIGH_QUALITY_PRINT = 8
const PDF_MODIFY_CONTENTS = 16
const PDF_COPY_OR_EXTRACT = 32
const PDF_MODIFY_ANNOTATIONS = 256
const PDF_FILL_FORM = 512
const PDF_EXTRACT_FOR_ACCESSIBILITY = 1024
const PDF_ASSEMBLE_DOCUMENT = 2048

export interface ProtectPermissionManager {
  /** Get permissions for a preset */
  getPresetPermissions(preset: PermissionPreset): PermissionFlags

  /** Get all available presets */
  getPresets(): readonly {
    readonly value: PermissionPreset
    readonly config: PermissionPresetConfig
  }[]

  /** Get preset label */
  getPresetLabel(preset: PermissionPreset): string

  /** Get preset description */
  getPresetDescription(preset: PermissionPreset): string

  /** Build PDF permission mask from flags */
  buildPermissionMask(flags: PermissionFlags): number

  /** Analyze permission mask to flags */
  analyzePermissionMask(mask: number): PermissionFlags

  /** Get permission label */
  getPermissionLabel(permission: keyof PermissionFlags): string

  /** Get all permission keys */
  getPermissionKeys(): readonly (keyof PermissionFlags)[]

  /** Check if permissions are all enabled */
  areAllEnabled(flags: PermissionFlags): boolean

  /** Check if permissions are all disabled */
  areAllDisabled(flags: PermissionFlags): boolean

  /** Get count of enabled permissions */
  getEnabledCount(flags: PermissionFlags): number

  /** Get count of disabled permissions */
  getDisabledCount(flags: PermissionFlags): number
}

export class ClientProtectPermissionManager
  implements ProtectPermissionManager
{
  getPresetPermissions(preset: PermissionPreset): PermissionFlags {
    return { ...PERMISSION_PRESETS[preset].permissions }
  }

  getPresets(): readonly {
    readonly value: PermissionPreset
    readonly config: PermissionPresetConfig
  }[] {
    return (Object.entries(PERMISSION_PRESETS) as [
      PermissionPreset,
      PermissionPresetConfig,
    ][]).map(([value, config]) => ({ value, config }))
  }

  getPresetLabel(preset: PermissionPreset): string {
    return PERMISSION_PRESETS[preset].label
  }

  getPresetDescription(preset: PermissionPreset): string {
    return PERMISSION_PRESETS[preset].description
  }

  buildPermissionMask(flags: PermissionFlags): number {
    let mask = 0
    if (flags.printing) mask |= PDF_PRINT
    if (flags.highQualityPrinting) mask |= PDF_HIGH_QUALITY_PRINT
    if (flags.editing) mask |= PDF_MODIFY_CONTENTS
    if (flags.copying) mask |= PDF_COPY_OR_EXTRACT
    if (flags.extracting) mask |= PDF_COPY_OR_EXTRACT
    if (flags.annotations) mask |= PDF_MODIFY_ANNOTATIONS
    if (flags.formFilling) mask |= PDF_FILL_FORM
    if (flags.accessibility) mask |= PDF_EXTRACT_FOR_ACCESSIBILITY
    if (flags.documentAssembly) mask |= PDF_ASSEMBLE_DOCUMENT
    return mask
  }

  analyzePermissionMask(mask: number): PermissionFlags {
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

  getPermissionLabel(permission: keyof PermissionFlags): string {
    return PERMISSION_LABELS[permission]
  }

  getPermissionKeys(): readonly (keyof PermissionFlags)[] {
    return Object.keys(PERMISSION_LABELS) as (keyof PermissionFlags)[]
  }

  areAllEnabled(flags: PermissionFlags): boolean {
    return Object.values(flags).every((v) => v === true)
  }

  areAllDisabled(flags: PermissionFlags): boolean {
    return Object.values(flags).every((v) => v === false)
  }

  getEnabledCount(flags: PermissionFlags): number {
    return Object.values(flags).filter((v) => v === true).length
  }

  getDisabledCount(flags: PermissionFlags): number {
    return Object.values(flags).filter((v) => v === false).length
  }
}

export function createProtectPermissionManager(): ProtectPermissionManager {
  return new ClientProtectPermissionManager()
}

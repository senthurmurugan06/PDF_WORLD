// ============================================================
// Protect PDF - Security Validator (Pluggable Abstraction)
// ============================================================
//
// Interface: ProtectSecurityValidator
// Implementation: ClientProtectSecurityValidator
//
// Validates protection configuration before applying encryption.
//
// Future replacement: Cloud-based, custom validator, etc.
// ============================================================

import type {
  PasswordConfig,
  PermissionFlags,
  EncryptionConfig,
} from "@/types/protectPdf"

export interface ValidationResult {
  readonly valid: boolean
  readonly errors: readonly string[]
  readonly warnings: readonly string[]
}

export interface ProtectSecurityValidator {
  /** Validate password configuration */
  validatePasswords(config: PasswordConfig): ValidationResult

  /** Validate permission configuration */
  validatePermissions(permissions: PermissionFlags): ValidationResult

  /** Validate encryption configuration */
  validateEncryption(config: EncryptionConfig): ValidationResult

  /** Validate complete protection settings */
  validateAll(config: {
    password: PasswordConfig
    permissions: PermissionFlags
    encryption: EncryptionConfig
  }): ValidationResult

  /** Check if protection can be applied */
  canProtect(config: {
    password: PasswordConfig
    encryption: EncryptionConfig
  }): boolean
}

export class ClientProtectSecurityValidator
  implements ProtectSecurityValidator
{
  validatePasswords(config: PasswordConfig): ValidationResult {
    const errors: string[] = []
    const warnings: string[] = []

    if (!config.userPassword && !config.ownerPassword) {
      errors.push("At least one password (user or owner) is required")
    }

    if (config.userPassword) {
      if (config.userPassword.length < 6) {
        errors.push("User password must be at least 6 characters")
      }
      if (config.userPassword.length > 128) {
        errors.push("User password must not exceed 128 characters")
      }
      if (config.userPassword !== config.confirmUserPassword) {
        errors.push("User passwords do not match")
      }
      if (config.userPasswordStrength === "weak") {
        warnings.push("User password is weak. Consider using a stronger password.")
      }
    }

    if (config.ownerPassword) {
      if (config.ownerPassword.length < 6) {
        errors.push("Owner password must be at least 6 characters")
      }
      if (config.ownerPassword.length > 128) {
        errors.push("Owner password must not exceed 128 characters")
      }
      if (config.ownerPassword !== config.confirmOwnerPassword) {
        errors.push("Owner passwords do not match")
      }
      if (config.ownerPasswordStrength === "weak") {
        warnings.push("Owner password is weak. Consider using a stronger password.")
      }
    }

    if (
      config.userPassword &&
      config.ownerPassword &&
      config.userPassword === config.ownerPassword
    ) {
      warnings.push(
        "User and owner passwords are the same. Consider using different passwords for better security."
      )
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    }
  }

  validatePermissions(_permissions: PermissionFlags): ValidationResult {
    return { valid: true, errors: [], warnings: [] }
  }

  validateEncryption(config: EncryptionConfig): ValidationResult {
    const errors: string[] = []

    if (!config.algorithm) {
      errors.push("Encryption algorithm is required")
    }

    return { valid: errors.length === 0, errors, warnings: [] }
  }

  validateAll(config: {
    password: PasswordConfig
    permissions: PermissionFlags
    encryption: EncryptionConfig
  }): ValidationResult {
    const passwordResult = this.validatePasswords(config.password)
    const encryptionResult = this.validateEncryption(config.encryption)

    return {
      valid: passwordResult.valid && encryptionResult.valid,
      errors: [...passwordResult.errors, ...encryptionResult.errors],
      warnings: [...passwordResult.warnings, ...encryptionResult.warnings],
    }
  }

  canProtect(config: {
    password: PasswordConfig
    encryption: EncryptionConfig
  }): boolean {
    return (
      !!(config.password.userPassword || config.password.ownerPassword) &&
      !!config.encryption.algorithm
    )
  }
}

export function createProtectSecurityValidator(): ProtectSecurityValidator {
  return new ClientProtectSecurityValidator()
}

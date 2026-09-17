// ============================================================
// Password Manager - Pluggable Abstraction
// ============================================================
//
// Interface: PasswordManager
// Implementation: ClientPasswordManager
//
// Handles password strength calculation, generation, and validation.
// Uses entropy-based strength scoring per NIST guidelines.
//
// Future replacement: Cloud-based, zxcvbn library, etc.
// ============================================================

import type { PasswordStrength } from "@/types/protectPdf"

export interface PasswordStrengthResult {
  readonly strength: PasswordStrength
  readonly entropy: number
  readonly score: number
  readonly feedback: readonly string[]
}

export interface PasswordManager {
  /** Calculate password strength using entropy analysis */
  calculateStrength(password: string): PasswordStrengthResult

  /** Generate a random password with specified options */
  generatePassword(options?: {
    length?: number
    includeUppercase?: boolean
    includeLowercase?: boolean
    includeNumbers?: boolean
    includeSymbols?: boolean
  }): string

  /** Validate password meets minimum requirements */
  validatePassword(password: string): {
    valid: boolean
    errors: readonly string[]
  }

  /** Check if two passwords match */
  passwordsMatch(password: string, confirm: string): boolean
}

export class ClientPasswordManager implements PasswordManager {
  calculateStrength(password: string): PasswordStrengthResult {
    if (!password) {
      return { strength: "none", entropy: 0, score: 0, feedback: [] }
    }

    const entropy = this.calculateEntropy(password)
    const score = this.calculateScore(password, entropy)
    const strength = this.scoreToStrength(score)
    const feedback = this.generateFeedback(password, strength)

    return { strength, entropy, score, feedback }
  }

  generatePassword(options?: {
    length?: number
    includeUppercase?: boolean
    includeLowercase?: boolean
    includeNumbers?: boolean
    includeSymbols?: boolean
  }): string {
    const length = options?.length ?? 16
    const includeUppercase = options?.includeUppercase ?? true
    const includeLowercase = options?.includeLowercase ?? true
    const includeNumbers = options?.includeNumbers ?? true
    const includeSymbols = options?.includeSymbols ?? true

    let charset = ""
    if (includeLowercase) charset += "abcdefghijklmnopqrstuvwxyz"
    if (includeUppercase) charset += "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    if (includeNumbers) charset += "0123456789"
    if (includeSymbols) charset += "!@#$%^&*()_+-=[]{}|;:,.<>?"

    if (!charset) charset = "abcdefghijklmnopqrstuvwxyz"

    const array = new Uint32Array(length)
    crypto.getRandomValues(array)

    let password = ""
    for (let i = 0; i < length; i++) {
      password += charset[array[i] % charset.length]
    }

    return password
  }

  validatePassword(password: string): {
    valid: boolean
    errors: readonly string[]
  } {
    const errors: string[] = []

    if (!password) {
      return { valid: false, errors: ["Password is required"] }
    }

    if (password.length < 6) {
      errors.push("Password must be at least 6 characters")
    }

    if (password.length > 128) {
      errors.push("Password must not exceed 128 characters")
    }

    const result = this.calculateStrength(password)
    if (result.strength === "weak") {
      errors.push("Password is too weak")
    }

    return { valid: errors.length === 0, errors }
  }

  passwordsMatch(password: string, confirm: string): boolean {
    return password === confirm
  }

  private calculateEntropy(password: string): number {
    let charsetSize = 0
    if (/[a-z]/.test(password)) charsetSize += 26
    if (/[A-Z]/.test(password)) charsetSize += 26
    if (/[0-9]/.test(password)) charsetSize += 10
    if (/[^a-zA-Z0-9]/.test(password)) charsetSize += 33

    if (charsetSize === 0) return 0

    return Math.floor(password.length * Math.log2(charsetSize))
  }

  private calculateScore(password: string, entropy: number): number {
    let score = 0

    score += Math.min(entropy * 0.5, 40)

    if (password.length >= 8) score += 10
    if (password.length >= 12) score += 10
    if (password.length >= 16) score += 10
    if (password.length >= 20) score += 5

    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 10
    if (/[0-9]/.test(password)) score += 5
    if (/[^a-zA-Z0-9]/.test(password)) score += 10

    if (/(.)\1{2,}/.test(password)) score -= 10
    if (/^[a-zA-Z]+$/.test(password)) score -= 5
    if (/^[0-9]+$/.test(password)) score -= 10

    return Math.max(0, Math.min(100, score))
  }

  private scoreToStrength(score: number): PasswordStrength {
    if (score === 0) return "none"
    if (score < 20) return "weak"
    if (score < 40) return "fair"
    if (score < 60) return "good"
    if (score < 80) return "strong"
    return "very-strong"
  }

  private generateFeedback(
    password: string,
    strength: PasswordStrength
  ): readonly string[] {
    const feedback: string[] = []

    if (strength === "none") return feedback

    if (password.length < 8) {
      feedback.push("Use at least 8 characters")
    }
    if (!/[A-Z]/.test(password)) {
      feedback.push("Add uppercase letters")
    }
    if (!/[a-z]/.test(password)) {
      feedback.push("Add lowercase letters")
    }
    if (!/[0-9]/.test(password)) {
      feedback.push("Add numbers")
    }
    if (!/[^a-zA-Z0-9]/.test(password)) {
      feedback.push("Add special characters")
    }
    if (/(.)\1{2,}/.test(password)) {
      feedback.push("Avoid repeating characters")
    }

    return feedback
  }
}

export function createPasswordManager(): PasswordManager {
  return new ClientPasswordManager()
}

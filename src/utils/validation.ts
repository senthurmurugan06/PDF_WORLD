// ============================================================
// Compare PDF - Validation Utilities
// ============================================================

export interface ValidationResult {
  readonly isValid: boolean
  readonly error: string | null
}

const MAX_FILE_SIZE = 200 * 1024 * 1024 // 200MB
const ALLOWED_TYPES = ["application/pdf"]

export function validatePdfFile(file: File | null | undefined): ValidationResult {
  if (!file) {
    return { isValid: false, error: "No file provided" }
  }

  if (!ALLOWED_TYPES.includes(file.type) && !file.name.toLowerCase().endsWith(".pdf")) {
    return { isValid: false, error: "File must be a PDF document" }
  }

  if (file.size > MAX_FILE_SIZE) {
    const maxSizeMB = MAX_FILE_SIZE / (1024 * 1024)
    return {
      isValid: false,
      error: `File size exceeds ${maxSizeMB}MB limit`,
    }
  }

  if (file.size === 0) {
    return { isValid: false, error: "File is empty" }
  }

  return { isValid: true, error: null }
}

export function validateComparisonFiles(
  original: File | null,
  revised: File | null
): ValidationResult {
  if (!original) {
    return { isValid: false, error: "Original file is required" }
  }

  if (!revised) {
    return { isValid: false, error: "Revised file is required" }
  }

  const originalValidation = validatePdfFile(original)
  if (!originalValidation.isValid) {
    return { isValid: false, error: `Original: ${originalValidation.error}` }
  }

  const revisedValidation = validatePdfFile(revised)
  if (!revisedValidation.isValid) {
    return { isValid: false, error: `Revised: ${revisedValidation.error}` }
  }

  return { isValid: true, error: null }
}

export function sanitizeFileName(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 255)
}

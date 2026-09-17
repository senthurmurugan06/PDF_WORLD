// ============================================================
// PDF to Image - File Validation
// ============================================================

export interface ValidationResult {
  readonly valid: boolean
  readonly error?: string
}

export function validatePdfFile(file: File): ValidationResult {
  const ext = file.name.split(".").pop()?.toLowerCase()

  if (ext !== "pdf") {
    return { valid: false, error: `Unsupported format ".${ext}". Only PDF files are accepted.` }
  }

  if (file.size === 0) {
    return { valid: false, error: "File is empty" }
  }

  if (file.size > 200 * 1024 * 1024) {
    return { valid: false, error: "File exceeds 200 MB limit" }
  }

  return { valid: true }
}

export function isPdfFile(file: File): boolean {
  return file.name.split(".").pop()?.toLowerCase() === "pdf"
}

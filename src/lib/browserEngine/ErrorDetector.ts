// ============================================================
// Error Detector
// Detects corrupted files, missing XML, missing media,
// broken relationships, unsupported versions, canvas failures,
// rendering failures, memory overflow, zip extraction failures
// ============================================================

export interface ConversionError {
  readonly code: string
  readonly message: string
  readonly severity: "low" | "medium" | "high" | "critical"
  readonly recoverable: boolean
  readonly details?: Record<string, unknown>
}

export interface ValidationResult {
  readonly valid: boolean
  readonly errors: readonly ConversionError[]
  readonly warnings: readonly string[]
}

const ERROR_CODES = {
  CORRUPTED_FILE: "CORRUPTED_FILE",
  MISSING_XML: "MISSING_XML",
  MISSING_MEDIA: "MISSING_MEDIA",
  BROKEN_RELATIONSHIP: "BROKEN_RELATIONSHIP",
  UNSUPPORTED_VERSION: "UNSUPPORTED_VERSION",
  CANVAS_FAILURE: "CANVAS_FAILURE",
  RENDERING_FAILURE: "RENDERING_FAILURE",
  MEMORY_OVERFLOW: "MEMORY_OVERFLOW",
  ZIP_EXTRACTION: "ZIP_EXTRACTION",
  INVALID_FONT: "INVALID_FONT",
  INVALID_IMAGE: "INVALID_IMAGE",
  EMPTY_DOCUMENT: "EMPTY_DOCUMENT",
  TIMEOUT: "TIMEOUT",
} as const

export class ErrorDetector {
  private readonly collectedErrors: ConversionError[] = []
  private readonly warnings: string[] = []

  /**
   * Validate a ZIP archive (PPTX, DOCX, XLSX)
   */
  async validateZipArchive(data: ArrayBuffer): Promise<ValidationResult> {
    const errors: ConversionError[] = []
    const warnings: string[] = []

    try {
      const JSZip = (await import("jszip")).default
      const zip = await JSZip.loadAsync(data)

      const requiredFiles = this.detectRequiredFiles(zip)
      for (const file of requiredFiles) {
        if (!zip.file(file)) {
          errors.push({
            code: ERROR_CODES.MISSING_XML,
            message: `Required file missing: ${file}`,
            severity: "high",
            recoverable: false,
            details: { file },
          })
        }
      }

      const relationships = await this.checkRelationships(zip)
      errors.push(...relationships)

    } catch (e) {
      errors.push({
        code: ERROR_CODES.ZIP_EXTRACTION,
        message: "Failed to extract ZIP archive",
        severity: "critical",
        recoverable: false,
        details: { error: String(e) },
      })
    }

    return { valid: errors.length === 0, errors, warnings }
  }

  private detectRequiredFiles(zip: import("jszip")): readonly string[] {
    const files: string[] = []
    const entries = Object.keys(zip.files)

    if (entries.some((e) => e.startsWith("word/"))) {
      files.push("[Content_Types].xml", "word/document.xml")
    }
    if (entries.some((e) => e.startsWith("xl/"))) {
      files.push("[Content_Types].xml", "xl/workbook.xml")
    }
    if (entries.some((e) => e.startsWith("ppt/"))) {
      files.push("[Content_Types].xml", "ppt/presentation.xml")
    }

    return files
  }

  private async checkRelationships(zip: import("jszip")): Promise<ConversionError[]> {
    const errors: ConversionError[] = []
    const entries = Object.keys(zip.files)

    const relsFiles = entries.filter((e) => e.endsWith(".rels"))
    for (const relsFile of relsFiles) {
      try {
        const content = await zip.file(relsFile)?.async("string")
        if (!content) continue

        const parser = new DOMParser()
        const doc = parser.parseFromString(content, "text/xml")
        const rels = doc.querySelectorAll("Relationship")

        for (const rel of Array.from(rels)) {
          const target = rel.getAttribute("Target")
          if (target && !target.startsWith("http")) {
            const dir = relsFile.substring(0, relsFile.lastIndexOf("/") + 1)
            const fullPath = dir + target
            if (!zip.file(fullPath)) {
              errors.push({
                code: ERROR_CODES.BROKEN_RELATIONSHIP,
                message: `Broken relationship: ${target}`,
                severity: "medium",
                recoverable: true,
                details: { source: relsFile, target: fullPath },
              })
            }
          }
        }
      } catch {
        // Skip invalid rels files
      }
    }

    return errors
  }

  /**
   * Validate an XML string
   */
  validateXml(xmlString: string, context: string): ValidationResult {
    const errors: ConversionError[] = []
    const warnings: string[] = []

    try {
      const parser = new DOMParser()
      const doc = parser.parseFromString(xmlString, "text/xml")
      const parseError = doc.querySelector("parsererror")
      if (parseError) {
        errors.push({
          code: ERROR_CODES.MISSING_XML,
          message: `Invalid XML in ${context}`,
          severity: "high",
          recoverable: true,
          details: { context, error: parseError.textContent?.substring(0, 200) },
        })
      }
    } catch (e) {
      errors.push({
        code: ERROR_CODES.MISSING_XML,
        message: `Failed to parse XML in ${context}`,
        severity: "high",
        recoverable: true,
        details: { context, error: String(e) },
      })
    }

    return { valid: errors.length === 0, errors, warnings }
  }

  /**
   * Validate image data
   */
  validateImageData(data: Uint8Array, context: string): ValidationResult {
    const errors: ConversionError[] = []
    const warnings: string[] = []

    if (!data || data.length === 0) {
      errors.push({
        code: ERROR_CODES.INVALID_IMAGE,
        message: `Empty image data in ${context}`,
        severity: "medium",
        recoverable: true,
        details: { context },
      })
      return { valid: false, errors, warnings }
    }

    if (data.length < 8) {
      errors.push({
        code: ERROR_CODES.INVALID_IMAGE,
        message: `Image data too small in ${context}`,
        severity: "medium",
        recoverable: true,
        details: { context, size: data.length },
      })
      return { valid: false, errors, warnings }
    }

    return { valid: true, errors, warnings }
  }

  /**
   * Check for memory pressure
   */
  checkMemoryPressure(): ConversionError | null {
    const perf = performance as unknown as Record<string, unknown>
    const memory = perf.memory as { usedJSHeapSize?: number; jsHeapSizeLimit?: number } | undefined

    if (memory && memory.jsHeapSizeLimit && memory.usedJSHeapSize) {
      const usage = memory.usedJSHeapSize / memory.jsHeapSizeLimit
      if (usage > 0.9) {
        return {
          code: ERROR_CODES.MEMORY_OVERFLOW,
          message: "Memory usage critically high",
          severity: "critical",
          recoverable: false,
          details: { usage: Math.round(usage * 100) },
        }
      }
      if (usage > 0.75) {
        return {
          code: ERROR_CODES.MEMORY_OVERFLOW,
          message: "Memory usage high",
          severity: "high",
          recoverable: true,
          details: { usage: Math.round(usage * 100) },
        }
      }
    }

    return null
  }

  /**
   * Validate a rendered PDF page
   */
  validatePdfPage(page: import("pdf-lib").PDFPage): ValidationResult {
    const errors: ConversionError[] = []
    const warnings: string[] = []

    try {
      const { width, height } = page.getSize()
      if (width <= 0 || height <= 0) {
        errors.push({
          code: ERROR_CODES.RENDERING_FAILURE,
          message: "PDF page has invalid dimensions",
          severity: "high",
          recoverable: false,
          details: { width, height },
        })
      }
    } catch (e) {
      errors.push({
        code: ERROR_CODES.RENDERING_FAILURE,
        message: "Failed to validate PDF page",
        severity: "high",
        recoverable: false,
        details: { error: String(e) },
      })
    }

    return { valid: errors.length === 0, errors, warnings }
  }

  /**
   * Validate final PDF document
   */
  validatePdfDocument(pdfBytes: Uint8Array): ValidationResult {
    const errors: ConversionError[] = []
    const warnings: string[] = []

    if (!pdfBytes || pdfBytes.length === 0) {
      errors.push({
        code: ERROR_CODES.EMPTY_DOCUMENT,
        message: "Generated PDF is empty",
        severity: "critical",
        recoverable: false,
      })
      return { valid: false, errors, warnings }
    }

    const header = String.fromCharCode(...pdfBytes.slice(0, 5))
    if (header !== "%PDF-") {
      errors.push({
        code: ERROR_CODES.CORRUPTED_FILE,
        message: "Generated PDF has invalid header",
        severity: "critical",
        recoverable: false,
        details: { header },
      })
    }

    const trailer = String.fromCharCode(...pdfBytes.slice(-20))
    if (!trailer.includes("%%EOF")) {
      warnings.push("PDF may be missing EOF marker")
    }

    return { valid: errors.length === 0, errors, warnings }
  }

  /**
   * Detect document version
   */
  detectDocumentVersion(_contentType: string, xmlContent: string): { version: string; supported: boolean } {
    const versionMatch = xmlContent.match(/mc:Ignorable="[^"]*v(\d+)[^"]*"/)
    const version = versionMatch ? `Office ${versionMatch[1]}` : "Unknown"

    const supportedVersions = ["Office 12", "Office 14", "Office 15", "Office 16"]
    const supported = supportedVersions.some((v) => version.includes(v)) || version === "Unknown"

    return { version, supported }
  }

  /**
   * Add error to collection
   */
  addError(error: ConversionError): void {
    this.collectedErrors.push(error)
  }

  /**
   * Add warning
   */
  addWarning(warning: string): void {
    this.warnings.push(warning)
  }

  /**
   * Get all collected errors
   */
  getErrors(): readonly ConversionError[] {
    return this.collectedErrors
  }

  /**
   * Get all warnings
   */
  getWarnings(): readonly string[] {
    return this.warnings
  }

  /**
   * Reset collection
   */
  reset(): void {
    this.collectedErrors.length = 0
    this.warnings.length = 0
  }

  /**
   * Check if any critical errors
   */
  hasCriticalErrors(): boolean {
    return this.collectedErrors.some((e) => e.severity === "critical")
  }
}

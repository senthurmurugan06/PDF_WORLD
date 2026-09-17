// ============================================================
// Feature Validation
// Validates Office XML, relationships, media, and ZIP integrity
// ============================================================

import type { ValidationError, OfficeDocumentType } from "./FeatureTypes"

interface ValidationResult {
  readonly isValid: boolean
  readonly errors: readonly ValidationError[]
  readonly warnings: readonly string[]
  readonly fileCount: number
  readonly mediaCount: number
  readonly hasRelationships: boolean
  readonly hasContentTypes: boolean
  readonly hasMainDocument: boolean
}

interface ZipEntry {
  readonly path: string
  readonly isDirectory: boolean
  readonly size: number
}

interface MediaFile {
  readonly path: string
  readonly type: string
  readonly size: number
}

interface Relationship {
  readonly target: string
  readonly type: string
  readonly id: string
}

const DOCX_CONTENT_TYPES = [
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.webSettings+xml",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.theme+xml",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml",
]

const XLSX_CONTENT_TYPES = [
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.chartsheet+xml",
]

const PPTX_CONTENT_TYPES = [
  "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml",
  "application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml",
  "application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml",
  "application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml",
  "application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml",
  "application/vnd.openxmlformats-officedocument.presentationml.handoutMaster+xml",
]

const MEDIA_EXTENSIONS: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".bmp": "image/bmp",
  ".svg": "image/svg+xml",
  ".emf": "image/x-emf",
  ".wmf": "image/x-wmf",
  ".tiff": "image/tiff",
  ".tif": "image/tiff",
  ".mp4": "video/mp4",
  ".avi": "video/avi",
  ".wmv": "video/x-ms-wmv",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".wm": "audio/x-ms-wma",
}

const MAX_ZIP_FILE_COUNT = 5000
const MAX_SINGLE_FILE_SIZE = 100 * 1024 * 1024
const MAX_TOTAL_SIZE = 500 * 1024 * 1024

export class FeatureValidation {
  /**
   * Validate a Word document
   */
  async validateWordDocument(files: readonly ZipEntry[]): Promise<ValidationResult> {
    return this.validateDocument(files, "docx", DOCX_CONTENT_TYPES)
  }

  /**
   * Validate an Excel document
   */
  async validateExcelDocument(files: readonly ZipEntry[]): Promise<ValidationResult> {
    return this.validateDocument(files, "xlsx", XLSX_CONTENT_TYPES)
  }

  /**
   * Validate a PowerPoint document
   */
  async validatePowerPointDocument(files: readonly ZipEntry[]): Promise<ValidationResult> {
    return this.validateDocument(files, "pptx", PPTX_CONTENT_TYPES)
  }

  /**
   * Validate document structure
   */
  private async validateDocument(
    files: readonly ZipEntry[],
    documentType: OfficeDocumentType,
    requiredContentTypes: readonly string[]
  ): Promise<ValidationResult> {
    const errors: ValidationError[] = []
    const warnings: string[] = []

    // Check file count
    if (files.length > MAX_ZIP_FILE_COUNT) {
      errors.push({
        code: "EXCESSIVE_FILES",
        message: `Document contains ${files.length} files, exceeding maximum of ${MAX_ZIP_FILE_COUNT}`,
        severity: "high",
        recoverable: false,
      })
    }

    // Check for ZIP structure
    const hasZipStructure = files.some((f) => f.path.endsWith(".xml") || f.path.endsWith("[Content_Types].xml"))
    if (!hasZipStructure) {
      errors.push({
        code: "INVALID_ZIP_STRUCTURE",
        message: "Document does not appear to be a valid ZIP archive",
        severity: "critical",
        recoverable: false,
      })
    }

    // Check for Content_Types.xml
    const hasContentTypes = files.some((f) => f.path === "[Content_Types].xml")
    if (!hasContentTypes) {
      errors.push({
        code: "MISSING_CONTENT_TYPES",
        message: "Document is missing [Content_Types].xml",
        severity: "critical",
        recoverable: false,
      })
    }

    // Check for main document part
    const mainPart = this.getMainPartPath(documentType)
    const hasMainDocument = files.some((f) => f.path === mainPart)
    if (!hasMainDocument) {
      errors.push({
        code: "MISSING_MAIN_DOCUMENT",
        message: `Document is missing main document part: ${mainPart}`,
        severity: "critical",
        recoverable: false,
      })
    }

    // Check for relationships
    const hasRelationships = files.some((f) => f.path.endsWith(".rels"))
    if (!hasRelationships) {
      warnings.push("No relationship files found")
    }

    // Count media files
    const mediaFiles = this.getMediaFiles(files)

    // Check media file sizes
    for (const media of mediaFiles) {
      if (media.size > MAX_SINGLE_FILE_SIZE) {
        errors.push({
          code: "LARGE_MEDIA_FILE",
          message: `Media file ${media.path} is ${Math.round(media.size / 1024 / 1024)}MB, exceeding ${MAX_SINGLE_FILE_SIZE / 1024 / 1024}MB limit`,
          severity: "medium",
          file: media.path,
          recoverable: true,
        })
      }
    }

    // Check total size
    const totalSize = files.reduce((sum, f) => sum + f.size, 0)
    if (totalSize > MAX_TOTAL_SIZE) {
      errors.push({
        code: "EXCESSIVE_TOTAL_SIZE",
        message: `Document total size ${Math.round(totalSize / 1024 / 1024)}MB exceeds ${MAX_TOTAL_SIZE / 1024 / 1024}MB limit`,
        severity: "high",
        recoverable: false,
      })
    }

    // Check for required directories
    const requiredDirs = this.getRequiredDirectories(documentType)
    for (const dir of requiredDirs) {
      const hasDir = files.some((f) => f.path.startsWith(dir))
      if (!hasDir) {
        warnings.push(`Missing expected directory: ${dir}`)
      }
    }

    // Check for corrupted files (zero-size XML files)
    const xmlFiles = files.filter((f) => f.path.endsWith(".xml") && !f.isDirectory)
    for (const xml of xmlFiles) {
      if (xml.size === 0) {
        errors.push({
          code: "EMPTY_XML_FILE",
          message: `XML file ${xml.path} is empty`,
          severity: "high",
          file: xml.path,
          recoverable: false,
        })
      }
    }

    // Check for suspicious file paths
    for (const file of files) {
      if (file.path.includes("..") || file.path.startsWith("/")) {
        errors.push({
          code: "SUSPICIOUS_PATH",
          message: `Suspicious file path detected: ${file.path}`,
          severity: "high",
          file: file.path,
          recoverable: false,
        })
      }
    }

    // Validate content types if Content_Types.xml exists
    if (hasContentTypes) {
      const contentTypes = this.extractContentTypes(files)
      const missingTypes = requiredContentTypes.filter(
        (t) => !contentTypes.some((ct) => ct.includes(t.split("/").pop()!))
      )
      if (missingTypes.length > 0) {
        warnings.push(`Missing some expected content types: ${missingTypes.length} types not found`)
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      fileCount: files.length,
      mediaCount: mediaFiles.length,
      hasRelationships,
      hasContentTypes,
      hasMainDocument,
    }
  }

  /**
   * Get main document part path
   */
  private getMainPartPath(documentType: OfficeDocumentType): string {
    switch (documentType) {
      case "docx":
        return "word/document.xml"
      case "xlsx":
        return "xl/workbook.xml"
      case "pptx":
        return "ppt/presentation.xml"
      case "odt":
        return "content.xml"
      case "ods":
        return "content.xml"
      case "odp":
        return "content.xml"
    }
  }

  /**
   * Get required directories for document type
   */
  private getRequiredDirectories(documentType: OfficeDocumentType): readonly string[] {
    switch (documentType) {
      case "docx":
        return ["word/", "word/media/"]
      case "xlsx":
        return ["xl/", "xl/worksheets/"]
      case "pptx":
        return ["ppt/", "ppt/slides/"]
      case "odt":
      case "ods":
      case "odp":
        return ["META-INF/"]
    }
  }

  /**
   * Extract media files from ZIP entries
   */
  private getMediaFiles(files: readonly ZipEntry[]): readonly MediaFile[] {
    return files
      .filter((f) => !f.isDirectory)
      .filter((f) => {
        const ext = f.path.substring(f.path.lastIndexOf(".")).toLowerCase()
        return ext in MEDIA_EXTENSIONS
      })
      .map((f) => ({
        path: f.path,
        type: MEDIA_EXTENSIONS[f.path.substring(f.path.lastIndexOf(".")).toLowerCase()] || "application/octet-stream",
        size: f.size,
      }))
  }

  /**
   * Extract content types from Content_Types.xml
   */
  private extractContentTypes(files: readonly ZipEntry[]): readonly string[] {
    const contentTypesFile = files.find((f) => f.path === "[Content_Types].xml")
    if (!contentTypesFile) return []

    // In a real implementation, parse the XML. For now, return empty array.
    return []
  }

  /**
   * Validate relationships XML
   */
  validateRelationships(relsContent: string): readonly ValidationError[] {
    const errors: ValidationError[] = []

    // Check for required relationship types
    const requiredTypes = [
      "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument",
    ]

    for (const type of requiredTypes) {
      if (!relsContent.includes(type)) {
        errors.push({
          code: "MISSING_RELATIONSHIP",
          message: `Missing required relationship type: ${type}`,
          severity: "critical",
          recoverable: false,
        })
      }
    }

    return errors
  }

  /**
   * Validate number of relationships
   */
  validateRelationshipCount(rels: readonly Relationship[]): readonly ValidationError[] {
    const errors: ValidationError[] = []
    const MAX_RELATIONSHIPS = 1000

    if (rels.length > MAX_RELATIONSHIPS) {
      errors.push({
        code: "EXCESSIVE_RELATIONSHIPS",
        message: `Document has ${rels.length} relationships, exceeding maximum of ${MAX_RELATIONSHIPS}`,
        severity: "high",
        recoverable: false,
      })
    }

    return errors
  }

  /**
   * Validate media file types
   */
  validateMediaTypes(mediaFiles: readonly MediaFile[]): readonly ValidationError[] {
    const errors: ValidationError[] = []
    const supportedTypes = new Set(Object.values(MEDIA_EXTENSIONS))

    for (const media of mediaFiles) {
      if (!supportedTypes.has(media.type)) {
        errors.push({
          code: "UNSUPPORTED_MEDIA_TYPE",
          message: `Unsupported media type: ${media.type} (${media.path})`,
          severity: "medium",
          file: media.path,
          recoverable: true,
        })
      }
    }

    return errors
  }

  /**
   * Validate ZIP file integrity
   */
  async validateZipIntegrity(
    files: readonly ZipEntry[],
    _totalSize: number
  ): Promise<readonly ValidationError[]> {
    const errors: ValidationError[] = []

    // Check for empty archive
    if (files.length === 0) {
      errors.push({
        code: "EMPTY_ARCHIVE",
        message: "Archive contains no files",
        severity: "critical",
        recoverable: false,
      })
      return errors
    }

    // Check for deeply nested paths
    const maxDepth = Math.max(...files.map((f) => f.path.split("/").length))
    if (maxDepth > 10) {
      errors.push({
        code: "DEEP_NESTING",
        message: `Archive has ${maxDepth} levels of nesting, which may cause issues`,
        severity: "low",
        recoverable: true,
      })
    }

    // Check for very long file names
    const maxLength = Math.max(...files.map((f) => f.path.length))
    if (maxLength > 255) {
      errors.push({
        code: "LONG_FILENAMES",
        message: `Archive contains file names longer than 255 characters`,
        severity: "medium",
        recoverable: true,
      })
    }

    // Check for duplicate paths
    const pathSet = new Set<string>()
    for (const file of files) {
      if (pathSet.has(file.path)) {
        errors.push({
          code: "DUPLICATE_PATH",
          message: `Duplicate file path: ${file.path}`,
          severity: "high",
          file: file.path,
          recoverable: false,
        })
      }
      pathSet.add(file.path)
    }

    // Check for suspiciously large number of images
    const imageCount = this.getMediaFiles(files).filter((m) => m.type.startsWith("image/")).length
    if (imageCount > 1000) {
      errors.push({
        code: "EXCESSIVE_IMAGES",
        message: `Document contains ${imageCount} images, which may cause memory issues`,
        severity: "medium",
        recoverable: true,
      })
    }

    return errors
  }
}

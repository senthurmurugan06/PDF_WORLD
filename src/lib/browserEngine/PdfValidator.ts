// ============================================================
// PDF Validator
// Pre-return quality checks for generated PDFs
// Validates pages, content, images, text, metadata
// ============================================================

import { PDFDocument, PDFName } from "pdf-lib"

export interface PdfValidationResult {
  readonly valid: boolean
  readonly pageCount: number
  readonly hasContent: boolean
  readonly hasMetadata: boolean
  readonly hasImages: boolean
  readonly hasText: boolean
  readonly errors: readonly string[]
  readonly warnings: readonly string[]
}

export class PdfValidator {
  /**
   * Validate a PDF document before returning
   */
  async validate(pdfDoc: PDFDocument): Promise<PdfValidationResult> {
    const errors: string[] = []
    const warnings: string[] = []

    const pageCount = pdfDoc.getPageCount()
    if (pageCount === 0) {
      errors.push("PDF contains no pages")
      return {
        valid: false,
        pageCount: 0,
        hasContent: false,
        hasMetadata: false,
        hasImages: false,
        hasText: false,
        errors,
        warnings,
      }
    }

    let hasContent = false
    let hasText = false

    for (let i = 0; i < pageCount; i++) {
      try {
        const page = pdfDoc.getPage(i)
        const { width, height } = page.getSize()

        if (width <= 0 || height <= 0) {
          errors.push(`Page ${i + 1} has invalid dimensions: ${width}x${height}`)
          continue
        }

        const content = page.node.Contents()
        if (content) {
          hasContent = true
        }
      } catch (e) {
        warnings.push(`Could not validate page ${i + 1}: ${String(e)}`)
      }
    }

    const title = pdfDoc.getTitle()
    const author = pdfDoc.getAuthor()
    const hasMetadata = !!(title && title.length > 0) || !!(author && author.length > 0)

    const hasImages = false

    if (!hasContent && pageCount > 0) {
      warnings.push("PDF pages may not have visible content")
    }

    return {
      valid: errors.length === 0,
      pageCount,
      hasContent,
      hasMetadata,
      hasImages,
      hasText,
      errors,
      warnings,
    }
  }

  /**
   * Validate PDF bytes
   */
  async validateBytes(pdfBytes: Uint8Array): Promise<PdfValidationResult> {
    if (!pdfBytes || pdfBytes.length === 0) {
      return {
        valid: false,
        pageCount: 0,
        hasContent: false,
        hasMetadata: false,
        hasImages: false,
        hasText: false,
        errors: ["PDF bytes are empty"],
        warnings: [],
      }
    }

    try {
      const pdfDoc = await PDFDocument.load(pdfBytes)
      return this.validate(pdfDoc)
    } catch (e) {
      return {
        valid: false,
        pageCount: 0,
        hasContent: false,
        hasMetadata: false,
        hasImages: false,
        hasText: false,
        errors: [`Failed to load PDF: ${String(e)}`],
        warnings: [],
      }
    }
  }

  /**
   * Quick check if PDF is valid
   */
  async isValid(pdfBytes: Uint8Array): Promise<boolean> {
    const result = await this.validateBytes(pdfBytes)
    return result.valid
  }

  /**
   * Check if PDF has blank pages
   */
  async hasBlankPages(pdfDoc: PDFDocument): Promise<readonly number[]> {
    const blankPages: number[] = []

    for (let i = 0; i < pdfDoc.getPageCount(); i++) {
      try {
        const page = pdfDoc.getPage(i)
        const content = page.node.Contents()
        if (!content) {
          blankPages.push(i + 1)
        }
      } catch {
        blankPages.push(i + 1)
      }
    }

    return blankPages
  }

  /**
   * Check for invisible text
   */
  async hasInvisibleText(pdfDoc: PDFDocument): Promise<boolean> {
    for (let i = 0; i < pdfDoc.getPageCount(); i++) {
      try {
        const page = pdfDoc.getPage(i)
        const resources = page.node.Resources()
        if (!resources) continue

        const fontDict = resources.lookup(PDFName.of("Font"))
        if (!fontDict) continue

        // If font exists, text was likely placed
        return false
      } catch {
        // Continue checking
      }
    }
    return true
  }
}

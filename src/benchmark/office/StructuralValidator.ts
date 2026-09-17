// ============================================================
// Structural Validator
// Validates PDF structural integrity and content
// ============================================================

import { inflateSync } from 'zlib'
import type { StructuralValidation, PageDiagnostic } from './OfficeBenchmarkTypes'

/**
 * Validate the structure of a generated PDF.
 *
 * Checks:
 * - PDF integrity (magic bytes, EOF marker)
 * - Page count
 * - Page dimensions
 * - Text content
 * - Images
 * - Blank pages
 * - Quality score
 */
export function validatePdfStructure(pdfBuffer: Buffer): StructuralValidation {
  const result: StructuralValidation = {
    validPdf: false,
    pageCount: 0,
    pageDimensions: [],
    hasTextContent: false,
    hasImages: false,
    blankPages: [],
    pageDiagnostics: [],
    outputSize: pdfBuffer.length,
    qualityScore: 0,
  }

  if (pdfBuffer.length < 4) {
    return result
  }

  // Check PDF magic bytes
  const header = pdfBuffer.toString('ascii', 0, 8)
  if (!header.startsWith('%PDF-')) {
    return result
  }

  // Check for EOF marker
  const tail = pdfBuffer.toString('ascii', Math.max(0, pdfBuffer.length - 2048))
  if (!tail.includes('%%EOF')) {
    result.warnings = ['Missing %%EOF marker']
  }

  result.validPdf = true

  const pdfContent = pdfBuffer.toString('latin1')

  // Extract page count
  result.pageCount = extractPageCount(pdfContent)

  // Extract page dimensions
  result.pageDimensions = extractPageDimensions(pdfContent)

  // Check for text content
  result.hasTextContent = checkForTextContent(pdfContent)

  // Check for images
  result.hasImages = checkForImages(pdfContent)

  // Detect blank pages and collect diagnostics
  const { blankPages, pageDiagnostics } = detectBlankPages(pdfContent, result.pageCount)
  result.blankPages = blankPages
  result.pageDiagnostics = pageDiagnostics

  // Calculate quality score
  result.qualityScore = calculateQualityScore(result)

  return result
}

/**
 * Extract page count from PDF content.
 */
function extractPageCount(pdfText: string): number {
  // Try /Count in page tree
  const countMatch = pdfText.match(/\/Type\s*\/Pages[\s\S]*?\/Count\s+(\d+)/)
  if (countMatch) {
    return parseInt(countMatch[1], 10)
  }

  // Count /Type /Page entries (not /Pages)
  const pageMatches = pdfText.match(/\/Type\s*\/Page\b(?!\s*s)/g)
  if (pageMatches) {
    return pageMatches.length
  }

  return 0
}

/**
 * Extract page dimensions from PDF.
 */
function extractPageDimensions(pdfText: string): Array<{ width: number; height: number }> {
  const dimensions: Array<{ width: number; height: number }> = []
  const mediaBoxRegex = /\/MediaBox\s*\[([^\]]+)\]/g
  let match

  while ((match = mediaBoxRegex.exec(pdfText)) !== null) {
    const coords = match[1].trim().split(/\s+/).map(Number)
    if (coords.length === 4) {
      const width = Math.abs(coords[2] - coords[0])
      const height = Math.abs(coords[3] - coords[1])
      if (width > 0 && height > 0) {
        dimensions.push({ width, height })
      }
    }
  }

  return dimensions
}

/**
 * Check if PDF has text content.
 */
function checkForTextContent(pdfText: string): boolean {
  const textOperators = pdfText.match(/\bBT\b[\s\S]*?\bET\b/g)
  if (textOperators && textOperators.length > 0) {
    return textOperators.some(op => /\bT[jJ]\b/.test(op))
  }
  return false
}

/**
 * Check if PDF has images.
 */
function checkForImages(pdfText: string): boolean {
  const hasImageXObjects = /\/Subtype\s*\/Image\b/.test(pdfText)
  const hasInlineImages = /\bBI\b[\s\S]*?\bID\b[\s\S]*?\bEI\b/.test(pdfText)
  return hasImageXObjects || hasInlineImages
}

/**
 * Detect blank pages in the PDF.
 *
 * Uses multiple heuristics:
 * 1. Check for text operators (BT/ET with Tj/TJ)
 * 2. Check for content stream length
 * 3. Check for image XObjects
 * 4. Check for path operators (drawing)
 *
 * IMPORTANT: Content streams may be compressed with zlib/FlateDecode.
 * This function decompresses streams before checking for content markers.
 *
 * Pages reference their content via /Contents obj reference.
 * We parse the page tree to find each page's specific content stream.
 */
function detectBlankPages(pdfText: string, pageCount: number): {
  blankPages: number[]
  pageDiagnostics: PageDiagnostic[]
} {
  const blankPages: number[] = []
  const pageDiagnostics: PageDiagnostic[] = []

  // Parse page tree to find each page's /Contents obj reference(s)
  const pageContents = parsePageTree(pdfText)

  for (let i = 0; i < pageCount; i++) {
    const contentsObjs = pageContents[i]
    const diagnostic: PageDiagnostic = {
      pageNumber: i + 1,
      contentObjects: contentsObjs,
      streamLength: 0,
      textCharacters: 0,
      visibleObjects: 0,
      hasDrawingOperators: false,
      hasFormXObjects: false,
      classification: 'BLANK',
      reason: '',
    }

    if (contentsObjs.length === 0 || (contentsObjs.length === 1 && contentsObjs[0] === -1)) {
      // Can't determine contents, treat as blank
      blankPages.push(i + 1)
      diagnostic.reason = 'No content stream reference found'
      pageDiagnostics.push(diagnostic)
      continue
    }

    // Extract and decompress all content streams for this page
    let fullStream = ''
    for (const objNum of contentsObjs) {
      if (objNum === -1) continue
      const stream = extractContentStream(pdfText, objNum)
      fullStream += stream
    }

    diagnostic.streamLength = fullStream.length

    // Skip very short streams (likely empty or minimal)
    if (fullStream.length < 20) {
      blankPages.push(i + 1)
      diagnostic.reason = `Content stream too short (${fullStream.length} chars < 20)`
      pageDiagnostics.push(diagnostic)
      continue
    }

    // Check for text drawing operators
    const textBlocks = fullStream.match(/\bBT\b[\s\S]*?\bET\b/g) || []
    const hasText = textBlocks.some(block => /\bT[jJ]\b/.test(block))
    diagnostic.textCharacters = textBlocks.reduce(
      (sum, block) => sum + (block.match(/[^\s]/g)?.length ?? 0),
      0
    )

    // Check for image XObjects
    const hasImageXObjects = /\/Subtype\s*\/Image\b/.test(fullStream)
    const hasDoOperators = (fullStream.match(/\bDo\b/g) ?? []).length
    diagnostic.visibleObjects = hasDoOperators
    const hasImages = hasImageXObjects || hasDoOperators > 0

    // Check for path operators (lines, curves, rectangles)
    const hasMoveTo = /\b[mM]\b/.test(fullStream)
    const hasLineTo = /\b[lL]\b/.test(fullStream)
    const hasCurveTo = /\b[cC]\b/.test(fullStream)
    const hasStrokeFill = /\b[SsFfBb]\b/.test(fullStream)
    const hasRect = /\bre\b/.test(fullStream)
    diagnostic.hasDrawingOperators = hasMoveTo || hasLineTo || hasCurveTo || hasStrokeFill || hasRect

    // Check for form XObjects (often used for complex content)
    diagnostic.hasFormXObjects = /\/Subtype\s*\/Form\b/.test(fullStream)

    // A page is blank only if it has no meaningful content
    const hasContent =
      hasText || hasImages || diagnostic.hasDrawingOperators || diagnostic.hasFormXObjects

    if (!hasContent) {
      blankPages.push(i + 1)
      diagnostic.classification = 'BLANK'
      diagnostic.reason = 'No text, images, drawing operators, or form XObjects found'
    } else {
      diagnostic.classification = 'NOT_BLANK'
      const reasons: string[] = []
      if (hasText) reasons.push('text operators')
      if (hasImages) reasons.push('image objects')
      if (diagnostic.hasDrawingOperators) reasons.push('drawing operators')
      if (diagnostic.hasFormXObjects) reasons.push('form XObjects')
      diagnostic.reason = `Contains: ${reasons.join(', ')}`
    }

    pageDiagnostics.push(diagnostic)
  }

  return { blankPages, pageDiagnostics }
}

/**
 * Parse the page tree to find each page's /Contents obj reference(s).
 *
 * Returns an array where index = page number (0-based) and value = array of contents obj numbers.
 * A page may reference multiple content streams (array of /Contents).
 */
function parsePageTree(pdfText: string): number[][] {
  const pageContents: number[][] = []

  // Find the page tree (Type /Pages with /Kids array)
  const pagesMatch = pdfText.match(/\/Type\s*\/Pages[\s\S]*?\/Kids\s*\[([^\]]+)\]/)
  if (!pagesMatch) {
    return pageContents
  }

  const kidsStr = pagesMatch[1]
  const kids = kidsStr.trim().split(/\s+/)

  // Parse page references (obj gen R)
  const pageRefs: string[] = []
  for (let i = 0; i < kids.length; i += 3) {
    if (kids[i + 2] === 'R') {
      pageRefs.push(kids[i])
    }
  }

  // For each page, find its /Contents obj reference(s)
  for (let i = 0; i < pageRefs.length; i++) {
    const pageObj = pageRefs[i]
    const pageRegex = new RegExp(pageObj + '\\s+0\\s+obj[\\s\\S]*?(\\/Contents\\s+(?:\\d+\\s+0\\s+R|\\[[^\\]]+\\]))')
    const pageMatch = pdfText.match(pageRegex)

    if (pageMatch) {
      const contentsPart = pageMatch[1]

      // Check if Contents is an array: /Contents [obj1 0 R obj2 0 R ...]
      const arrayMatch = contentsPart.match(/\/Contents\s*\[([^\]]+)\]/)
      if (arrayMatch) {
        const refs = arrayMatch[1].trim().split(/\s+/)
        const objNums: number[] = []
        for (let j = 0; j < refs.length; j += 3) {
          if (refs[j + 2] === 'R') {
            objNums.push(parseInt(refs[j], 10))
          }
        }
        pageContents.push(objNums)
      } else {
        // Single reference: /Contents obj 0 R
        const singleMatch = contentsPart.match(/\/Contents\s+(\d+)\s+0\s+R/)
        if (singleMatch) {
          pageContents.push([parseInt(singleMatch[1], 10)])
        } else {
          pageContents.push([-1])
        }
      }
    } else {
      // Page not found or has no contents
      pageContents.push([-1])
    }
  }

  return pageContents
}

/**
 * Extract and decompress a specific content stream by obj number.
 *
 * Finds the object with the given obj number, extracts its stream,
 * and decompresses if necessary (FlateDecode/zlib).
 */
function extractContentStream(pdfText: string, objNum: number): string {
  // Find the object by number
  const objRegex = new RegExp(objNum + '\\s+0\\s+obj[\\s\\S]*?stream\\r?\\n([\\s\\S]*?)\\r?\\nendstream')
  const objMatch = pdfText.match(objRegex)

  if (!objMatch) {
    return ''
  }

  const rawStream = objMatch[1]
  return tryDecompressStream(rawStream)
}

/**
 * Try to decompress a stream.
 *
 * Returns the decompressed content if successful, otherwise returns the raw content.
 */
function tryDecompressStream(rawStream: string): string {
  // Check if this looks like zlib compressed data
  // Zlib header: first byte should be 0x78 (CMF) and second byte should have valid FLG
  if (rawStream.length >= 2) {
    const firstByte = rawStream.charCodeAt(0)
    const secondByte = rawStream.charCodeAt(1)

    // Check for valid zlib header (CMF = 0x78, FLG check)
    if (firstByte === 0x78 && (secondByte & 0x001F) === ((secondByte & 0x001F) % 31)) {
      try {
        const inputBuffer = Buffer.from(rawStream, 'latin1')
        const decompressed = inflateSync(inputBuffer)
        return decompressed.toString('latin1')
      } catch {
        // Decompression failed, return raw stream
        return rawStream
      }
    }
  }

  // Not compressed, return as-is
  return rawStream
}

/**
 * Calculate quality score (0-100).
 */
function calculateQualityScore(validation: StructuralValidation): number {
  let score = 100

  if (validation.pageCount === 0) {
    return 0
  }

  // Deduct for blank pages
  if (validation.pageCount > 0) {
    const blankRatio = validation.blankPages.length / validation.pageCount
    score -= blankRatio * 50
  }

  // Deduct for missing text
  if (!validation.hasTextContent && validation.pageCount > 0) {
    score -= 20
  }

  // Deduct for invalid PDF
  if (!validation.validPdf) {
    score = 0
  }

  // Deduct for very small output
  if (validation.outputSize < 1000) {
    score -= 30
  }

  return Math.max(0, Math.min(100, Math.round(score)))
}

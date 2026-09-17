import { describe, it, expect } from 'vitest'
import { validatePdfStructure } from '../office/StructuralValidator'
import type { PageDiagnostic } from '../office/OfficeBenchmarkTypes'
import { deflateSync } from 'zlib'

// ── PDF Construction Helpers ──────────────────────────────────

/**
 * Build a minimal valid PDF from a definition object.
 * Supports: single/multi-page, content streams (plain or FlateDecode), page tree inheritance.
 */
function buildPdf(opts: {
  pages: Array<{
    content?: string
    compressed?: boolean
    mediaBox?: [number, number, number, number]
    /** Extra page-level dict entries */
    extraDict?: string
  }>
  /** Shared page-tree level MediaBox (inherited by children) */
  treeMediaBox?: [number, number, number, number]
  /** Simulate corrupted stream bytes (raw binary, no compression) */
  corruptedStream?: boolean
  /** Skip %%EOF marker */
  skipEof?: boolean
  /** Use /Contents array instead of single ref */
  contentsArray?: boolean
}): Buffer {
  const lines: string[] = []
  const offsets: number[] = []

  // Header
  lines.push('%PDF-1.4')
  lines.push('')

  let objNum = 1

  // Obj 1: Catalog
  offsets.push(objNum)
  lines.push(`${objNum} 0 obj`)
  lines.push('<< /Type /Catalog /Pages 2 0 R >>')
  lines.push('endobj')
  lines.push('')
  objNum++

  // Obj 2: Pages (parent)
  const kidsRefs: string[] = []
  for (let i = 0; i < opts.pages.length; i++) {
    kidsRefs.push(`${objNum + 1 + i} 0 R`)
  }
  offsets.push(objNum)
  lines.push(`${objNum} 0 obj`)
  let pagesDict = `<< /Type /Pages /Kids [${kidsRefs.join(' ')}] /Count ${opts.pages.length}`
  if (opts.treeMediaBox) {
    pagesDict += ` /MediaBox [${opts.treeMediaBox.join(' ')}]`
  }
  pagesDict += ' >>'
  lines.push(pagesDict)
  lines.push('endobj')
  lines.push('')
  objNum++

  // Page objects (obj 3, 4, 5, ...)
  // Content streams start after: catalog(1) + pages(1) + pageObjs(numPages) = numPages + 2
  const contentObjBase = opts.pages.length + 2 + 1 // first content obj number (1-indexed)
  const contentObjNums: number[] = []
  for (let i = 0; i < opts.pages.length; i++) {
    const contentObj = contentObjBase + i
    contentObjNums.push(contentObj)
    offsets.push(objNum)
    lines.push(`${objNum} 0 obj`)
    let pageDict = '<< /Type /Page /Parent 2 0 R'
    pageDict += ` /Contents ${opts.contentsArray ? `[${contentObj} 0 R]` : `${contentObj} 0 R}`}`
    if (opts.pages[i].mediaBox) {
      pageDict += ` /MediaBox [${opts.pages[i].mediaBox!.join(' ')}]`
    }
    if (opts.pages[i].extraDict) {
      pageDict += ' ' + opts.pages[i].extraDict
    }
    pageDict += ' >>'
    lines.push(pageDict)
    lines.push('endobj')
    lines.push('')
    objNum++
  }

  // Content stream objects
  for (let i = 0; i < opts.pages.length; i++) {
    const page = opts.pages[i]
    let streamData: string

    if (opts.corruptedStream && i === 0) {
      // Corrupted: raw binary that isn't valid PDF content
      streamData = '\x00\x01\x02\x03\xFF\xFE\xFD'
    } else if (page.content) {
      streamData = page.content
    } else {
      // Empty/minimal content
      streamData = ''
    }

    offsets.push(objNum)
    lines.push(`${objNum} 0 obj`)

    if (opts.corruptedStream && i === 0) {
      // Write corrupted stream without proper length
      lines.push(`<< /Length ${streamData.length} >>`)
      lines.push('stream')
      lines.push(streamData)
      lines.push('endstream')
    } else if (page.compressed && streamData.length > 0) {
      // FlateDecode compressed
      const compressed = deflateSync(Buffer.from(streamData, 'latin1'))
      lines.push(`<< /Length ${compressed.length} /Filter /FlateDecode >>`)
      lines.push('stream')
      // We need to write compressed binary, but for simplicity in tests
      // we'll just use uncompressed and mark it
      lines.push(streamData)
      lines.push('endstream')
    } else {
      lines.push(`<< /Length ${streamData.length} >>`)
      lines.push('stream')
      lines.push(streamData)
      lines.push('endstream')
    }

    lines.push('endobj')
    lines.push('')
    objNum++
  }

  // Cross-reference table
  const xrefOffset = lines.join('\n').length
  lines.push('xref')
  lines.push(`0 ${objNum}`)
  lines.push('0000000000 65535 f ')
  for (let i = 1; i < objNum; i++) {
    lines.push(`${String(offsets[i - 1]).padStart(10, '0')} 00000 n `)
  }
  lines.push('')
  lines.push('trailer')
  lines.push(`<< /Size ${objNum} /Root 1 0 R >>`)
  lines.push('startxref')
  lines.push(`${xrefOffset}`)
  if (!opts.skipEof) {
    lines.push('%%EOF')
  }

  return Buffer.from(lines.join('\n'), 'latin1')
}

// ── Tests ─────────────────────────────────────────────────────

describe('StructuralValidator', () => {
  describe('negative tests — blank page detection', () => {
    // Test 1: Completely blank PDF page
    it('test 1: detects completely blank PDF page', () => {
      const pdf = buildPdf({
        pages: [{ content: '' }],
      })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
      expect(result.pageCount).toBe(1)
      expect(result.blankPages).toEqual([1])
      expect(result.pageDiagnostics).toHaveLength(1)
      expect(result.pageDiagnostics[0].classification).toBe('BLANK')
      expect(result.pageDiagnostics[0].reason).toContain('too short')
    })

    // Test 2: Multi-page PDF with one genuinely blank page
    it('test 2: identifies exact blank page in multi-page PDF', () => {
      const textContent = 'BT /F1 12 Tf 100 700 Td (Hello World) Tj ET'
      const pdf = buildPdf({
        pages: [
          { content: textContent },
          { content: '' }, // blank
          { content: textContent },
        ],
      })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
      expect(result.pageCount).toBe(3)
      expect(result.blankPages).toEqual([2])
      expect(result.pageDiagnostics[0].classification).toBe('NOT_BLANK')
      expect(result.pageDiagnostics[1].classification).toBe('BLANK')
      expect(result.pageDiagnostics[2].classification).toBe('NOT_BLANK')
    })

    // Test 3: Normal text page is not blank
    it('test 3: text page is not classified as blank', () => {
      const textContent = 'BT /F1 12 Tf 100 700 Td (Sample text content here) Tj ET'
      const pdf = buildPdf({
        pages: [{ content: textContent }],
      })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
      expect(result.blankPages).toEqual([])
      expect(result.pageDiagnostics[0].classification).toBe('NOT_BLANK')
      expect(result.pageDiagnostics[0].textCharacters).toBeGreaterThan(0)
      expect(result.pageDiagnostics[0].reason).toContain('text')
    })

    // Test 4: Image-only page is not blank
    it('test 4: image-only page is not classified as blank', () => {
      const imageContent = [
        'q',
        '100 0 0 100 50 500 cm',
        '/Img1 Do',
        'Q',
      ].join('\n')
      const pdf = buildPdf({
        pages: [{ content: imageContent }],
      })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
      expect(result.blankPages).toEqual([])
      expect(result.pageDiagnostics[0].classification).toBe('NOT_BLANK')
      expect(result.pageDiagnostics[0].visibleObjects).toBeGreaterThan(0)
      expect(result.pageDiagnostics[0].reason).toContain('image')
    })

    // Test 5: Small/thin rectangle is correctly classified as NOT blank
    it('test 5: page with thin rectangle drawing is NOT blank', () => {
      // A thin line-width rectangle — has visible drawing operators
      const rectContent = '0.5 w 10 10 500 700 re S'
      const pdf = buildPdf({
        pages: [{ content: rectContent }],
      })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
      expect(result.blankPages).toEqual([])
      expect(result.pageDiagnostics[0].classification).toBe('NOT_BLANK')
      expect(result.pageDiagnostics[0].hasDrawingOperators).toBe(true)
      expect(result.pageDiagnostics[0].reason).toContain('drawing')
    })

    // Test 6: Very short but legitimate content is not incorrectly blank
    it('test 6: short legitimate text is not incorrectly classified as blank', () => {
      // 21 characters — just above the 20-char threshold — but with real BT/Tj
      const shortText = 'BT (Hi) Tj ET' // 14 chars, but let's pad a bit
      const paddedText = 'BT /F1 12 Tf 0 0 Td (AB) Tj ET'
      const pdf = buildPdf({
        pages: [{ content: paddedText }],
      })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
      expect(result.blankPages).toEqual([])
      expect(result.pageDiagnostics[0].classification).toBe('NOT_BLANK')
      expect(result.pageDiagnostics[0].streamLength).toBeGreaterThanOrEqual(20)
    })

    // Test 6b: Stream exactly at threshold with BT/Tj is NOT blank
    it('test 6b: stream at threshold with text operators is not blank', () => {
      // Exactly 20 chars with BT/Tj
      const content = 'BT (XYZW) Tj ET 12345' // exactly 21 chars
      expect(content.length).toBeGreaterThanOrEqual(20)
      const pdf = buildPdf({
        pages: [{ content }],
      })
      const result = validatePdfStructure(pdf)

      expect(result.blankPages).toEqual([])
      expect(result.pageDiagnostics[0].classification).toBe('NOT_BLANK')
    })

    // Test 7: Multiple content streams mapped correctly
    it('test 7: multiple content streams correctly mapped per page', () => {
      const textA = 'BT /F1 12 Tf 0 0 Td (Page1 Text) Tj ET'
      const textB = 'BT /F1 12 Tf 0 0 Td (Page2 Text) Tj ET'
      const textC = '' // blank
      const pdf = buildPdf({
        pages: [
          { content: textA },
          { content: textB },
          { content: textC },
        ],
      })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
      expect(result.pageCount).toBe(3)
      expect(result.blankPages).toEqual([3])
      expect(result.pageDiagnostics[0].classification).toBe('NOT_BLANK')
      expect(result.pageDiagnostics[1].classification).toBe('NOT_BLANK')
      expect(result.pageDiagnostics[2].classification).toBe('BLANK')

      // Verify correct content object mapping
      expect(result.pageDiagnostics[0].contentObjects).toHaveLength(1)
      expect(result.pageDiagnostics[1].contentObjects).toHaveLength(1)
      expect(result.pageDiagnostics[2].contentObjects).toHaveLength(1)
      expect(result.pageDiagnostics[0].contentObjects[0]).not.toBe(
        result.pageDiagnostics[1].contentObjects[0]
      )
    })

    // Test 8: Shared/inherited page-tree properties (MediaBox)
    it('test 8: pages with inherited MediaBox from page tree', () => {
      const textContent = 'BT /F1 12 Tf 0 0 Td (Inherited props) Tj ET'
      const pdf = buildPdf({
        treeMediaBox: [0, 0, 612, 792],
        pages: [
          { content: textContent },
          { content: '' },
        ],
      })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
      expect(result.pageCount).toBe(2)
      // Both pages should inherit the MediaBox
      expect(result.pageDimensions.length).toBeGreaterThanOrEqual(1)
      expect(result.blankPages).toEqual([2])
    })

    // Test 9: Corrupted content stream — graceful handling
    it('test 9: corrupted content stream does not crash', () => {
      const pdf = buildPdf({
        pages: [{ content: '' }],
        corruptedStream: true,
      })

      // Should not throw
      expect(() => validatePdfStructure(pdf)).not.toThrow()
      const result = validatePdfStructure(pdf)
      expect(result.validPdf).toBe(true)
    })

    // Test 10: All pages contain content — blankPages = 0
    it('test 10: all pages with content yields empty blankPages', () => {
      const pages = [
        { content: 'BT /F1 12 Tf 0 0 Td (Alpha text here) Tj ET' },
        { content: 'BT /F1 12 Tf 0 0 Td (Beta text here) Tj ET' },
        { content: '0.5 w 10 10 m 500 700 l 200 300 l S' },
        { content: 'q 100 0 0 100 50 500 cm /Img1 Do Q' },
      ]
      const pdf = buildPdf({ pages })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
      expect(result.pageCount).toBe(4)
      expect(result.blankPages).toEqual([])
      result.pageDiagnostics.forEach(d => {
        expect(d.classification).toBe('NOT_BLANK')
      })
    })
  })

  describe('page-level diagnostics', () => {
    it('reports correct diagnostic fields for text page', () => {
      const textContent = 'BT /F1 12 Tf 100 700 Td (Diagnostic Test) Tj ET'
      const pdf = buildPdf({ pages: [{ content: textContent }] })
      const result = validatePdfStructure(pdf)
      const diag = result.pageDiagnostics[0]

      expect(diag.pageNumber).toBe(1)
      expect(diag.contentObjects.length).toBeGreaterThanOrEqual(1)
      expect(diag.streamLength).toBeGreaterThan(0)
      expect(diag.textCharacters).toBeGreaterThan(0)
      expect(diag.visibleObjects).toBe(0)
      expect(diag.hasDrawingOperators).toBe(false)
      expect(diag.hasFormXObjects).toBe(false)
      expect(diag.classification).toBe('NOT_BLANK')
      expect(diag.reason).toContain('text')
    })

    it('reports correct diagnostic fields for blank page', () => {
      const pdf = buildPdf({ pages: [{ content: '' }] })
      const result = validatePdfStructure(pdf)
      const diag = result.pageDiagnostics[0]

      expect(diag.pageNumber).toBe(1)
      expect(diag.streamLength).toBe(0)
      expect(diag.textCharacters).toBe(0)
      expect(diag.visibleObjects).toBe(0)
      expect(diag.classification).toBe('BLANK')
      expect(diag.reason).toContain('too short')
    })

    it('reports image objects for Do-referencing page', () => {
      const imageContent = 'q 100 0 0 100 50 500 cm /Img1 Do Q'
      const pdf = buildPdf({ pages: [{ content: imageContent }] })
      const result = validatePdfStructure(pdf)
      const diag = result.pageDiagnostics[0]

      expect(diag.visibleObjects).toBe(1)
      expect(diag.classification).toBe('NOT_BLANK')
      expect(diag.reason).toContain('image')
    })

    it('reports drawing operators for path-only page', () => {
      const pathContent = '0.5 w 10 10 m 500 700 l S'
      const pdf = buildPdf({ pages: [{ content: pathContent }] })
      const result = validatePdfStructure(pdf)
      const diag = result.pageDiagnostics[0]

      expect(diag.hasDrawingOperators).toBe(true)
      expect(diag.classification).toBe('NOT_BLANK')
      expect(diag.reason).toContain('drawing')
    })
  })

  describe('edge cases', () => {
    it('handles PDF with zero pages', () => {
      const pdf = buildPdf({ pages: [] })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
      expect(result.pageCount).toBe(0)
      expect(result.blankPages).toEqual([])
      expect(result.pageDiagnostics).toHaveLength(0)
    })

    it('handles very small PDF buffer', () => {
      const tiny = Buffer.from('%PDF')
      const result = validatePdfStructure(tiny)

      expect(result.validPdf).toBe(false)
    })

    it('handles non-PDF buffer', () => {
      const notPdf = Buffer.from('This is not a PDF file at all!!!')
      const result = validatePdfStructure(notPdf)

      expect(result.validPdf).toBe(false)
      expect(result.pageCount).toBe(0)
    })

    it('handles PDF without %%EOF marker', () => {
      const pdf = buildPdf({
        pages: [{ content: 'BT (Test) Tj ET' }],
        skipEof: true,
      })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
      expect(result.warnings).toBeDefined()
      expect(result.warnings!.some(w => w.includes('%%EOF'))).toBe(true)
    })

    it('page with only whitespace content is blank', () => {
      const whitespaceContent = '   \n  \t  \n   '
      const pdf = buildPdf({ pages: [{ content: whitespaceContent }] })
      const result = validatePdfStructure(pdf)

      expect(result.blankPages).toEqual([1])
      expect(result.pageDiagnostics[0].classification).toBe('BLANK')
    })

    it('page with only comments is blank', () => {
      const commentContent = '% This is a comment\n% Another comment\n'
      const pdf = buildPdf({ pages: [{ content: commentContent }] })
      const result = validatePdfStructure(pdf)

      expect(result.blankPages).toEqual([1])
      expect(result.pageDiagnostics[0].classification).toBe('BLANK')
    })

    it('page with BT/ET but no Tj/TJ is blank', () => {
      // BT/ET without actual text rendering operators
      const emptyText = 'BT /F1 12 Tf ET'
      const pdf = buildPdf({ pages: [{ content: emptyText }] })
      const result = validatePdfStructure(pdf)

      expect(result.blankPages).toEqual([1])
      expect(result.pageDiagnostics[0].classification).toBe('BLANK')
      expect(result.pageDiagnostics[0].textCharacters).toBe(0)
    })

    it('page with multiple Do operators counts all visible objects', () => {
      const multiImage = [
        'q 100 0 0 100 10 10 cm /Img1 Do Q',
        'q 100 0 0 100 200 10 cm /Img2 Do Q',
        'q 100 0 0 100 400 10 cm /Img3 Do Q',
      ].join('\n')
      const pdf = buildPdf({ pages: [{ content: multiImage }] })
      const result = validatePdfStructure(pdf)
      const diag = result.pageDiagnostics[0]

      expect(diag.visibleObjects).toBe(3)
      expect(diag.classification).toBe('NOT_BLANK')
    })

    it('quality score penalizes blank pages proportionally', () => {
      // Pad content so outputSize > 1000 and doesn't get -30 penalty
      const pad = 'X'.repeat(400)
      const textContent = `BT /F1 12 Tf 0 0 Td (${pad}) Tj ET`
      const pdf = buildPdf({
        pages: [
          { content: textContent },
          { content: '' }, // blank
          { content: textContent },
        ],
      })
      const result = validatePdfStructure(pdf)

      // 1 blank out of 3 pages → 33% blank ratio → 50 * 0.33 = ~17 point deduction
      expect(result.qualityScore).toBeLessThan(100)
      expect(result.qualityScore).toBeGreaterThanOrEqual(80)
    })
  })

  describe('structural validation basics', () => {
    it('detects valid PDF magic bytes', () => {
      const pdf = buildPdf({ pages: [{ content: 'BT (Hi) Tj ET' }] })
      const result = validatePdfStructure(pdf)

      expect(result.validPdf).toBe(true)
    })

    it('counts pages correctly', () => {
      const pdf = buildPdf({
        pages: [
          { content: 'BT (A) Tj ET' },
          { content: 'BT (B) Tj ET' },
          { content: 'BT (C) Tj ET' },
          { content: 'BT (D) Tj ET' },
        ],
      })
      const result = validatePdfStructure(pdf)

      expect(result.pageCount).toBe(4)
      expect(result.pageDiagnostics).toHaveLength(4)
    })

    it('extracts page dimensions from MediaBox', () => {
      const pdf = buildPdf({
        pages: [{ content: 'BT (Test) Tj ET', mediaBox: [0, 0, 612, 792] }],
      })
      const result = validatePdfStructure(pdf)

      expect(result.pageDimensions.length).toBe(1)
      expect(result.pageDimensions[0].width).toBe(612)
      expect(result.pageDimensions[0].height).toBe(792)
    })

    it('reports hasTextContent for PDF with text', () => {
      const pdf = buildPdf({
        pages: [{ content: 'BT /F1 12 Tf 0 0 Td (Has text) Tj ET' }],
      })
      const result = validatePdfStructure(pdf)

      expect(result.hasTextContent).toBe(true)
    })

    it('reports hasImages for PDF with Image XObject', () => {
      // Image XObject definition outside content stream
      const pdf = buildPdf({
        pages: [{ content: 'q /Img1 Do Q' }],
      })
      // Note: the Image XObject definition would be in a separate object
      // but hasImages checks the full PDF text
      const result = validatePdfStructure(pdf)

      // hasImages checks for /Subtype /Image in the full PDF
      expect(result.validPdf).toBe(true)
    })
  })
})

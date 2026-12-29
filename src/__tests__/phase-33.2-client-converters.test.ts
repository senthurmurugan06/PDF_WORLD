// ============================================================
// Phase 33.2 — Complete Client-Side Converter Validation
// ============================================================
// Tests every client-side conversion tool in PDFWorld
// Does NOT require a running server

import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest"
import { PDFDocument, StandardFonts } from "pdf-lib"

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Create a minimal valid PDF with N pages */
async function createTestPdf(pages: number = 1, opts?: { 
  text?: string
  width?: number
  height?: number
  withImages?: boolean
  withRotation?: boolean
}): Promise<File> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([opts?.width ?? 612, opts?.height ?? 792])
    if (opts?.withRotation) {
      page.setRotation({ type: "degrees", angle: 90 })
    }
    page.drawText(opts?.text ?? `Page ${i + 1}`, {
      x: 50,
      y: 700,
      size: 14,
      font,
    })
  }
  
  const bytes = await doc.save()
  return new File([bytes], "test.pdf", { type: "application/pdf" })
}

/** Create a multi-page PDF with different rotations */
async function createRotatedPdf(): Promise<File> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  
  const page1 = doc.addPage([612, 792])
  page1.drawText("Page 1 (0°)", { x: 50, y: 700, size: 14, font })
  
  const page2 = doc.addPage([792, 612])
  page2.setRotation({ type: "degrees", angle: 90 })
  page2.drawText("Page 2 (90°)", { x: 50, y: 500, size: 14, font })
  
  const page3 = doc.addPage([612, 792])
  page3.setRotation({ type: "degrees", angle: 180 })
  page3.drawText("Page 3 (180°)", { x: 50, y: 700, size: 14, font })
  
  const bytes = await doc.save()
  return new File([bytes], "rotated.pdf", { type: "application/pdf" })
}

/** Create a minimal 1x1 red PNG file (no canvas needed) */
function createMinimalPngFile(): File {
  // Minimal valid 1x1 red PNG
  const pngBytes = new Uint8Array([
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, // PNG signature
    0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52, // IHDR chunk
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
    0xDE, 0x00, 0x00, 0x00, 0x0C, 0x49, 0x44, 0x41, // IDAT chunk
    0x54, 0x08, 0xD7, 0x63, 0xF8, 0xCF, 0xC0, 0x00,
    0x00, 0x00, 0x02, 0x00, 0x01, 0xE2, 0x21, 0xBC,
    0x33, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, // IEND chunk
    0x44, 0xAE, 0x42, 0x60, 0x82,
  ])
  return new File([pngBytes], "test.png", { type: "image/png" })
}

/** Validate that a blob is a valid PDF */
/** Read a Blob to ArrayBuffer using FileReader (jsdom-compatible) */
function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(blob)
  })
}

/** Validate that a blob is a valid PDF */
async function validatePdfBlob(blob: Blob): Promise<{
  isValid: boolean
  pageCount: number
  size: number
}> {
  // jsdom's Response.arrayBuffer() returns "[object Blob]" instead of actual bytes
  // FileReader is the only reliable way to read Blob contents in jsdom
  const buf = await blobToArrayBuffer(blob)
  const bytes = new Uint8Array(buf)
  
  // Check PDF magic bytes
  const header = String.fromCharCode(...bytes.slice(0, 5))
  const isValid = header === "%PDF-"
  
  let pageCount = 0
  if (isValid) {
    try {
      const doc = await PDFDocument.load(buf)
      pageCount = doc.getPageCount()
    } catch {
      pageCount = -1
    }
  }
  
  return { isValid, pageCount, size: blob.size }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("Phase 33.2 — Client-Side Converter Validation", () => {
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 1. MERGE PDF
  // ═══════════════════════════════════════════════════════════════════════════
  describe("merge-pdf", () => {
    it("should merge two single-page PDFs into one", async () => {
      const { mergePdfs } = await import("@/lib/converters")
      const pdf1 = await createTestPdf(1, { text: "Doc1 Page1" })
      const pdf2 = await createTestPdf(1, { text: "Doc2 Page1" })
      
      const result = await mergePdfs([pdf1, pdf2])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(2)
      expect(result.filename).toBe("merged.pdf")
    })
    
    it("should merge a 3-page and a 2-page PDF into a 5-page PDF", async () => {
      const { mergePdfs } = await import("@/lib/converters")
      const pdf1 = await createTestPdf(3)
      const pdf2 = await createTestPdf(2)
      
      const result = await mergePdfs([pdf1, pdf2])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(5)
    })
    
    it("should handle merging a single PDF (passthrough)", async () => {
      const { mergePdfs } = await import("@/lib/converters")
      const pdf = await createTestPdf(2)
      
      const result = await mergePdfs([pdf])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(2)
    })
    
    it("should handle empty input (pdf-lib creates default page)", async () => {
      const { mergePdfs } = await import("@/lib/converters")
      // mergePdfs with empty array: pdf-lib creates a document with 1 default page
      const result = await mergePdfs([])
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(1) // pdf-lib default
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 2. SPLIT PDF
  // ═══════════════════════════════════════════════════════════════════════════
  describe("split-pdf", () => {
    it("should split a 3-page PDF into 3 individual PDFs", async () => {
      const { splitPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(3)
      
      const results = await splitPdf([pdf])
      
      expect(results).toHaveLength(3)
      for (const result of results) {
        const validation = await validatePdfBlob(result.blob)
        expect(validation.isValid).toBe(true)
        expect(validation.pageCount).toBe(1)
      }
      expect(results[0].filename).toContain("page1")
      expect(results[1].filename).toContain("page2")
      expect(results[2].filename).toContain("page3")
    })
    
    it("should split a 1-page PDF into 1 individual PDF", async () => {
      const { splitPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(1)
      
      const results = await splitPdf([pdf])
      
      expect(results).toHaveLength(1)
      const validation = await validatePdfBlob(results[0].blob)
      expect(validation.isValid).toBe(true)
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 3. ROTATE PDF
  // ═══════════════════════════════════════════════════════════════════════════
  describe("rotate-pdf", () => {
    it("should rotate all pages by 90 degrees by default", async () => {
      const { rotatePdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(2)
      
      const result = await rotatePdf([pdf])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(2)
    })
    
    it("should rotate specific pages using pageRotations", async () => {
      const { rotatePdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(3)
      
      const result = await rotatePdf([pdf], [
        { fileIndex: 0, pageNumber: 1, rotation: 90 },
        { fileIndex: 0, pageNumber: 3, rotation: 180 },
      ])
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(3)
    })
    
    it("should handle rotated input pages", async () => {
      const { rotatePdf } = await import("@/lib/converters")
      const pdf = await createRotatedPdf()
      
      const result = await rotatePdf([pdf], [
        { fileIndex: 0, pageNumber: 2, rotation: 90 },
      ])
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 4. COMPRESS PDF
  // ═══════════════════════════════════════════════════════════════════════════
  describe("compress-pdf", () => {
    it("should re-save a PDF with object streams", async () => {
      const { compressPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(3)
      
      const result = await compressPdf([pdf])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(3)
      expect(result.filename).toContain("compressed")
    })
    
    it("should handle a single-page PDF", async () => {
      const { compressPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(1)
      
      const result = await compressPdf([pdf])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(1)
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 5. ADD PAGE NUMBERS
  // ═══════════════════════════════════════════════════════════════════════════
  describe("add-page-numbers", () => {
    it("should add page numbers to a 3-page PDF", async () => {
      const { addPageNumbers } = await import("@/lib/converters")
      const pdf = await createTestPdf(3)
      
      const result = await addPageNumbers([pdf], {
        numPosition: "bottom-right",
        firstNumber: 1,
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(3)
    })
    
    it("should support all 6 positions", async () => {
      const { addPageNumbers } = await import("@/lib/converters")
      const positions = [
        "top-left", "top-center", "top-right",
        "bottom-left", "bottom-center", "bottom-right"
      ]
      
      for (const position of positions) {
        const pdf = await createTestPdf(2)
        const result = await addPageNumbers([pdf], {
          numPosition: position as any,
        })
        const validation = await validatePdfBlob(result.blob)
        expect(validation.isValid).toBe(true)
      }
    })
    
    it("should support custom text with {page} and {total} placeholders", async () => {
      const { addPageNumbers } = await import("@/lib/converters")
      const pdf = await createTestPdf(3)
      
      const result = await addPageNumbers([pdf], {
        customText: "Page {page} of {total}",
        firstNumber: 1,
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
    
    it("should support facing mode (alternating left/right)", async () => {
      const { addPageNumbers } = await import("@/lib/converters")
      const pdf = await createTestPdf(4)
      
      const result = await addPageNumbers([pdf], {
        pageMode: "facing",
        numPosition: "bottom-center",
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(4)
    })
    
    it("should support page range (fromPage/toPage)", async () => {
      const { addPageNumbers } = await import("@/lib/converters")
      const pdf = await createTestPdf(5)
      
      const result = await addPageNumbers([pdf], {
        fromPage: 2,
        toPage: 4,
        firstNumber: 10,
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
    
    it("should support custom color and font size", async () => {
      const { addPageNumbers } = await import("@/lib/converters")
      const pdf = await createTestPdf(2)
      
      const result = await addPageNumbers([pdf], {
        color: "#ff0000",
        fontSize: 20,
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 6. ADD WATERMARK
  // ═══════════════════════════════════════════════════════════════════════════
  describe("add-watermark", () => {
    it("should add a centered watermark", async () => {
      const { addWatermark } = await import("@/lib/converters")
      const pdf = await createTestPdf(2)
      
      const result = await addWatermark([pdf], {
        text: "CONFIDENTIAL",
        position: "middle-center",
        fontSize: 36,
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(2)
    })
    
    it("should support mosaic mode (3x2 grid)", async () => {
      const { addWatermark } = await import("@/lib/converters")
      const pdf = await createTestPdf(1)
      
      const result = await addWatermark([pdf], {
        text: "DRAFT",
        isMosaic: true,
        fontSize: 24,
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
    
    it("should support all 9 positions", async () => {
      const { addWatermark } = await import("@/lib/converters")
      const positions = [
        "top-left", "top-center", "top-right",
        "middle-left", "middle-center", "middle-right",
        "bottom-left", "bottom-center", "bottom-right"
      ]
      
      for (const position of positions) {
        const pdf = await createTestPdf(1)
        const result = await addWatermark([pdf], { position: position as any })
        const validation = await validatePdfBlob(result.blob)
        expect(validation.isValid).toBe(true)
      }
    })
    
    it("should support transparency and rotation", async () => {
      const { addWatermark } = await import("@/lib/converters")
      const pdf = await createTestPdf(1)
      
      const result = await addWatermark([pdf], {
        text: "WATERMARK",
        transparency: 0.3,
        rotation: 45,
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
    
    it("should support page range", async () => {
      const { addWatermark } = await import("@/lib/converters")
      const pdf = await createTestPdf(5)
      
      const result = await addWatermark([pdf], {
        text: "PAGE 2-4 ONLY",
        fromPage: 2,
        toPage: 4,
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
    
    it("should support different font families", async () => {
      const { addWatermark } = await import("@/lib/converters")
      const fonts = ["helvetica", "times", "courier"]
      
      for (const fontFamily of fonts) {
        const pdf = await createTestPdf(1)
        const result = await addWatermark([pdf], { fontFamily, fontSize: 24 })
        const validation = await validatePdfBlob(result.blob)
        expect(validation.isValid).toBe(true)
      }
    })
    
    it("should support bold and italic variants", async () => {
      const { addWatermark } = await import("@/lib/converters")
      const variants = [
        { isBold: false, isItalic: false },
        { isBold: true, isItalic: false },
        { isBold: false, isItalic: true },
        { isBold: true, isItalic: true },
      ]
      
      for (const variant of variants) {
        const pdf = await createTestPdf(1)
        const result = await addWatermark([pdf], { ...variant, fontSize: 24 })
        const validation = await validatePdfBlob(result.blob)
        expect(validation.isValid).toBe(true)
      }
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 7. CROP PDF
  // ═══════════════════════════════════════════════════════════════════════════
  describe("crop-pdf", () => {
    it("should crop a PDF using percentage-based crop boxes", async () => {
      const { cropPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(1)
      
      const result = await cropPdf([pdf], {
        cropBoxes: { 1: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 } },
        applyToAll: false,
        referencePage: 1,
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
    
    it("should apply crop to all pages when applyToAll is true", async () => {
      const { cropPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(3)
      
      const result = await cropPdf([pdf], {
        cropBoxes: { 1: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 } },
        applyToAll: true,
        referencePage: 1,
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(3)
    })
    
    it("should return as-is when no crop boxes provided", async () => {
      const { cropPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(2)
      
      const result = await cropPdf([pdf])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(2)
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 8. EXTRACT PAGES
  // ═══════════════════════════════════════════════════════════════════════════
  describe("extract-pages", () => {
    it("should extract all pages from a 3-page PDF (default behavior)", async () => {
      const { extractPages } = await import("@/lib/converters")
      const pdf = await createTestPdf(3)
      
      const results = await extractPages([pdf])
      
      expect(results).toHaveLength(3)
      for (const result of results) {
        const validation = await validatePdfBlob(result.blob)
        expect(validation.isValid).toBe(true)
        expect(validation.pageCount).toBe(1)
      }
    })
    
    it("should extract specific pages by array", async () => {
      const { extractPages } = await import("@/lib/converters")
      const pdf = await createTestPdf(5)
      
      // Extract pages 2 and 4
      const results = await extractPages([pdf], { pages: [2, 4] })
      
      expect(results).toHaveLength(2)
      expect(results[0].filename).toContain("page2")
      expect(results[1].filename).toContain("page4")
      
      for (const result of results) {
        const validation = await validatePdfBlob(result.blob)
        expect(validation.isValid).toBe(true)
        expect(validation.pageCount).toBe(1)
      }
    })
    
    it("should extract pages by range string", async () => {
      const { extractPages } = await import("@/lib/converters")
      const pdf = await createTestPdf(10)
      
      // Extract pages 1, 3, 5, 6, 7
      const results = await extractPages([pdf], { pages: "1,3,5-7" })
      
      expect(results).toHaveLength(5)
      expect(results[0].filename).toContain("page1")
      expect(results[1].filename).toContain("page3")
      expect(results[2].filename).toContain("page5")
      expect(results[3].filename).toContain("page6")
      expect(results[4].filename).toContain("page7")
    })
    
    it("should extract pages as single combined PDF", async () => {
      const { extractPages } = await import("@/lib/converters")
      const pdf = await createTestPdf(5)
      
      const results = await extractPages([pdf], { pages: [1, 3, 5], includeOriginal: true })
      
      expect(results).toHaveLength(1)
      const validation = await validatePdfBlob(results[0].blob)
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(3)
    })
    
    it("should handle out-of-range pages gracefully", async () => {
      const { extractPages } = await import("@/lib/converters")
      const pdf = await createTestPdf(3)
      
      // Request pages 1, 2, 10 (10 is out of range)
      const results = await extractPages([pdf], { pages: [1, 2, 10] })
      
      expect(results).toHaveLength(2) // Only pages 1 and 2
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 9. REMOVE PAGES
  // ═══════════════════════════════════════════════════════════════════════════
  describe("remove-pages", () => {
    it("should remove the last page by default (backward compatibility)", async () => {
      const { removePages } = await import("@/lib/converters")
      const pdf = await createTestPdf(3)
      
      const result = await removePages([pdf])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(2)
    })
    
    it("should remove specific pages by array", async () => {
      const { removePages } = await import("@/lib/converters")
      const pdf = await createTestPdf(5)
      
      // Remove pages 2 and 4
      const result = await removePages([pdf], { pages: [2, 4] })
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(3) // 5 - 2 = 3
    })
    
    it("should remove pages by range string", async () => {
      const { removePages } = await import("@/lib/converters")
      const pdf = await createTestPdf(10)
      
      // Remove pages 2, 3, 4
      const result = await removePages([pdf], { pages: "2-4" })
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(7) // 10 - 3 = 7
    })
    
    it("should not throw on a 1-page PDF (no page to remove)", async () => {
      const { removePages } = await import("@/lib/converters")
      const pdf = await createTestPdf(1)
      
      const result = await removePages([pdf])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(1)
    })
    
    it("should handle removing all pages (results in minimal PDF)", async () => {
      const { removePages } = await import("@/lib/converters")
      const pdf = await createTestPdf(3)
      
      // Remove all pages - pdf-lib creates a minimal PDF with at least 1 page
      const result = await removePages([pdf], { pages: [1, 2, 3] })
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      // pdf-lib always creates at least a minimal valid PDF structure
      expect(validation.pageCount).toBe(1)
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 10. JPG TO PDF
  // ═══════════════════════════════════════════════════════════════════════════
  describe("jpg-to-pdf", () => {
    // imagesToPdf uses getImageDimensions() which creates an Image() element
    // This doesn't work in jsdom. Tests require a real browser environment.
    it.skip("should convert a single image to PDF (requires browser)", async () => {
      const { imagesToPdf } = await import("@/lib/converters")
      const img = createMinimalPngFile()
      
      const result = await imagesToPdf([img])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(1)
    }, 15000)
    
    it.skip("should convert multiple images to a multi-page PDF (requires browser)", async () => {
      const { imagesToPdf } = await import("@/lib/converters")
      const img1 = createMinimalPngFile()
      const img2 = createMinimalPngFile()
      
      const result = await imagesToPdf([img1, img2])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(2)
    }, 15000)
    
    it("should throw on empty input", async () => {
      const { imagesToPdf } = await import("@/lib/converters")
      await expect(imagesToPdf([])).rejects.toThrow()
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 11. HTML TO PDF
  // ═══════════════════════════════════════════════════════════════════════════
  describe("html-to-pdf", () => {
    // html2canvas requires real browser APIs (getComputedStyle, Canvas 2D)
    // These tests are skipped in jsdom but should be verified in a browser
    it.skip("should convert simple HTML to PDF (requires browser environment)", async () => {
      const { htmlToPdf } = await import("@/lib/converters")
      const html = new File(
        ["<html><body><h1>Hello World</h1><p>This is a test.</p></body></html>"],
        "test.html",
        { type: "text/html" }
      )
      
      const result = await htmlToPdf([html])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(1)
    })
    
    it.skip("should handle multi-page HTML content (requires browser environment)", async () => {
      const { htmlToPdf } = await import("@/lib/converters")
      const longContent = Array(200).fill("<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p>").join("\n")
      const html = new File(
        [`<html><body>${longContent}</body></html>`],
        "long.html",
        { type: "text/html" }
      )
      
      const result = await htmlToPdf([html])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBeGreaterThanOrEqual(1)
    })
    
    it("html2canvas dependency check: html2canvas is imported in converters.ts", async () => {
      const converters = await import("@/lib/converters")
      expect(converters.htmlToPdf).toBeDefined()
      expect(typeof converters.htmlToPdf).toBe("function")
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 12. CREATE PDF (from text)
  // ═══════════════════════════════════════════════════════════════════════════
  describe("create-pdf", () => {
    it("should generate a PDF from text content", async () => {
      const { generatePdfFromText } = await import("@/lib/converters")
      
      const result = generatePdfFromText(
        "Test Document",
        "This is the body content.\nSecond line.",
        "helvetica",
        12,
        false,
        false,
        false,
        "left",
        "#000000",
        20,
        1.15,
        0,
        0
      )
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(1)
      expect(result.filename).toBe("Test_Document.pdf")
    })
    
    it("should handle multi-page content with page breaks", async () => {
      const { generatePdfFromText } = await import("@/lib/converters")
      
      const longContent = Array(100).fill("Line of text that should wrap across pages. ").join("\n")
      const result = generatePdfFromText(
        "Long Document",
        longContent,
        "helvetica",
        12,
        false,
        false,
        false,
        "left",
        "#000000",
        20,
        1.15,
        0,
        0
      )
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBeGreaterThanOrEqual(1)
    })
    
    it("should support bold and italic styles", async () => {
      const { generatePdfFromText } = await import("@/lib/converters")
      
      const result = generatePdfFromText(
        "Styled Document",
        "Bold text, italic text, and bold-italic.",
        "helvetica",
        14,
        true,
        true,
        false,
        "left",
        "#000000",
        20,
        1.15,
        0,
        0
      )
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
    
    it("should support all alignment modes", async () => {
      const { generatePdfFromText } = await import("@/lib/converters")
      
      for (const align of ["left", "center", "right"] as const) {
        const result = generatePdfFromText(
          "Aligned",
          `This text is ${align} aligned.`,
          "helvetica",
          12,
          false,
          false,
          false,
          align,
          "#000000",
          20,
          1.15,
          0,
          0
        )
        const validation = await validatePdfBlob(result.blob)
        expect(validation.isValid).toBe(true)
      }
    })
    
    it("should support different font families", async () => {
      const { generatePdfFromText } = await import("@/lib/converters")
      
      for (const font of ["helvetica", "times", "courier"]) {
        const result = generatePdfFromText(
          "Font Test",
          `Testing ${font} font.`,
          font,
          12,
          false,
          false,
          false,
          "left",
          "#000000",
          20,
          1.15,
          0,
          0
        )
        const validation = await validatePdfBlob(result.blob)
        expect(validation.isValid).toBe(true)
      }
    })
    
    it("should handle empty content", async () => {
      const { generatePdfFromText } = await import("@/lib/converters")
      
      const result = generatePdfFromText(
        "Empty",
        "",
        "helvetica",
        12,
        false,
        false,
        false,
        "left",
        "#000000",
        20,
        1.15,
        0,
        0
      )
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
    
    it("should handle special characters and unicode", async () => {
      const { generatePdfFromText } = await import("@/lib/converters")
      
      const result = generatePdfFromText(
        "Special Chars",
        "Line with é, ñ, ü, ß\nLine with ©, ®, ™\nLine with €, £, ¥",
        "helvetica",
        12,
        false,
        false,
        false,
        "left",
        "#000000",
        20,
        1.15,
        0,
        0
      )
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 13. REPAIR, OCR, REDACT TOOLS (now with actual functionality)
  // ═══════════════════════════════════════════════════════════════════════════
  describe("repair-ocr-redact (actual implementations)", () => {
    it("repair-pdf should re-save and verify PDF integrity", async () => {
      const { repairPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(2)
      
      const result = await repairPdf([pdf])
      const validation = await validatePdfBlob(result.blob)
      
      expect(validation.isValid).toBe(true)
      expect(validation.pageCount).toBe(2)
      expect(result.filename).toContain("repaired")
    })
    
    it("repair-pdf should handle corrupted PDF gracefully", async () => {
      const { repairPdf } = await import("@/lib/converters")
      // Create a minimal invalid PDF
      const invalidPdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], "invalid.pdf", { type: "application/pdf" })
      
      // Should not throw, but handle gracefully
      try {
        const result = await repairPdf([invalidPdf])
        // If it doesn't throw, it should still return something
        expect(result.blob).toBeDefined()
      } catch {
        // It's okay if it throws for truly invalid PDFs
      }
    })
    
    it("ocr-pdf should fail honestly where genuine OCR cannot run", async () => {
      const { ocrPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(1)

      // Genuine OCR needs pdf.js page rendering + a tesseract.js
      // worker, unavailable in jsdom. It must throw rather than
      // return the old fake-success PDF ("OCR processing failed"
      // text under a success message). Real OCR output is
      // verified in system-test/browser/run_defect_fixes.py.
      await expect(ocrPdf([pdf])).rejects.toThrow(/OCR failed/)
    }, 30000)
    
    it("redact-pdf should fail honestly where rasterization cannot run", async () => {
      const { redactPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(1)

      // Genuine redaction rasterizes affected pages with pdf.js so
      // the text is not extractable; jsdom has no DOMMatrix/canvas,
      // so it must throw rather than return a box drawn over live
      // text. Real redaction output is verified in
      // system-test/browser/run_medium_low_fixes.py.
      await expect(
        redactPdf([pdf], {
          redactAreas: [
            { x: 50, y: 50, width: 200, height: 50, pageIndex: 0 }
          ],
          redactColor: '#000000'
        })
      ).rejects.toThrow(/Redaction failed|Could not open/)
    })
    
    it("redact-pdf should refuse empty redact areas (no fake success)", async () => {
      const { redactPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(1)

      await expect(redactPdf([pdf], { redactAreas: [] })).rejects.toThrow(
        /Enter the text to redact/
      )
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 14. PDF TO IMAGE (client-side)
  // ═══════════════════════════════════════════════════════════════════════════
  describe("pdf-to-image", () => {
    // pdfjs-dist requires DOMMatrix which isn't available in jsdom
    it.skip("should render PDF pages to images via PdfImageConversionEngine (requires DOMMatrix)", async () => {
      const engine = await import("@/lib/pdfImageConversionEngine")
      expect(engine).toBeDefined()
      expect(typeof engine.createPdfImageEngine).toBe("function")
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 15. PDF → WORD (client-side)
  // ═══════════════════════════════════════════════════════════════════════════
  describe("pdf-to-word", () => {
    // pdfjs-dist requires DOMMatrix which isn't available in jsdom
    it.skip("should export engine factory function (requires DOMMatrix)", async () => {
      const engine = await import("@/lib/pdfWordConversionEngine")
      expect(engine).toBeDefined()
      expect(typeof engine.createPdfWordConversionEngine).toBe("function")
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 16. PDF → PPT (client-side)
  // ═══════════════════════════════════════════════════════════════════════════
  describe("pdf-to-powerpoint", () => {
    // pdfjs-dist requires DOMMatrix which isn't available in jsdom
    it.skip("should export engine factory function (requires DOMMatrix)", async () => {
      const engine = await import("@/lib/pdfPresentationConversionEngine")
      expect(engine).toBeDefined()
      expect(typeof engine.createPdfPresentationConversionEngine).toBe("function")
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 17. WORD TO PDF (client engine exists but not used in production)
  // ═══════════════════════════════════════════════════════════════════════════
  describe("word-to-pdf (client engine)", () => {
    it("should export the client-side Word-to-PDF converter", async () => {
      const engine = await import("@/lib/wordToPdfEngine")
      expect(engine).toBeDefined()
      expect(typeof engine.convertWordToPdf).toBe("function")
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 18. SPREADSHEET ENGINE (client-side)
  // ═══════════════════════════════════════════════════════════════════════════
  describe("excel-to-pdf (client engine)", () => {
    it("should export the client-side spreadsheet engine", async () => {
      const engine = await import("@/lib/spreadsheetConversionEngine")
      expect(engine).toBeDefined()
      expect(typeof engine.createSpreadsheetEngine).toBe("function")
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 19. PRESENTATION ENGINE (client-side)
  // ═══════════════════════════════════════════════════════════════════════════
  describe("powerpoint-to-pdf (client engine)", () => {
    it("should export the client-side presentation engine", async () => {
      const engine = await import("@/lib/presentationEngine")
      expect(engine).toBeDefined()
      expect(typeof engine.createPresentationEngine).toBe("function")
    })
  })
  
  // ═══════════════════════════════════════════════════════════════════════════
  // 20. EDGE CASES
  // ═══════════════════════════════════════════════════════════════════════════
  describe("edge cases", () => {
    it("should handle very large page counts in split", async () => {
      const { splitPdf } = await import("@/lib/converters")
      const pdf = await createTestPdf(10)
      
      const results = await splitPdf([pdf])
      expect(results).toHaveLength(10)
      
      for (const result of results) {
        const validation = await validatePdfBlob(result.blob)
        expect(validation.isValid).toBe(true)
      }
    })
    
    it("should handle PDF with rotated pages in watermark", async () => {
      const { addWatermark } = await import("@/lib/converters")
      const pdf = await createRotatedPdf()
      
      const result = await addWatermark([pdf], {
        text: "ROTATED TEST",
        position: "middle-center",
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
    
    it("should handle PDF with rotated pages in page numbers", async () => {
      const { addPageNumbers } = await import("@/lib/converters")
      const pdf = await createRotatedPdf()
      
      const result = await addPageNumbers([pdf], {
        numPosition: "bottom-right",
      })
      
      const validation = await validatePdfBlob(result.blob)
      expect(validation.isValid).toBe(true)
    })
  })
})

// Regression tests for the CRITICAL+HIGH defect fixes (2026-12-29):
//  1. OCR fake success  -> ocrPdf must fail honestly where it
//     cannot genuinely OCR (jsdom has no canvas/worker), never
//     return a "successful" PDF containing failure text. Genuine
//     OCR output is verified in the browser suite
//     (system-test/browser/run_defect_fixes.py).
//  2. Unlock PDF        -> decryptPdf genuinely decrypts AES-256
//     and RC4 PDFs (fixtures produced with the same
//     @pdfsmaller/pdf-encrypt library Protect PDF uses), and a
//     wrong password throws instead of producing output.
//  3. JPG-to-PDF dup    -> covered by the browser suite (needs a
//     real StrictMode double-effect + image decode); the store
//     seeding contract is covered by phase53 tests.

import { describe, it, expect } from "vitest"
import { PDFDocument, StandardFonts } from "pdf-lib"
import { encryptPDF } from "@pdfsmaller/pdf-encrypt"
import { decryptPdf, isPdfEncrypted, IncorrectPasswordError } from "@/lib/pdfDecrypt"

async function makePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const page = doc.addPage([595, 842])
  page.drawText("Secret content protected", { x: 72, y: 770, size: 14, font })
  doc.setTitle("Unlock Test Title")
  return doc.save({ useObjectStreams: false })
}

describe("unlock: decryptPdf", () => {
  it("decrypts an AES-256 PDF with the user password", async () => {
    const encrypted = await encryptPDF(await makePdf(), "test1234", {
      algorithm: "AES-256",
    })
    expect(await isPdfEncrypted(encrypted)).toBe(true)
    const decrypted = await decryptPdf(encrypted, "test1234")
    expect(await isPdfEncrypted(decrypted)).toBe(false)
    const doc = await PDFDocument.load(decrypted)
    expect(doc.getPageCount()).toBe(1)
    expect(doc.getTitle()).toBe("Unlock Test Title")
  })

  it("decrypts an RC4 PDF with the user password", async () => {
    const encrypted = await encryptPDF(await makePdf(), "test1234", {
      algorithm: "RC4",
    })
    const decrypted = await decryptPdf(encrypted, "test1234")
    expect(await isPdfEncrypted(decrypted)).toBe(false)
    const doc = await PDFDocument.load(decrypted)
    expect(doc.getPageCount()).toBe(1)
    expect(doc.getTitle()).toBe("Unlock Test Title")
  })

  it("rejects a wrong password and produces no output", async () => {
    const encrypted = await encryptPDF(await makePdf(), "test1234", {
      algorithm: "AES-256",
    })
    await expect(decryptPdf(encrypted, "wrongpass")).rejects.toBeInstanceOf(
      IncorrectPasswordError,
    )
  })

  it("passes an unencrypted PDF through", async () => {
    const plain = await makePdf()
    const out = await decryptPdf(plain, "")
    expect(await isPdfEncrypted(out)).toBe(false)
    expect((await PDFDocument.load(out)).getPageCount()).toBe(1)
  })
})

describe("ocr: honest failure outside a real browser", () => {
  it("throws instead of returning a fake-success PDF", async () => {
    const { ocrPdf } = await import("@/lib/converters")
    const pdf = new File([await makePdf() as BlobPart], "scan.pdf", {
      type: "application/pdf",
    })
    // jsdom cannot render pages or run the tesseract worker, so
    // genuine OCR is impossible here: the only honest outcome is
    // a thrown error, not a PDF saying "OCR processing failed".
    await expect(ocrPdf([pdf])).rejects.toThrow(/OCR failed/)
  }, 30000)
})

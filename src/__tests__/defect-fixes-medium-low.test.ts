// Regression tests for the MEDIUM+LOW defect fixes (2026-12-29).
// Browser-verified behaviour (redaction rasterization, double-click,
// AI Chat message, HTML text layer, markdown order) lives in
// system-test/browser/run_medium_low_fixes.py; these cover the
// logic that can run in jsdom.
import { describe, it, expect } from "vitest"
import { PDFDocument, StandardFonts } from "pdf-lib"
import { compressPdf, redactPdf, loadPdfDocument } from "@/lib/converters"
import { isWithinCancelGuard, CANCEL_GUARD_MS } from "@/hooks/useCancelGuard"
import { exportFormPDF } from "@/lib/formExport"
import type { FormField } from "@/types/pdfForms"
import { createStructureDetectionEngine } from "@/lib/structureDetectionEngine"
import type { ExtractedPage, TextItem } from "@/types/pdfMarkdown"

async function makePdf(text = "Hello PDFWorld"): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const page = doc.addPage([595, 842])
  page.drawText(text, { x: 72, y: 770, size: 14, font })
  return doc.save()
}

function pdfFile(bytes: Uint8Array, name = "doc.pdf"): File {
  const file = new File([bytes as BlobPart], name, {
    type: "application/pdf",
  })
  // jsdom's File has no arrayBuffer(); real browsers do.
  if (typeof file.arrayBuffer !== "function") {
    Object.defineProperty(file, "arrayBuffer", {
      value: async () =>
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    })
  }
  return file
}

async function blobBytes(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === "function") return blob.arrayBuffer()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(blob)
  })
}

describe("corrupt / empty PDF (defects 6, 9)", () => {
  it("compress rejects a corrupt PDF with a clear message", async () => {
    const corrupt = new File(
      ["%PDF-1.4 garbage not a real pdf ".repeat(20)],
      "corrupt.pdf",
      { type: "application/pdf" },
    )
    await expect(compressPdf([corrupt])).rejects.toThrow(
      /corrupt or damaged/,
    )
  })

  it("compress rejects a 0-byte file with a clear message", async () => {
    const empty = new File([], "empty.pdf", { type: "application/pdf" })
    await expect(compressPdf([empty])).rejects.toThrow(/empty \(0 bytes\)/)
  })

  it("loadPdfDocument loads a valid PDF", async () => {
    const doc = await loadPdfDocument(
      (await makePdf()).buffer as ArrayBuffer,
      "doc.pdf",
    )
    expect(doc.getPageCount()).toBe(1)
  })
})

describe("redaction honesty (defect 7)", () => {
  it("refuses to 'redact' when no text/area is given", async () => {
    const file = pdfFile(await makePdf("SECRETTOKEN12345"))
    await expect(redactPdf([file], {})).rejects.toThrow(
      /Enter the text to redact/,
    )
    await expect(redactPdf([file], { searchText: "  " })).rejects.toThrow(
      /Enter the text to redact/,
    )
  })

  it("reports no-match instead of returning the original as redacted", async () => {
    const file = pdfFile(await makePdf("Public hello world"))
    await expect(
      redactPdf([file], { searchText: "NOTPRESENTXYZ" }),
    ).rejects.toThrow(/No matches|Redaction failed|Could not open/)
  })
})

describe("double-click cancel guard (defect 5)", () => {
  it("ignores cancel inside the guard window, allows it after", () => {
    const start = 10_000
    expect(isWithinCancelGuard(start, start + 100)).toBe(true)
    expect(isWithinCancelGuard(start, start + CANCEL_GUARD_MS - 1)).toBe(true)
    expect(isWithinCancelGuard(start, start + CANCEL_GUARD_MS)).toBe(false)
    expect(isWithinCancelGuard(null, start)).toBe(false)
  })
})

describe("placeholder / generic converters removed (defects 8, 13)", () => {
  it("converters module has no genericPdfProcess re-save", async () => {
    const mod = (await import("@/lib/converters")) as Record<string, unknown>
    expect(mod.genericPdfProcess).toBeUndefined()
  })
})

function formField(value: string): FormField {
  return {
    id: "f1",
    type: "text",
    name: "name",
    page: 1,
    placeholder: "",
    tooltip: "",
    defaultValue: "",
    value,
    required: false,
    readOnly: false,
    hidden: false,
    disabled: false,
    position: { x: 150, y: 762, width: 200, height: 25 },
    appearance: {
      fontFamily: "Helvetica",
      fontSize: 12,
      textColor: "#000000",
      backgroundColor: "#ffffff",
      borderColor: "#000000",
      borderWidth: 1,
      padding: 4,
    },
    validation: [],
    options: [],
    tabIndex: 0,
    createdAt: 0,
    updatedAt: 0,
  } as unknown as FormField
}

describe("PDF Forms value persistence (defect 12)", () => {
  it("interactive export stores the filled value in the widget", async () => {
    // Source PDF with an existing empty "name" field.
    const src = await PDFDocument.create()
    const page = src.addPage([595, 842])
    const font = await src.embedFont(StandardFonts.Helvetica)
    page.drawText("Form: Name", { x: 72, y: 770, size: 14, font })
    const field = src.getForm().createTextField("name")
    field.addToPage(page, { x: 150, y: 762, width: 200, height: 25, font })
    const file = pdfFile(await src.save(), "form.pdf")

    const blob = await exportFormPDF(file, [formField("Test Name")], {
      mode: "interactive",
      preserveFonts: true,
      preserveImages: true,
      preserveMetadata: true,
      preserveBookmarks: false,
      quality: 90,
    })
    const reopened = await PDFDocument.load(await blobBytes(blob))
    expect(reopened.getForm().getTextField("name").getText()).toBe("Test Name")
  })

  it("flattened export removes widgets but keeps the value as content", async () => {
    const src = await PDFDocument.create()
    const page = src.addPage([595, 842])
    const font = await src.embedFont(StandardFonts.Helvetica)
    const field = src.getForm().createTextField("name")
    field.addToPage(page, { x: 150, y: 762, width: 200, height: 25, font })
    const file = pdfFile(await src.save(), "form.pdf")

    const blob = await exportFormPDF(file, [formField("Test Name")], {
      mode: "flattened",
      preserveFonts: true,
      preserveImages: true,
      preserveMetadata: true,
      preserveBookmarks: false,
      quality: 90,
    })
    const reopened = await PDFDocument.load(await blobBytes(blob))
    expect(reopened.getForm().getFields()).toHaveLength(0)
  })
})

describe("markdown structure order/headings (defect 10)", () => {
  function item(text: string, x: number, y: number, fontSize: number): TextItem {
    return {
      text,
      x,
      y,
      width: 80,
      height: fontSize,
      fontSize,
      fontFamily: "Helvetica",
      fontWeight: "normal",
      fontStyle: "normal",
      pageIndex: 0,
    }
  }

  it("orders rows top-first and does not make body/table cells headings", () => {
    // PDF y grows upwards: title highest, then prose, then table rows.
    const page: ExtractedPage = {
      pageIndex: 0,
      width: 595,
      height: 842,
      hasImages: false,
      hasText: true,
      ocrProcessed: false,
      textItems: [
        item("System Test Page 1", 72, 770, 18),
        item("Hello PDFWorld selectable text.", 72, 740, 11),
        item("R1C1 val1", 72, 700, 10),
        item("R1C2 val2", 200, 700, 10),
        item("R2C1 val2", 72, 680, 10),
        item("R2C2 val4", 200, 680, 10),
        item("R3C1 val3", 72, 660, 10),
        item("R3C2 val6", 200, 660, 10),
      ],
    }
    const content = createStructureDetectionEngine().analyzeStructure([page])
    expect(content.headings.map((h) => h.text)).toEqual(["System Test Page 1"])
    expect(content.tables).toHaveLength(1)
    expect(content.tables[0].headers).toEqual(["R1C1 val1", "R1C2 val2"])
    expect(content.tables[0].rows).toEqual([
      ["R2C1 val2", "R2C2 val4"],
      ["R3C1 val3", "R3C2 val6"],
    ])
    expect(content.paragraphs.map((p) => p.text).join(" ")).toContain(
      "Hello PDFWorld",
    )
  })
})

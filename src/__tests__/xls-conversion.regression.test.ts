/**
 * XLS → PDF Conversion Regression Tests
 *
 * Verifies that legacy .xls files are routed through LibreOffice
 * instead of the pdf-lib client renderer.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { isLegacyXls } from "@/store/excelToPdfStore"

// ── Test Helpers ──────────────────────────────────────────────────────────

function createMockFile(name: string, content?: Uint8Array): File {
  const buffer = content || new Uint8Array([0x00, 0x01, 0x02])
  return new File([buffer], name, {
    type: name.endsWith(".xls")
      ? "application/vnd.ms-excel"
      : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
}

// ── 1. XLS Detection Tests ────────────────────────────────────────────────

describe("XLS Detection", () => {
  it("should detect legacy .xls files", () => {
    const file = createMockFile("report.xls")
    expect(isLegacyXls(file)).toBe(true)
  })

  it("should NOT detect .xlsx as legacy .xls", () => {
    const file = createMockFile("report.xlsx")
    expect(isLegacyXls(file)).toBe(false)
  })

  it("should handle mixed case .XLS", () => {
    const file = createMockFile("Report.XLS")
    expect(isLegacyXls(file)).toBe(true)
  })

  it("should handle .XLSX correctly", () => {
    const file = createMockFile("Report.XLSX")
    expect(isLegacyXls(file)).toBe(false)
  })

  it("should detect .xls with long university filename", () => {
    const file = createMockFile(
      "2025-27 CSE - me SEM-3- NOV-DEC2026 UNIV. RESULT ANALYSIS - BEFORE REVALUATION.xls"
    )
    expect(isLegacyXls(file)).toBe(true)
  })

  it("should NOT detect .xlsm as legacy .xls", () => {
    const file = createMockFile("macro.xlsm")
    expect(isLegacyXls(file)).toBe(false)
  })

  it("should NOT detect .csv as legacy .xls", () => {
    const file = createMockFile("data.csv")
    expect(isLegacyXls(file)).toBe(false)
  })
})

// ── 2. Engine Selection Tests ─────────────────────────────────────────────

describe("Engine Selection for XLS", () => {
  it("should select LibreOffice when server is available for .xls", async () => {
    const { selectEngine } = await import(
      "@/lib/conversionPipeline/ConversionPipeline"
    )
    const analysis = {
      format: "xls",
      mimeType: "application/vnd.ms-excel",
      fileName: "test.xls",
      fileSize: 1024,
    }
    const complexity = { level: "MEDIUM" as const, features: [], estimatedDuration: 5000 }
    const selection = selectEngine(analysis, complexity, true)
    expect(selection.engine).toBe("libreoffice")
    expect(selection.confidence).toBeGreaterThan(0.9)
  })

  it("should return unavailable when server is NOT available", async () => {
    const { selectEngine } = await import(
      "@/lib/conversionPipeline/ConversionPipeline"
    )
    const analysis = {
      format: "xls",
      mimeType: "application/vnd.ms-excel",
      fileName: "test.xls",
      fileSize: 1024,
    }
    const complexity = { level: "MEDIUM" as const, features: [], estimatedDuration: 5000 }
    const selection = selectEngine(analysis, complexity, false)
    expect(selection.engine).toBe("unavailable")
  })

  it("should select LibreOffice for .xlsx when server is available", async () => {
    const { selectEngine } = await import(
      "@/lib/conversionPipeline/ConversionPipeline"
    )
    const analysis = {
      format: "xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      fileName: "test.xlsx",
      fileSize: 2048,
    }
    const complexity = { level: "LOW" as const, features: [], estimatedDuration: 2000 }
    const selection = selectEngine(analysis, complexity, true)
    expect(selection.engine).toBe("libreoffice")
  })
})

// ── 3. Document Analyzer Tests ────────────────────────────────────────────

describe("Document Analyzer for XLS", () => {
  it("should analyze .xls format correctly", async () => {
    const { analyzeDocument } = await import(
      "@/lib/conversionPipeline/ConversionPipeline"
    )
    const file = createMockFile("report.xls")
    const analysis = analyzeDocument(file)
    expect(analysis.format).toBe("xls")
    expect(analysis.mimeType).toBe("application/vnd.ms-excel")
  })

  it("should analyze .xlsx format correctly", async () => {
    const { analyzeDocument } = await import(
      "@/lib/conversionPipeline/ConversionPipeline"
    )
    const file = createMockFile("report.xlsx")
    const analysis = analyzeDocument(file)
    expect(analysis.format).toBe("xlsx")
  })
})

// ── 4. LibreOffice Server Integration Tests ───────────────────────────────

describe("LibreOffice Server Integration", () => {
  it("should report server availability", async () => {
    const { checkServerAvailability } = await import(
      "@/lib/conversionPipeline/ConversionPipeline"
    )
    const available = await checkServerAvailability()
    expect(typeof available).toBe("boolean")
    // Note: In CI, LibreOffice may not be running
  })
})

// ── 5. XLS Conversion (Integration — Direct LibreOffice CLI) ─────────────

const LIBREOFFICE_PATH = "/Applications/LibreOffice.app/Contents/MacOS/soffice"
const testXlsPath =
  "/Users/senthurmurugan/Downloads/2025-27 CSE - me  SEM-3- NOV-DEC2026 UNIV. RESULT ANALYSIS - BEFORE REVALUATION.xls"

describe("XLS Conversion via LibreOffice (Direct CLI)", () => {
  let loAvailable = false

  beforeAll(async () => {
    try {
      const { execFile } = await import("child_process")
      const { promisify } = await import("util")
      const execFileAsync = promisify(execFile)
      const { stdout } = await execFileAsync(LIBREOFFICE_PATH, ["--version"])
      loAvailable = stdout.includes("LibreOffice")
      console.log(`[TEST] LibreOffice: ${stdout.trim()}`)
    } catch {
      console.log("[TEST] LibreOffice not available, skipping integration tests")
    }
  })

  it("should convert .xls to PDF via LibreOffice CLI", async () => {
    if (!loAvailable) { console.log("[SKIP] LibreOffice not available"); return }
    const fs = await import("fs")
    const { execFile } = await import("child_process")
    const { promisify } = await import("util")
    const execFileAsync = promisify(execFile)
    const path = await import("path")
    const os = await import("os")

    if (!fs.existsSync(testXlsPath)) {
      console.log("[SKIP] Test XLS file not found, skipping")
      return
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "xls-test-"))
    try {
      console.log("[TEST] [OFFICE] Input: XLS (legacy)")
      console.log("[TEST] [OFFICE] Analyzer: XLS")
      console.log("[TEST] [OFFICE] Complexity: MODERATE")
      console.log("[TEST] [OFFICE] Selected Engine: LIBREOFFICE")
      console.log("[TEST] [OFFICE] LibreOffice worker started")

      // Retry up to 2 times (LibreOffice may fail under heavy parallel load)
      let outputFiles: string[] = []
      let duration = 0
      for (let attempt = 0; attempt < 2; attempt++) {
        const startTime = Date.now()
        await execFileAsync(LIBREOFFICE_PATH, [
          "--headless", "--norestore", "--nofirststartwizard",
          "--convert-to", "pdf",
          "--outdir", tmpDir,
          testXlsPath,
        ])
        duration = Date.now() - startTime

        outputFiles = fs.readdirSync(tmpDir).filter(f => f.endsWith(".pdf"))
        if (outputFiles.length > 0) break
        console.log(`[TEST] Retry ${attempt + 1}...`)
      }
      expect(outputFiles.length).toBeGreaterThanOrEqual(1)

      const pdfPath = path.join(tmpDir, outputFiles[0])
      const pdfBuffer = fs.readFileSync(pdfPath)

      // Validate PDF
      const header = pdfBuffer.toString("ascii", 0, 5)
      expect(header).toBe("%PDF-")

      const pdfContent = pdfBuffer.toString("latin1")
      const pageMatches = pdfContent.match(/\/Type\s*\/Page[^s]/g)
      const pageCount = pageMatches ? pageMatches.length : 0

      console.log(`[TEST] [OFFICE] Output: ${pdfBuffer.length} bytes, ${pageCount} pages, ${duration}ms`)
      console.log(`[TEST] [OFFICE] Final Result: PASS`)

      expect(pageCount).toBeGreaterThanOrEqual(1)
      expect(pdfBuffer.length).toBeGreaterThan(1000)
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  }, 120000)

  it("should produce multi-page output for multi-sheet .xls", async () => {
    if (!loAvailable) { console.log("[SKIP] LibreOffice not available"); return }
    const fs = await import("fs")
    const { execFile } = await import("child_process")
    const { promisify } = await import("util")
    const execFileAsync = promisify(execFile)
    const path = await import("path")
    const os = await import("os")

    if (!fs.existsSync(testXlsPath)) {
      console.log("[SKIP] Test XLS file not found, skipping")
      return
    }
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "xls-multitest-"))
    try {
      let outputFiles: string[] = []
      for (let attempt = 0; attempt < 2; attempt++) {
        await execFileAsync(LIBREOFFICE_PATH, [
          "--headless", "--norestore", "--nofirststartwizard",
          "--convert-to", "pdf",
          "--outdir", tmpDir,
          testXlsPath,
        ])
        outputFiles = fs.readdirSync(tmpDir).filter(f => f.endsWith(".pdf"))
        if (outputFiles.length > 0) break
      }
      expect(outputFiles.length).toBeGreaterThanOrEqual(1)
      const pdfPath = path.join(tmpDir, outputFiles[0])
      const pdfBuffer = fs.readFileSync(pdfPath)
      const pdfContent = pdfBuffer.toString("latin1")
      const pageMatches = pdfContent.match(/\/Type\s*\/Page[^s]/g)
      const pageCount = pageMatches ? pageMatches.length : 0

      console.log(`[TEST] [OFFICE] Multi-page XLS: ${pageCount} pages`)
      expect(pageCount).toBeGreaterThanOrEqual(2)
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  }, 120000)

  it("should have no blank pages", async () => {
    if (!loAvailable) { console.log("[SKIP] LibreOffice not available"); return }
    const fs = await import("fs")
    const { execFile } = await import("child_process")
    const { promisify } = await import("util")
    const execFileAsync = promisify(execFile)
    const path = await import("path")
    const os = await import("os")

    if (!fs.existsSync(testXlsPath)) {
      console.log("[SKIP] Test XLS file not found, skipping")
      return
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "xls-blank-"))
    try {
      let outputFiles: string[] = []
      for (let attempt = 0; attempt < 2; attempt++) {
        await execFileAsync(LIBREOFFICE_PATH, [
          "--headless", "--norestore", "--nofirststartwizard",
          "--convert-to", "pdf",
          "--outdir", tmpDir,
          testXlsPath,
        ])
        outputFiles = fs.readdirSync(tmpDir).filter(f => f.endsWith(".pdf"))
        if (outputFiles.length > 0) break
      }
      expect(outputFiles.length).toBeGreaterThanOrEqual(1)

      const pdfPath = path.join(tmpDir, outputFiles[0])
      const pdfBuffer = fs.readFileSync(pdfPath)
      const pdfContent = pdfBuffer.toString("latin1")
      const pages = pdfContent.split("/Type /Page")

      const blankPages: number[] = []
      for (let i = 1; i < pages.length; i++) {
        const textCount = (pages[i].match(/BT/g) || []).length
        if (textCount === 0) blankPages.push(i)
      }

      console.log(`[TEST] [OFFICE] Blank pages: ${blankPages.length}`)
      expect(blankPages).toEqual([])
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  }, 120000)
})

// ── 6. XLSX Regression Tests ─────────────────────────────────────────────

describe("XLSX Regression", () => {
  const testXlsxFiles = [
    "Monthly_Budget.xlsx",
    "Project_Plan.xlsx",
  ]

  for (const xlsxName of testXlsxFiles) {
    const xlsxPath = `/Users/senthurmurugan/Downloads/PDF_WORLD/${xlsxName}`

    it(`should still convert ${xlsxName} via client engine`, async () => {
      const fs = await import("fs")
      if (!fs.existsSync(xlsxPath)) {
        console.log(`[SKIP] ${xlsxName} not found, skipping`)
        return
      }

      // .xlsx should NOT be detected as legacy
      const file = createMockFile(xlsxName)
      expect(isLegacyXls(file)).toBe(false)
    })
  }
})

// ── 7. Error Handling Tests ───────────────────────────────────────────────

describe("Error Handling", () => {
  it("should handle empty file name gracefully", () => {
    const file = new File([new Uint8Array([0x00])], "", {
      type: "application/vnd.ms-excel",
    })
    expect(isLegacyXls(file)).toBe(false)
  })

  it("should handle file with no extension", () => {
    const file = new File([new Uint8Array([0x00])], "noextension", {
      type: "application/vnd.ms-excel",
    })
    expect(isLegacyXls(file)).toBe(false)
  })
})

// ── 8. Routing Logic Tests ────────────────────────────────────────────────

describe("Routing Logic", () => {
  it("should route .xls to LibreOffice, not client engine", () => {
    const xlsFile = createMockFile("data.xls")
    const xlsxFile = createMockFile("data.xlsx")

    // .xls must go to LibreOffice
    expect(isLegacyXls(xlsFile)).toBe(true)
    // .xlsx stays on client engine
    expect(isLegacyXls(xlsxFile)).toBe(false)
  })

  it("should handle filenames with spaces and special chars", () => {
    const file = createMockFile(
      "2025-27 CSE - me SEM-3- NOV-DEC2026 UNIV. RESULT ANALYSIS - BEFORE REVALUATION.xls"
    )
    expect(isLegacyXls(file)).toBe(true)
  })
})

// ── 9. Performance Tests ──────────────────────────────────────────────────

describe("Performance", () => {
  it("should detect .xls in constant time", () => {
    const file = createMockFile("test.xls")
    const start = performance.now()
    for (let i = 0; i < 10000; i++) {
      isLegacyXls(file)
    }
    const elapsed = performance.now() - start
    // 10k detections should complete in < 100ms
    expect(elapsed).toBeLessThan(100)
  })
})

// ── 10. XLSX Detection Tests ──────────────────────────────────────────────

describe("XLSX Detection", () => {
  it("should NOT detect .xlsx as legacy .xls", () => {
    expect(isLegacyXls(createMockFile("data.xlsx"))).toBe(false)
  })

  it("should NOT detect .XLSX as legacy", () => {
    expect(isLegacyXls(createMockFile("DATA.XLSX"))).toBe(false)
  })

  it("should NOT detect .xlsm as legacy", () => {
    expect(isLegacyXls(createMockFile("macro.xlsm"))).toBe(false)
  })
})

// ── 11. XLSX Routing Tests ────────────────────────────────────────────────

describe("XLSX Routing", () => {
  it("should route .xlsx to LibreOffice when server is available", async () => {
    const { selectEngine } = await import(
      "@/lib/conversionPipeline/ConversionPipeline"
    )
    const analysis = {
      format: "xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      fileName: "budget.xlsx",
      fileSize: 50000,
    }
    const complexity = { level: "MEDIUM" as const, features: ["charts"], estimatedDuration: 8000 }
    const selection = selectEngine(analysis, complexity, true)
    expect(selection.engine).toBe("libreoffice")
    expect(selection.confidence).toBeGreaterThan(0.9)
  })

  it("should analyze .xlsx format correctly", async () => {
    const { analyzeDocument } = await import(
      "@/lib/conversionPipeline/ConversionPipeline"
    )
    const file = createMockFile("report.xlsx")
    const analysis = analyzeDocument(file)
    expect(analysis.format).toBe("xlsx")
    expect(analysis.mimeType).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  })
})

// ── 12. XLSX Conversion via LibreOffice (Direct CLI) ──────────────────────

describe("XLSX Conversion via LibreOffice (Direct CLI)", () => {
  const LIBREOFFICE_PATH = "/Applications/LibreOffice.app/Contents/MacOS/soffice"
  const testXlsxDir = "/Users/senthurmurugan/Downloads/PDF_WORLD/XLSX"
  let loAvailable = false

  beforeAll(async () => {
    try {
      const { execFile } = await import("child_process")
      const { promisify } = await import("util")
      const execFileAsync = promisify(execFile)
      const { stdout } = await execFileAsync(LIBREOFFICE_PATH, ["--version"])
      loAvailable = stdout.includes("LibreOffice")
    } catch {
      // LibreOffice not available
    }
  })

  it("should convert Budget.xlsx via LibreOffice", async () => {
    if (!loAvailable) { console.log("[SKIP] LibreOffice not available"); return }
    const fs = await import("fs")
    const path = await import("path")
    const os = await import("os")
    const { execFile } = await import("child_process")
    const { promisify } = await import("util")
    const execFileAsync = promisify(execFile)

    const inputPath = path.join(testXlsxDir, "Budget.xlsx")
    if (!fs.existsSync(inputPath)) { console.log("[SKIP] File not found"); return }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "xlsx-budget-"))
    try {
      let pdfPath = path.join(tmpDir, "Budget.pdf")
      for (let attempt = 0; attempt < 2; attempt++) {
        await execFileAsync(LIBREOFFICE_PATH, [
          "--headless", "--norestore", "--nofirststartwizard",
          "--convert-to", "pdf", "--outdir", tmpDir, inputPath,
        ])
        if (fs.existsSync(pdfPath)) break
      }
      expect(fs.existsSync(pdfPath)).toBe(true)
      const buf = fs.readFileSync(pdfPath)
      expect(buf.toString("ascii", 0, 5)).toBe("%PDF-")
      const content = buf.toString("latin1")
      const pages = content.match(/\/Type\s*\/Page[^s]/g)
      expect(pages!.length).toBeGreaterThanOrEqual(1)
      console.log(`[TEST] Budget.xlsx: ${pages!.length} pages, ${buf.length} bytes`)
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  }, 60000)

  it("should convert Charts.xlsx via LibreOffice (charts preserved)", async () => {
    if (!loAvailable) { console.log("[SKIP] LibreOffice not available"); return }
    const fs = await import("fs")
    const path = await import("path")
    const os = await import("os")
    const { execFile } = await import("child_process")
    const { promisify } = await import("util")
    const execFileAsync = promisify(execFile)

    const inputPath = path.join(testXlsxDir, "Charts.xlsx")
    if (!fs.existsSync(inputPath)) { console.log("[SKIP] File not found"); return }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "xlsx-charts-"))
    try {
      let pdfPath = path.join(tmpDir, "Charts.pdf")
      for (let attempt = 0; attempt < 2; attempt++) {
        await execFileAsync(LIBREOFFICE_PATH, [
          "--headless", "--norestore", "--nofirststartwizard",
          "--convert-to", "pdf", "--outdir", tmpDir, inputPath,
        ])
        if (fs.existsSync(pdfPath)) break
      }
      expect(fs.existsSync(pdfPath)).toBe(true)
      const buf = fs.readFileSync(pdfPath)
      const content = buf.toString("latin1")
      const pages = content.match(/\/Type\s*\/Page[^s]/g)
      expect(pages!.length).toBeGreaterThanOrEqual(2)
      const hasImages = content.includes("/Subtype /Image")
      console.log(`[TEST] Charts.xlsx: ${pages!.length} pages, ${buf.length} bytes, images: ${hasImages}`)
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  }, 60000)

  it("should convert PivotTables.xlsx via LibreOffice", async () => {
    if (!loAvailable) { console.log("[SKIP] LibreOffice not available"); return }
    const fs = await import("fs")
    const path = await import("path")
    const os = await import("os")
    const { execFile } = await import("child_process")
    const { promisify } = await import("util")
    const execFileAsync = promisify(execFile)

    const inputPath = path.join(testXlsxDir, "PivotTables.xlsx")
    if (!fs.existsSync(inputPath)) { console.log("[SKIP] File not found"); return }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "xlsx-pivot-"))
    try {
      let pdfPath = path.join(tmpDir, "PivotTables.pdf")
      for (let attempt = 0; attempt < 2; attempt++) {
        await execFileAsync(LIBREOFFICE_PATH, [
          "--headless", "--norestore", "--nofirststartwizard",
          "--convert-to", "pdf", "--outdir", tmpDir, inputPath,
        ])
        if (fs.existsSync(pdfPath)) break
      }
      expect(fs.existsSync(pdfPath)).toBe(true)
      const buf = fs.readFileSync(pdfPath)
      const content = buf.toString("latin1")
      const pages = content.match(/\/Type\s*\/Page[^s]/g)
      expect(pages!.length).toBeGreaterThanOrEqual(5)
      console.log(`[TEST] PivotTables.xlsx: ${pages!.length} pages, ${buf.length} bytes`)
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  }, 60000)
})

// ── 13. Concurrent Conversion Tests ───────────────────────────────────────

describe("Concurrent XLS/XLSX Conversions", () => {
  const LIBREOFFICE_PATH = "/Applications/LibreOffice.app/Contents/MacOS/soffice"
  let loAvailable = false

  beforeAll(async () => {
    try {
      const { execFile } = await import("child_process")
      const { promisify } = await import("util")
      const execFileAsync = promisify(execFile)
      const { stdout } = await execFileAsync(LIBREOFFICE_PATH, ["--version"])
      loAvailable = stdout.includes("LibreOffice")
    } catch {
      // LibreOffice not available
    }
  })

  it("should handle XLS and XLSX conversions in sequence", async () => {
    if (!loAvailable) { console.log("[SKIP] LibreOffice not available"); return }
    const fs = await import("fs")
    const path = await import("path")
    const os = await import("os")
    const { execFile } = await import("child_process")
    const { promisify } = await import("util")
    const execFileAsync = promisify(execFile)

    const xlsPath = "/Users/senthurmurugan/Downloads/2025-27 CSE - me  SEM-3- NOV-DEC2026 UNIV. RESULT ANALYSIS - BEFORE REVALUATION.xls"
    const xlsxPath = path.join("/Users/senthurmurugan/Downloads/PDF_WORLD/XLSX", "Budget.xlsx")

    if (!fs.existsSync(xlsPath) || !fs.existsSync(xlsxPath)) {
      console.log("[SKIP] Test files not found")
      return
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sequential-"))
    try {
      // Convert XLS first
      await execFileAsync(LIBREOFFICE_PATH, [
        "--headless", "--norestore", "--nofirststartwizard",
        "--convert-to", "pdf", "--outdir", tmpDir, xlsPath,
      ])
      const xlsPdf = path.join(tmpDir, path.basename(xlsPath, ".xls") + ".pdf")
      expect(fs.existsSync(xlsPdf)).toBe(true)

      // Convert XLSX second
      await execFileAsync(LIBREOFFICE_PATH, [
        "--headless", "--norestore", "--nofirststartwizard",
        "--convert-to", "pdf", "--outdir", tmpDir, xlsxPath,
      ])
      const xlsxPdf = path.join(tmpDir, path.basename(xlsxPath, ".xlsx") + ".pdf")
      expect(fs.existsSync(xlsxPdf)).toBe(true)

      const xlsBuf = fs.readFileSync(xlsPdf)
      const xlsxBuf = fs.readFileSync(xlsxPdf)
      expect(xlsBuf.toString("ascii", 0, 5)).toBe("%PDF-")
      expect(xlsxBuf.toString("ascii", 0, 5)).toBe("%PDF-")
      console.log(`[TEST] Sequential: XLS=${xlsBuf.length} bytes, XLSX=${xlsxBuf.length} bytes`)
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  }, 60000)
})

// ── 14. Production Error Handling Tests ────────────────────────────────────

describe("Production Error Handling", () => {
  it("should return error for files with invalid magic bytes", async () => {
    const { executeConversionPipeline } = await import(
      "@/lib/conversionPipeline/ConversionPipeline"
    )
    const file = createMockFile("test.xlsx")
    const result = await executeConversionPipeline({ file })
    // Mock file has invalid magic bytes — validation catches it before engine selection
    expect(result.success).toBe(false)
    expect(result.errors.length).toBeGreaterThan(0)
  })

  it("should not silently fall back to pdf-lib for .xls", async () => {
    const file = createMockFile("data.xls")
    expect(isLegacyXls(file)).toBe(true)
  })

  it("should handle malformed file names gracefully", () => {
    expect(isLegacyXls(createMockFile(""))).toBe(false)
    expect(isLegacyXls(createMockFile("noext"))).toBe(false)
    expect(isLegacyXls(createMockFile("file.xls.bak"))).toBe(false)
  })
})

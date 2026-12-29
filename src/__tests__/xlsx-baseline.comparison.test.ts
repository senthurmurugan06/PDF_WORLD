/**
 * PHASE 32.6 — XLSX Baseline Comparison
 *
 * Converts representative XLSX files through both:
 * A. PDFWorld ClientSpreadsheetEngine (SheetJS + pdf-lib)
 * B. Direct LibreOffice Calc
 *
 * Records page count, size, text presence, blank pages, quality, conversion time.
 * Compares results to inform the routing decision.
 */

import { describe, it, expect, beforeAll } from "vitest"
import { execFile } from "child_process"
import { promisify } from "util"
import * as fs from "fs"
import * as path from "path"
import * as os from "os"

const execFileAsync = promisify(execFile)
import { LIBREOFFICE_PATH } from "./libreOfficePath"

// ── Test Files ────────────────────────────────────────────────────────────

// Fixtures: repo test-files by default; point XLSX_FIXTURE_DIR at a
// folder of real-world XLSX files for a broader baseline run.
const XLSX_DIR =
  process.env.XLSX_FIXTURE_DIR || path.join(__dirname, "../../test-files")
const EXTRA_XLSX_DIR = process.env.XLSX_FIXTURE_DIR || ""
const OUTPUT_DIR = path.join(__dirname, "../../test-files/output/xlsx-baseline")

interface ConversionResult {
  file: string
  pageCount: number
  sizeBytes: number
  hasText: boolean
  hasImages: boolean
  blankPages: number[]
  qualityScore: number
  durationMs: number
  engine: string
  error?: string
}

// ── PDF Validators ────────────────────────────────────────────────────────

function validatePdf(pdfBuffer: Buffer): {
  pageCount: number
  hasText: boolean
  hasImages: boolean
  blankPages: number[]
  qualityScore: number
} {
  const result = {
    pageCount: 0,
    hasText: false,
    hasImages: false,
    blankPages: [] as number[],
    qualityScore: 0,
  }

  if (pdfBuffer.length < 4) return result
  const header = pdfBuffer.toString("ascii", 0, 4)
  if (header !== "%PDF") return result

  result.hasText = true // PDF exists, assume text

  const pdfContent = pdfBuffer.toString("latin1")

  // Page count
  const pageMatches = pdfContent.match(/\/Type\s*\/Page[^s]/g)
  result.pageCount = pageMatches ? pageMatches.length : 0

  // Text presence
  result.hasText = pdfContent.includes("BT") || pdfContent.includes("/Font")

  // Image presence
  result.hasImages = pdfContent.includes("/Subtype /Image") || pdfContent.includes("/Image")

  // Blank pages
  const pages = pdfContent.split("/Type /Page")
  for (let i = 1; i < pages.length; i++) {
    const textCount = (pages[i].match(/BT/g) || []).length
    if (textCount === 0) result.blankPages.push(i)
  }

  // Quality score
  let score = 100
  if (result.pageCount === 0) score = 0
  if (result.blankPages.length > 0) {
    score -= Math.round((result.blankPages.length / Math.max(result.pageCount, 1)) * 50)
  }
  if (pdfBuffer.length < 1000) score -= 30
  result.qualityScore = Math.max(0, Math.min(100, score))

  return result
}

// ── LibreOffice Conversion ────────────────────────────────────────────────

async function convertViaLibreOffice(
  inputPath: string,
  outputDir: string
): Promise<ConversionResult> {
  const startTime = Date.now()
  try {
    fs.mkdirSync(outputDir, { recursive: true })
    await execFileAsync(LIBREOFFICE_PATH, [
      "--headless", "--norestore", "--nofirststartwizard",
      "--convert-to", "pdf",
      "--outdir", outputDir,
      inputPath,
    ])

    const baseName = path.basename(inputPath, path.extname(inputPath))
    const pdfPath = path.join(outputDir, `${baseName}.pdf`)

    if (!fs.existsSync(pdfPath)) {
      return {
        file: path.basename(inputPath),
        pageCount: 0,
        sizeBytes: 0,
        hasText: false,
        hasImages: false,
        blankPages: [],
        qualityScore: 0,
        durationMs: Date.now() - startTime,
        engine: "libreoffice",
        error: "Output PDF not found",
      }
    }

    const pdfBuffer = fs.readFileSync(pdfPath)
    const validation = validatePdf(pdfBuffer)

    return {
      file: path.basename(inputPath),
      ...validation,
      sizeBytes: pdfBuffer.length,
      durationMs: Date.now() - startTime,
      engine: "libreoffice",
    }
  } catch (err) {
    return {
      file: path.basename(inputPath),
      pageCount: 0,
      sizeBytes: 0,
      hasText: false,
      hasImages: false,
      blankPages: [],
      qualityScore: 0,
      durationMs: Date.now() - startTime,
      engine: "libreoffice",
      error: err instanceof Error ? err.message : "Unknown error",
    }
  }
}

// ── PDFWorld Client Engine Conversion ─────────────────────────────────────

async function convertViaPdfWorld(
  inputPath: string
): Promise<ConversionResult> {
  const startTime = Date.now()
  try {
    const { renderWorkbookToPdf } = await import("@/lib/nativePdfRenderer")
    const XLSX = await import("xlsx")

    const fileBuffer = fs.readFileSync(inputPath)
    const workbook = XLSX.read(fileBuffer, { type: "array", cellStyles: true, cellDates: true })

    const { parseWorkbookData } = await import("@/lib/excelUtils")
    const sheetDataArray = parseWorkbookData(workbook)

    const settings = {
      pageSize: "a4" as const,
      orientation: "portrait" as const,
      fitSheet: true,
      showHeaders: false,
    }

    const pdfDoc = await renderWorkbookToPdf(sheetDataArray, settings)
    const pdfBytes = await pdfDoc.save()

    const pdfBuffer = Buffer.from(pdfBytes)
    const validation = validatePdf(pdfBuffer)

    return {
      file: path.basename(inputPath),
      ...validation,
      sizeBytes: pdfBuffer.length,
      durationMs: Date.now() - startTime,
      engine: "pdfworld-client",
    }
  } catch (err) {
    return {
      file: path.basename(inputPath),
      pageCount: 0,
      sizeBytes: 0,
      hasText: false,
      hasImages: false,
      blankPages: [],
      qualityScore: 0,
      durationMs: Date.now() - startTime,
      engine: "pdfworld-client",
      error: err instanceof Error ? err.message : "Unknown error",
    }
  }
}

// ── Test Suite ────────────────────────────────────────────────────────────

describe("XLSX Baseline Comparison", () => {
  let loAvailable = false
  const allResults: { xlsx: ConversionResult; lo: ConversionResult }[] = []

  beforeAll(async () => {
    try {
      const { stdout } = await execFileAsync(LIBREOFFICE_PATH, ["--version"])
      loAvailable = stdout.includes("LibreOffice")
      console.log(`[TEST] LibreOffice: ${stdout.trim()}`)
    } catch {
      console.log("[TEST] LibreOffice not available — will skip LibreOffice conversions")
    }
    fs.mkdirSync(OUTPUT_DIR, { recursive: true })
  })

  // Collect all XLSX files
  const xlsxFiles: string[] = []

  if (fs.existsSync(XLSX_DIR)) {
    const files = fs.readdirSync(XLSX_DIR).filter(f => f.endsWith(".xlsx"))
    for (const f of files) xlsxFiles.push(path.join(XLSX_DIR, f))
  }

  // Also add a few from Downloads if available
  const extraFiles = [
    "GATE_2026_Discrete_Math_Tracker_Senthur.xlsx",
    "Indian_Navy_SSB_30Day_Plan.xlsx",
  ]
  for (const f of EXTRA_XLSX_DIR ? extraFiles : []) {
    const p = path.join(EXTRA_XLSX_DIR, f)
    if (fs.existsSync(p)) xlsxFiles.push(p)
  }

  if (xlsxFiles.length === 0) {
    it.skip("should have XLSX files available (none found; set XLSX_FIXTURE_DIR)", () => {})
    return
  }

  for (const xlsxPath of xlsxFiles) {
    const fileName = path.basename(xlsxPath)

    it(`should convert ${fileName} via both engines`, async () => {
      // A. PDFWorld client engine
      const pdfworldResult = await convertViaPdfWorld(xlsxPath)
      console.log(`[PDFWorld] ${fileName}: ${pdfworldResult.pageCount} pages, ${pdfworldResult.sizeBytes} bytes, ${pdfworldResult.durationMs}ms${pdfworldResult.error ? ` ERROR: ${pdfworldResult.error}` : ""}`)

      // B. LibreOffice
      let loResult: ConversionResult | null = null
      if (loAvailable) {
        const loDir = path.join(OUTPUT_DIR, "libreoffice")
        loResult = await convertViaLibreOffice(xlsxPath, loDir)
        console.log(`[LibreOffice] ${fileName}: ${loResult.pageCount} pages, ${loResult.sizeBytes} bytes, ${loResult.durationMs}ms${loResult.error ? ` ERROR: ${loResult.error}` : ""}`)
      }

      allResults.push({ xlsx: pdfworldResult, lo: loResult! })

      // Validate PDFWorld output
      if (!pdfworldResult.error) {
        expect(pdfworldResult.pageCount).toBeGreaterThanOrEqual(1)
        expect(pdfworldResult.sizeBytes).toBeGreaterThan(0)
        expect(pdfworldResult.blankPages).toEqual([])
      }

      // Compare with LibreOffice if available
      if (loResult && !loResult.error && !pdfworldResult.error) {
        console.log(`[COMPARISON] ${fileName}:`)
        console.log(`  Pages: PDFWorld=${pdfworldResult.pageCount} LibreOffice=${loResult.pageCount}`)
        console.log(`  Size:  PDFWorld=${pdfworldResult.sizeBytes} LibreOffice=${loResult.sizeBytes}`)
        console.log(`  Blank: PDFWorld=${pdfworldResult.blankPages.length} LibreOffice=${loResult.blankPages.length}`)
        console.log(`  Text:  PDFWorld=${pdfworldResult.hasText} LibreOffice=${loResult.hasText}`)
        console.log(`  Images: PDFWorld=${pdfworldResult.hasImages} LibreOffice=${loResult.hasImages}`)
      }
    }, 60000)
  }

  // Summary
  it("should produce comparison summary", () => {
    console.log("\n" + "=".repeat(100))
    console.log("XLSX BASELINE COMPARISON SUMMARY")
    console.log("=".repeat(100))
    console.log("LIBREOFFICE BASELINE COMPARISON (not Microsoft Excel fidelity)")
    console.log("=".repeat(100))

    const header = "File".padEnd(40) + "Engine".padEnd(18) + "Pages".padEnd(8) + "Size".padEnd(12) + "Blank".padEnd(8) + "Text".padEnd(8) + "Images".padEnd(8) + "Time(ms)".padEnd(10) + "Quality"
    console.log(header)
    console.log("-".repeat(100))

    for (const r of allResults) {
      if (r.xlsx && !r.xlsx.error) {
        console.log(
          r.xlsx.file.padEnd(40) +
          "pdfworld".padEnd(18) +
          String(r.xlsx.pageCount).padEnd(8) +
          String(r.xlsx.sizeBytes).padEnd(12) +
          String(r.xlsx.blankPages.length).padEnd(8) +
          String(r.xlsx.hasText).padEnd(8) +
          String(r.xlsx.hasImages).padEnd(8) +
          String(r.xlsx.durationMs).padEnd(10) +
          String(r.xlsx.qualityScore)
        )
      }
      if (r.lo && !r.lo.error) {
        console.log(
          r.lo.file.padEnd(40) +
          "libreoffice".padEnd(18) +
          String(r.lo.pageCount).padEnd(8) +
          String(r.lo.sizeBytes).padEnd(12) +
          String(r.lo.blankPages.length).padEnd(8) +
          String(r.lo.hasText).padEnd(8) +
          String(r.lo.hasImages).padEnd(8) +
          String(r.lo.durationMs).padEnd(10) +
          String(r.lo.qualityScore)
        )
      }
      console.log("-".repeat(100))
    }

    expect(allResults.length).toBeGreaterThan(0)
  })
})

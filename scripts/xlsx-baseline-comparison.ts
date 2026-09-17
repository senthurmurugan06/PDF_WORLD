/**
 * PHASE 32.6 — XLSX Baseline Comparison (Standalone)
 *
 * Converts XLSX files through:
 * A. Direct LibreOffice Calc
 * B. PDFWorld Client Engine (SheetJS + pdf-lib)
 *
 * Compares page count, size, blank pages, text, images.
 * Uses tsx to run outside vitest (avoids xlsx mock).
 */

import { execFile } from "child_process"
import { promisify } from "util"
import * as fs from "fs"
import * as path from "path"
import * as os from "os"

const execFileAsync = promisify(execFile)
const LIBREOFFICE_PATH = "/Applications/LibreOffice.app/Contents/MacOS/soffice"

const XLSX_DIR = "/Users/senthurmurugan/Downloads/PDF_WORLD/XLSX"
const EXTRA_DIR = "/Users/senthurmurugan/Downloads"
const OUTPUT_DIR = "/tmp/pdfworld-xlsx-baseline"

interface Result {
  file: string
  engine: string
  pages: number
  size: number
  text: boolean
  images: boolean
  blankPages: number
  duration: number
  error?: string
}

function validatePdf(buf: Buffer) {
  if (buf.length < 4 || buf.toString("ascii", 0, 4) !== "%PDF") {
    return { pages: 0, text: false, images: false, blankPages: 0 }
  }
  const content = buf.toString("latin1")
  const pageMatches = content.match(/\/Type\s*\/Page[^s]/g)
  const pages = pageMatches ? pageMatches.length : 0
  const text = content.includes("BT") || content.includes("/Font")
  const images = content.includes("/Subtype /Image")
  const pageParts = content.split("/Type /Page")
  let blankPages = 0
  for (let i = 1; i < pageParts.length; i++) {
    if ((pageParts[i].match(/BT/g) || []).length === 0) blankPages++
  }
  return { pages, text, images, blankPages }
}

async function convertViaLibreOffice(inputPath: string): Promise<Result> {
  const start = Date.now()
  const tmpDir = path.join(OUTPUT_DIR, "lo-" + Date.now())
  fs.mkdirSync(tmpDir, { recursive: true })
  try {
    await execFileAsync(LIBREOFFICE_PATH, [
      "--headless", "--norestore", "--nofirststartwizard",
      "--convert-to", "pdf", "--outdir", tmpDir, inputPath,
    ])
    const baseName = path.basename(inputPath, ".xlsx")
    const pdfPath = path.join(tmpDir, `${baseName}.pdf`)
    if (!fs.existsSync(pdfPath)) {
      return { file: path.basename(inputPath), engine: "libreoffice", pages: 0, size: 0, text: false, images: false, blankPages: 0, duration: Date.now() - start, error: "No output" }
    }
    const buf = fs.readFileSync(pdfPath)
    const v = validatePdf(buf)
    return { file: path.basename(inputPath), engine: "libreoffice", ...v, size: buf.length, duration: Date.now() - start }
  } catch (e: any) {
    return { file: path.basename(inputPath), engine: "libreoffice", pages: 0, size: 0, text: false, images: false, blankPages: 0, duration: Date.now() - start, error: e.message }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

async function convertViaPdfWorld(inputPath: string): Promise<Result> {
  const start = Date.now()
  try {
    // Dynamic import to use real xlsx (not vitest mock)
    const XLSX = await import("/Users/senthurmurugan/pdfworld/node_modules/xlsx/xlsx.mjs" as string)
    const { parseWorkbookData } = await import("/Users/senthurmurugan/pdfworld/src/lib/excelUtils.ts" as string)
    const { renderWorkbookToPdf } = await import("/Users/senthurmurugan/pdfworld/src/lib/nativePdfRenderer.ts" as string)

    const fileBuf = fs.readFileSync(inputPath)
    const workbook = XLSX.read(fileBuf, { type: "array", cellStyles: true, cellDates: true })
    const sheets = parseWorkbookData(workbook)
    const settings = { pageSize: "a4" as const, orientation: "portrait" as const, fitSheet: true, showHeaders: false }
    const pdfDoc = await renderWorkbookToPdf(sheets, settings)
    const pdfBytes = await pdfDoc.save()
    const buf = Buffer.from(pdfBytes)
    const v = validatePdf(buf)
    return { file: path.basename(inputPath), engine: "pdfworld", ...v, size: buf.length, duration: Date.now() - start }
  } catch (e: any) {
    return { file: path.basename(inputPath), engine: "pdfworld", pages: 0, size: 0, text: false, images: false, blankPages: 0, duration: Date.now() - start, error: e.message }
  }
}

async function main() {
  console.log("=".repeat(120))
  console.log("PHASE 32.6 — XLSX BASELINE COMPARISON")
  console.log("LIBREOFFICE BASELINE COMPARISON (not Microsoft Excel fidelity)")
  console.log("=".repeat(120))

  // Collect XLSX files
  const files: string[] = []
  if (fs.existsSync(XLSX_DIR)) {
    for (const f of fs.readdirSync(XLSX_DIR).filter(f => f.endsWith(".xlsx"))) {
      files.push(path.join(XLSX_DIR, f))
    }
  }
  for (const f of ["GATE_2026_Discrete_Math_Tracker_Senthur.xlsx", "Indian_Navy_SSB_30Day_Plan.xlsx"]) {
    const p = path.join(EXTRA_DIR, f)
    if (fs.existsSync(p)) files.push(p)
  }

  console.log(`\nFound ${files.length} XLSX files\n`)

  const results: Result[] = []

  for (const filePath of files) {
    const name = path.basename(filePath)
    console.log(`Converting: ${name}`)

    const loResult = await convertViaLibreOffice(filePath)
    const pwResult = await convertViaPdfWorld(filePath)

    results.push(loResult, pwResult)

    const loStatus = loResult.error ? `ERROR: ${loResult.error}` : `${loResult.pages} pages, ${loResult.size} bytes`
    const pwStatus = pwResult.error ? `ERROR: ${pwResult.error}` : `${pwResult.pages} pages, ${pwResult.size} bytes`

    console.log(`  LibreOffice: ${loStatus} (${loResult.duration}ms)`)
    console.log(`  PDFWorld:    ${pwStatus} (${pwResult.duration}ms)`)
    console.log()
  }

  // Summary table
  console.log("=".repeat(120))
  console.log("SUMMARY")
  console.log("=".repeat(120))
  const hdr = "File".padEnd(45) + "Engine".padEnd(14) + "Pages".padEnd(8) + "Size".padEnd(12) + "Blank".padEnd(8) + "Text".padEnd(8) + "Img".padEnd(6) + "Time".padEnd(10) + "Error"
  console.log(hdr)
  console.log("-".repeat(120))

  for (const r of results) {
    console.log(
      r.file.padEnd(45) +
      r.engine.padEnd(14) +
      String(r.pages).padEnd(8) +
      String(r.size).padEnd(12) +
      String(r.blankPages).padEnd(8) +
      String(r.text).padEnd(8) +
      String(r.images).padEnd(6) +
      String(r.duration).padEnd(10) +
      (r.error || "")
    )
  }

  // Feature gap summary
  console.log("\n" + "=".repeat(120))
  console.log("FEATURE GAP ANALYSIS")
  console.log("=".repeat(120))

  const loResults = results.filter(r => r.engine === "libreoffice" && !r.error)
  const pwResults = results.filter(r => r.engine === "pdfworld" && !r.error)

  const loTotalPages = loResults.reduce((s, r) => s + r.pages, 0)
  const pwTotalPages = pwResults.reduce((s, r) => s + r.pages, 0)
  const loTotalSize = loResults.reduce((s, r) => s + r.size, 0)
  const pwTotalSize = pwResults.reduce((s, r) => s + r.size, 0)
  const loBlank = loResults.reduce((s, r) => s + r.blankPages, 0)
  const pwBlank = pwResults.reduce((s, r) => s + r.blankPages, 0)
  const loImages = loResults.filter(r => r.images).length
  const pwImages = pwResults.filter(r => r.images).length

  console.log(`LibreOffice: ${loResults.length} files, ${loTotalPages} total pages, ${loTotalSize} total bytes, ${loBlank} blank, ${loImages} with images`)
  console.log(`PDFWorld:    ${pwResults.length} files, ${pwTotalPages} total pages, ${pwTotalSize} total bytes, ${pwBlank} blank, ${pwImages} with images`)
  console.log(`Page count difference: ${pwTotalPages - loTotalPages} (PDFWorld vs LibreOffice)`)
  console.log(`Size difference: ${pwTotalSize - loTotalSize} bytes (${Math.round((pwTotalSize / Math.max(loTotalSize, 1)) * 100)}%)`)
  console.log()
  console.log("KNOWN FEATURE GAPS in ClientSpreadsheetEngine (pdf-lib):")
  console.log("  - Charts: NOT rendered")
  console.log("  - Formulas: NOT evaluated (shows formula string)")
  console.log("  - Conditional formatting: NOT applied")
  console.log("  - Hyperlinks: NOT rendered")
  console.log("  - Pivot tables: NOT rendered")
  console.log("  - CJK/Unicode fonts: Falls back to Helvetica")
  console.log("  - Rich text cells: Plain text only")
  console.log("  - Custom number formats: Partial (~15 common patterns)")
  console.log("  - Headers/footers: Sheet name only (not full Excel headers)")
  console.log("  - Page breaks: From settings only (not from Excel file)")
  console.log("  - Print areas: NOT wired to conversion")
}

main().catch(console.error)

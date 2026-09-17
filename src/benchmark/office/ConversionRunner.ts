// ============================================================
// Conversion Runner
// Converts Office files using the real LibreOffice production path
// ============================================================

import * as fs from 'fs'
import * as path from 'path'
import * as os from 'os'
import { execFile, spawn } from 'child_process'
import { promisify } from 'util'
import { randomUUID } from 'crypto'
import { validatePdfStructure } from './StructuralValidator'
import { comparePdfsVisually } from './VisualComparator'
import type {
  DiscoveredFile,
  OfficeConversionResult,
  OfficeBenchmarkConfig,
  DetailedResultStatus,
} from './OfficeBenchmarkTypes'

const execFileAsync = promisify(execFile)

/**
 * Run conversion for a single Office file through the real production path.
 *
 * Production path:
 *   Office file → LibreOffice Headless → PDF → Structural Validation → Result
 */
export async function convertOfficeFile(
  file: DiscoveredFile,
  config: OfficeBenchmarkConfig
): Promise<OfficeConversionResult> {
  const warnings: string[] = []
  const errors: string[] = []

  const result: OfficeConversionResult = {
    source: file,
    status: 'FAIL',
    detailedStatus: {
      conversionStatus: 'N/A',
      structuralStatus: 'N/A',
      pageCountStatus: 'N/A',
      visualStatus: 'N/A',
      finalStatus: 'N/A',
    },
    engine: 'libreoffice-headless',
    structural: {
      validPdf: false,
      pageCount: 0,
      pageDimensions: [],
      hasTextContent: false,
      hasImages: false,
      blankPages: [],
      pageDiagnostics: [],
      outputSize: 0,
      qualityScore: 0,
    },
    visual: null,
    performance: {
      inputSize: file.fileSize,
      outputSize: 0,
      conversionDurationMs: 0,
      libreOfficeDurationMs: 0,
      pageCount: 0,
    },
    warnings,
    errors,
  }

  const conversionId = randomUUID()
  const workDir = path.join(config.outputDir, 'temp', conversionId)

  try {
    // Create isolated working directory
    fs.mkdirSync(workDir, { recursive: true })

    // Read input file
    const inputBuffer = fs.readFileSync(file.filePath)

    // Write input to work dir
    const inputPath = path.join(workDir, file.fileName)
    fs.writeFileSync(inputPath, inputBuffer)

    // Build output path
    const outputBaseName = path.basename(file.fileName, path.extname(file.fileName))
    const expectedOutput = path.join(workDir, `${outputBaseName}.pdf`)

    // Run LibreOffice conversion
    const libreOfficePath = config.libreOfficePath || detectLibreOfficePath()
    const conversionStart = Date.now()

    const args = [
      '--headless',
      '--norestore',
      '--nofirststartwizard',
      '--convert-to', 'pdf',
      '--outdir', workDir,
      inputPath,
    ]

    const { stdout, stderr } = await execFileAsync(libreOfficePath, args, {
      timeout: config.conversionTimeout,
      env: {
        ...process.env,
        HOME: workDir,
        TMPDIR: workDir,
      },
    })

    const libreOfficeDurationMs = Date.now() - conversionStart

    // Find output PDF
    let outputPdfPath = expectedOutput
    if (!fs.existsSync(outputPdfPath)) {
      // Try alternative naming
      const altOutput = path.join(workDir, `${outputBaseName}.pdf`)
      if (fs.existsSync(altOutput)) {
        outputPdfPath = altOutput
      } else {
        // Search for any PDF in workDir
        const pdfFiles = fs.readdirSync(workDir).filter(f => f.endsWith('.pdf'))
        if (pdfFiles.length > 0) {
          outputPdfPath = path.join(workDir, pdfFiles[0])
        } else {
          result.status = 'CONVERSION_FAILED'
          result.detailedStatus.conversionStatus = 'FAIL'
          errors.push(`LibreOffice stdout: ${stdout}`)
          errors.push(`LibreOffice stderr: ${stderr}`)
          return result
        }
      }
    }

    // Read output PDF
    const outputPdfBuffer = fs.readFileSync(outputPdfPath)

    // Save output to converted directory
    const outputDir = path.join(config.outputDir, 'converted', file.format)
    fs.mkdirSync(outputDir, { recursive: true })
    const finalOutputPath = path.join(outputDir, `${outputBaseName}.pdf`)
    fs.copyFileSync(outputPdfPath, finalOutputPath)

    result.outputPdfBuffer = outputPdfBuffer
    result.outputPdfPath = finalOutputPath
    result.detailedStatus.conversionStatus = 'PASS'

    // Structural validation
    result.structural = validatePdfStructure(outputPdfBuffer)
    result.performance.outputSize = outputPdfBuffer.length
    result.performance.conversionDurationMs = libreOfficeDurationMs
    result.performance.libreOfficeDurationMs = libreOfficeDurationMs
    result.performance.pageCount = result.structural.pageCount

    // Set structural and page count statuses
    result.detailedStatus.structuralStatus = result.structural.validPdf ? 'PASS' : 'FAIL'
    // Page count status will be set after visual comparison if reference available

    // Check for blank pages
    if (result.structural.blankPages.length > 0) {
      result.status = 'QUALITY_FAILED'
      warnings.push(`Blank pages detected: ${result.structural.blankPages.join(', ')}`)
    }

    // Check quality score
    if (result.structural.qualityScore < 60) {
      result.status = 'QUALITY_FAILED'
      warnings.push(`Low quality score: ${result.structural.qualityScore}`)
    }

    // Visual comparison with reference PDF
    if (file.referencePdfPath && config.enableVisualComparison) {
      try {
        const diffDir = path.join(config.outputDir, 'diffs', file.format,
          path.basename(file.fileName, path.extname(file.fileName)))
        result.visual = await comparePdfsVisually(
          file.referencePdfPath,
          outputPdfBuffer,
          finalOutputPath,
          diffDir,
          config.thresholds.warning
        )

        // Set page count status from visual comparison
        result.detailedStatus.pageCountStatus = result.visual.pageCountMatch ? 'PASS' : 'FAIL'

        if (result.visual.failedPages.length > 0) {
          warnings.push(
            `Visual comparison failed on pages: ${result.visual.failedPages.join(', ')}`
          )
        }

        // Set visual status based on similarity
        if (result.visual.overallSimilarity >= config.thresholds.pass) {
          result.detailedStatus.visualStatus = 'PASS'
        } else if (result.visual.overallSimilarity >= config.thresholds.warning) {
          result.detailedStatus.visualStatus = 'PASS'
        } else {
          result.detailedStatus.visualStatus = 'FAIL'
        }
      } catch (visualError) {
        result.detailedStatus.visualStatus = 'SKIP'
        warnings.push(
          `Visual comparison error: ${visualError instanceof Error ? visualError.message : String(visualError)}`
        )
      }
    } else if (!file.referencePdfPath) {
      result.detailedStatus.pageCountStatus = 'N/A'
      result.detailedStatus.visualStatus = 'N/A'
      result.visual = {
        referenceAvailable: false,
        referencePageCount: 0,
        outputPageCount: result.structural.pageCount,
        pageCountMatch: false,
        missingPages: [],
        extraPages: [],
        pageScores: [],
        overallSimilarity: 0,
        failedPages: [],
      }
    }

    // Determine final status
    if (result.status !== 'QUALITY_FAILED') {
      if (result.visual?.referenceAvailable) {
        if (result.visual.overallSimilarity >= config.thresholds.pass) {
          result.status = 'PASS'
        } else if (result.visual.overallSimilarity >= config.thresholds.warning) {
          result.status = 'PASS'
        } else {
          result.status = 'QUALITY_FAILED'
          warnings.push(
            `Visual similarity ${(result.visual.overallSimilarity * 100).toFixed(1)}% below threshold`
          )
        }
      } else {
        result.status = result.structural.validPdf && result.structural.pageCount > 0
          ? 'PASS'
          : 'QUALITY_FAILED'
      }
    }

    // Compute finalStatus from individual statuses
    result.detailedStatus.finalStatus = result.status === 'PASS' ? 'PASS' : 'FAIL'

    return result
  } catch (error) {
    result.status = 'CONVERSION_FAILED'
    result.detailedStatus.conversionStatus = 'FAIL'
    result.detailedStatus.structuralStatus = 'N/A'
    result.detailedStatus.pageCountStatus = 'N/A'
    result.detailedStatus.visualStatus = 'N/A'
    result.detailedStatus.finalStatus = 'FAIL'
    errors.push(error instanceof Error ? error.message : String(error))
    return result
  } finally {
    // Cleanup temp directory
    try {
      fs.rmSync(workDir, { recursive: true, force: true })
    } catch {
      // Best effort cleanup
    }
  }
}

/**
 * Detect LibreOffice path for the current platform.
 */
function detectLibreOfficePath(): string {
  switch (process.platform) {
    case 'darwin':
      return '/Applications/LibreOffice.app/Contents/MacOS/soffice'
    case 'win32':
      return 'C:\\Program Files\\LibreOffice\\program\\soffice.exe'
    default:
      return '/usr/bin/libreoffice'
  }
}

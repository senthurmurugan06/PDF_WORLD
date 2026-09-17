#!/usr/bin/env node
// ============================================================
// Office Conversion Benchmark Runner
//
// Usage:
//   npm run benchmark:office
//   npm run benchmark:office -- --dataset /path/to/benchmark
//
// Environment variables:
//   BENCHMARK_DATASET_DIR - Path to benchmark dataset
// ============================================================

import * as fs from 'fs'
import * as path from 'path'
import { discoverOfficeFiles, getDiscoverySummary } from './FileDiscovery'
import { convertOfficeFile } from './ConversionRunner'
import { generateReport, saveJsonReport, saveHtmlReport } from './ReportGenerator'
import type {
  OfficeBenchmarkConfig,
  OfficeConversionResult,
  RegressionThresholds,
} from './OfficeBenchmarkTypes'
import { DEFAULT_REGRESSION_THRESHOLDS } from './OfficeBenchmarkTypes'

// ── CLI Argument Parsing ──────────────────────────────────────

interface CliArgs {
  dataset?: string
  output?: string
  visual?: boolean
  pass?: number
  warn?: number
  concurrency?: number
  timeout?: number
}

function parseArgs(): CliArgs {
  const args: CliArgs = {}
  const argv = process.argv.slice(2)

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]

    if (arg === '--dataset' && argv[i + 1]) {
      args.dataset = argv[++i]
    } else if (arg === '--output' && argv[i + 1]) {
      args.output = argv[++i]
    } else if (arg === '--visual') {
      args.visual = true
    } else if (arg === '--no-visual') {
      args.visual = false
    } else if (arg === '--pass' && argv[i + 1]) {
      args.pass = parseFloat(argv[++i])
    } else if (arg === '--warn' && argv[i + 1]) {
      args.warn = parseFloat(argv[++i])
    } else if (arg === '--concurrency' && argv[i + 1]) {
      args.concurrency = parseInt(argv[++i], 10)
    } else if (arg === '--timeout' && argv[i + 1]) {
      args.timeout = parseInt(argv[++i], 10)
    } else if (arg === '--help') {
      printUsage()
      process.exit(0)
    }
  }

  return args
}

function printUsage(): void {
  console.log(`
PDFWorld Office Conversion Benchmark

Usage:
  npm run benchmark:office [options]

Options:
  --dataset <path>     Path to benchmark dataset directory
  --output <path>      Output directory (default: benchmark-results/)
  --visual             Enable visual comparison (requires pdftoppm or ImageMagick)
  --no-visual          Disable visual comparison
  --pass <score>       PASS threshold (0-1, default: 0.98)
  --warn <score>       WARNING threshold (0-1, default: 0.95)
  --concurrency <n>    Max concurrent conversions (default: 1)
  --timeout <ms>       Conversion timeout in ms (default: 120000)
  --help               Show this help message

Environment variables:
  BENCHMARK_DATASET_DIR  Path to benchmark dataset directory

Examples:
  npm run benchmark:office -- --dataset ~/Documents/office-benchmark
  npm run benchmark:office -- --dataset ./test-files --visual
  BENCHMARK_DATASET_DIR=~/bench npm run benchmark:office
`)
}

// ── Main Entry Point ──────────────────────────────────────────

async function main(): Promise<void> {
  console.log('╔═══════════════════════════════════════════════════════════════╗')
  console.log('║       PDFWorld Office Conversion Benchmark                   ║')
  console.log('╚═══════════════════════════════════════════════════════════════╝')
  console.log()

  const cliArgs = parseArgs()

  // Resolve dataset directory
  const datasetDir = cliArgs.dataset
    || process.env.BENCHMARK_DATASET_DIR
    || path.join(process.cwd(), 'test-files')

  // Resolve output directory
  const outputDir = cliArgs.output
    || path.join(process.cwd(), 'benchmark-results')

  // Build config
  const thresholds: RegressionThresholds = {
    pass: cliArgs.pass ?? DEFAULT_REGRESSION_THRESHOLDS.pass,
    warning: cliArgs.warn ?? DEFAULT_REGRESSION_THRESHOLDS.warning,
    fail: DEFAULT_REGRESSION_THRESHOLDS.fail,
  }

  const config: OfficeBenchmarkConfig = {
    datasetDir: path.resolve(datasetDir),
    outputDir: path.resolve(outputDir),
    enableVisualComparison: cliArgs.visual ?? false,
    thresholds,
    maxConcurrency: cliArgs.concurrency ?? 1,
    conversionTimeout: cliArgs.timeout ?? 120000,
  }

  console.log(`[CONFIG] Dataset:   ${config.datasetDir}`)
  console.log(`[CONFIG] Output:    ${config.outputDir}`)
  console.log(`[CONFIG] Visual:    ${config.enableVisualComparison ? 'enabled' : 'disabled'}`)
  console.log(`[CONFIG] Pass:      ${(config.thresholds.pass * 100).toFixed(1)}%`)
  console.log(`[CONFIG] Warn:      ${(config.thresholds.warning * 100).toFixed(1)}%`)
  console.log()

  // Discover files
  console.log('[DISCOVER] Scanning for Office files...')
  const discoveredFiles = discoverOfficeFiles(config.datasetDir)
  const summary = getDiscoverySummary(discoveredFiles)

  console.log(`[DISCOVER] Found ${summary.total} Office files:`)
  console.log(`           DOCX: ${summary.docx} | PPTX: ${summary.pptx} | XLSX: ${summary.xlsx} | XLS: ${summary.xls}`)
  console.log(`           With reference PDF: ${summary.withReference}`)
  console.log(`           Without reference: ${summary.withoutReference}`)
  console.log()

  if (summary.total === 0) {
    console.log('[ERROR] No Office files found in dataset directory.')
    console.log(`        Dataset dir: ${config.datasetDir}`)
    process.exit(1)
  }

  // Create output directories
  fs.mkdirSync(config.outputDir, { recursive: true })
  fs.mkdirSync(path.join(config.outputDir, 'converted'), { recursive: true })
  fs.mkdirSync(path.join(config.outputDir, 'reports'), { recursive: true })
  fs.mkdirSync(path.join(config.outputDir, 'temp'), { recursive: true })
  if (config.enableVisualComparison) {
    fs.mkdirSync(path.join(config.outputDir, 'rendered'), { recursive: true })
    fs.mkdirSync(path.join(config.outputDir, 'diffs'), { recursive: true })
  }

  // Verify LibreOffice is available
  console.log('[LIBREOFFICE] Checking availability...')
  const loVersion = await getLibreOfficeVersion()
  console.log(`[LIBREOFFICE] Version: ${loVersion}`)
  console.log()

  // Run conversions
  const startTime = new Date()
  const results: OfficeConversionResult[] = []

  console.log(`[BENCHMARK] Processing ${summary.total} files...`)
  console.log('─'.repeat(70))

  for (let i = 0; i < discoveredFiles.length; i++) {
    const file = discoveredFiles[i]
    const progress = `[${i + 1}/${discoveredFiles.length}]`

    console.log(`${progress} ${file.relativePath} (${formatBytes(file.fileSize)})...`)

    const result = await convertOfficeFile(file, config)
    results.push(result)

    // Print result
    const statusIcon = result.status === 'PASS' ? '✓' : '✗'
    const similarityStr = result.visual?.referenceAvailable
      ? ` | Visual: ${(result.visual.overallSimilarity * 100).toFixed(1)}%`
      : result.visual?.referenceAvailable === false
        ? ' | Reference: N/A'
        : ''

    console.log(
      `       ${statusIcon} ${result.status} | ` +
      `Pages: ${result.structural.pageCount} | ` +
      `Quality: ${result.structural.qualityScore}${similarityStr} | ` +
      `Time: ${formatMs(result.performance.conversionDurationMs)}`
    )

    if (result.warnings.length > 0) {
      for (const warning of result.warnings) {
        console.log(`         ⚠ ${warning}`)
      }
    }
    if (result.errors.length > 0) {
      for (const error of result.errors) {
        console.log(`         ✗ ${error}`)
      }
    }
  }

  console.log('─'.repeat(70))
  console.log()

  // Generate report
  const endTime = new Date()
  const libreOfficeVersion = await getLibreOfficeVersion()

  const report = generateReport(results, config, libreOfficeVersion, startTime, endTime)

  // Save reports
  const jsonPath = saveJsonReport(report, path.join(config.outputDir, 'reports'))
  const htmlPath = saveHtmlReport(report, path.join(config.outputDir, 'reports'))

  console.log(`[REPORT] JSON: ${jsonPath}`)
  console.log(`[REPORT] HTML: ${htmlPath}`)
  console.log()

  // Print summary
  printSummary(report)

  // Determine exit code
  const hasFailures = report.summary.failedConversions > 0 || report.summary.qualityFailures > 0
  process.exit(hasFailures ? 1 : 0)
}

// ── Helpers ───────────────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

async function getLibreOfficeVersion(): Promise<string> {
  const { execFile } = await import('child_process')
  const { promisify } = await import('util')
  const execFileAsync = promisify(execFile)

  const paths = [
    '/Applications/LibreOffice.app/Contents/MacOS/soffice',
    '/usr/bin/libreoffice',
    'soffice',
  ]

  for (const binPath of paths) {
    try {
      const { stdout } = await execFileAsync(binPath, ['--version'], { timeout: 5000 })
      return stdout.trim()
    } catch {
      continue
    }
  }

  return 'unknown'
}

function printSummary(report: import('./OfficeBenchmarkTypes').OfficeBenchmarkReport): void {
  const { summary, formatBreakdown } = report

  console.log('╔═══════════════════════════════════════════════════════════════╗')
  console.log('║                    BENCHMARK SUMMARY                         ║')
  console.log('╚═══════════════════════════════════════════════════════════════╝')
  console.log()
  console.log(`  Total Documents:        ${summary.totalDocuments}`)
  console.log(`  DOCX: ${summary.docxCount} | PPTX: ${summary.pptxCount} | XLSX: ${summary.xlsxCount} | XLS: ${summary.xlsCount}`)
  console.log()
  console.log(`  Successful Conversions: ${summary.successfulConversions}`)
  console.log(`  Failed Conversions:     ${summary.failedConversions}`)
  console.log(`  Quality Failures:       ${summary.qualityFailures}`)
  console.log(`  Blank Page Failures:    ${summary.blankPageFailures}`)
  console.log()
  console.log(`  Reference PDFs Found:   ${summary.referencePdfsFound}`)

  if (summary.averageVisualSimilarity !== null) {
    console.log(`  Avg Visual Similarity:  ${(summary.averageVisualSimilarity * 100).toFixed(1)}%`)
    console.log(`  Min Visual Similarity:  ${summary.minVisualSimilarity !== null ? (summary.minVisualSimilarity * 100).toFixed(1) + '%' : 'N/A'}`)
    console.log(`  Max Visual Similarity:  ${summary.maxVisualSimilarity !== null ? (summary.maxVisualSimilarity * 100).toFixed(1) + '%' : 'N/A'}`)
  } else {
    console.log(`  Visual Similarity:      N/A (no reference PDFs found)`)
  }

  console.log()
  console.log(`  Avg Conversion Time:    ${formatMs(summary.averageConversionTimeMs)}`)
  console.log(`  Slowest Conversion:     ${formatMs(summary.slowestConversionMs)}`)
  console.log(`  Engine:                 ${summary.engine}`)
  console.log()

  console.log('  ── Format Breakdown ──')
  console.log(`  DOCX: ${formatBreakdown.docx.files} files | ${formatBreakdown.docx.passed} passed | ${formatBreakdown.docx.failed} failed | Avg: ${formatBreakdown.docx.averageSimilarity !== null ? (formatBreakdown.docx.averageSimilarity * 100).toFixed(1) + '%' : 'N/A'}`)
  console.log(`  PPTX: ${formatBreakdown.pptx.files} files | ${formatBreakdown.pptx.passed} passed | ${formatBreakdown.pptx.failed} failed | Avg: ${formatBreakdown.pptx.averageSimilarity !== null ? (formatBreakdown.pptx.averageSimilarity * 100).toFixed(1) + '%' : 'N/A'}`)
  console.log(`  XLSX: ${formatBreakdown.xlsx.files} files | ${formatBreakdown.xlsx.passed} passed | ${formatBreakdown.xlsx.failed} failed | Avg: ${formatBreakdown.xlsx.averageSimilarity !== null ? (formatBreakdown.xlsx.averageSimilarity * 100).toFixed(1) + '%' : 'N/A'}`)
  console.log(`  XLS:  ${formatBreakdown.xls.files} files | ${formatBreakdown.xls.passed} passed | ${formatBreakdown.xls.failed} failed | Avg: ${formatBreakdown.xls.averageSimilarity !== null ? (formatBreakdown.xls.averageSimilarity * 100).toFixed(1) + '%' : 'N/A'}`)
  console.log()

  if (summary.failedConversions > 0 || summary.qualityFailures > 0) {
    console.log('  ⚠ Files requiring investigation:')
    for (const result of report.results) {
      if (result.status !== 'PASS') {
        console.log(`    - ${result.source.relativePath}: ${result.status}`)
        for (const err of result.errors) {
          console.log(`      ${err}`)
        }
      }
    }
    console.log()
  }

  console.log('═══════════════════════════════════════════════════════════════')
  const exitCode = summary.failedConversions > 0 || summary.qualityFailures > 0 ? 1 : 0
  console.log(`  Exit code: ${exitCode} (${exitCode === 0 ? 'ALL PASSED' : 'FAILURES DETECTED'})`)
  console.log('═══════════════════════════════════════════════════════════════')
}

// ── Run ───────────────────────────────────────────────────────

main().catch((error) => {
  console.error('[FATAL]', error)
  process.exit(1)
})

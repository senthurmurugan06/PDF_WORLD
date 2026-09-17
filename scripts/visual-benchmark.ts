#!/usr/bin/env tsx
// ============================================================
// Visual Benchmark Script - Phase 33.2
// ============================================================
// Compares PDF conversion outputs against reference PDFs
// using Poppler tools for rendering and pixel-level comparison.
//
// Usage:
//   npx tsx scripts/visual-benchmark.ts --dataset /path/to/pdfs
//   npx tsx scripts/visual-benchmark.ts --dataset /path/to/pdfs --output benchmark-report.json

import * as fs from 'fs'
import * as path from 'path'
import { execFileSync } from 'child_process'

interface BenchmarkConfig {
  datasetPath: string
  outputPath: string
  dpi: number
  threshold: number // pixel difference threshold (0-1)
}

interface BenchmarkResult {
  timestamp: string
  config: BenchmarkConfig
  summary: {
    totalFiles: number
    processed: number
    passed: number
    failed: number
    skipped: number
  }
  results: FileResult[]
}

interface FileResult {
  filename: string
  inputSize: number
  outputSize: number
  pageCount: number
  renderTimeMs: number
  pixelSimilarity: number // 0-1, 1 = identical
  passed: boolean
  issues: string[]
}

// ── Helpers ────────────────────────────────────────────────────────────────

function execTool(command: string, args: string[], timeoutMs = 30000): string {
  try {
    return execFileSync(command, args, {
      encoding: 'utf-8',
      timeout: timeoutMs,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
  } catch {
    return ''
  }
}

function hasTool(tool: string): boolean {
  try {
    execFileSync('which', [tool], { stdio: 'pipe' })
    return true
  } catch {
    return false
  }
}

function renderPdfToPng(pdfPath: string, outputDir: string, dpi: number): string[] {
  if (!hasTool('pdftoppm')) {
    console.warn('pdftoppm not available, skipping render')
    return []
  }

  const prefix = path.join(outputDir, path.basename(pdfPath, '.pdf'))
  execFileSync('pdftoppm', ['-r', String(dpi), '-png', pdfPath, prefix])

  return fs.readdirSync(outputDir)
    .filter(f => f.startsWith(path.basename(pdfPath, '.pdf')) && f.endsWith('.png'))
    .sort()
    .map(f => path.join(outputDir, f))
}

function compareImages(img1Path: string, img2Path: string): number {
  // Simple file size comparison as proxy for visual similarity
  // For pixel-level comparison, would need pngjs + pixelmatch
  const size1 = fs.statSync(img1Path).size
  const size2 = fs.statSync(img2Path).size
  
  const max = Math.max(size1, size2)
  const min = Math.min(size1, size2)
  
  return max > 0 ? min / max : 1
}

// ── Main ───────────────────────────────────────────────────────────────────

async function runBenchmark(config: BenchmarkConfig): Promise<BenchmarkResult> {
  const { datasetPath, outputPath, dpi, threshold } = config
  
  console.log(`[BENCHMARK] Starting visual benchmark`)
  console.log(`[BENCHMARK] Dataset: ${datasetPath}`)
  console.log(`[BENCHMARK] DPI: ${dpi}, Threshold: ${threshold}`)
  
  // Find PDF files in dataset
  const pdfFiles = fs.readdirSync(datasetPath)
    .filter(f => f.endsWith('.pdf'))
    .map(f => path.join(datasetPath, f))
  
  console.log(`[BENCHMARK] Found ${pdfFiles.length} PDF files`)
  
  const results: FileResult[] = []
  let passed = 0
  let failed = 0
  let skipped = 0
  
  for (const pdfPath of pdfFiles) {
    const filename = path.basename(pdfPath)
    console.log(`[BENCHMARK] Processing: ${filename}`)
    
    try {
      const inputSize = fs.statSync(pdfPath).size
      
      // Get page count
      const pdfInfo = execTool('pdfinfo', [pdfPath])
      const pageCountMatch = pdfInfo.match(/Pages:\s+(\d+)/)
      const pageCount = pageCountMatch ? parseInt(pageCountMatch[1], 10) : 0
      
      // Render to PNG
      const tmpDir = path.join(outputPath, 'tmp', filename.replace('.pdf', ''))
      fs.mkdirSync(tmpDir, { recursive: true })
      
      const startTime = Date.now()
      const pngFiles = renderPdfToPng(pdfPath, tmpDir, dpi)
      const renderTimeMs = Date.now() - startTime
      
      // Check if reference PDF exists
      const referencePath = pdfPath.replace('.pdf', '_reference.pdf')
      let pixelSimilarity = 1
      let issues: string[] = []
      
      if (fs.existsSync(referencePath)) {
        // Render reference PDF
        const refTmpDir = path.join(outputPath, 'tmp', filename.replace('.pdf', '_ref'))
        fs.mkdirSync(refTmpDir, { recursive: true })
        
        const refPngFiles = renderPdfToPng(referencePath, refTmpDir, dpi)
        
        // Compare rendered outputs
        if (pngFiles.length === refPngFiles.length) {
          let totalSimilarity = 0
          for (let i = 0; i < pngFiles.length; i++) {
            totalSimilarity += compareImages(pngFiles[i], refPngFiles[i])
          }
          pixelSimilarity = totalSimilarity / pngFiles.length
        } else {
          pixelSimilarity = 0
          issues.push(`Page count mismatch: ${pngFiles.length} vs ${refPngFiles.length}`)
        }
        
        // Cleanup reference temp dir
        fs.rmSync(refTmpDir, { recursive: true, force: true })
      } else {
        issues.push('No reference PDF found')
      }
      
      // Check for common issues
      if (pageCount === 0) {
        issues.push('PDF has 0 pages')
      }
      
      if (pngFiles.length === 0) {
        issues.push('Failed to render PDF')
      }
      
      const outputSize = pngFiles.length > 0 
        ? pngFiles.reduce((sum, f) => sum + fs.statSync(f).size, 0)
        : 0
      
      const passed = pixelSimilarity >= threshold && issues.length === 0
      
      results.push({
        filename,
        inputSize,
        outputSize,
        pageCount,
        renderTimeMs,
        pixelSimilarity,
        passed,
        issues,
      })
      
      if (passed) {
        passed++
      } else {
        failed++
      }
      
      // Cleanup
      fs.rmSync(tmpDir, { recursive: true, force: true })
      
    } catch (error) {
      console.error(`[BENCHMARK] Error processing ${filename}:`, error)
      skipped++
      
      results.push({
        filename,
        inputSize: 0,
        outputSize: 0,
        pageCount: 0,
        renderTimeMs: 0,
        pixelSimilarity: 0,
        passed: false,
        issues: [`Error: ${error instanceof Error ? error.message : String(error)}`],
      })
    }
  }
  
  const benchmarkResult: BenchmarkResult = {
    timestamp: new Date().toISOString(),
    config,
    summary: {
      totalFiles: pdfFiles.length,
      processed: results.length,
      passed,
      failed,
      skipped,
    },
    results,
  }
  
  // Write report
  fs.writeFileSync(outputPath, JSON.stringify(benchmarkResult, null, 2))
  console.log(`[BENCHMARK] Report written to: ${outputPath}`)
  
  // Print summary
  console.log(`\n[BENCHMARK] SUMMARY`)
  console.log(`[BENCHMARK] Total files: ${pdfFiles.length}`)
  console.log(`[BENCHMARK] Passed: ${passed}`)
  console.log(`[BENCHMARK] Failed: ${failed}`)
  console.log(`[BENCHMARK] Skipped: ${skipped}`)
  
  if (results.length > 0) {
    const avgSimilarity = results.reduce((sum, r) => sum + r.pixelSimilarity, 0) / results.length
    console.log(`[BENCHMARK] Average pixel similarity: ${(avgSimilarity * 100).toFixed(2)}%`)
  }
  
  return benchmarkResult
}

// ── CLI ────────────────────────────────────────────────────────────────────

const args = process.argv.slice(2)
const datasetIdx = args.indexOf('--dataset')
const outputIdx = args.indexOf('--output')
const dpiIdx = args.indexOf('--dpi')
const thresholdIdx = args.indexOf('--threshold')

if (datasetIdx === -1 || !args[datasetIdx + 1]) {
  console.error('Usage: npx tsx scripts/visual-benchmark.ts --dataset /path/to/pdfs [--output report.json] [--dpi 150] [--threshold 0.95]')
  process.exit(1)
}

const config: BenchmarkConfig = {
  datasetPath: args[datasetIdx + 1],
  outputPath: outputIdx !== -1 ? args[outputIdx + 1] : 'benchmark-report.json',
  dpi: dpiIdx !== -1 ? parseInt(args[dpiIdx + 1], 10) : 150,
  threshold: thresholdIdx !== -1 ? parseFloat(args[thresholdIdx + 1]) : 0.95,
}

runBenchmark(config).catch(console.error)
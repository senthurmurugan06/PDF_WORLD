// ============================================================
// File Discovery
// Discovers Office files and associated reference PDFs
// ============================================================

import * as fs from 'fs'
import * as path from 'path'
import type { DiscoveredFile, OfficeFormat } from './OfficeBenchmarkTypes'

const OFFICE_EXTENSIONS: Record<string, OfficeFormat> = {
  '.docx': 'docx',
  '.pptx': 'pptx',
  '.xlsx': 'xlsx',
  '.xls': 'xls',
}

/**
 * Discover all Office files in a directory tree.
 * Automatically finds reference PDFs with matching names.
 */
export function discoverOfficeFiles(datasetDir: string): DiscoveredFile[] {
  if (!fs.existsSync(datasetDir)) {
    throw new Error(`Dataset directory not found: ${datasetDir}`)
  }

  const files: DiscoveredFile[] = []
  walkDirectory(datasetDir, datasetDir, files)

  // Sort by relative path for consistent ordering
  files.sort((a, b) => a.relativePath.localeCompare(b.relativePath))

  return files
}

/**
 * Recursively walk a directory to find Office files.
 */
function walkDirectory(
  currentDir: string,
  rootDir: string,
  results: DiscoveredFile[]
): void {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true })

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name)

    if (entry.isDirectory()) {
      // Skip output directories and hidden directories
      if (
        entry.name === 'benchmark-results' ||
        entry.name === 'output' ||
        entry.name.startsWith('.')
      ) {
        continue
      }
      walkDirectory(fullPath, rootDir, results)
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase()
      const format = OFFICE_EXTENSIONS[ext]

      if (format) {
        const stat = fs.statSync(fullPath)
        const relativePath = path.relative(rootDir, fullPath)

        // Check for reference PDF
        const referencePdfPath = findReferencePdf(fullPath)

        results.push({
          filePath: fullPath,
          relativePath,
          fileName: entry.name,
          format,
          fileSize: stat.size,
          referencePdfPath,
        })
      }
    }
  }
}

/**
 * Find a reference PDF for a given Office file.
 *
 * Looks for:
 * 1. Same name with .pdf extension in the same directory
 * 2. Same name in a "references" subdirectory
 * 3. Same name in a "reference" subdirectory
 */
function findReferencePdf(officeFilePath: string): string | undefined {
  const dir = path.dirname(officeFilePath)
  const baseName = path.basename(officeFilePath, path.extname(officeFilePath))

  // 1. Same directory: document.pdf for document.docx
  const sameDirPdf = path.join(dir, `${baseName}.pdf`)
  if (fs.existsSync(sameDirPdf)) {
    return sameDirPdf
  }

  // 2. references/ subdirectory
  const referencesPdf = path.join(dir, 'references', `${baseName}.pdf`)
  if (fs.existsSync(referencesPdf)) {
    return referencesPdf
  }

  // 3. reference/ subdirectory
  const referencePdf = path.join(dir, 'reference', `${baseName}.pdf`)
  if (fs.existsSync(referencePdf)) {
    return referencePdf
  }

  return undefined
}

/**
 * Get discovery summary.
 */
export function getDiscoverySummary(files: DiscoveredFile[]): {
  total: number
  docx: number
  pptx: number
  xlsx: number
  xls: number
  withReference: number
  withoutReference: number
} {
  let docx = 0
  let pptx = 0
  let xlsx = 0
  let xls = 0
  let withReference = 0
  let withoutReference = 0

  for (const file of files) {
    switch (file.format) {
      case 'docx': docx++; break
      case 'pptx': pptx++; break
      case 'xlsx': xlsx++; break
      case 'xls': xls++; break
    }
    if (file.referencePdfPath) {
      withReference++
    } else {
      withoutReference++
    }
  }

  return {
    total: files.length,
    docx,
    pptx,
    xlsx,
    xls,
    withReference,
    withoutReference,
  }
}

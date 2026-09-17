// ============================================================
// Report Generator
// Generates benchmark-summary.json and benchmark-report.html
// ============================================================

import * as fs from 'fs'
import * as path from 'path'
import type {
  OfficeBenchmarkReport,
  OfficeConversionResult,
  ReportMetadata,
  ReportSummary,
  FormatBreakdown,
  FormatStats,
  OfficeBenchmarkConfig,
} from './OfficeBenchmarkTypes'

/**
 * Generate the full benchmark report.
 */
export function generateReport(
  results: OfficeConversionResult[],
  config: OfficeBenchmarkConfig,
  libreOfficeVersion: string,
  startTime: Date,
  endTime: Date
): OfficeBenchmarkReport {
  const metadata: ReportMetadata = {
    runId: `benchmark-${Date.now()}`,
    startTime,
    endTime,
    durationMs: endTime.getTime() - startTime.getTime(),
    datasetDir: config.datasetDir,
    libreOfficeVersion,
    config,
  }

  const summary = generateSummary(results)
  const formatBreakdown = generateFormatBreakdown(results)

  return {
    metadata,
    summary,
    formatBreakdown,
    results,
  }
}

/**
 * Generate summary statistics.
 */
function generateSummary(results: OfficeConversionResult[]): ReportSummary {
  let docxCount = 0
  let pptxCount = 0
  let xlsxCount = 0
  let xlsCount = 0
  let successfulConversions = 0
  let failedConversions = 0
  let qualityFailures = 0
  let blankPageFailures = 0
  let referencePdfsFound = 0
  let totalVisualSimilarity = 0
  let visualSimilarityCount = 0
  let minVisualSimilarity = Infinity
  let maxVisualSimilarity = -Infinity
  let totalConversionTime = 0
  let slowestConversion = 0

  for (const result of results) {
    // Format counts
    switch (result.source.format) {
      case 'docx': docxCount++; break
      case 'pptx': pptxCount++; break
      case 'xlsx': xlsxCount++; break
      case 'xls': xlsCount++; break
    }

    // Status counts
    switch (result.status) {
      case 'PASS':
        successfulConversions++
        break
      case 'CONVERSION_FAILED':
        failedConversions++
        break
      case 'QUALITY_FAILED':
        qualityFailures++
        break
    }

    // Blank page failures
    if (result.structural.blankPages.length > 0) {
      blankPageFailures++
    }

    // Reference PDFs
    if (result.visual?.referenceAvailable) {
      referencePdfsFound++
    }

    // Visual similarity
    if (result.visual?.referenceAvailable && result.visual.overallSimilarity > 0) {
      totalVisualSimilarity += result.visual.overallSimilarity
      visualSimilarityCount++
      minVisualSimilarity = Math.min(minVisualSimilarity, result.visual.overallSimilarity)
      maxVisualSimilarity = Math.max(maxVisualSimilarity, result.visual.overallSimilarity)
    }

    // Performance
    totalConversionTime += result.performance.conversionDurationMs
    slowestConversion = Math.max(slowestConversion, result.performance.conversionDurationMs)
  }

  return {
    totalDocuments: results.length,
    docxCount,
    pptxCount,
    xlsxCount,
    xlsCount,
    successfulConversions,
    failedConversions,
    qualityFailures,
    blankPageFailures,
    referencePdfsFound,
    averageVisualSimilarity: visualSimilarityCount > 0
      ? totalVisualSimilarity / visualSimilarityCount
      : null,
    minVisualSimilarity: minVisualSimilarity === Infinity ? null : minVisualSimilarity,
    maxVisualSimilarity: maxVisualSimilarity === -Infinity ? null : maxVisualSimilarity,
    averageConversionTimeMs: results.length > 0
      ? totalConversionTime / results.length
      : 0,
    slowestConversionMs: slowestConversion,
    engine: 'libreoffice-headless',
  }
}

/**
 * Generate format breakdown.
 */
function generateFormatBreakdown(results: OfficeConversionResult[]): FormatBreakdown {
  const docxResults = results.filter(r => r.source.format === 'docx')
  const pptxResults = results.filter(r => r.source.format === 'pptx')
  const xlsxResults = results.filter(r => r.source.format === 'xlsx')
  const xlsResults = results.filter(r => r.source.format === 'xls')

  return {
    docx: calculateFormatStats(docxResults),
    pptx: calculateFormatStats(pptxResults),
    xlsx: calculateFormatStats(xlsxResults),
    xls: calculateFormatStats(xlsResults),
  }
}

/**
 * Calculate stats for a format group.
 */
function calculateFormatStats(results: OfficeConversionResult[]): FormatStats {
  if (results.length === 0) {
    return {
      files: 0,
      passed: 0,
      failed: 0,
      averageSimilarity: null,
      averageConversionTimeMs: 0,
    }
  }

  const passed = results.filter(r => r.status === 'PASS').length
  const failed = results.length - passed

  const similarities = results
    .filter(r => r.visual?.referenceAvailable && r.visual.overallSimilarity > 0)
    .map(r => r.visual!.overallSimilarity)

  const averageSimilarity = similarities.length > 0
    ? similarities.reduce((a, b) => a + b, 0) / similarities.length
    : null

  const averageConversionTimeMs = results.reduce(
    (sum, r) => sum + r.performance.conversionDurationMs,
    0
  ) / results.length

  return {
    files: results.length,
    passed,
    failed,
    averageSimilarity,
    averageConversionTimeMs,
  }
}

/**
 * Save report as JSON.
 */
export function saveJsonReport(
  report: OfficeBenchmarkReport,
  outputDir: string
): string {
  fs.mkdirSync(outputDir, { recursive: true })

  const jsonPath = path.join(outputDir, 'benchmark-summary.json')
  const jsonContent = JSON.stringify(report, null, 2)
  fs.writeFileSync(jsonPath, jsonContent, 'utf-8')

  return jsonPath
}

/**
 * Save report as HTML.
 */
export function saveHtmlReport(
  report: OfficeBenchmarkReport,
  outputDir: string
): string {
  fs.mkdirSync(outputDir, { recursive: true })

  const htmlPath = path.join(outputDir, 'benchmark-report.html')
  const htmlContent = generateHtmlReport(report)
  fs.writeFileSync(htmlPath, htmlContent, 'utf-8')

  return htmlPath
}

/**
 * Generate HTML report content.
 */
function generateHtmlReport(report: OfficeBenchmarkReport): string {
  const { metadata, summary, formatBreakdown, results } = report

  const formatPercent = (n: number | null) =>
    n !== null ? `${(n * 100).toFixed(1)}%` : 'N/A'

  const formatMs = (ms: number) => {
    if (ms < 1000) return `${ms}ms`
    return `${(ms / 1000).toFixed(1)}s`
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>PDFWorld Office Conversion Benchmark Report</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #1e293b; line-height: 1.6; }
    .container { max-width: 1200px; margin: 0 auto; padding: 2rem; }
    h1 { font-size: 1.75rem; color: #1e3a8a; margin-bottom: 0.5rem; }
    h2 { font-size: 1.25rem; color: #334155; margin: 1.5rem 0 0.75rem; border-bottom: 2px solid #e2e8f0; padding-bottom: 0.5rem; }
    h3 { font-size: 1rem; color: #475569; margin: 1rem 0 0.5rem; }
    .meta { color: #64748b; font-size: 0.875rem; margin-bottom: 1.5rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 1.5rem; }
    .card { background: white; border-radius: 8px; padding: 1rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .card-label { font-size: 0.75rem; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; }
    .card-value { font-size: 1.5rem; font-weight: 600; color: #1e293b; }
    .card-value.success { color: #16a34a; }
    .card-value.warning { color: #d97706; }
    .card-value.error { color: #dc2626; }
    table { width: 100%; border-collapse: collapse; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 1.5rem; }
    th { background: #1e3a8a; color: white; text-align: left; padding: 0.75rem 1rem; font-weight: 500; font-size: 0.875rem; }
    td { padding: 0.75rem 1rem; border-bottom: 1px solid #e2e8f0; font-size: 0.875rem; }
    tr:last-child td { border-bottom: none; }
    tr:hover { background: #f8fafc; }
    .status-pass { color: #16a34a; font-weight: 600; }
    .status-fail { color: #dc2626; font-weight: 600; }
    .status-warn { color: #d97706; font-weight: 600; }
    .similarity-bar { display: inline-block; height: 6px; border-radius: 3px; background: #e2e8f0; width: 100px; vertical-align: middle; margin-right: 0.5rem; }
    .similarity-fill { height: 100%; border-radius: 3px; }
    .similarity-fill.high { background: #16a34a; }
    .similarity-fill.medium { background: #d97706; }
    .similarity-fill.low { background: #dc2626; }
    .format-section { margin-bottom: 2rem; }
    .page-scores { font-size: 0.8rem; color: #64748b; }
    footer { margin-top: 2rem; text-align: center; color: #94a3b8; font-size: 0.75rem; }
  </style>
</head>
<body>
  <div class="container">
    <h1>PDFWorld Office Conversion Benchmark</h1>
    <p class="meta">
      Run ID: ${metadata.runId} |
      ${metadata.startTime.toISOString()} |
      Duration: ${formatMs(metadata.durationMs)} |
      LibreOffice: ${metadata.libreOfficeVersion}
    </p>

    <div class="grid">
      <div class="card">
        <div class="card-label">Total Documents</div>
        <div class="card-value">${summary.totalDocuments}</div>
      </div>
      <div class="card">
        <div class="card-label">Successful</div>
        <div class="card-value success">${summary.successfulConversions}</div>
      </div>
      <div class="card">
        <div class="card-label">Failed</div>
        <div class="card-value ${summary.failedConversions > 0 ? 'error' : ''}">${summary.failedConversions}</div>
      </div>
      <div class="card">
        <div class="card-label">Quality Failures</div>
        <div class="card-value ${summary.qualityFailures > 0 ? 'warning' : ''}">${summary.qualityFailures}</div>
      </div>
      <div class="card">
        <div class="card-label">Reference PDFs Found</div>
        <div class="card-value">${summary.referencePdfsFound}</div>
      </div>
      <div class="card">
        <div class="card-label">Visual Coverage</div>
        <div class="card-value">${summary.totalDocuments > 0 ? ((summary.referencePdfsFound / summary.totalDocuments) * 100).toFixed(0) : 0}%</div>
      </div>
      <div class="card">
        <div class="card-label">Avg Similarity</div>
        <div class="card-value">${formatPercent(summary.averageVisualSimilarity)}</div>
      </div>
      <div class="card">
        <div class="card-label">Min Similarity</div>
        <div class="card-value ${summary.minVisualSimilarity !== null && summary.minVisualSimilarity < 0.95 ? 'error' : ''}">${summary.minVisualSimilarity !== null ? formatPercent(summary.minVisualSimilarity) : 'N/A'}</div>
      </div>
      <div class="card">
        <div class="card-label">Max Similarity</div>
        <div class="card-value">${summary.maxVisualSimilarity !== null ? formatPercent(summary.maxVisualSimilarity) : 'N/A'}</div>
      </div>
      <div class="card">
        <div class="card-label">Avg Conversion Time</div>
        <div class="card-value">${formatMs(summary.averageConversionTimeMs)}</div>
      </div>
    </div>

    <h2>Format Breakdown</h2>
    <table>
      <thead>
        <tr>
          <th>Format</th>
          <th>Files</th>
          <th>Passed</th>
          <th>Failed</th>
          <th>Avg Similarity</th>
          <th>Avg Time</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>DOCX</strong></td>
          <td>${formatBreakdown.docx.files}</td>
          <td class="status-pass">${formatBreakdown.docx.passed}</td>
          <td class="${formatBreakdown.docx.failed > 0 ? 'status-fail' : ''}">${formatBreakdown.docx.failed}</td>
          <td>${formatPercent(formatBreakdown.docx.averageSimilarity)}</td>
          <td>${formatMs(formatBreakdown.docx.averageConversionTimeMs)}</td>
        </tr>
        <tr>
          <td><strong>PPTX</strong></td>
          <td>${formatBreakdown.pptx.files}</td>
          <td class="status-pass">${formatBreakdown.pptx.passed}</td>
          <td class="${formatBreakdown.pptx.failed > 0 ? 'status-fail' : ''}">${formatBreakdown.pptx.failed}</td>
          <td>${formatPercent(formatBreakdown.pptx.averageSimilarity)}</td>
          <td>${formatMs(formatBreakdown.pptx.averageConversionTimeMs)}</td>
        </tr>
        <tr>
          <td><strong>XLSX</strong></td>
          <td>${formatBreakdown.xlsx.files}</td>
          <td class="status-pass">${formatBreakdown.xlsx.passed}</td>
          <td class="${formatBreakdown.xlsx.failed > 0 ? 'status-fail' : ''}">${formatBreakdown.xlsx.failed}</td>
          <td>${formatPercent(formatBreakdown.xlsx.averageSimilarity)}</td>
          <td>${formatMs(formatBreakdown.xlsx.averageConversionTimeMs)}</td>
        </tr>
        <tr>
          <td><strong>XLS</strong> (legacy)</td>
          <td>${formatBreakdown.xls.files}</td>
          <td class="status-pass">${formatBreakdown.xls.passed}</td>
          <td class="${formatBreakdown.xls.failed > 0 ? 'status-fail' : ''}">${formatBreakdown.xls.failed}</td>
          <td>${formatPercent(formatBreakdown.xls.averageSimilarity)}</td>
          <td>${formatMs(formatBreakdown.xls.averageConversionTimeMs)}</td>
        </tr>
      </tbody>
    </table>

    <h2>Detailed Results</h2>
    <table>
      <thead>
        <tr>
          <th>Document</th>
          <th>Format</th>
          <th>Conversion</th>
          <th>Structural</th>
          <th>Page Count</th>
          <th>Visual</th>
          <th>Final</th>
          <th>Pages</th>
          <th>Blank</th>
          <th>Quality</th>
          <th>Visual Similarity</th>
          <th>Duration</th>
        </tr>
      </thead>
      <tbody>
${results.map(r => `        <tr>
          <td>${escapeHtml(r.source.fileName)}</td>
          <td>${r.source.format.toUpperCase()}</td>
          <td class="status-${r.detailedStatus.conversionStatus === 'PASS' ? 'pass' : r.detailedStatus.conversionStatus === 'FAIL' ? 'fail' : ''}">${r.detailedStatus.conversionStatus}</td>
          <td class="status-${r.detailedStatus.structuralStatus === 'PASS' ? 'pass' : r.detailedStatus.structuralStatus === 'FAIL' ? 'fail' : ''}">${r.detailedStatus.structuralStatus}</td>
          <td class="status-${r.detailedStatus.pageCountStatus === 'PASS' ? 'pass' : r.detailedStatus.pageCountStatus === 'FAIL' ? 'fail' : ''}">${r.detailedStatus.pageCountStatus}${r.visual?.missingPages && r.visual.missingPages.length > 0 ? ` <span class="status-fail">(${r.visual.missingPages.length} missing)</span>` : ''}${r.visual?.extraPages && r.visual.extraPages.length > 0 ? ` <span class="status-warn">(${r.visual.extraPages.length} extra)</span>` : ''}</td>
          <td class="status-${r.detailedStatus.visualStatus === 'PASS' ? 'pass' : r.detailedStatus.visualStatus === 'FAIL' ? 'fail' : ''}">${r.detailedStatus.visualStatus}</td>
          <td class="status-${r.detailedStatus.finalStatus === 'PASS' ? 'pass' : 'fail'}">${r.detailedStatus.finalStatus}</td>
          <td>${r.structural.pageCount}</td>
          <td>${r.structural.blankPages.length > 0 ? `<span class="status-warn">${r.structural.blankPages.length}</span>` : '0'}</td>
          <td>${r.structural.qualityScore}</td>
          <td>${r.visual?.referenceAvailable
            ? `<span class="similarity-bar"><span class="similarity-fill ${r.visual.overallSimilarity >= 0.98 ? 'high' : r.visual.overallSimilarity >= 0.95 ? 'medium' : 'low'}" style="width:${r.visual.overallSimilarity * 100}%"></span></span>${formatPercent(r.visual.overallSimilarity)}${r.visual.failedPages.length > 0 ? `<br><span class="page-scores">Failed pages: ${r.visual.failedPages.join(', ')}</span>` : ''}`
            : 'REFERENCE_NOT_AVAILABLE'
          }</td>
          <td>${formatMs(r.performance.conversionDurationMs)}</td>
        </tr>`).join('\n')}
      </tbody>
    </table>

    <h2>Low-Scoring Pages</h2>
${generateLowScoringPagesSection(results)}

    <footer>
      Generated by PDFWorld Office Conversion Benchmark | ${new Date().toISOString()}
    </footer>
  </div>
</body>
</html>`
}

/**
 * Generate the low-scoring pages section for the HTML report.
 */
function generateLowScoringPagesSection(results: OfficeConversionResult[]): string {
  const lowScoringPages: Array<{
    document: string
    format: string
    pageNumber: number
    similarity: number
    referenceImagePath?: string
    generatedImagePath?: string
    diffImagePath?: string
  }> = []

  for (const result of results) {
    if (!result.visual?.referenceAvailable) continue
    for (const page of result.visual.pageScores) {
      if (!page.passed) {
        lowScoringPages.push({
          document: result.source.fileName,
          format: result.source.format.toUpperCase(),
          pageNumber: page.pageNumber,
          similarity: page.similarity,
          referenceImagePath: page.referenceImagePath,
          generatedImagePath: page.generatedImagePath,
          diffImagePath: page.diffImagePath,
        })
      }
    }
  }

  if (lowScoringPages.length === 0) {
    return '    <p>No pages below the similarity threshold.</p>\n'
  }

  const formatPercent = (n: number) => `${(n * 100).toFixed(1)}%`
  const relPath = (p: string) => path.relative(process.cwd(), p).replace(/\\/g, '/')

  let html = `    <table>
      <thead>
        <tr>
          <th>Document</th>
          <th>Format</th>
          <th>Page</th>
          <th>Similarity</th>
          <th>Reference</th>
          <th>Generated</th>
          <th>Diff Image</th>
        </tr>
      </thead>
      <tbody>
`

  for (const page of lowScoringPages) {
    const refCell = page.referenceImagePath
      ? `<a href="${relPath(page.referenceImagePath)}">View Ref</a>`
      : 'N/A'
    const genCell = page.generatedImagePath
      ? `<a href="${relPath(page.generatedImagePath)}">View Gen</a>`
      : 'N/A'
    const diffCell = page.diffImagePath
      ? `<a href="${relPath(page.diffImagePath)}">View Diff</a>`
      : 'N/A'

    html += `        <tr>
          <td>${escapeHtml(page.document)}</td>
          <td>${page.format}</td>
          <td>${page.pageNumber}</td>
          <td class="status-fail">${formatPercent(page.similarity)}</td>
          <td>${refCell}</td>
          <td>${genCell}</td>
          <td>${diffCell}</td>
        </tr>
`
  }

  html += `      </tbody>
    </table>
`

  return html
}

/**
 * Escape HTML special characters.
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// ============================================================
// Benchmark Reporter
// Generates comprehensive benchmark reports
// ============================================================

import type {
  BenchmarkReport,
  BenchmarkSummary,
  BenchmarkResult,
  BenchmarkConfig,
  EngineBenchmarkSummary,
  DocumentBenchmarkSummary,
  TrendData,
  EngineDocumentResult,
} from './BenchmarkTypes'
import type { EngineType } from '../lib/engineFramework/EngineTypes'

export class BenchmarkReporter {
  /**
   * Generate a comprehensive benchmark report
   */
  generateReport(
    results: readonly BenchmarkResult[],
    config: BenchmarkConfig
  ): BenchmarkReport {
    const startTime = results.length > 0 ? results[0].timestamp : new Date()
    const endTime = results.length > 0 ? results[results.length - 1].timestamp : new Date()

    return {
      id: crypto.randomUUID(),
      startTime,
      endTime,
      duration: endTime.getTime() - startTime.getTime(),
      config,
      summary: this.generateSummary(results),
      engineResults: this.generateEngineSummaries(results),
      documentResults: this.generateDocumentSummaries(results),
      regressions: results
        .filter(r => r.regressionResult?.hasRegression)
        .map(r => r.regressionResult!),
      trends: this.generateTrends(results),
    }
  }

  /**
   * Generate summary statistics
   */
  generateSummary(results: readonly BenchmarkResult[]): BenchmarkSummary {
    const totalDocuments = new Set(results.map(r => r.documentId)).size
    const totalEngines = new Set(results.map(r => r.engineType)).size
    const totalBenchmarks = results.length
    const passedBenchmarks = results.filter(r => r.status === 'passed').length
    const failedBenchmarks = results.filter(r => r.status === 'failed').length
    const warningBenchmarks = results.filter(r => r.status === 'warning').length
    const skippedBenchmarks = results.filter(r => r.status === 'skipped').length

    const similarities = results
      .filter(r => r.similarityResult.overallSimilarity > 0)
      .map(r => r.similarityResult.overallSimilarity)

    const runtimes = results
      .filter(r => r.performanceResult.conversionTime > 0)
      .map(r => r.performanceResult.conversionTime)

    const regressions = results.filter(
      r => r.regressionResult?.hasRegression
    ).length

    return {
      totalDocuments,
      totalEngines,
      totalBenchmarks,
      passedBenchmarks,
      failedBenchmarks,
      warningBenchmarks,
      skippedBenchmarks,
      averageSimilarity: this.average(similarities),
      averageRuntime: this.average(runtimes),
      successRate: totalBenchmarks > 0 ? passedBenchmarks / totalBenchmarks : 0,
      regressionCount: regressions,
    }
  }

  /**
   * Generate engine summaries
   */
  generateEngineSummaries(results: readonly BenchmarkResult[]): readonly EngineBenchmarkSummary[] {
    const engineTypes = [...new Set(results.map(r => r.engineType))]

    return engineTypes.map(engineType => {
      const engineResults = results.filter(r => r.engineType === engineType)
      const similarities = engineResults
        .filter(r => r.similarityResult.overallSimilarity > 0)
        .map(r => r.similarityResult.overallSimilarity)
      const runtimes = engineResults
        .filter(r => r.performanceResult.conversionTime > 0)
        .map(r => r.performanceResult.conversionTime)
      const memories = engineResults
        .filter(r => r.performanceResult.memoryUsage > 0)
        .map(r => r.performanceResult.memoryUsage)

      const passedDocs = new Set(
        engineResults
          .filter(r => r.status === 'passed')
          .map(r => r.documentId)
      )
      const failedDocs = new Set(
        engineResults
          .filter(r => r.status === 'failed')
          .map(r => r.documentId)
      )

      // Find best and worst documents
      const docSimilarities = new Map<string, number>()
      for (const result of engineResults) {
        const current = docSimilarities.get(result.documentId) || 0
        docSimilarities.set(
          result.documentId,
          Math.max(current, result.similarityResult.overallSimilarity)
        )
      }

      const sortedDocs = [...docSimilarities.entries()].sort((a, b) => b[1] - a[1])
      const bestDocuments = sortedDocs.slice(0, 3).map(([id]) => id)
      const worstDocuments = sortedDocs.slice(-3).map(([id]) => id)

      return {
        engineType,
        engineName: this.getEngineName(engineType),
        totalDocuments: new Set(engineResults.map(r => r.documentId)).size,
        passedDocuments: passedDocs.size,
        failedDocuments: failedDocs.size,
        averageSimilarity: this.average(similarities),
        averageRuntime: this.average(runtimes),
        averageMemoryUsage: this.average(memories),
        successRate: engineResults.length > 0
          ? passedDocs.size / new Set(engineResults.map(r => r.documentId)).size
          : 0,
        bestDocuments,
        worstDocuments,
      }
    })
  }

  /**
   * Generate document summaries
   */
  generateDocumentSummaries(results: readonly BenchmarkResult[]): readonly DocumentBenchmarkSummary[] {
    const documentIds = [...new Set(results.map(r => r.documentId))]

    return documentIds.map(documentId => {
      const docResults = results.filter(r => r.documentId === documentId)

      const engineResults: EngineDocumentResult[] = docResults.map(r => ({
        engineType: r.engineType,
        similarity: r.similarityResult.overallSimilarity,
        runtime: r.performanceResult.conversionTime,
        passed: r.status === 'passed',
      }))

      // Find best and worst engines
      const sortedBySimilarity = [...engineResults].sort((a, b) => b.similarity - a.similarity)
      const bestEngine = sortedBySimilarity[0]?.engineType || 'browser'
      const worstEngine = sortedBySimilarity[sortedBySimilarity.length - 1]?.engineType || 'browser'

      return {
        documentId,
        documentName: docResults[0]?.documentId || 'Unknown',
        documentType: 'word', // Would be extracted from document metadata
        category: 'simple', // Would be extracted from document metadata
        engineResults,
        bestEngine,
        worstEngine,
      }
    })
  }

  /**
   * Generate trend data
   */
  generateTrends(results: readonly BenchmarkResult[]): readonly TrendData[] {
    const trends: TrendData[] = []

    // Group by date
    const byDate = new Map<string, BenchmarkResult[]>()
    for (const result of results) {
      const dateKey = result.timestamp.toISOString().split('T')[0]
      if (!byDate.has(dateKey)) {
        byDate.set(dateKey, [])
      }
      byDate.get(dateKey)!.push(result)
    }

    // Calculate daily averages
    for (const [dateStr, dayResults] of byDate) {
      const similarities = dayResults
        .filter(r => r.similarityResult.overallSimilarity > 0)
        .map(r => r.similarityResult.overallSimilarity)
      const runtimes = dayResults
        .filter(r => r.performanceResult.conversionTime > 0)
        .map(r => r.performanceResult.conversionTime)

      if (similarities.length > 0) {
        trends.push({
          date: new Date(dateStr),
          metric: 'averageSimilarity',
          value: this.average(similarities),
        })
      }

      if (runtimes.length > 0) {
        trends.push({
          date: new Date(dateStr),
          metric: 'averageRuntime',
          value: this.average(runtimes),
        })
      }
    }

    return trends.sort((a, b) => a.date.getTime() - b.date.getTime())
  }

  /**
   * Format report as text
   */
  formatReport(report: BenchmarkReport): string {
    const lines = [
      '╔═══════════════════════════════════════════════════════════════╗',
      '║           ENTERPRISE BENCHMARK REPORT                       ║',
      '╚═══════════════════════════════════════════════════════════════╝',
      '',
      '┌─────────────────────────────────────────────────────────────┐',
      '│ SUMMARY                                                    │',
      '├─────────────────────────────────────────────────────────────┤',
      `│ Total Documents:    ${String(report.summary.totalDocuments).padEnd(40)}│`,
      `│ Total Engines:      ${String(report.summary.totalEngines).padEnd(40)}│`,
      `│ Total Benchmarks:   ${String(report.summary.totalBenchmarks).padEnd(40)}│`,
      `│ Passed:             ${String(report.summary.passedBenchmarks).padEnd(40)}│`,
      `│ Failed:             ${String(report.summary.failedBenchmarks).padEnd(40)}│`,
      `│ Warnings:           ${String(report.summary.warningBenchmarks).padEnd(40)}│`,
      `│ Success Rate:       ${((report.summary.successRate * 100).toFixed(1) + '%').padEnd(40)}│`,
      `│ Avg Similarity:     ${((report.summary.averageSimilarity * 100).toFixed(1) + '%').padEnd(40)}│`,
      `│ Avg Runtime:        ${(report.summary.averageRuntime.toFixed(0) + 'ms').padEnd(40)}│`,
      `│ Regressions:        ${String(report.summary.regressionCount).padEnd(40)}│`,
      '└─────────────────────────────────────────────────────────────┘',
      '',
      '┌─────────────────────────────────────────────────────────────┐',
      '│ ENGINE PERFORMANCE                                         │',
      '├─────────────────────────────────────────────────────────────┤',
    ]

    for (const engine of report.engineResults) {
      lines.push(`│ ${engine.engineName.padEnd(20)} │`)
      lines.push(`│   Similarity: ${((engine.averageSimilarity * 100).toFixed(1) + '%').padEnd(35)}│`)
      lines.push(`│   Runtime:    ${(engine.averageRuntime.toFixed(0) + 'ms').padEnd(35)}│`)
      lines.push(`│   Memory:     ${(engine.averageMemoryUsage.toFixed(1) + 'MB').padEnd(35)}│`)
      lines.push(`│   Success:    ${((engine.successRate * 100).toFixed(1) + '%').padEnd(35)}│`)
    }

    lines.push('└─────────────────────────────────────────────────────────────┘')

    if (report.regressions.length > 0) {
      lines.push('')
      lines.push('┌─────────────────────────────────────────────────────────────┐')
      lines.push('│ REGRESSIONS DETECTED                                       │')
      lines.push('├─────────────────────────────────────────────────────────────┤')

      for (const regression of report.regressions.slice(0, 5)) {
        lines.push(`│ ${regression.severity.toUpperCase().padEnd(55)}│`)
        lines.push(`│   Type: ${regression.regressionType.padEnd(49)}│`)
        lines.push(`│   Change: ${(regression.changePercentage.toFixed(1) + '%').padEnd(48)}│`)
      }

      lines.push('└─────────────────────────────────────────────────────────────┘')
    }

    lines.push('')
    lines.push('═══════════════════════════════════════════════════════════════')
    lines.push(`  Report ID:      ${report.id}`)
    lines.push(`  Generated:      ${report.timestamp?.toISOString() || new Date().toISOString()}`)
    lines.push('═══════════════════════════════════════════════════════════════')

    return lines.join('\n')
  }

  // ============================================================
  // Private Methods
  // ============================================================

  private average(values: number[]): number {
    if (values.length === 0) return 0
    return values.reduce((a, b) => a + b, 0) / values.length
  }

  private getEngineName(engineType: EngineType): string {
    const names: Record<EngineType, string> = {
      browser: 'Browser Engine',
      libreoffice: 'LibreOffice',
      microsoft: 'Microsoft Office',
      onlyoffice: 'OnlyOffice',
      cloud: 'Cloud API',
      ai: 'AI Engine',
      container: 'Container',
      pdfium: 'PDFium',
      ghostscript: 'Ghostscript',
      aspose: 'Aspose',
      custom: 'Custom',
    }
    return names[engineType] || engineType
  }
}

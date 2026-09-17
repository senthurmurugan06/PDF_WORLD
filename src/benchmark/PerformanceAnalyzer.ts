// ============================================================
// Performance Analyzer
// Analyzes and compares performance metrics
// ============================================================

import type {
  PerformanceBenchmarkResult,
  PerformanceComparison,
  BenchmarkDocumentType,
} from './BenchmarkTypes'
import type { EngineType } from '../lib/engineFramework/EngineTypes'

export interface PerformanceConfig {
  readonly enableDetailedMetrics: boolean
  readonly sampleSize: number
  readonly percentiles: readonly number[]
}

const DEFAULT_CONFIG: PerformanceConfig = {
  enableDetailedMetrics: true,
  sampleSize: 100,
  percentiles: [50, 90, 95, 99],
}

export class PerformanceAnalyzer {
  private config: PerformanceConfig
  private results: Map<string, PerformanceBenchmarkResult[]> = new Map()

  constructor(config: Partial<PerformanceConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  /**
   * Add a performance result
   */
  addResult(
    engineType: EngineType,
    documentType: BenchmarkDocumentType,
    result: PerformanceBenchmarkResult
  ): void {
    const key = this.getKey(engineType, documentType)
    if (!this.results.has(key)) {
      this.results.set(key, [])
    }
    const results = this.results.get(key)!
    results.push(result)

    // Keep only recent results
    if (results.length > this.config.sampleSize) {
      results.shift()
    }
  }

  /**
   * Get performance comparison for an engine
   */
  getPerformanceComparison(
    engineType: EngineType,
    documentType: BenchmarkDocumentType
  ): PerformanceComparison | null {
    const key = this.getKey(engineType, documentType)
    const results = this.results.get(key)

    if (!results || results.length === 0) {
      return null
    }

    const conversionTimes = results.map(r => r.conversionTime).sort((a, b) => a - b)
    const memoryUsages = results.map(r => r.memoryUsage)

    return {
      engineType,
      documentType,
      avgConversionTime: this.average(conversionTimes),
      minConversionTime: Math.min(...conversionTimes),
      maxConversionTime: Math.max(...conversionTimes),
      p50ConversionTime: this.percentile(conversionTimes, 50),
      p95ConversionTime: this.percentile(conversionTimes, 95),
      p99ConversionTime: this.percentile(conversionTimes, 99),
      avgMemoryUsage: this.average(memoryUsages),
      peakMemoryUsage: Math.max(...memoryUsages),
      throughput: this.calculateThroughput(results),
      sampleSize: results.length,
    }
  }

  /**
   * Get all performance comparisons
   */
  getAllComparisons(): readonly PerformanceComparison[] {
    const comparisons: PerformanceComparison[] = []

    for (const key of this.results.keys()) {
      const [engineType, documentType] = key.split(':') as [EngineType, BenchmarkDocumentType]
      const comparison = this.getPerformanceComparison(engineType, documentType)
      if (comparison) {
        comparisons.push(comparison)
      }
    }

    return comparisons
  }

  /**
   * Get engine ranking by performance
   */
  getEngineRanking(
    documentType: BenchmarkDocumentType
  ): Array<{ engineType: EngineType; avgRuntime: number; rank: number }> {
    const rankings: Array<{ engineType: EngineType; avgRuntime: number; rank: number }> = []

    for (const key of this.results.keys()) {
      const [engineType, docType] = key.split(':') as [EngineType, BenchmarkDocumentType]
      if (docType === documentType) {
        const comparison = this.getPerformanceComparison(engineType, documentType)
        if (comparison) {
          rankings.push({
            engineType,
            avgRuntime: comparison.avgConversionTime,
            rank: 0,
          })
        }
      }
    }

    // Sort by runtime (lower is better)
    rankings.sort((a, b) => a.avgRuntime - b.avgRuntime)

    // Assign ranks
    rankings.forEach((item, index) => {
      item.rank = index + 1
    })

    return rankings
  }

  /**
   * Get document type ranking by performance
   */
  getDocumentRanking(
    engineType: EngineType
  ): Array<{ documentType: BenchmarkDocumentType; avgRuntime: number; rank: number }> {
    const rankings: Array<{ documentType: BenchmarkDocumentType; avgRuntime: number; rank: number }> = []

    for (const key of this.results.keys()) {
      const [engType, docType] = key.split(':') as [EngineType, BenchmarkDocumentType]
      if (engType === engineType) {
        const comparison = this.getPerformanceComparison(engineType, docType)
        if (comparison) {
          rankings.push({
            documentType: docType,
            avgRuntime: comparison.avgConversionTime,
            rank: 0,
          })
        }
      }
    }

    // Sort by runtime (lower is better)
    rankings.sort((a, b) => a.avgRuntime - b.avgRuntime)

    // Assign ranks
    rankings.forEach((item, index) => {
      item.rank = index + 1
    })

    return rankings
  }

  /**
   * Get performance statistics
   */
  getStatistics(
    engineType?: EngineType,
    documentType?: BenchmarkDocumentType
  ): {
    totalSamples: number
    avgConversionTime: number
    avgMemoryUsage: number
    p95ConversionTime: number
    p99ConversionTime: number
    throughput: number
  } {
    const results = this.getFilteredResults(engineType, documentType)

    if (results.length === 0) {
      return {
        totalSamples: 0,
        avgConversionTime: 0,
        avgMemoryUsage: 0,
        p95ConversionTime: 0,
        p99ConversionTime: 0,
        throughput: 0,
      }
    }

    const conversionTimes = results.map(r => r.conversionTime).sort((a, b) => a - b)
    const memoryUsages = results.map(r => r.memoryUsage)

    return {
      totalSamples: results.length,
      avgConversionTime: this.average(conversionTimes),
      avgMemoryUsage: this.average(memoryUsages),
      p95ConversionTime: this.percentile(conversionTimes, 95),
      p99ConversionTime: this.percentile(conversionTimes, 99),
      throughput: this.calculateThroughput(results),
    }
  }

  /**
   * Clear results
   */
  clear(): void {
    this.results.clear()
  }

  // ============================================================
  // Private Methods
  // ============================================================

  private getFilteredResults(
    engineType?: EngineType,
    documentType?: BenchmarkDocumentType
  ): PerformanceBenchmarkResult[] {
    const allResults: PerformanceBenchmarkResult[] = []

    for (const key of this.results.keys()) {
      const [engType, docType] = key.split(':') as [EngineType, BenchmarkDocumentType]

      if (engineType && engType !== engineType) continue
      if (documentType && docType !== documentType) continue

      allResults.push(...this.results.get(key)!)
    }

    return allResults
  }

  private getKey(engineType: EngineType, documentType: BenchmarkDocumentType): string {
    return `${engineType}:${documentType}`
  }

  private average(values: number[]): number {
    if (values.length === 0) return 0
    return values.reduce((a, b) => a + b, 0) / values.length
  }

  private percentile(sortedValues: number[], p: number): number {
    if (sortedValues.length === 0) return 0
    const index = Math.ceil((p / 100) * sortedValues.length) - 1
    return sortedValues[Math.max(0, index)]
  }

  private calculateThroughput(results: PerformanceBenchmarkResult[]): number {
    if (results.length === 0) return 0

    const totalTime = results.reduce((sum, r) => sum + r.conversionTime, 0)
    const totalDocuments = results.length

    // Documents per minute
    return (totalDocuments / totalTime) * 60 * 1000
  }
}

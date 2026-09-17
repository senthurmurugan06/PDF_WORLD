// ============================================================
// Regression Analyzer
// Detects regressions in conversion quality
// ============================================================

import type {
  RegressionBenchmarkResult,
  RegressionDetail,
  RegressionType,
  RegressionSeverity,
  BenchmarkResult,
  RegressionBaseline,
} from './BenchmarkTypes'
import type { EngineType } from '../lib/engineFramework/EngineTypes'

export interface RegressionConfig {
  readonly enabled: boolean
  readonly sensitivity: 'low' | 'medium' | 'high'
  readonly minChangePercentage: number
  readonly baselineWindow: number
  readonly requireMultipleRuns: boolean
}

const DEFAULT_CONFIG: RegressionConfig = {
  enabled: true,
  sensitivity: 'medium',
  minChangePercentage: 5,
  baselineWindow: 30,
  requireMultipleRuns: false,
}

export class RegressionAnalyzer {
  private config: RegressionConfig
  private baselines: Map<string, RegressionBaseline> = new Map()
  private history: Map<string, BenchmarkResult[]> = new Map()

  constructor(config: Partial<RegressionConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  /**
   * Analyze a benchmark result for regressions
   */
  analyzeRegression(
    currentResult: BenchmarkResult,
    baselineResult?: BenchmarkResult
  ): RegressionBenchmarkResult {
    if (!this.config.enabled) {
      return this.createNoRegressionResult()
    }

    const baseline = baselineResult || this.getBaseline(currentResult.documentId, currentResult.engineType)

    if (!baseline) {
      return this.createNoRegressionResult()
    }

    const details: RegressionDetail[] = []

    // Check similarity regression
    const similarityRegression = this.checkSimilarityRegression(
      currentResult.similarityResult.overallSimilarity,
      baseline.similarityResult.overallSimilarity
    )
    if (similarityRegression) {
      details.push(similarityRegression)
    }

    // Check performance regression
    const performanceRegression = this.checkPerformanceRegression(
      currentResult.performanceResult.conversionTime,
      baseline.performanceResult.conversionTime
    )
    if (performanceRegression) {
      details.push(performanceRegression)
    }

    // Check memory regression
    const memoryRegression = this.checkMemoryRegression(
      currentResult.performanceResult.memoryUsage,
      baseline.performanceResult.memoryUsage
    )
    if (memoryRegression) {
      details.push(memoryRegression)
    }

    // Check rendering regression
    const renderingRegression = this.checkRenderingRegression(
      currentResult.similarityResult.visualSimilarity,
      baseline.similarityResult.visualSimilarity
    )
    if (renderingRegression) {
      details.push(renderingRegression)
    }

    // Check layout regression
    const layoutRegression = this.checkLayoutRegression(
      currentResult.similarityResult.layoutSimilarity,
      baseline.similarityResult.layoutSimilarity
    )
    if (layoutRegression) {
      details.push(layoutRegression)
    }

    // Check text regression
    const textRegression = this.checkTextRegression(
      currentResult.similarityResult.textSimilarity,
      baseline.similarityResult.textSimilarity
    )
    if (textRegression) {
      details.push(textRegression)
    }

    const hasRegression = details.length > 0
    const severity = this.determineOverallSeverity(details)
    const regressionType = this.determinePrimaryRegressionType(details)
    const changePercentage = this.calculateOverallChangePercentage(currentResult, baseline)

    return {
      hasRegression,
      regressionType,
      severity,
      details,
      baselineResultId: baseline.id,
      changePercentage,
    }
  }

  /**
   * Store a baseline result
   */
  storeBaseline(result: BenchmarkResult): void {
    const key = this.getBaselineKey(result.documentId, result.engineType)
    const baseline: RegressionBaseline = {
      documentId: result.documentId,
      engineType: result.engineType,
      baselineResultId: result.id,
      similarity: result.similarityResult.overallSimilarity,
      runtime: result.performanceResult.conversionTime,
      memoryUsage: result.performanceResult.memoryUsage,
      timestamp: new Date(),
      version: '1.0.0',
    }
    this.baselines.set(key, baseline)
  }

  /**
   * Add result to history
   */
  addToHistory(result: BenchmarkResult): void {
    const key = this.getBaselineKey(result.documentId, result.engineType)
    if (!this.history.has(key)) {
      this.history.set(key, [])
    }
    const history = this.history.get(key)!
    history.push(result)

    // Keep only recent history
    if (history.length > this.config.baselineWindow) {
      history.shift()
    }
  }

  /**
   * Get historical average for a metric
   */
  getHistoricalAverage(
    documentId: string,
    engineType: EngineType,
    metric: 'similarity' | 'runtime' | 'memory'
  ): number | null {
    const key = this.getBaselineKey(documentId, engineType)
    const history = this.history.get(key)

    if (!history || history.length === 0) {
      return null
    }

    const values = history.map(r => {
      switch (metric) {
        case 'similarity': return r.similarityResult.overallSimilarity
        case 'runtime': return r.performanceResult.conversionTime
        case 'memory': return r.performanceResult.memoryUsage
      }
    })

    return values.reduce((a, b) => a + b, 0) / values.length
  }

  /**
   * Get regression trend
   */
  getRegressionTrend(
    documentId: string,
    engineType: EngineType,
    metric: 'similarity' | 'runtime' | 'memory'
  ): 'improving' | 'stable' | 'degrading' {
    const key = this.getBaselineKey(documentId, engineType)
    const history = this.history.get(key)

    if (!history || history.length < 3) {
      return 'stable'
    }

    const values = history.map(r => {
      switch (metric) {
        case 'similarity': return r.similarityResult.overallSimilarity
        case 'runtime': return r.performanceResult.conversionTime
        case 'memory': return r.performanceResult.memoryUsage
      }
    })

    const recentAvg = values.slice(-3).reduce((a, b) => a + b, 0) / 3
    const olderAvg = values.slice(0, 3).reduce((a, b) => a + b, 0) / 3

    const change = ((recentAvg - olderAvg) / olderAvg) * 100

    if (metric === 'similarity') {
      // For similarity, higher is better
      if (change > 2) return 'improving'
      if (change < -2) return 'degrading'
    } else {
      // For runtime and memory, lower is better
      if (change < -2) return 'improving'
      if (change > 2) return 'degrading'
    }

    return 'stable'
  }

  /**
   * Get all baselines
   */
  getBaselines(): readonly RegressionBaseline[] {
    return Array.from(this.baselines.values())
  }

  /**
   * Clear history
   */
  clearHistory(): void {
    this.history.clear()
    this.baselines.clear()
  }

  // ============================================================
  // Private Methods
  // ============================================================

  private checkSimilarityRegression(
    current: number,
    baseline: number
  ): RegressionDetail | null {
    const change = ((current - baseline) / baseline) * 100
    const threshold = this.getThreshold()

    if (change < -threshold) {
      return {
        type: 'rendering',
        description: `Similarity decreased from ${(baseline * 100).toFixed(1)}% to ${(current * 100).toFixed(1)}%`,
        expectedValue: baseline,
        actualValue: current,
        changePercentage: Math.abs(change),
        severity: this.calculateSeverity(Math.abs(change)),
      }
    }

    return null
  }

  private checkPerformanceRegression(
    current: number,
    baseline: number
  ): RegressionDetail | null {
    const change = ((current - baseline) / baseline) * 100
    const threshold = this.getThreshold() * 2 // Performance has higher threshold

    if (change > threshold) {
      return {
        type: 'performance',
        description: `Conversion time increased from ${baseline.toFixed(0)}ms to ${current.toFixed(0)}ms`,
        expectedValue: baseline,
        actualValue: current,
        changePercentage: change,
        severity: this.calculateSeverity(change),
      }
    }

    return null
  }

  private checkMemoryRegression(
    current: number,
    baseline: number
  ): RegressionDetail | null {
    const change = ((current - baseline) / baseline) * 100
    const threshold = this.getThreshold() * 1.5 // Memory has higher threshold

    if (change > threshold) {
      return {
        type: 'performance',
        description: `Memory usage increased from ${baseline.toFixed(1)}MB to ${current.toFixed(1)}MB`,
        expectedValue: baseline,
        actualValue: current,
        changePercentage: change,
        severity: this.calculateSeverity(change),
      }
    }

    return null
  }

  private checkRenderingRegression(
    current: number,
    baseline: number
  ): RegressionDetail | null {
    const change = ((current - baseline) / baseline) * 100
    const threshold = this.getThreshold()

    if (change < -threshold) {
      return {
        type: 'rendering',
        description: `Visual similarity decreased from ${(baseline * 100).toFixed(1)}% to ${(current * 100).toFixed(1)}%`,
        expectedValue: baseline,
        actualValue: current,
        changePercentage: Math.abs(change),
        severity: this.calculateSeverity(Math.abs(change)),
      }
    }

    return null
  }

  private checkLayoutRegression(
    current: number,
    baseline: number
  ): RegressionDetail | null {
    const change = ((current - baseline) / baseline) * 100
    const threshold = this.getThreshold()

    if (change < -threshold) {
      return {
        type: 'layout',
        description: `Layout similarity decreased from ${(baseline * 100).toFixed(1)}% to ${(current * 100).toFixed(1)}%`,
        expectedValue: baseline,
        actualValue: current,
        changePercentage: Math.abs(change),
        severity: this.calculateSeverity(Math.abs(change)),
      }
    }

    return null
  }

  private checkTextRegression(
    current: number,
    baseline: number
  ): RegressionDetail | null {
    const change = ((current - baseline) / baseline) * 100
    const threshold = this.getThreshold()

    if (change < -threshold) {
      return {
        type: 'font',
        description: `Text similarity decreased from ${(baseline * 100).toFixed(1)}% to ${(current * 100).toFixed(1)}%`,
        expectedValue: baseline,
        actualValue: current,
        changePercentage: Math.abs(change),
        severity: this.calculateSeverity(Math.abs(change)),
      }
    }

    return null
  }

  private getThreshold(): number {
    switch (this.config.sensitivity) {
      case 'low': return this.config.minChangePercentage * 2
      case 'medium': return this.config.minChangePercentage
      case 'high': return this.config.minChangePercentage / 2
      default: return this.config.minChangePercentage
    }
  }

  private calculateSeverity(changePercentage: number): RegressionSeverity {
    if (changePercentage < 5) return 'minor'
    if (changePercentage < 10) return 'moderate'
    if (changePercentage < 20) return 'major'
    return 'critical'
  }

  private determineOverallSeverity(details: RegressionDetail[]): RegressionSeverity {
    if (details.length === 0) return 'none'

    const severities: RegressionSeverity[] = details.map(d => d.severity)
    if (severities.includes('critical')) return 'critical'
    if (severities.includes('major')) return 'major'
    if (severities.includes('moderate')) return 'moderate'
    return 'minor'
  }

  private determinePrimaryRegressionType(details: RegressionDetail[]): RegressionType {
    if (details.length === 0) return 'rendering'

    // Priority order
    const priorityOrder: RegressionType[] = [
      'missing_page', 'blank_page', 'rendering', 'layout',
      'font', 'table', 'image', 'metadata', 'performance'
    ]

    for (const type of priorityOrder) {
      if (details.some(d => d.type === type)) {
        return type
      }
    }

    return details[0].type
  }

  private calculateOverallChangePercentage(
    current: BenchmarkResult,
    baseline: BenchmarkResult
  ): number {
    const similarityChange = ((current.similarityResult.overallSimilarity -
      baseline.similarityResult.overallSimilarity) /
      baseline.similarityResult.overallSimilarity) * 100

    return Math.abs(similarityChange)
  }

  private getBaselineKey(documentId: string, engineType: EngineType): string {
    return `${documentId}:${engineType}`
  }

  private getBaseline(documentId: string, engineType: EngineType): BenchmarkResult | null {
    const key = this.getBaselineKey(documentId, engineType)
    const history = this.history.get(key)
    if (history && history.length > 0) {
      return history[history.length - 1]
    }
    return null
  }

  private createNoRegressionResult(): RegressionBenchmarkResult {
    return {
      hasRegression: false,
      regressionType: 'rendering',
      severity: 'none',
      details: [],
      changePercentage: 0,
    }
  }
}

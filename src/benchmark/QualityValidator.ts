// ============================================================
// Quality Validator
// Validates conversion quality against thresholds
// ============================================================

import type {
  QualityBenchmarkResult,
  QualityDetail,
  BenchmarkDocumentType,
  SimilarityBenchmarkResult,
} from './BenchmarkTypes'

export interface QualityThresholds {
  readonly word: QualityThreshold
  readonly excel: QualityThreshold
  readonly powerpoint: QualityThreshold
  readonly pdf: QualityThreshold
  readonly default: QualityThreshold
}

export interface QualityThreshold {
  readonly minSimilarity: number
  readonly minTextSimilarity: number
  readonly minLayoutSimilarity: number
  readonly minFontAccuracy: number
  readonly minImageAccuracy: number
}

const DEFAULT_THRESHOLDS: QualityThresholds = {
  word: {
    minSimilarity: 0.95,
    minTextSimilarity: 0.98,
    minLayoutSimilarity: 0.90,
    minFontAccuracy: 0.90,
    minImageAccuracy: 0.90,
  },
  excel: {
    minSimilarity: 0.95,
    minTextSimilarity: 0.98,
    minLayoutSimilarity: 0.92,
    minFontAccuracy: 0.85,
    minImageAccuracy: 0.85,
  },
  powerpoint: {
    minSimilarity: 0.98,
    minTextSimilarity: 0.98,
    minLayoutSimilarity: 0.95,
    minFontAccuracy: 0.92,
    minImageAccuracy: 0.92,
  },
  pdf: {
    minSimilarity: 0.99,
    minTextSimilarity: 0.99,
    minLayoutSimilarity: 0.98,
    minFontAccuracy: 0.95,
    minImageAccuracy: 0.95,
  },
  default: {
    minSimilarity: 0.90,
    minTextSimilarity: 0.95,
    minLayoutSimilarity: 0.85,
    minFontAccuracy: 0.85,
    minImageAccuracy: 0.85,
  },
}

export class QualityValidator {
  private thresholds: QualityThresholds

  constructor(thresholds?: Partial<QualityThresholds>) {
    this.thresholds = {
      ...DEFAULT_THRESHOLDS,
      ...thresholds,
    }
  }

  /**
   * Validate quality of a conversion
   */
  validateQuality(
    documentType: BenchmarkDocumentType,
    similarityResult: SimilarityBenchmarkResult
  ): QualityBenchmarkResult {
    const threshold = this.getThreshold(documentType)
    const details: QualityDetail[] = []

    // Check overall similarity
    details.push(this.checkMetric(
      'overallSimilarity',
      similarityResult.overallSimilarity,
      threshold.minSimilarity
    ))

    // Check text similarity
    details.push(this.checkMetric(
      'textSimilarity',
      similarityResult.textSimilarity,
      threshold.minTextSimilarity
    ))

    // Check layout similarity
    details.push(this.checkMetric(
      'layoutSimilarity',
      similarityResult.layoutSimilarity,
      threshold.minLayoutSimilarity
    ))

    // Check font accuracy
    details.push(this.checkMetric(
      'fontAccuracy',
      similarityResult.fontAccuracy,
      threshold.minFontAccuracy
    ))

    // Check image accuracy
    details.push(this.checkMetric(
      'imageAccuracy',
      similarityResult.imageAccuracy,
      threshold.minImageAccuracy
    ))

    const passed = details.every(d => d.passed)
    const score = this.calculateScore(details)
    const thresholdScore = threshold.minSimilarity

    return {
      passed,
      score,
      threshold: thresholdScore,
      details,
    }
  }

  /**
   * Validate conversion success
   */
  validateConversion(
    success: boolean,
    outputSize: number,
    conversionTime: number
  ): QualityBenchmarkResult {
    const details: QualityDetail[] = []

    details.push({
      metric: 'conversionSuccess',
      value: success ? 1 : 0,
      threshold: 1,
      passed: success,
      message: success ? 'Conversion succeeded' : 'Conversion failed',
    })

    details.push({
      metric: 'outputSize',
      value: outputSize,
      threshold: 100,
      passed: outputSize > 100,
      message: outputSize > 100 ? 'Output has content' : 'Output is too small',
    })

    details.push({
      metric: 'conversionTime',
      value: conversionTime,
      threshold: 300000,
      passed: conversionTime < 300000,
      message: conversionTime < 300000 ? 'Conversion time acceptable' : 'Conversion time exceeded limit',
    })

    const passed = details.every(d => d.passed)
    const score = this.calculateScore(details)

    return {
      passed,
      score,
      threshold: 1,
      details,
    }
  }

  /**
   * Get threshold for document type
   */
  getThreshold(documentType: BenchmarkDocumentType): QualityThreshold {
    switch (documentType) {
      case 'word':
      case 'doc':
      case 'docx':
        return this.thresholds.word
      case 'excel':
      case 'xls':
      case 'xlsx':
        return this.thresholds.excel
      case 'powerpoint':
      case 'ppt':
      case 'pptx':
        return this.thresholds.powerpoint
      case 'pdf':
        return this.thresholds.pdf
      default:
        return this.thresholds.default
    }
  }

  /**
   * Update thresholds
   */
  updateThresholds(thresholds: Partial<QualityThresholds>): void {
    this.thresholds = {
      ...this.thresholds,
      ...thresholds,
    }
  }

  /**
   * Get all thresholds
   */
  getThresholds(): QualityThresholds {
    return { ...this.thresholds }
  }

  // ============================================================
  // Private Methods
  // ============================================================

  private checkMetric(
    metric: string,
    value: number,
    threshold: number
  ): QualityDetail {
    const passed = value >= threshold
    return {
      metric,
      value,
      threshold,
      passed,
      message: passed
        ? `${metric} passed: ${(value * 100).toFixed(1)}% >= ${(threshold * 100).toFixed(1)}%`
        : `${metric} failed: ${(value * 100).toFixed(1)}% < ${(threshold * 100).toFixed(1)}%`,
    }
  }

  private calculateScore(details: QualityDetail[]): number {
    if (details.length === 0) return 0

    const totalValue = details.reduce((sum, d) => sum + d.value, 0)
    return totalValue / details.length
  }
}

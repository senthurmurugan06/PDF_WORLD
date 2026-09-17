// ============================================================
// Complexity Estimator
// Estimates document complexity for engine selection
// ============================================================

import type {
  ComplexityMetrics,
  ComplexityLevel,
  DetectedFeature,
  OfficeDocumentType,
} from "./FeatureTypes"

interface ComplexityWeights {
  readonly objectWeight: number
  readonly imageWeight: number
  readonly chartWeight: number
  readonly tableWeight: number
  readonly shapeWeight: number
  readonly animationWeight: number
  readonly embeddedWeight: number
  readonly featureWeight: number
  readonly unsupportedWeight: number
}

const DEFAULT_WEIGHTS: ComplexityWeights = {
  objectWeight: 2,
  imageWeight: 1.5,
  chartWeight: 5,
  tableWeight: 3,
  shapeWeight: 2,
  animationWeight: 8,
  embeddedWeight: 6,
  featureWeight: 1,
  unsupportedWeight: 10,
}

export class ComplexityEstimator {
  private readonly weights: ComplexityWeights

  constructor(weights: ComplexityWeights = DEFAULT_WEIGHTS) {
    this.weights = weights
  }

  /**
   * Estimate complexity from document metrics
   */
  estimateComplexity(
    metrics: {
      documentSize: number
      pageCount: number
      slideCount: number
      worksheetCount: number
      objectCount: number
      imageCount: number
      chartCount: number
      tableCount: number
      shapeCount: number
      animationCount: number
      embeddedObjectCount: number
      features: readonly DetectedFeature[]
      documentType: OfficeDocumentType
    }
  ): ComplexityMetrics {
    const {
      documentSize,
      pageCount,
      slideCount,
      worksheetCount,
      objectCount,
      imageCount,
      chartCount,
      tableCount,
      shapeCount,
      animationCount,
      embeddedObjectCount,
      features,
    } = metrics

    const featureCount = features.length
    const unsupportedFeatureCount = features.filter((f) => f.classification === "UNSUPPORTED").length

    const score = this.calculateScore({
      documentSize,
      objectCount,
      imageCount,
      chartCount,
      tableCount,
      shapeCount,
      animationCount,
      embeddedObjectCount,
      featureCount,
      unsupportedFeatureCount,
    })

    const level = this.scoreToLevel(score)
    const estimatedMemoryMB = this.estimateMemory(metrics)
    const estimatedRuntimeMs = this.estimateRuntime(score, metrics)

    return {
      level,
      score,
      documentSize,
      pageCount,
      slideCount,
      worksheetCount,
      objectCount,
      imageCount,
      chartCount,
      tableCount,
      shapeCount,
      animationCount,
      embeddedObjectCount,
      estimatedMemoryMB,
      estimatedRuntimeMs,
      featureCount,
      unsupportedFeatureCount,
    }
  }

  /**
   * Calculate complexity score
   */
  private calculateScore(params: {
    documentSize: number
    objectCount: number
    imageCount: number
    chartCount: number
    tableCount: number
    shapeCount: number
    animationCount: number
    embeddedObjectCount: number
    featureCount: number
    unsupportedFeatureCount: number
  }): number {
    const sizeScore = Math.log10(params.documentSize + 1) * 2
    const objectScore = params.objectCount * this.weights.objectWeight
    const imageScore = params.imageCount * this.weights.imageWeight
    const chartScore = params.chartCount * this.weights.chartWeight
    const tableScore = params.tableCount * this.weights.tableWeight
    const shapeScore = params.shapeCount * this.weights.shapeWeight
    const animationScore = params.animationCount * this.weights.animationWeight
    const embeddedScore = params.embeddedObjectCount * this.weights.embeddedWeight
    const featureScore = params.featureCount * this.weights.featureWeight
    const unsupportedScore = params.unsupportedFeatureCount * this.weights.unsupportedWeight

    return sizeScore + objectScore + imageScore + chartScore + tableScore +
      shapeScore + animationScore + embeddedScore + featureScore + unsupportedScore
  }

  /**
   * Convert score to complexity level
   */
  private scoreToLevel(score: number): ComplexityLevel {
    if (score < 50) return "LOW"
    if (score < 150) return "MEDIUM"
    if (score < 300) return "HIGH"
    return "CRITICAL"
  }

  /**
   * Estimate memory usage in MB
   */
  private estimateMemory(params: {
    documentSize: number
    imageCount: number
    chartCount: number
    tableCount: number
    shapeCount: number
    embeddedObjectCount: number
  }): number {
    const baseMemory = 10
    const sizeMemory = params.documentSize / (1024 * 1024)
    const imageMemory = params.imageCount * 2
    const chartMemory = params.chartCount * 5
    const tableMemory = params.tableCount * 1
    const shapeMemory = params.shapeCount * 0.5
    const embeddedMemory = params.embeddedObjectCount * 10

    return Math.round(baseMemory + sizeMemory + imageMemory + chartMemory + tableMemory + shapeMemory + embeddedMemory)
  }

  /**
   * Estimate runtime in ms
   */
  private estimateRuntime(
    score: number,
    params: {
      documentSize: number
      imageCount: number
      chartCount: number
      animationCount: number
    }
  ): number {
    const baseTime = 500
    const sizeTime = params.documentSize / (1024 * 1024) * 200
    const imageTime = params.imageCount * 100
    const chartTime = params.chartCount * 500
    const animationTime = params.animationCount * 200
    const complexityTime = score * 2

    return Math.round(baseTime + sizeTime + imageTime + chartTime + animationTime + complexityTime)
  }

  /**
   * Get complexity level description
   */
  getLevelDescription(level: ComplexityLevel): string {
    switch (level) {
      case "LOW":
        return "Simple document with basic formatting. Should render quickly with high fidelity."
      case "MEDIUM":
        return "Moderate complexity with some advanced features. May have minor rendering differences."
      case "HIGH":
        return "Complex document with advanced features. May require LibreOffice for accurate rendering."
      case "CRITICAL":
        return "Very complex document with many unsupported features. Recommend Microsoft Office or LibreOffice."
    }
  }
}

// ============================================================
// Engine Scorer
// Calculates scores for each engine based on multiple factors
// ============================================================

import type {
  DocumentContext,
  EngineContext,
  EngineScore,
  RoutingConfig,
  RoutingWeights,
} from './RoutingTypes'

export class EngineScorer {
  private weights: RoutingWeights

  constructor(weights?: RoutingWeights) {
    this.weights = weights || {
      capability: 0.25,
      similarity: 0.30,
      performance: 0.15,
      availability: 0.15,
      benchmark: 0.10,
      load: 0.05,
    }
  }

  updateWeights(weights: Partial<RoutingWeights>): void {
    this.weights = { ...this.weights, ...weights }
  }

  getWeights(): RoutingWeights {
    return { ...this.weights }
  }

  /**
   * Calculate score for a single engine
   */
  calculateEngineScore(
    documentContext: DocumentContext,
    engineContext: EngineContext,
    _config: RoutingConfig
  ): EngineScore {
    const capabilityScore = this.calculateCapabilityScore(documentContext, engineContext)
    const similarityScore = this.calculateSimilarityScore(documentContext, engineContext)
    const performanceScore = this.calculatePerformanceScore(documentContext, engineContext)
    const availabilityScore = this.calculateAvailabilityScore(engineContext)
    const benchmarkScore = this.calculateBenchmarkScore(documentContext, engineContext)
    const loadScore = this.calculateLoadScore(engineContext)

    const totalScore =
      capabilityScore * this.weights.capability +
      similarityScore * this.weights.similarity +
      performanceScore * this.weights.performance +
      availabilityScore * this.weights.availability +
      benchmarkScore * this.weights.benchmark +
      loadScore * this.weights.load

    const confidence = this.calculateConfidence(
      capabilityScore,
      similarityScore,
      availabilityScore,
      engineContext
    )

    const reasons = this.generateReasons(
      documentContext,
      engineContext,
      capabilityScore,
      similarityScore,
      performanceScore,
      availabilityScore,
      benchmarkScore,
      loadScore
    )

    return {
      engineId: engineContext.engineId,
      engineType: engineContext.engineType,
      engineName: engineContext.engineName,
      totalScore,
      capabilityScore,
      similarityScore,
      performanceScore,
      availabilityScore,
      benchmarkScore,
      loadScore,
      confidence,
      reasons,
    }
  }

  /**
   * Calculate scores for all engines
   */
  calculateAllScores(
    documentContext: DocumentContext,
    engineContexts: readonly EngineContext[],
    config: RoutingConfig
  ): EngineScore[] {
    return engineContexts
      .map(engine => this.calculateEngineScore(documentContext, engine, config))
      .sort((a, b) => b.totalScore - a.totalScore)
  }

  /**
   * Calculate capability score (0-1)
   */
  private calculateCapabilityScore(
    documentContext: DocumentContext,
    engineContext: EngineContext
  ): number {
    let score = 0

    // Check if engine supports the operation
    const supportsOperation = engineContext.supportedOperations.some(
      op => op.includes(documentContext.documentType) || op === 'word-to-pdf' || op === 'excel-to-pdf' || op === 'powerpoint-to-pdf'
    )
    if (supportsOperation) score += 0.3

    // Check if engine supports input format
    if (engineContext.supportedFormats.includes(documentContext.inputFormat)) {
      score += 0.2
    }

    // Check file size limit
    if (documentContext.fileSize <= engineContext.maxFileSize) {
      score += 0.2
    }

    // Check page limit
    if (documentContext.pageCount <= engineContext.maxPages) {
      score += 0.15
    }

    // Check complexity support
    const complexitySupport = this.getComplexitySupport(documentContext.complexityLevel, engineContext)
    score += complexitySupport * 0.15

    return Math.min(1, score)
  }

  /**
   * Get complexity support level (0-1)
   */
  private getComplexitySupport(
    complexityLevel: string,
    engineContext: EngineContext
  ): number {
    if (engineContext.engineType === 'libreoffice') {
      switch (complexityLevel) {
        case 'LOW': return 1
        case 'MEDIUM': return 1
        case 'HIGH': return 0.95
        case 'CRITICAL': return 0.85
        default: return 0.5
      }
    }

    if (engineContext.engineType === 'browser') {
      switch (complexityLevel) {
        case 'LOW': return 1
        case 'MEDIUM': return 0.9
        case 'HIGH': return 0.6
        case 'CRITICAL': return 0.3
        default: return 0.5
      }
    }

    return 0.7
  }

  /**
   * Calculate similarity score (0-1)
   */
  private calculateSimilarityScore(
    documentContext: DocumentContext,
    engineContext: EngineContext
  ): number {
    // Base similarity from engine type
    let baseSimilarity = this.getBaseSimilarity(engineContext.engineType, documentContext.complexityLevel)

    // Adjust based on document features
    const featurePenalty = this.calculateFeaturePenalty(documentContext, engineContext)
    baseSimilarity -= featurePenalty

    // Adjust based on benchmark data
    if (engineContext.benchmarkSimilarity > 0) {
      baseSimilarity = (baseSimilarity + engineContext.benchmarkSimilarity) / 2
    }

    // Adjust based on historical similarity
    if (engineContext.averageSimilarity > 0) {
      baseSimilarity = (baseSimilarity + engineContext.averageSimilarity) / 2
    }

    return Math.max(0, Math.min(1, baseSimilarity))
  }

  /**
   * Get base similarity for engine type
   */
  private getBaseSimilarity(engineType: string, complexityLevel: string): number {
    if (engineType === 'libreoffice') {
      switch (complexityLevel) {
        case 'LOW': return 0.92
        case 'MEDIUM': return 0.95
        case 'HIGH': return 0.97
        case 'CRITICAL': return 0.98
        default: return 0.9
      }
    }

    if (engineType === 'browser') {
      switch (complexityLevel) {
        case 'LOW': return 0.88
        case 'MEDIUM': return 0.82
        case 'HIGH': return 0.70
        case 'CRITICAL': return 0.55
        default: return 0.8
      }
    }

    return 0.85
  }

  /**
   * Calculate feature penalty
   */
  private calculateFeaturePenalty(
    documentContext: DocumentContext,
    engineContext: EngineContext
  ): number {
    let penalty = 0

    // Check unsupported features
    if (engineContext.engineType === 'browser') {
      // Browser engine has more limitations
      const complexFeatures = ['SmartArt', 'Charts', 'Animations', 'Macros', 'Embedded Objects']
      for (const feature of complexFeatures) {
        if (documentContext.detectedFeatures.includes(feature)) {
          penalty += 0.05
        }
      }
    }

    // Check unsupported features for any engine
    for (const _feature of documentContext.unsupportedFeatures) {
      if (engineContext.engineType === 'browser') {
        penalty += 0.08
      } else {
        penalty += 0.02
      }
    }

    return Math.min(0.3, penalty)
  }

  /**
   * Calculate performance score (0-1)
   */
  private calculatePerformanceScore(
    documentContext: DocumentContext,
    engineContext: EngineContext
  ): number {
    let score = 1

    // Factor in estimated runtime
    if (documentContext.estimatedRuntimeMs > 0 && engineContext.averageRuntime > 0) {
      const runtimeRatio = engineContext.averageRuntime / documentContext.estimatedRuntimeMs
      if (runtimeRatio < 1) {
        score *= 0.9 + (runtimeRatio * 0.1)
      } else if (runtimeRatio > 2) {
        score *= 0.7
      }
    }

    // Factor in success rate
    if (engineContext.successRate > 0) {
      score *= engineContext.successRate
    }

    // Factor in resource usage
    if (engineContext.resourceUsage > 0.8) {
      score *= 0.8
    } else if (engineContext.resourceUsage > 0.6) {
      score *= 0.9
    }

    return Math.max(0, Math.min(1, score))
  }

  /**
   * Calculate availability score (0-1)
   */
  private calculateAvailabilityScore(engineContext: EngineContext): number {
    if (!engineContext.available) return 0

    let score = 1

    // Factor in health status
    switch (engineContext.healthStatus) {
      case 'healthy':
        score = 1
        break
      case 'degraded':
        score = 0.7
        break
      case 'unhealthy':
        score = 0.3
        break
      case 'unknown':
        score = 0.5
        break
    }

    // Factor in worker availability
    if (engineContext.workerAvailability < 0.2) {
      score *= 0.5
    } else if (engineContext.workerAvailability < 0.5) {
      score *= 0.8
    }

    return Math.max(0, Math.min(1, score))
  }

  /**
   * Calculate benchmark score (0-1)
   */
  private calculateBenchmarkScore(
    _documentContext: DocumentContext,
    engineContext: EngineContext
  ): number {
    if (!engineContext.benchmarkSimilarity && !engineContext.benchmarkRuntime) {
      return 0.5 // Default score when no benchmark data
    }

    let score = 0

    // Factor in benchmark similarity
    if (engineContext.benchmarkSimilarity > 0) {
      score += engineContext.benchmarkSimilarity * 0.6
    }

    // Factor in benchmark runtime (lower is better)
    if (engineContext.benchmarkRuntime > 0) {
      const runtimeScore = Math.max(0, 1 - (engineContext.benchmarkRuntime / 60000))
      score += runtimeScore * 0.4
    }

    return Math.max(0, Math.min(1, score))
  }

  /**
   * Calculate load score (0-1, higher is better = less load)
   */
  private calculateLoadScore(engineContext: EngineContext): number {
    let score = 1

    // Factor in current load
    score *= (1 - engineContext.currentLoad * 0.5)

    // Factor in queue length
    if (engineContext.queueLength > 10) {
      score *= 0.5
    } else if (engineContext.queueLength > 5) {
      score *= 0.7
    } else if (engineContext.queueLength > 0) {
      score *= 0.9
    }

    return Math.max(0, Math.min(1, score))
  }

  /**
   * Calculate confidence level
   */
  private calculateConfidence(
    capabilityScore: number,
    similarityScore: number,
    availabilityScore: number,
    engineContext: EngineContext
  ): number {
    let confidence = (capabilityScore + similarityScore + availabilityScore) / 3

    // Boost confidence for healthy engines
    if (engineContext.healthStatus === 'healthy') {
      confidence = Math.min(1, confidence * 1.1)
    }

    // Reduce confidence for unhealthy engines
    if (engineContext.healthStatus === 'unhealthy') {
      confidence *= 0.6
    }

    // Boost confidence for high success rate
    if (engineContext.successRate > 0.95) {
      confidence = Math.min(1, confidence * 1.05)
    }

    return Math.max(0, Math.min(1, confidence))
  }

  /**
   * Generate reasons for the score
   */
  private generateReasons(
    documentContext: DocumentContext,
    engineContext: EngineContext,
    capabilityScore: number,
    similarityScore: number,
    performanceScore: number,
    availabilityScore: number,
    _benchmarkScore: number,
    loadScore: number
  ): string[] {
    const reasons: string[] = []

    if (capabilityScore > 0.8) {
      reasons.push('Engine supports all required features')
    } else if (capabilityScore < 0.5) {
      reasons.push('Engine has limited feature support')
    }

    if (similarityScore > 0.9) {
      reasons.push('High expected similarity')
    } else if (similarityScore < 0.7) {
      reasons.push('Lower expected similarity for this document type')
    }

    if (performanceScore > 0.9) {
      reasons.push('Fast conversion expected')
    } else if (performanceScore < 0.7) {
      reasons.push('Slower conversion expected')
    }

    if (availabilityScore < 0.5) {
      reasons.push('Engine has limited availability')
    }

    if (loadScore < 0.5) {
      reasons.push('Engine is currently under load')
    }

    if (engineContext.benchmarkSimilarity > 0.95) {
      reasons.push('Strong historical benchmark performance')
    }

    // Check for specific document features
    if (documentContext.detectedFeatures.includes('SmartArt') && engineContext.engineType === 'browser') {
      reasons.push('SmartArt may not render correctly in browser engine')
    }

    if (documentContext.detectedFeatures.includes('Charts') && engineContext.engineType === 'browser') {
      reasons.push('Charts may have limited support in browser engine')
    }

    if (documentContext.complexityLevel === 'HIGH' || documentContext.complexityLevel === 'CRITICAL') {
      if (engineContext.engineType === 'libreoffice') {
        reasons.push('LibreOffice recommended for complex documents')
      } else if (engineContext.engineType === 'browser') {
        reasons.push('Browser engine may struggle with complex documents')
      }
    }

    return reasons
  }
}

// ============================================================
// Intelligent Routing Engine
// Main engine for automatic engine selection
// ============================================================

import type {
  RoutingRequest,
  RoutingDecision,
  RoutingReport,
  RoutingResult,
  DocumentContext,
  EngineContext,
  RoutingConfig,
  
  EngineScore,
} from './RoutingTypes'
import type { EngineType, ConversionOperation } from '../lib/engineFramework/EngineTypes'
import type { ComplexityLevel, OfficeDocumentType } from '../lib/featureDetection/FeatureTypes'
import { createRoutingConfig, getModeConfig, mergeRoutingConfig } from './RoutingConfig'
import { RoutingEventEmitter, routingEventEmitter } from './RoutingEvents'
import { EngineScorer } from './EngineScorer'
import { RoutingRules } from './RoutingRules'
import { createRoutingStrategy } from './RoutingStrategy'
import { createRoutingDecision, createRoutingReport } from './RoutingDecision'
import { RoutingValidator } from './RoutingValidator'

export class IntelligentRoutingEngine {
  private config: RoutingConfig
  private rules: RoutingRules
  private scorer: EngineScorer
  private events: RoutingEventEmitter
  private validator: RoutingValidator
  private engineContexts: Map<string, EngineContext> = new Map()

  constructor(config?: Partial<RoutingConfig>) {
    this.config = createRoutingConfig(config)
    this.rules = new RoutingRules()
    this.scorer = new EngineScorer(this.config.weights)
    this.events = routingEventEmitter
    this.validator = new RoutingValidator()
  }

  /**
   * Update routing configuration
   */
  updateConfig(config: Partial<RoutingConfig>): void {
    this.config = mergeRoutingConfig(this.config, config)
    if (config.weights) {
      this.scorer.updateWeights(config.weights)
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): RoutingConfig {
    return { ...this.config }
  }

  /**
   * Register an engine context
   */
  registerEngine(context: EngineContext): void {
    this.engineContexts.set(context.engineId, context)
  }

  /**
   * Unregister an engine
   */
  unregisterEngine(engineId: string): boolean {
    return this.engineContexts.delete(engineId)
  }

  /**
   * Get all registered engine contexts
   */
  getEngineContexts(): readonly EngineContext[] {
    return Array.from(this.engineContexts.values())
  }

  /**
   * Get engine context by ID
   */
  getEngineContext(engineId: string): EngineContext | undefined {
    return this.engineContexts.get(engineId)
  }

  /**
   * Select the best engine for a conversion request
   */
  async selectEngine(request: RoutingRequest): Promise<RoutingResult> {
    const startTime = Date.now()
    const requestId = crypto.randomUUID()

    try {
      // Emit routing started event
      this.events.emitRoutingStarted(requestId, request.inputFormat, request.operation)

      // Validate request
      const requestValidation = this.validator.validateRequest(request)
      if (!requestValidation.valid) {
        throw new Error(`Invalid request: ${requestValidation.errors.join(', ')}`)
      }

      // Create document context from request
      const documentContext = this.createDocumentContext(request)

      // Validate document context
      const docValidation = this.validator.validateDocumentContext(documentContext)
      if (!docValidation.valid) {
        throw new Error(`Invalid document context: ${docValidation.errors.join(', ')}`)
      }

      // Get available engines
      const engineContexts = this.getAvailableEngines(request.operation)
      if (engineContexts.length === 0) {
        throw new Error('No engines available for this operation')
      }

      // Apply routing mode
      const routingMode = request.routingMode || this.config.mode
      const modeConfig = getModeConfig(routingMode)
      const effectiveConfig = mergeRoutingConfig(this.config, modeConfig)

      // Check for rule-based routing first
      const ruleAction = this.rules.evaluateRules(documentContext, engineContexts, routingMode)

      let selectedEngine: EngineScore
      let allScores: EngineScore[]

      if (ruleAction) {
        // Use rule-based selection
        const ruleEngine = engineContexts.find(e => e.engineType === ruleAction.engine)
        if (ruleEngine) {
          this.events.emitRuleApplied(requestId, 'rule-based', ruleAction.reason, ruleEngine.engineId)

          const ruleScore: EngineScore = {
            engineId: ruleEngine.engineId,
            engineType: ruleEngine.engineType,
            engineName: ruleEngine.engineName,
            totalScore: ruleAction.confidence,
            capabilityScore: ruleAction.confidence,
            similarityScore: ruleAction.confidence,
            performanceScore: ruleAction.confidence,
            availabilityScore: 1,
            benchmarkScore: 0.5,
            loadScore: 1,
            confidence: ruleAction.confidence,
            reasons: [ruleAction.reason],
          }

          selectedEngine = ruleScore
          allScores = [ruleScore]
        } else {
          // Fall back to scoring
          allScores = this.calculateScores(documentContext, engineContexts, effectiveConfig)
          selectedEngine = allScores[0]
        }
      } else {
        // Use scoring-based selection
        allScores = this.calculateScores(documentContext, engineContexts, effectiveConfig)
        selectedEngine = allScores[0]
      }

      // Validate selection
      const selectedContext = this.engineContexts.get(selectedEngine.engineId)
      if (selectedContext) {
        const engineValidation = this.validator.validateEngineContext(selectedContext)
        if (!engineValidation.valid) {
          throw new Error(`Selected engine validation failed: ${engineValidation.errors.join(', ')}`)
        }
      }

      // Find fallback engine
      const fallbackEngine = allScores.length > 1 ? allScores[1] : null

      // Create decision
      const processingTimeMs = Date.now() - startTime
      const decision = createRoutingDecision(
        requestId,
        documentContext,
        selectedEngine,
        allScores,
        fallbackEngine,
        routingMode,
        processingTimeMs
      )

      // Create report
      const report = createRoutingReport(decision, processingTimeMs)

      // Emit events
      this.events.emitEngineSelected(
        requestId,
        selectedEngine.engineId,
        selectedEngine.engineType,
        selectedEngine.totalScore,
        selectedEngine.reasons
      )

      this.events.emitRoutingCompleted(
        requestId,
        selectedEngine.engineName,
        selectedEngine.confidence,
        processingTimeMs
      )

      // Validate decision
      const decisionValidation = this.validator.validateDecision(
        decision,
        engineContexts
      )

      if (decisionValidation.warnings.length > 0) {
        for (const warning of decisionValidation.warnings) {
          console.warn(`[Routing] ${warning}`)
        }
      }

      return {
        success: true,
        decision,
        report,
        processingTimeMs,
      }
    } catch (error) {
      const processingTimeMs = Date.now() - startTime
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      this.events.emitRoutingFailed(requestId, errorMessage, [])

      return {
        success: false,
        decision: this.createFailedDecision(requestId, request, errorMessage),
        report: this.createFailedReport(requestId, request, errorMessage),
        error: errorMessage,
        processingTimeMs,
      }
    }
  }

  /**
   * Calculate scores for all engines
   */
  calculateScores(
    documentContext: DocumentContext,
    engineContexts: readonly EngineContext[],
    config?: RoutingConfig
  ): EngineScore[] {
    const effectiveConfig = config || this.config
    const strategy = createRoutingStrategy(effectiveConfig.mode)
    return strategy.selectEngine(documentContext, engineContexts, effectiveConfig)
  }

  /**
   * Evaluate capabilities for a document
   */
  evaluateCapabilities(documentContext: DocumentContext): {
    supportedEngines: string[]
    recommendedEngine: string
    confidence: number
  } {
    const engineContexts = this.getAvailableEngines('word-to-pdf')
    const scores = this.calculateScores(documentContext, engineContexts)

    return {
      supportedEngines: scores.filter(s => s.capabilityScore > 0.5).map(s => s.engineName),
      recommendedEngine: scores[0]?.engineName || 'None',
      confidence: scores[0]?.confidence || 0,
    }
  }

  /**
   * Evaluate complexity of a document
   */
  evaluateComplexity(documentContext: DocumentContext): {
    level: ComplexityLevel
    score: number
    recommendedEngine: EngineType
  } {
    const level = documentContext.complexityLevel
    const score = documentContext.complexityScore

    let recommendedEngine: EngineType = 'browser'
    if (level === 'HIGH' || level === 'CRITICAL') {
      recommendedEngine = 'libreoffice'
    } else if (level === 'MEDIUM' && documentContext.fileSize > 10 * 1024 * 1024) {
      recommendedEngine = 'libreoffice'
    }

    return { level, score, recommendedEngine }
  }

  /**
   * Estimate similarity for an engine
   */
  estimateSimilarity(
    documentContext: DocumentContext,
    engineType: EngineType
  ): number {
    const engineContext = this.createMockEngineContext(engineType)
    const score = this.scorer.calculateEngineScore(documentContext, engineContext, this.config)
    return score.similarityScore
  }

  /**
   * Estimate runtime for an engine
   */
  estimateRuntime(
    documentContext: DocumentContext,
    engineType: EngineType
  ): number {
    const baseRuntime = documentContext.estimatedRuntimeMs

    // Adjust based on engine type
    switch (engineType) {
      case 'browser':
        return Math.round(baseRuntime * 0.8)
      case 'libreoffice':
        return Math.round(baseRuntime * 1.2)
      default:
        return baseRuntime
    }
  }

  /**
   * Determine fallback engine
   */
  determineFallback(
    primaryEngine: EngineType,
    _documentContext: DocumentContext
  ): EngineType {
    if (primaryEngine === 'libreoffice') {
      return 'browser'
    }
    return 'libreoffice'
  }

  /**
   * Generate decision report
   */
  generateDecisionReport(decision: RoutingDecision): string {
    const report = createRoutingReport(decision, 0)
    return this.formatReport(report)
  }

  /**
   * Get routing statistics
   */
  getStatistics(): {
    totalDecisions: number
    engineDistribution: Record<string, number>
    averageConfidence: number
  } {
    // This would be implemented with actual tracking
    return {
      totalDecisions: 0,
      engineDistribution: {},
      averageConfidence: 0,
    }
  }

  /**
   * Add a custom routing rule
   */
  addRule(rule: import('./RoutingTypes').RoutingRule): void {
    this.rules.addRule(rule)
  }

  /**
   * Get all routing rules
   */
  getRules(): readonly import('./RoutingTypes').RoutingRule[] {
    return this.rules.getRules()
  }

  // ============================================================
  // Private Methods
  // ============================================================

  private createDocumentContext(request: RoutingRequest): DocumentContext {
    // Parse document type from input format
    const documentType = this.parseDocumentType(request.inputFormat)

    // Create basic context (in production, this would analyze the actual document)
    return {
      documentType,
      inputFormat: request.inputFormat,
      outputFormat: request.outputFormat,
      fileSize: this.getDataSize(request.data),
      pageCount: 1,
      slideCount: documentType === 'pptx' ? 1 : 0,
      worksheetCount: documentType === 'xlsx' ? 1 : 0,
      complexityLevel: 'LOW',
      complexityScore: 10,
      detectedFeatures: [],
      unsupportedFeatures: [],
      estimatedMemoryMB: 50,
      estimatedRuntimeMs: 2000,
    }
  }

  private parseDocumentType(format: string): OfficeDocumentType {
    const lowerFormat = format.toLowerCase()
    if (lowerFormat.includes('doc') || lowerFormat === 'docx' || lowerFormat === 'doc') {
      return 'docx'
    }
    if (lowerFormat.includes('xls') || lowerFormat === 'xlsx' || lowerFormat === 'xls') {
      return 'xlsx'
    }
    if (lowerFormat.includes('ppt') || lowerFormat === 'pptx' || lowerFormat === 'ppt') {
      return 'pptx'
    }
    return 'docx'
  }

  private getDataSize(data: ArrayBuffer | Uint8Array | string): number {
    if (data instanceof ArrayBuffer) {
      return data.byteLength
    }
    if (data instanceof Uint8Array) {
      return data.length
    }
    return data.length * 2 // UTF-16 estimation
  }

  private getAvailableEngines(operation: ConversionOperation): EngineContext[] {
    return Array.from(this.engineContexts.values()).filter(ctx => {
      if (!ctx.available) return false
      if (ctx.healthStatus === 'unhealthy') return false
      return ctx.supportedOperations.some(op => op === operation || op.includes(operation.split('-')[0]))
    })
  }

  private createMockEngineContext(engineType: EngineType): EngineContext {
    return {
      engineId: `${engineType}-mock`,
      engineType,
      engineName: engineType.charAt(0).toUpperCase() + engineType.slice(1),
      available: true,
      healthStatus: 'healthy',
      currentLoad: 0.3,
      queueLength: 0,
      workerAvailability: 0.8,
      averageRuntime: 2000,
      averageSimilarity: 0.9,
      successRate: 0.95,
      failureRate: 0.05,
      resourceUsage: 0.4,
      supportedOperations: ['word-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf'],
      supportedFormats: ['docx', 'xlsx', 'pptx', 'pdf'],
      maxFileSize: 200 * 1024 * 1024,
      maxPages: 1000,
      benchmarkSimilarity: 0.92,
      benchmarkRuntime: 2500,
      benchmarkMemoryUsage: 100,
    }
  }

  private createFailedDecision(
    requestId: string,
    request: RoutingRequest,
    error: string
  ): RoutingDecision {
    return {
      requestId,
      documentType: this.parseDocumentType(request.inputFormat),
      complexity: 'UNKNOWN' as ComplexityLevel,
      recommendedEngine: 'None',
      selectedEngine: 'None',
      selectedEngineType: 'browser',
      estimatedSimilarity: 0,
      estimatedRuntime: 0,
      fallbackEngine: 'None',
      fallbackEngineType: 'browser',
      decisionConfidence: 0,
      routingReason: [`Routing failed: ${error}`],
      allScores: [],
      timestamp: new Date(),
      routingMode: request.routingMode || this.config.mode,
    }
  }

  private createFailedReport(
    requestId: string,
    request: RoutingRequest,
    error: string
  ): RoutingReport {
    return {
      requestId,
      documentType: this.parseDocumentType(request.inputFormat),
      complexity: 'UNKNOWN' as ComplexityLevel,
      fileSize: 0,
      pageCount: 0,
      selectedEngine: 'None',
      selectedEngineType: 'browser',
      estimatedSimilarity: 0,
      estimatedRuntime: 0,
      fallbackEngine: 'None',
      decisionConfidence: 0,
      routingReason: [`Routing failed: ${error}`],
      allScores: [],
      routingMode: request.routingMode || this.config.mode,
      timestamp: new Date(),
      processingTimeMs: 0,
      alternativeEngines: [],
    }
  }

  private formatReport(report: RoutingReport): string {
    const lines = [
      '═══════════════════════════════════════════════════════════════',
      '                    ROUTING DECISION REPORT                   ',
      '═══════════════════════════════════════════════════════════════',
      '',
      `  Document Type:      ${report.documentType}`,
      `  Complexity:         ${report.complexity}`,
      `  Routing Mode:       ${report.routingMode}`,
      '',
      '───────────────────────────────────────────────────────────────',
      '  SELECTED ENGINE',
      '───────────────────────────────────────────────────────────────',
      `  Engine:             ${report.selectedEngine}`,
      `  Type:               ${report.selectedEngineType}`,
      `  Confidence:         ${(report.decisionConfidence * 100).toFixed(1)}%`,
      `  Est. Similarity:    ${(report.estimatedSimilarity * 100).toFixed(1)}%`,
      `  Est. Runtime:       ${report.estimatedRuntime}ms`,
      '',
      '───────────────────────────────────────────────────────────────',
      '  ROUTING REASONS',
      '───────────────────────────────────────────────────────────────',
      ...report.routingReason.map(r => `  • ${r}`),
      '',
      '═══════════════════════════════════════════════════════════════',
      `  Timestamp:          ${report.timestamp.toISOString()}`,
      '═══════════════════════════════════════════════════════════════',
    ]

    return lines.join('\n')
  }
}

/**
 * Factory function to create IntelligentRoutingEngine
 */
export function createIntelligentRoutingEngine(
  config?: Partial<RoutingConfig>
): IntelligentRoutingEngine {
  return new IntelligentRoutingEngine(config)
}

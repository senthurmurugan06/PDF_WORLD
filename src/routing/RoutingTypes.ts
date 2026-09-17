// ============================================================
// Routing Types
// Type definitions for Intelligent Auto-Routing Engine
// ============================================================

import type { EngineType, ConversionOperation } from '../lib/engineFramework/EngineTypes'
import type { ComplexityLevel, OfficeDocumentType } from '../lib/featureDetection/FeatureTypes'

// ============================================================
// Routing Modes
// ============================================================

export type RoutingMode =
  | 'automatic'
  | 'quality_priority'
  | 'speed_priority'
  | 'offline_only'
  | 'enterprise_quality'
  | 'manual_override'

// ============================================================
// Document Context
// ============================================================

export interface DocumentContext {
  readonly documentType: OfficeDocumentType
  readonly inputFormat: string
  readonly outputFormat: string
  readonly fileSize: number
  readonly pageCount: number
  readonly slideCount: number
  readonly worksheetCount: number
  readonly complexityLevel: ComplexityLevel
  readonly complexityScore: number
  readonly detectedFeatures: readonly string[]
  readonly unsupportedFeatures: readonly string[]
  readonly estimatedMemoryMB: number
  readonly estimatedRuntimeMs: number
}

// ============================================================
// Engine Context
// ============================================================

export interface EngineContext {
  readonly engineId: string
  readonly engineType: EngineType
  readonly engineName: string
  readonly available: boolean
  readonly healthStatus: 'healthy' | 'degraded' | 'unhealthy' | 'unknown'
  readonly currentLoad: number
  readonly queueLength: number
  readonly workerAvailability: number
  readonly averageRuntime: number
  readonly averageSimilarity: number
  readonly successRate: number
  readonly failureRate: number
  readonly resourceUsage: number
  readonly supportedOperations: readonly ConversionOperation[]
  readonly supportedFormats: readonly string[]
  readonly maxFileSize: number
  readonly maxPages: number
  readonly benchmarkSimilarity: number
  readonly benchmarkRuntime: number
  readonly benchmarkMemoryUsage: number
}

// ============================================================
// Routing Request
// ============================================================

export interface RoutingRequest {
  readonly operation: ConversionOperation
  readonly inputFormat: string
  readonly outputFormat: string
  readonly data: ArrayBuffer | Uint8Array | string
  readonly options?: Record<string, unknown>
  readonly qualityTarget?: number
  readonly similarityTarget?: number
  readonly preferredEngine?: EngineType
  readonly routingMode?: RoutingMode
  readonly timeout?: number
}

// ============================================================
// Engine Score
// ============================================================

export interface EngineScore {
  readonly engineId: string
  readonly engineType: EngineType
  readonly engineName: string
  readonly totalScore: number
  readonly capabilityScore: number
  readonly similarityScore: number
  readonly performanceScore: number
  readonly availabilityScore: number
  readonly benchmarkScore: number
  readonly loadScore: number
  readonly confidence: number
  readonly reasons: readonly string[]
}

// ============================================================
// Routing Decision
// ============================================================

export interface RoutingDecision {
  readonly requestId: string
  readonly documentType: OfficeDocumentType
  readonly complexity: ComplexityLevel
  readonly recommendedEngine: string
  readonly selectedEngine: string
  readonly selectedEngineType: EngineType
  readonly estimatedSimilarity: number
  readonly estimatedRuntime: number
  readonly fallbackEngine: string
  readonly fallbackEngineType: EngineType
  readonly decisionConfidence: number
  readonly routingReason: readonly string[]
  readonly allScores: readonly EngineScore[]
  readonly timestamp: Date
  readonly routingMode: RoutingMode
}

// ============================================================
// Routing Report
// ============================================================

export interface RoutingReport {
  readonly requestId: string
  readonly documentType: OfficeDocumentType
  readonly complexity: ComplexityLevel
  readonly fileSize: number
  readonly pageCount: number
  readonly selectedEngine: string
  readonly selectedEngineType: EngineType
  readonly estimatedSimilarity: number
  readonly estimatedRuntime: number
  readonly fallbackEngine: string
  readonly decisionConfidence: number
  readonly routingReason: readonly string[]
  readonly allScores: readonly EngineScore[]
  readonly routingMode: RoutingMode
  readonly timestamp: Date
  readonly processingTimeMs: number
  readonly alternativeEngines: readonly string[]
}

// ============================================================
// Routing Rules
// ============================================================

export interface RoutingRule {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly priority: number
  readonly enabled: boolean
  readonly conditions: readonly RoutingCondition[]
  readonly action: RoutingAction
}

export interface RoutingCondition {
  readonly field: string
  readonly operator: 'equals' | 'not_equals' | 'greater_than' | 'less_than' | 'in' | 'not_in' | 'contains' | 'not_contains'
  readonly value: unknown
}

export interface RoutingAction {
  readonly engine: EngineType
  readonly reason: string
  readonly confidence: number
}

// ============================================================
// Routing Strategy
// ============================================================

export interface RoutingStrategy {
  readonly name: string
  readonly description: string
  selectEngine(
    documentContext: DocumentContext,
    engineContexts: readonly EngineContext[],
    config: RoutingConfig
  ): EngineScore[]
}

// ============================================================
// Routing Configuration
// ============================================================

export interface RoutingConfig {
  readonly mode: RoutingMode
  readonly defaultEngine: EngineType
  readonly fallbackEngine: EngineType
  readonly similarityThreshold: number
  readonly maximumRuntimeMs: number
  readonly minimumConfidence: number
  readonly enableBenchmarking: boolean
  readonly enableFallback: boolean
  readonly maxRetries: number
  readonly weights: RoutingWeights
  readonly enginePriorities: readonly EnginePriorityConfig[]
}

export interface RoutingWeights {
  readonly capability: number
  readonly similarity: number
  readonly performance: number
  readonly availability: number
  readonly benchmark: number
  readonly load: number
}

export interface EnginePriorityConfig {
  readonly engineType: EngineType
  readonly priority: number
  readonly weight: number
}

// ============================================================
// Routing Event Types
// ============================================================

export type RoutingEventType =
  | 'RoutingStarted'
  | 'RoutingCompleted'
  | 'EngineSelected'
  | 'FallbackTriggered'
  | 'RoutingFailed'
  | 'ScoreCalculated'
  | 'RuleApplied'

export interface RoutingEvent {
  readonly type: RoutingEventType
  readonly requestId: string
  readonly timestamp: Date
  readonly data?: Record<string, unknown>
}

// ============================================================
// Routing Validation
// ============================================================

export interface RoutingValidation {
  readonly valid: boolean
  readonly errors: readonly string[]
  readonly warnings: readonly string[]
}

// ============================================================
// Engine Health Status
// ============================================================

export interface EngineHealthStatus {
  readonly engineId: string
  readonly status: 'healthy' | 'degraded' | 'unhealthy' | 'unknown'
  readonly latency: number
  readonly queueLength: number
  readonly workerAvailability: number
  readonly averageRuntime: number
  readonly averageSimilarity: number
  readonly failureRate: number
  readonly lastHealthCheck: Date
}

// ============================================================
// Benchmark Data
// ============================================================

export interface BenchmarkData {
  readonly engineId: string
  readonly documentType: OfficeDocumentType
  readonly complexity: ComplexityLevel
  readonly averageSimilarity: number
  readonly averageRuntime: number
  readonly averageMemoryUsage: number
  readonly successRate: number
  readonly failureCount: number
  readonly totalAttempts: number
  readonly lastUpdated: Date
}

// ============================================================
// Routing Result
// ============================================================

export interface RoutingResult {
  readonly success: boolean
  readonly decision: RoutingDecision
  readonly report: RoutingReport
  readonly error?: string
  readonly processingTimeMs: number
}

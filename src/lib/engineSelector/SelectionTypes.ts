/**
 * Engine Selector Types
 *
 * Core type definitions for the Intelligent Engine Selector subsystem.
 */

import type {
  DocumentAnalysis,
  ConversionEngineType,
} from '../analyzers/types';
import type {
  ComplexityResult,
} from '../complexityAnalyzer/ComplexityTypes';
import type {
  EngineRegistration,
  SupportedOperation,
  PerformanceLevel,
} from '../engineCapabilityRegistry/RegistryTypes';

// Re-export types
export type { EngineRegistration, SupportedOperation };

// ── Conversion Profiles ─────────────────────────────────────────

export type ConversionProfile =
  | 'fast'
  | 'balanced'
  | 'high_quality'
  | 'enterprise'
  | 'lossless'
  | 'custom';

export interface ProfileWeights {
  readonly layoutFidelity: number;
  readonly conversionAccuracy: number;
  readonly processingSpeed: number;
  readonly currentLoad: number;
  readonly engineHealth: number;
  readonly memoryUsage: number;
  readonly queueLength: number;
}

// ── Selection Configuration ─────────────────────────────────────

export interface SelectionConfig {
  readonly maxQueueLength: number;
  readonly qualityThreshold: number;
  readonly fallbackOrder: readonly ConversionEngineType[];
  readonly timeoutMs: number;
  readonly retryCount: number;
  readonly enableLearning: boolean;
  readonly weights: ProfileWeights;
}

// ── Selection Input ─────────────────────────────────────────────

export interface SelectionInput {
  readonly documentAnalysis: DocumentAnalysis;
  readonly complexityResult: ComplexityResult;
  readonly operation: SupportedOperation;
  readonly profile: ConversionProfile;
  readonly systemResources: SystemResources;
  readonly userPreferences?: UserPreferences;
}

// ── System Resources ────────────────────────────────────────────

export interface SystemResources {
  readonly availableMemoryMB: number;
  readonly totalMemoryMB: number;
  readonly cpuUsage: number; // 0-1
  readonly activeJobs: number;
  readonly maxConcurrentJobs: number;
  readonly timestamp: Date;
}

// ── User Preferences ────────────────────────────────────────────

export interface UserPreferences {
  readonly preferOffline?: boolean;
  readonly preferSpeed?: boolean;
  readonly preferQuality?: boolean;
  readonly maxProcessingTimeMs?: number;
  readonly excludedEngines?: readonly string[];
  readonly preferredEngines?: readonly string[];
  readonly requiredLanguages?: readonly string[];
}

// ── Selection Result ────────────────────────────────────────────

export interface SelectionResult {
  readonly selectedEngine: EngineRegistration;
  readonly selectionReason: string;
  readonly selectionScore: number;
  readonly alternativeEngines: readonly RankedEngine[];
  readonly estimatedConversionTime: number;
  readonly estimatedMemory: number;
  readonly estimatedCPU: PerformanceLevel;
  readonly expectedQuality: number;
  readonly expectedLayoutFidelity: number;
  readonly expectedSuccessRate: number;
  readonly warnings: readonly SelectionWarning[];
  readonly selectionDurationMs: number;
}

// ── Ranked Engine ───────────────────────────────────────────────

export interface RankedEngine {
  readonly engine: EngineRegistration;
  readonly score: number;
  readonly reason: string;
  readonly factors: readonly ScoringFactor[];
}

// ── Scoring Factor ──────────────────────────────────────────────

export interface ScoringFactor {
  readonly name: string;
  readonly weight: number;
  readonly value: number;
  readonly score: number;
  readonly description: string;
}

// ── Selection Warning ───────────────────────────────────────────

export interface SelectionWarning {
  readonly severity: 'info' | 'warning' | 'error';
  readonly code: string;
  readonly message: string;
  readonly engineId?: string;
}

// ── Selection Rule ──────────────────────────────────────────────

export interface SelectionRule {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly priority: number;
  readonly evaluate: (context: SelectionContext) => SelectionRuleResult;
}

export interface SelectionContext {
  readonly input: SelectionInput;
  readonly rankedEngines: readonly RankedEngine[];
  readonly systemResources: SystemResources;
}

export interface SelectionRuleResult {
  readonly triggered: boolean;
  readonly action: 'select' | 'reject' | 'boost' | 'penalize';
  readonly targetEngineId?: string;
  readonly reason: string;
  readonly scoreAdjustment?: number;
}

// ── Fallback Plan ───────────────────────────────────────────────

export interface FallbackPlan {
  readonly primary: EngineRegistration;
  readonly secondary: EngineRegistration | null;
  readonly tertiary: EngineRegistration | null;
  readonly emergency: EngineRegistration | null;
  readonly retryStrategy: RetryStrategy;
}

export interface RetryStrategy {
  readonly maxRetries: number;
  readonly retryDelayMs: number;
  readonly backoffMultiplier: number;
  readonly timeoutMs: number;
}

// ── Engine Historical Stats ─────────────────────────────────────

export interface EngineHistoricalStats {
  readonly engineId: string;
  readonly totalJobs: number;
  readonly successCount: number;
  readonly failureCount: number;
  readonly successRate: number;
  readonly averageProcessingTimeMs: number;
  readonly averageQualityScore: number;
  readonly averageSimilarityScore: number;
  readonly retryCount: number;
  readonly averageMemoryUsageMB: number;
  readonly averageCPUUsage: number;
  readonly lastUsed: Date;
}

// ── Selection Event ─────────────────────────────────────────────

export type SelectionEventType =
  | 'engine_selected'
  | 'engine_rejected'
  | 'fallback_started'
  | 'fallback_completed'
  | 'selection_failed'
  | 'quality_threshold_exceeded';

export interface SelectionEvent {
  readonly type: SelectionEventType;
  readonly engineId: string;
  readonly timestamp: Date;
  readonly data?: Record<string, unknown>;
}

export type SelectionEventListener = (event: SelectionEvent) => void;

// ── Selection Log Entry ─────────────────────────────────────────

export type SelectionLogLevel = 'info' | 'warn' | 'error' | 'debug';

export interface SelectionLogEntry {
  readonly timestamp: Date;
  readonly level: SelectionLogLevel;
  readonly message: string;
  readonly engineId?: string;
  readonly data?: Record<string, unknown>;
}

// ── Selection Statistics ────────────────────────────────────────

export interface SelectionStatistics {
  readonly totalSelections: number;
  readonly averageSelectionTimeMs: number;
  readonly engineDistribution: Record<string, number>;
  readonly profileDistribution: Record<ConversionProfile, number>;
  readonly averageScore: number;
  readonly fallbackRate: number;
}

// ── Default Configuration ───────────────────────────────────────

export const DEFAULT_SELECTION_CONFIG: SelectionConfig = {
  maxQueueLength: 10,
  qualityThreshold: 0.7,
  fallbackOrder: ['client', 'local', 'cloud', 'enterprise'],
  timeoutMs: 30000,
  retryCount: 2,
  enableLearning: true,
  weights: {
    layoutFidelity: 0.35,
    conversionAccuracy: 0.25,
    processingSpeed: 0.15,
    currentLoad: 0.1,
    engineHealth: 0.05,
    memoryUsage: 0.05,
    queueLength: 0.05,
  },
};

// ── Default Profiles ────────────────────────────────────────────

export const DEFAULT_PROFILES: Record<ConversionProfile, ProfileWeights> = {
  fast: {
    layoutFidelity: 0.15,
    conversionAccuracy: 0.15,
    processingSpeed: 0.45,
    currentLoad: 0.1,
    engineHealth: 0.05,
    memoryUsage: 0.05,
    queueLength: 0.05,
  },
  balanced: {
    layoutFidelity: 0.3,
    conversionAccuracy: 0.25,
    processingSpeed: 0.2,
    currentLoad: 0.1,
    engineHealth: 0.05,
    memoryUsage: 0.05,
    queueLength: 0.05,
  },
  high_quality: {
    layoutFidelity: 0.45,
    conversionAccuracy: 0.3,
    processingSpeed: 0.05,
    currentLoad: 0.1,
    engineHealth: 0.05,
    memoryUsage: 0.0,
    queueLength: 0.05,
  },
  enterprise: {
    layoutFidelity: 0.4,
    conversionAccuracy: 0.3,
    processingSpeed: 0.1,
    currentLoad: 0.05,
    engineHealth: 0.05,
    memoryUsage: 0.05,
    queueLength: 0.05,
  },
  lossless: {
    layoutFidelity: 0.5,
    conversionAccuracy: 0.35,
    processingSpeed: 0.0,
    currentLoad: 0.05,
    engineHealth: 0.05,
    memoryUsage: 0.0,
    queueLength: 0.05,
  },
  custom: {
    layoutFidelity: 0.3,
    conversionAccuracy: 0.25,
    processingSpeed: 0.2,
    currentLoad: 0.1,
    engineHealth: 0.05,
    memoryUsage: 0.05,
    queueLength: 0.05,
  },
};

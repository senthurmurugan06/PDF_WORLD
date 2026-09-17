/**
 * Engine Metadata
 *
 * Helper functions for creating and validating engine metadata.
 */

import type {
  EngineMetadata,
  EngineRegistration,
  EngineCapabilities,
  PerformanceProfile,
  QualityProfile,
  EngineHealth,
} from './RegistryTypes';
import {
  DEFAULT_CAPABILITIES,
  DEFAULT_PERFORMANCE,
  DEFAULT_QUALITY,
  DEFAULT_HEALTH,
} from './RegistryTypes';

// ── Create Engine Metadata ──────────────────────────────────────

export function createEngineMetadata(params: {
  engineId: string;
  engineName: string;
  engineVersion: string;
  vendor: string;
  engineType: EngineMetadata['engineType'];
  description: string;
  enabled?: boolean;
}): EngineMetadata {
  return {
    engineId: params.engineId,
    engineName: params.engineName,
    engineVersion: params.engineVersion,
    vendor: params.vendor,
    engineType: params.engineType,
    description: params.description,
    enabled: params.enabled ?? true,
  };
}

// ── Create Engine Registration ──────────────────────────────────

export function createEngineRegistration(params: {
  metadata: EngineMetadata;
  capabilities?: Partial<EngineCapabilities>;
  performance?: Partial<PerformanceProfile>;
  quality?: Partial<QualityProfile>;
  health?: Partial<EngineHealth>;
}): EngineRegistration {
  const now = new Date();

  return {
    metadata: params.metadata,
    capabilities: { ...DEFAULT_CAPABILITIES, ...params.capabilities },
    performance: { ...DEFAULT_PERFORMANCE, ...params.performance },
    quality: { ...DEFAULT_QUALITY, ...params.quality },
    health: { ...DEFAULT_HEALTH, ...params.health, lastChecked: now, lastHealthy: now },
    registeredAt: now,
    updatedAt: now,
  };
}

// ── Validate Engine Metadata ────────────────────────────────────

export function validateEngineMetadata(metadata: EngineMetadata): readonly string[] {
  const errors: string[] = [];

  if (!metadata.engineId || metadata.engineId.trim().length === 0) {
    errors.push('engineId is required');
  }

  if (!metadata.engineName || metadata.engineName.trim().length === 0) {
    errors.push('engineName is required');
  }

  if (!metadata.engineVersion || metadata.engineVersion.trim().length === 0) {
    errors.push('engineVersion is required');
  }

  if (!metadata.vendor || metadata.vendor.trim().length === 0) {
    errors.push('vendor is required');
  }

  if (!metadata.engineType) {
    errors.push('engineType is required');
  }

  if (!metadata.description || metadata.description.trim().length === 0) {
    errors.push('description is required');
  }

  return errors;
}

// ── Validate Engine Capabilities ────────────────────────────────

export function validateEngineCapabilities(capabilities: EngineCapabilities): readonly string[] {
  const errors: string[] = [];

  if (capabilities.maximumFileSize <= 0) {
    errors.push('maximumFileSize must be positive');
  }

  if (capabilities.maximumPages <= 0) {
    errors.push('maximumPages must be positive');
  }

  if (capabilities.supportedFormats.length === 0) {
    errors.push('At least one supported format is required');
  }

  if (capabilities.supportedOperations.length === 0) {
    errors.push('At least one supported operation is required');
  }

  return errors;
}

// ── Validate Engine Registration ────────────────────────────────

export function validateEngineRegistration(registration: EngineRegistration): readonly string[] {
  const errors: string[] = [
    ...validateEngineMetadata(registration.metadata),
    ...validateEngineCapabilities(registration.capabilities),
  ];

  if (registration.performance.averageProcessingTimeMs < 0) {
    errors.push('averageProcessingTimeMs must be non-negative');
  }

  if (registration.performance.averageMemoryUsageMB < 0) {
    errors.push('averageMemoryUsageMB must be non-negative');
  }

  if (registration.performance.historicalSuccessRate < 0 || registration.performance.historicalSuccessRate > 1) {
    errors.push('historicalSuccessRate must be between 0 and 1');
  }

  return errors;
}

// ── Update Engine Metadata ──────────────────────────────────────

export function updateEngineMetadata(
  current: EngineMetadata,
  updates: Partial<EngineMetadata>,
): EngineMetadata {
  return {
    ...current,
    ...updates,
    engineId: current.engineId, // Prevent ID change
  };
}

// ── Update Engine Registration ──────────────────────────────────

export function updateEngineRegistration(
  current: EngineRegistration,
  updates: Partial<EngineRegistration>,
): EngineRegistration {
  return {
    ...current,
    ...updates,
    metadata: updates.metadata || current.metadata,
    capabilities: updates.capabilities || current.capabilities,
    performance: updates.performance || current.performance,
    quality: updates.quality || current.quality,
    health: updates.health || current.health,
    registeredAt: current.registeredAt, // Preserve original registration time
    updatedAt: new Date(),
  };
}

// ── Get Engine Status Summary ───────────────────────────────────

export function getEngineStatusSummary(registration: EngineRegistration): {
  isHealthy: boolean;
  isEnabled: boolean;
  canProcess: boolean;
  status: string;
} {
  const isHealthy = registration.health.status === 'healthy';
  const isEnabled = registration.metadata.enabled;
  const canProcess = isHealthy && isEnabled && registration.health.status === 'healthy';

  return {
    isHealthy,
    isEnabled,
    canProcess,
    status: registration.health.status,
  };
}

// ── Calculate Engine Score ──────────────────────────────────────

export function calculateEngineScore(registration: EngineRegistration): number {
  let score = 0;

  // Quality score (40%)
  score += registration.quality.averageLayoutFidelity * 0.1;
  score += registration.quality.averageFontAccuracy * 0.1;
  score += registration.quality.averageTableAccuracy * 0.1;
  score += registration.quality.averageImageAccuracy * 0.1;

  // Performance score (30%)
  score += registration.performance.historicalSuccessRate * 0.15;
  score += (1 - registration.performance.failureRate) * 0.15;

  // Speed score (20%)
  const speedScore = Math.max(0, 1 - registration.performance.averageProcessingTimeMs / 30000);
  score += speedScore * 0.2;

  // Health score (10%)
  const healthScore = registration.health.status === 'healthy' ? 1 :
    registration.health.status === 'degraded' ? 0.5 : 0;
  score += healthScore * 0.1;

  return Math.round(score * 100) / 100;
}

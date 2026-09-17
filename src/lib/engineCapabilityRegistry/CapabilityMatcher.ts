/**
 * Capability Matcher
 *
 * Search and match engines based on capabilities and requirements.
 */

import type {
  EngineRegistration,
  RegistryQueryOptions,
  SupportedOperation,
  FileFormat,
  CapabilityCategory,
  EngineHealthStatus,
  PerformanceLevel,
} from './RegistryTypes';

// ── Match Engine by Operation ───────────────────────────────────

export function matchByOperation(
  engine: EngineRegistration,
  operation: SupportedOperation,
): boolean {
  return engine.capabilities.supportedOperations.includes(operation);
}

// ── Match Engine by Format ──────────────────────────────────────

export function matchByFormat(
  engine: EngineRegistration,
  format: FileFormat,
): boolean {
  return engine.capabilities.supportedFormats.includes(format);
}

// ── Match Engine by Capability ──────────────────────────────────

export function matchByCapability(
  engine: EngineRegistration,
  capability: CapabilityCategory,
): boolean {
  return engine.capabilities.capabilityCategories.includes(capability);
}

// ── Match Engine by Health ──────────────────────────────────────

export function matchByHealth(
  engine: EngineRegistration,
  health: EngineHealthStatus,
): boolean {
  return engine.health.status === health;
}

// ── Match Engine by Language ────────────────────────────────────

export function matchByLanguage(
  engine: EngineRegistration,
  language: string,
): boolean {
  return engine.capabilities.supportedLanguages.includes(language);
}

// ── Match Engine by Priority ────────────────────────────────────

export function matchByMinPriority(
  _engine: EngineRegistration,
  _minPriority: number,
): boolean {
  // Priority is not in the current schema, so always return true
  // This is a placeholder for future implementation
  return true;
}

// ── Match Engine by Speed ───────────────────────────────────────

export function matchByMinSpeed(
  engine: EngineRegistration,
  minSpeed: PerformanceLevel,
): boolean {
  const speedOrder: PerformanceLevel[] = ['low', 'medium', 'high', 'critical'];
  const engineSpeedIndex = speedOrder.indexOf(engine.performance.averageCPUUsage);
  const requiredSpeedIndex = speedOrder.indexOf(minSpeed);

  return engineSpeedIndex >= requiredSpeedIndex;
}

// ── Match Engine by Accuracy ────────────────────────────────────

export function matchByMinAccuracy(
  engine: EngineRegistration,
  minAccuracy: number,
): boolean {
  return engine.performance.averageQualityScore >= minAccuracy;
}

// ── Match Engine by Offline Capability ──────────────────────────

export function matchOfflineOnly(
  engine: EngineRegistration,
): boolean {
  return engine.capabilities.offlineCapable;
}

// ── Match Engine by File Size ───────────────────────────────────

export function matchByFileSize(
  engine: EngineRegistration,
  fileSize: number,
): boolean {
  return fileSize <= engine.capabilities.maximumFileSize;
}

// ── Match Engine by Page Count ──────────────────────────────────

export function matchByPageCount(
  engine: EngineRegistration,
  pageCount: number,
): boolean {
  return pageCount <= engine.capabilities.maximumPages;
}

// ── Combined Match Function ─────────────────────────────────────

export function matchEngine(
  engine: EngineRegistration,
  options: RegistryQueryOptions,
): boolean {
  // Check if engine is available
  if (engine.health.status === 'disabled' || engine.health.status === 'unavailable') {
    return false;
  }

  // Check operation
  if (options.operation && !matchByOperation(engine, options.operation)) {
    return false;
  }

  // Check format
  if (options.format && !matchByFormat(engine, options.format)) {
    return false;
  }

  // Check capability
  if (options.capability && !matchByCapability(engine, options.capability)) {
    return false;
  }

  // Check health
  if (options.health && !matchByHealth(engine, options.health)) {
    return false;
  }

  // Check language
  if (options.language && !matchByLanguage(engine, options.language)) {
    return false;
  }

  // Check speed
  if (options.minSpeed && !matchByMinSpeed(engine, options.minSpeed)) {
    return false;
  }

  // Check accuracy
  if (options.minAccuracy !== undefined && !matchByMinAccuracy(engine, options.minAccuracy)) {
    return false;
  }

  // Check offline only
  if (options.offlineOnly && !matchOfflineOnly(engine)) {
    return false;
  }

  return true;
}

// ── Filter Engines by Options ───────────────────────────────────

export function filterEngines(
  engines: readonly EngineRegistration[],
  options: RegistryQueryOptions,
): readonly EngineRegistration[] {
  let filtered = engines.filter((engine) => matchEngine(engine, options));

  // Apply limit
  if (options.limit && options.limit > 0) {
    filtered = filtered.slice(0, options.limit);
  }

  return filtered;
}

// ── Score Engine for Ranking ────────────────────────────────────

export function scoreEngine(
  engine: EngineRegistration,
  options: RegistryQueryOptions,
): number {
  let score = 0;

  // Base score from quality
  score += engine.performance.averageQualityScore * 40;

  // Speed score
  const speedScore = Math.max(0, 1 - engine.performance.averageProcessingTimeMs / 30000);
  score += speedScore * 20;

  // Success rate
  score += engine.performance.historicalSuccessRate * 20;

  // Health bonus
  if (engine.health.status === 'healthy') {
    score += 10;
  } else if (engine.health.status === 'degraded') {
    score += 5;
  }

  // Capability bonus
  if (options.operation && matchByOperation(engine, options.operation)) {
    score += 5;
  }

  if (options.format && matchByFormat(engine, options.format)) {
    score += 5;
  }

  return Math.round(score);
}

// ── Rank Engines ────────────────────────────────────────────────

export function rankEngines(
  engines: readonly EngineRegistration[],
  options: RegistryQueryOptions,
): readonly EngineRegistration[] {
  return [...engines]
    .filter((engine) => matchEngine(engine, options))
    .sort((a, b) => scoreEngine(b, options) - scoreEngine(a, options));
}

// ── Get Best Engine ─────────────────────────────────────────────

export function getBestEngine(
  engines: readonly EngineRegistration[],
  options: RegistryQueryOptions,
): EngineRegistration | undefined {
  const ranked = rankEngines(engines, options);
  return ranked[0];
}

// ── Get Engines by Capability Category ──────────────────────────

export function getEnginesByCapability(
  engines: readonly EngineRegistration[],
  capability: CapabilityCategory,
): readonly EngineRegistration[] {
  return engines.filter((engine) => matchByCapability(engine, capability));
}

// ── Get Engines by Operation ────────────────────────────────────

export function getEnginesByOperation(
  engines: readonly EngineRegistration[],
  operation: SupportedOperation,
): readonly EngineRegistration[] {
  return engines.filter((engine) => matchByOperation(engine, operation));
}

// ── Get Engines by Format ───────────────────────────────────────

export function getEnginesByFormat(
  engines: readonly EngineRegistration[],
  format: FileFormat,
): readonly EngineRegistration[] {
  return engines.filter((engine) => matchByFormat(engine, format));
}

// ── Get Supported Formats ───────────────────────────────────────

export function getSupportedFormats(
  engines: readonly EngineRegistration[],
): readonly FileFormat[] {
  const formats = new Set<FileFormat>();
  for (const engine of engines) {
    for (const format of engine.capabilities.supportedFormats) {
      formats.add(format);
    }
  }
  return Array.from(formats).sort();
}

// ── Get Supported Operations ────────────────────────────────────

export function getSupportedOperations(
  engines: readonly EngineRegistration[],
): readonly SupportedOperation[] {
  const operations = new Set<SupportedOperation>();
  for (const engine of engines) {
    for (const operation of engine.capabilities.supportedOperations) {
      operations.add(operation);
    }
  }
  return Array.from(operations).sort();
}

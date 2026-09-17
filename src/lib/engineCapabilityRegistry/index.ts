/**
 * Engine Capability Registry
 *
 * Public API for the Engine Capability Registry subsystem.
 */

// ── Core Registry ───────────────────────────────────────────────
export { EngineRegistry, getDefaultRegistry, resetDefaultRegistry } from './EngineRegistry';
export { EngineRegistryService, getDefaultService, resetDefaultService } from './EngineRegistryService';
export { EngineRegistryFactory, createDefaultRegistry, createDefaultService } from './EngineRegistryFactory';

// ── Types ───────────────────────────────────────────────────────
export type {
  EngineType,
  EngineHealthStatus,
  SupportedOperation,
  CapabilityCategory,
  PerformanceLevel,
  QualityLevel,
  FileFormat,
  EngineMetadata,
  EngineCapabilities,
  PerformanceProfile,
  QualityProfile,
  EngineHealth,
  EngineRegistration,
  RegistryQueryOptions,
  RegistryEvent,
  RegistryEventType,
  RegistryEventListener,
  CapabilityReport,
  IRegistryProvider,
  IRegistryStorage,
} from './RegistryTypes';

export {
  DEFAULT_CAPABILITIES,
  DEFAULT_PERFORMANCE,
  DEFAULT_QUALITY,
  DEFAULT_HEALTH,
} from './RegistryTypes';

// ── Capabilities ────────────────────────────────────────────────
export {
  CLIENT_ENGINE_CAPABILITIES,
  LOCAL_OFFICE_CAPABILITIES,
  CLOUD_OFFICE_CAPABILITIES,
  ENTERPRISE_ENGINE_CAPABILITIES,
  OCR_ENGINE_CAPABILITIES,
  IMAGE_ENGINE_CAPABILITIES,
  AI_ENGINE_CAPABILITIES,
  PDF_EDITING_CAPABILITIES,
  SECURITY_ENGINE_CAPABILITIES,
  COMPARISON_ENGINE_CAPABILITIES,
  mergeCapabilities,
  getCapabilitiesForEngineType,
} from './EngineCapabilities';

// ── Metadata ────────────────────────────────────────────────────
export {
  createEngineMetadata,
  createEngineRegistration,
  validateEngineMetadata,
  validateEngineCapabilities,
  validateEngineRegistration,
  updateEngineMetadata,
  updateEngineRegistration,
  getEngineStatusSummary,
  calculateEngineScore,
} from './EngineMetadata';

// ── Health ──────────────────────────────────────────────────────
export {
  createHealthStatus,
  updateHealthStatus,
  performHealthCheck,
  getHealthSummary,
  isEngineAvailable,
  getEngineDowntime,
  resetHealthStats,
} from './EngineHealth';

// ── Events ──────────────────────────────────────────────────────
export {
  EngineEventEmitter,
  createRegistryEvent,
  REGISTRY_EVENTS,
  EVENT_DESCRIPTIONS,
  getDefaultEventEmitter,
  resetDefaultEventEmitter,
} from './EngineEvents';

// ── Capability Matcher ──────────────────────────────────────────
export {
  matchByOperation,
  matchByFormat,
  matchByCapability,
  matchByHealth,
  matchByLanguage,
  matchByMinPriority,
  matchByMinSpeed,
  matchByMinAccuracy,
  matchOfflineOnly,
  matchByFileSize,
  matchByPageCount,
  matchEngine,
  filterEngines,
  scoreEngine,
  rankEngines,
  getBestEngine,
  getEnginesByCapability,
  getEnginesByOperation,
  getEnginesByFormat,
  getSupportedFormats,
  getSupportedOperations,
} from './CapabilityMatcher';

// ── Logger ──────────────────────────────────────────────────────
export {
  RegistryLogger,
  getDefaultLogger,
  resetDefaultLogger,
} from './RegistryLogger';
export type { LogLevel, RegistryLogEntry } from './RegistryLogger';

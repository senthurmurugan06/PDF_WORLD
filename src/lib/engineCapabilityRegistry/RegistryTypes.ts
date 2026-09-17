/**
 * Engine Capability Registry Types
 *
 * Core type definitions for the Engine Capability Registry.
 * Defines interfaces, enums, and types for engine metadata and capabilities.
 */

// ── Engine Types ────────────────────────────────────────────────

export type EngineType =
  | 'client'
  | 'local'
  | 'cloud'
  | 'enterprise'
  | 'ocr'
  | 'image'
  | 'ai'
  | 'pdf_editing'
  | 'security'
  | 'comparison'
  | 'third_party';

// ── Engine Health Status ────────────────────────────────────────

export type EngineHealthStatus =
  | 'healthy'
  | 'busy'
  | 'unavailable'
  | 'maintenance'
  | 'degraded'
  | 'disabled';

// ── Supported Operations ────────────────────────────────────────

export type SupportedOperation =
  | 'merge_pdf'
  | 'split_pdf'
  | 'compress_pdf'
  | 'repair_pdf'
  | 'ocr'
  | 'word_to_pdf'
  | 'excel_to_pdf'
  | 'powerpoint_to_pdf'
  | 'pdf_to_word'
  | 'pdf_to_excel'
  | 'pdf_to_powerpoint'
  | 'protect_pdf'
  | 'unlock_pdf'
  | 'sign_pdf'
  | 'compare_pdf'
  | 'translate_pdf'
  | 'ai_chat'
  | 'markdown'
  | 'forms'
  | 'watermark'
  | 'rotate'
  | 'extract_pages'
  | 'organize_pdf'
  | 'image_to_pdf'
  | 'pdf_to_image'
  | 'html_to_pdf'
  | 'pdf_to_html'
  | 'metadata_edit'
  | 'batch_process'
  | 'future_operation';

// ── Capability Categories ───────────────────────────────────────

export type CapabilityCategory =
  | 'document_conversion'
  | 'office_rendering'
  | 'pdf_editing'
  | 'ocr'
  | 'ai_processing'
  | 'image_processing'
  | 'security'
  | 'comparison'
  | 'metadata_processing'
  | 'validation';

// ── Performance Level ───────────────────────────────────────────

export type PerformanceLevel = 'low' | 'medium' | 'high' | 'critical';

export type QualityLevel = 'low' | 'medium' | 'high' | 'perfect';

// ── Supported File Formats ──────────────────────────────────────

export type FileFormat =
  | 'pdf'
  | 'doc' | 'docx'
  | 'ppt' | 'pptx'
  | 'xls' | 'xlsx'
  | 'csv'
  | 'txt' | 'rtf'
  | 'jpg' | 'jpeg' | 'png' | 'webp' | 'bmp' | 'tiff'
  | 'svg'
  | 'html' | 'htm'
  | 'md' | 'markdown'
  | 'json'
  | 'xml';

// ── Engine Metadata ─────────────────────────────────────────────

export interface EngineMetadata {
  readonly engineId: string;
  readonly engineName: string;
  readonly engineVersion: string;
  readonly vendor: string;
  readonly engineType: EngineType;
  readonly description: string;
  readonly enabled: boolean;
}

// ── Engine Capabilities ─────────────────────────────────────────

export interface EngineCapabilities {
  readonly supportedFormats: readonly FileFormat[];
  readonly supportedOperations: readonly SupportedOperation[];
  readonly supportedLanguages: readonly string[];
  readonly capabilityCategories: readonly CapabilityCategory[];
  readonly maximumFileSize: number; // bytes
  readonly maximumPages: number;
  readonly supportsOCR: boolean;
  readonly supportsTables: boolean;
  readonly supportsCharts: boolean;
  readonly supportsPivotTables: boolean;
  readonly supportsSmartArt: boolean;
  readonly supportsForms: boolean;
  readonly supportsAnnotations: boolean;
  readonly supportsBookmarks: boolean;
  readonly supportsHeaders: boolean;
  readonly supportsFooters: boolean;
  readonly supportsDigitalSignatures: boolean;
  readonly supportsPasswordProtectedFiles: boolean;
  readonly supportsEmbeddedFonts: boolean;
  readonly supportsHyperlinks: boolean;
  readonly supportsMetadata: boolean;
  readonly supportsImages: boolean;
  readonly supportsVectorGraphics: boolean;
  readonly supportsTransparentImages: boolean;
  readonly supportsBatchProcessing: boolean;
  readonly supportsStreaming: boolean;
  readonly supportsAsync: boolean;
  readonly supportsRealtimeProgress: boolean;
  readonly offlineCapable: boolean;
  readonly requiresInternet: boolean;
  readonly requiresLicense: boolean;
}

// ── Performance Profile ─────────────────────────────────────────

export interface PerformanceProfile {
  readonly averageProcessingTimeMs: number;
  readonly averageMemoryUsageMB: number;
  readonly averageCPUUsage: PerformanceLevel;
  readonly maximumConcurrentJobs: number;
  readonly queueLength: number;
  readonly historicalSuccessRate: number; // 0-1
  readonly failureRate: number; // 0-1
  readonly averageQualityScore: number; // 0-1
}

// ── Quality Profile ─────────────────────────────────────────────

export interface QualityProfile {
  readonly averageLayoutFidelity: number; // 0-1
  readonly averageFontAccuracy: number; // 0-1
  readonly averageTableAccuracy: number; // 0-1
  readonly averageImageAccuracy: number; // 0-1
  readonly averageChartAccuracy: number; // 0-1
  readonly averageOCRAccuracy: number; // 0-1
  readonly averageTranslationAccuracy: number; // 0-1
  readonly averageSimilarityScore: number; // 0-1
}

// ── Engine Health ───────────────────────────────────────────────

export interface EngineHealth {
  readonly status: EngineHealthStatus;
  readonly lastChecked: Date;
  readonly lastHealthy: Date | null;
  readonly uptime: number; // seconds
  readonly errorCount: number;
  readonly warningCount: number;
  readonly lastError: string | null;
}

// ── Engine Registration ─────────────────────────────────────────

export interface EngineRegistration {
  readonly metadata: EngineMetadata;
  readonly capabilities: EngineCapabilities;
  readonly performance: PerformanceProfile;
  readonly quality: QualityProfile;
  readonly health: EngineHealth;
  readonly registeredAt: Date;
  readonly updatedAt: Date;
}

// ── Registry Query Options ──────────────────────────────────────

export interface RegistryQueryOptions {
  readonly operation?: SupportedOperation;
  readonly format?: FileFormat;
  readonly capability?: CapabilityCategory;
  readonly health?: EngineHealthStatus;
  readonly minPriority?: number;
  readonly minSpeed?: PerformanceLevel;
  readonly minAccuracy?: number;
  readonly language?: string;
  readonly offlineOnly?: boolean;
  readonly limit?: number;
}

// ── Registry Events ─────────────────────────────────────────────

export type RegistryEventType =
  | 'engine_registered'
  | 'engine_updated'
  | 'engine_disabled'
  | 'engine_enabled'
  | 'health_changed'
  | 'capabilities_changed';

export interface RegistryEvent {
  readonly type: RegistryEventType;
  readonly engineId: string;
  readonly timestamp: Date;
  readonly data?: Record<string, unknown>;
}

export type RegistryEventListener = (event: RegistryEvent) => void;

// ── Capability Report ───────────────────────────────────────────

export interface CapabilityReport {
  readonly totalEngines: number;
  readonly healthyEngines: number;
  readonly enginesByType: Record<EngineType, number>;
  readonly enginesByHealth: Record<EngineHealthStatus, number>;
  readonly operationCoverage: Record<SupportedOperation, number>;
  readonly formatCoverage: Record<FileFormat, number>;
  readonly generatedAt: Date;
}

// ── Registry Provider Interface ─────────────────────────────────

export interface IRegistryProvider {
  registerEngine(registration: EngineRegistration): void;
  unregisterEngine(engineId: string): boolean;
  updateEngine(engineId: string, updates: Partial<EngineRegistration>): boolean;
  getEngine(engineId: string): EngineRegistration | undefined;
  getAllEngines(): readonly EngineRegistration[];
  getHealthyEngines(): readonly EngineRegistration[];
  getEnginesByCapability(category: CapabilityCategory): readonly EngineRegistration[];
  getEnginesByOperation(operation: SupportedOperation): readonly EngineRegistration[];
  getBestEngine(operation: SupportedOperation, options?: RegistryQueryOptions): EngineRegistration | undefined;
  getSupportedFormats(): readonly FileFormat[];
  getCapabilityReport(): CapabilityReport;
}

// ── Registry Storage Interface ──────────────────────────────────

export interface IRegistryStorage {
  save(engineId: string, registration: EngineRegistration): void;
  load(engineId: string): EngineRegistration | undefined;
  loadAll(): readonly EngineRegistration[];
  delete(engineId: string): boolean;
  exists(engineId: string): boolean;
  clear(): void;
}

// ── Default Capabilities ────────────────────────────────────────

export const DEFAULT_CAPABILITIES: EngineCapabilities = {
  supportedFormats: [],
  supportedOperations: [],
  supportedLanguages: ['en'],
  capabilityCategories: [],
  maximumFileSize: 10 * 1024 * 1024, // 10MB
  maximumPages: 100,
  supportsOCR: false,
  supportsTables: false,
  supportsCharts: false,
  supportsPivotTables: false,
  supportsSmartArt: false,
  supportsForms: false,
  supportsAnnotations: false,
  supportsBookmarks: false,
  supportsHeaders: false,
  supportsFooters: false,
  supportsDigitalSignatures: false,
  supportsPasswordProtectedFiles: false,
  supportsEmbeddedFonts: false,
  supportsHyperlinks: false,
  supportsMetadata: false,
  supportsImages: false,
  supportsVectorGraphics: false,
  supportsTransparentImages: false,
  supportsBatchProcessing: false,
  supportsStreaming: false,
  supportsAsync: false,
  supportsRealtimeProgress: false,
  offlineCapable: true,
  requiresInternet: false,
  requiresLicense: false,
};

// ── Default Performance Profile ─────────────────────────────────

export const DEFAULT_PERFORMANCE: PerformanceProfile = {
  averageProcessingTimeMs: 5000,
  averageMemoryUsageMB: 128,
  averageCPUUsage: 'medium',
  maximumConcurrentJobs: 1,
  queueLength: 0,
  historicalSuccessRate: 0.95,
  failureRate: 0.05,
  averageQualityScore: 0.85,
};

// ── Default Quality Profile ─────────────────────────────────────

export const DEFAULT_QUALITY: QualityProfile = {
  averageLayoutFidelity: 0.85,
  averageFontAccuracy: 0.9,
  averageTableAccuracy: 0.8,
  averageImageAccuracy: 0.85,
  averageChartAccuracy: 0.75,
  averageOCRAccuracy: 0.8,
  averageTranslationAccuracy: 0.75,
  averageSimilarityScore: 0.8,
};

// ── Default Health ──────────────────────────────────────────────

export const DEFAULT_HEALTH: EngineHealth = {
  status: 'healthy',
  lastChecked: new Date(),
  lastHealthy: new Date(),
  uptime: 0,
  errorCount: 0,
  warningCount: 0,
  lastError: null,
};

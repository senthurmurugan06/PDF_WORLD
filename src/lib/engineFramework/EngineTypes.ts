export type EngineType = 'browser' | 'libreoffice' | 'microsoft' | 'onlyoffice' | 'cloud' | 'ai' | 'container' | 'pdfium' | 'ghostscript' | 'aspose' | 'custom';

export type ConversionOperation =
  | 'word-to-pdf' | 'excel-to-pdf' | 'powerpoint-to-pdf'
  | 'pdf-to-word' | 'pdf-to-excel' | 'pdf-to-powerpoint'
  | 'pdf-to-images' | 'images-to-pdf' | 'ocr'
  | 'compression' | 'repair' | 'pdfa' | 'security' | 'ai-tools'
  | 'odf-to-pdf' | 'rtf-to-pdf' | 'html-to-pdf' | 'csv-to-pdf';

export type EngineStatus = 'idle' | 'initializing' | 'ready' | 'busy' | 'error' | 'disabled' | 'maintenance';

export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

export interface IEngineCapability {
  formats: string[];
  operations: ConversionOperation[];
  maxFileSize: number;
  maxPages: number;
  maxResolution?: number;
  ocrSupport: boolean;
  passwordSupport: boolean;
  digitalSignatureSupport: boolean;
  pdfaSupport: boolean;
  fontEmbedding: boolean;
  metadataPreservation: boolean;
  accessibilitySupport: boolean;
  unicodeSupport: boolean;
}

export interface IEngineMetrics {
  conversionTime: number;
  cpuUsage: number;
  memoryUsage: number;
  successRate: number;
  failureRate: number;
  qualityScore: number;
  similarityScore: number;
  totalConversions: number;
  lastUpdated: Date;
}

export interface IEngineHealth {
  status: HealthStatus;
  availability: number;
  crashCount: number;
  averageRuntime: number;
  successRate: number;
  failureRate: number;
  resourceUsage: number;
  lastHealthCheck: Date;
  uptime: number;
}

export interface IEngineConfiguration {
  enabled: boolean;
  priority: number;
  weight: number;
  fallbackOrder: number;
  timeout: number;
  retryPolicy: {
    maxRetries: number;
    backoffMs: number;
  };
  concurrencyLimit: number;
  apiKey?: string;
  endpoint?: string;
}

export interface IEngineModel {
  id: string;
  name: string;
  version: string;
  vendor: string;
  type: EngineType;
  capabilities: IEngineCapability;
  metrics: IEngineMetrics;
  health: IEngineHealth;
  configuration: IEngineConfiguration;
  license?: string;
  availability: number;
}

export interface IConversionRequest {
  operation: ConversionOperation;
  inputFormat: string;
  outputFormat: string;
  data: ArrayBuffer | Uint8Array | string;
  options?: Record<string, unknown>;
  qualityTarget?: number;
  similarityTarget?: number;
  file?: File;
  fileName?: string;
  quality?: string;
  pdfCompliance?: string;
  timeout?: number;
}

export interface IConversionResult {
  success: boolean;
  data?: Uint8Array;
  mimeType?: string;
  fileName?: string;
  conversionTime: number;
  qualityScore?: number;
  similarityScore?: number;
  engineId: string;
  warnings?: string[];
  metadata?: Record<string, unknown>;
  error?: string;
}

export interface IEngineAdapter {
  readonly id: string;
  readonly name: string;
  readonly type: EngineType;

  initialize(config: IEngineConfiguration): Promise<void>;
  shutdown(): Promise<void>;
  healthCheck(): Promise<IEngineHealth>;
  getCapabilities(): IEngineCapability;
  getMetrics(): IEngineMetrics;
  execute(request: IConversionRequest): Promise<IConversionResult>;
  isAvailable(): boolean;
  supportsOperation(operation: ConversionOperation): boolean;
}

export interface IEngineFactory {
  createAdapter(type: EngineType, config: IEngineConfiguration): IEngineAdapter;
  registerAdapter(type: EngineType, factory: (id: string, name: string, config: IEngineConfiguration) => IEngineAdapter): void;
}

export interface IEngineRegistry {
  registerEngine(adapter: IEngineAdapter, config: IEngineConfiguration): void;
  removeEngine(engineId: string): void;
  getEngine(engineId: string): IEngineAdapter | undefined;
  getEnginesByType(type: EngineType): IEngineAdapter[];
  getEnginesByOperation(operation: ConversionOperation): IEngineAdapter[];
  getAllEngines(): IEngineAdapter[];
  getEngineCount(): number;
}

export interface IEngineDiscovery {
  discoverEngines(): Promise<IEngineAdapter[]>;
  discoverLocalEngines(): Promise<IEngineAdapter[]>;
  discoverCloudEngines(): Promise<IEngineAdapter[]>;
  discoverContainerEngines(): Promise<IEngineAdapter[]>;
}

export interface IEngineSelector {
  selectEngine(request: IConversionRequest): IEngineAdapter | null;
  selectEngineWithFallback(request: IConversionRequest): IEngineAdapter[];
  rankEngines(request: IConversionRequest): Array<{ engine: IEngineAdapter; score: number }>;
}

export interface IEngineManager {
  registerEngine(adapter: IEngineAdapter, config: IEngineConfiguration): void;
  removeEngine(engineId: string): void;
  discoverEngines(): Promise<void>;
  executeConversion(request: IConversionRequest): Promise<IConversionResult>;
  getEngineHealth(engineId: string): IEngineHealth;
  getEngineMetrics(engineId: string): IEngineMetrics;
  getSupportedFormats(): string[];
  getSupportedOperations(): ConversionOperation[];
}

export interface IEngineEvents {
  on(event: string, listener: (...args: unknown[]) => void): void;
  off(event: string, listener: (...args: unknown[]) => void): void;
  emit(event: string, ...args: unknown[]): void;
}

export type EngineEventType =
  | 'EngineRegistered'
  | 'EngineRemoved'
  | 'EngineStarted'
  | 'EngineStopped'
  | 'EngineFailed'
  | 'EngineRecovered'
  | 'MetricsUpdated';

export interface IEngineEvent {
  type: EngineEventType;
  engineId: string;
  timestamp: Date;
  data?: Record<string, unknown>;
}

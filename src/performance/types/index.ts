// ============================================================
// PDFWorld Performance - Core Types
// ============================================================

// ============================================================
// Cache Types
// ============================================================

export type CacheLayer = 
  | 'memory'
  | 'redis'
  | 'browser'
  | 'service_worker'
  | 'cdn'
  | 'nginx'
  | 'database';

export type CacheStrategy = 'lru' | 'lfu' | 'fifo' | 'ttl' | 'write_through' | 'write_back' | 'read_through';

export type EvictionPolicy = 'lru' | 'lfu' | 'fifo' | 'random' | 'ttl' | 'size_based';

export interface CacheConfig {
  enabled: boolean;
  strategy: CacheStrategy;
  maxMemorySize: number;
  defaultTTL: number;
  evictionPolicy: EvictionPolicy;
  compression: boolean;
  serialization: 'json' | 'msgpack' | 'none';
  prefix: string;
}

export interface CacheEntry<T = unknown> {
  key: string;
  value: T;
  metadata: CacheMetadata;
}

export interface CacheMetadata {
  createdAt: number;
  accessedAt: number;
  expiresAt: number;
  accessCount: number;
  size: number;
  tags: string[];
  version: number;
  tenantId?: string;
}

export interface CacheOptions {
  ttl?: number;
  tags?: string[];
  tenantId?: string;
  compress?: boolean;
  serialize?: boolean;
  priority?: 'low' | 'medium' | 'high';
}

export interface CacheStats {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  evictions: number;
  memoryUsed: number;
  memoryTotal: number;
  hitRate: number;
  averageGetTime: number;
  averageSetTime: number;
}

export interface CacheInvalidationEvent {
  type: 'delete' | 'update' | 'expire' | 'flush';
  key?: string;
  pattern?: string;
  tags?: string[];
  tenantId?: string;
  timestamp: number;
}

// ============================================================
// Performance Types
// ============================================================

export interface PerformanceConfig {
  enableCompression: boolean;
  enableStreaming: boolean;
  enableParallelProcessing: boolean;
  maxConcurrentJobs: number;
  chunkSize: number;
  bufferSize: number;
  workerPoolSize: number;
}

export interface PerformanceMetrics {
  cpuUsage: number;
  memoryUsage: number;
  activeConnections: number;
  requestQueueSize: number;
  averageResponseTime: number;
  throughput: number;
  errorRate: number;
}

// ============================================================
// Preload Types
// ============================================================

export interface PreloadConfig {
  enabled: boolean;
  strategy: 'eager' | 'lazy' | 'predictive' | 'on_demand';
  maxItems: number;
  refreshInterval: number;
}

export interface PreloadItem {
  id: string;
  type: 'font' | 'template' | 'document' | 'settings' | 'metrics';
  priority: 'low' | 'medium' | 'high';
  data: unknown;
  loadedAt: number;
  expiresAt: number;
}

// ============================================================
// Query Optimizer Types
// ============================================================

export interface QueryPlan {
  id: string;
  query: string;
  executionTime: number;
  rowsExamined: number;
  rowsReturned: number;
  indexesUsed: string[];
  suggestions: QuerySuggestion[];
}

export interface QuerySuggestion {
  type: 'index' | 'rewrite' | 'cache' | 'partition';
  description: string;
  impact: 'low' | 'medium' | 'high';
  sql?: string;
}

// ============================================================
// Streaming Types
// ============================================================

export interface StreamOptions {
  highWaterMark: number;
  encoding?: BufferEncoding;
  objectMode?: boolean;
}

export interface ChunkedUpload {
  id: string;
  totalSize: number;
  chunkSize: number;
  uploadedChunks: number;
  status: 'uploading' | 'complete' | 'failed';
}

// ============================================================
// Worker Types
// ============================================================

export interface WorkerPool {
  size: number;
  activeWorkers: number;
  idleWorkers: number;
  queueSize: number;
}

export interface WorkerTask {
  id: string;
  type: string;
  data: unknown;
  priority: 'low' | 'medium' | 'high';
  timeout: number;
}

export interface WorkerResult {
  taskId: string;
  success: boolean;
  data?: unknown;
  error?: string;
  duration: number;
}

// ============================================================
// Compression Types
// ============================================================

export type CompressionAlgorithm = 'gzip' | 'brotli' | 'deflate' | 'lz4' | 'zstd';

export interface CompressionConfig {
  algorithm: CompressionAlgorithm;
  level: number;
  threshold: number;
  chunkSize: number;
}

export interface CompressionResult {
  algorithm: CompressionAlgorithm;
  originalSize: number;
  compressedSize: number;
  ratio: number;
  duration: number;
}

// ============================================================
// Cache Specific Types
// ============================================================

export interface ConversionCacheEntry {
  documentId: string;
  sourceFormat: string;
  targetFormat: string;
  engineUsed: string;
  result: ArrayBuffer;
  metadata: Record<string, unknown>;
}

export interface AICacheEntry {
  prompt: string;
  model: string;
  response: string;
  tokenUsage: number;
  cachedAt: number;
}

export interface OCRCacheEntry {
  imageHash: string;
  text: string;
  confidence: number;
  language: string;
  cachedAt: number;
}

export interface EmbeddingCacheEntry {
  text: string;
  model: string;
  vector: number[];
  cachedAt: number;
}

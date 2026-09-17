// ============================================================
// PDFWorld Performance - Cache Types
// ============================================================

export type CacheLayer = 'memory' | 'redis' | 'browser' | 'cdn' | 'nginx' | 'database';
export type EvictionPolicy = 'lru' | 'lfu' | 'fifo' | 'ttl' | 'random';
export type CompressionType = 'gzip' | 'brotli' | 'deflate' | 'none';

export interface CacheConfig {
  enabled: boolean;
  defaultTTL: number;
  maxSize: number;
  evictionPolicy: EvictionPolicy;
  compression: CompressionType;
  layers: CacheLayerConfig[];
}

export interface CacheLayerConfig {
  layer: CacheLayer;
  enabled: boolean;
  ttl: number;
  maxSize: number;
  priority: number;
}

export interface CacheEntry<T = unknown> {
  key: string;
  value: T;
  ttl: number;
  createdAt: number;
  lastAccessed: number;
  accessCount: number;
  size: number;
  tags: string[];
  metadata: CacheMetadata;
}

export interface CacheMetadata {
  source: string;
  version: string;
  checksum?: string;
  compressed: boolean;
  encrypted: boolean;
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  totalSize: number;
  entryCount: number;
  evictions: number;
  averageLatency: number;
  lastReset: Date;
}

export interface CacheOperation<T> {
  key: string;
  value?: T;
  ttl?: number;
  tags?: string[];
  metadata?: Partial<CacheMetadata>;
}

export interface CacheInvalidationRule {
  id: string;
  pattern: string;
  event: string;
  action: 'delete' | 'refresh' | 'expire';
  delay?: number;
}

export interface PreloadConfig {
  enabled: boolean;
  strategies: PreloadStrategy[];
  maxConcurrent: number;
  priority: 'high' | 'medium' | 'low';
}

export interface PreloadStrategy {
  name: string;
  type: 'font' | 'template' | 'document' | 'settings' | 'metrics';
  enabled: boolean;
  limit: number;
  ttl: number;
}

export interface PerformanceMetrics {
  cacheHits: number;
  cacheMisses: number;
  averageLatency: number;
  p95Latency: number;
  p99Latency: number;
  throughput: number;
  memoryUsage: number;
  cpuUsage: number;
  networkIO: number;
  diskIO: number;
}

export interface ConversionCacheEntry {
  id: string;
  inputHash: string;
  outputHash: string;
  engine: string;
  format: string;
  quality: number;
  duration: number;
  metadata: Record<string, unknown>;
}

export interface AICacheEntry {
  id: string;
  prompt: string;
  response: string;
  model: string;
  tokens: number;
  cost: number;
  embedding?: number[];
}

export interface OCRCacheEntry {
  id: string;
  imageHash: string;
  text: string;
  confidence: number;
  language: string;
  preprocessing: string[];
}

export interface UserCacheEntry {
  userId: string;
  organizationId: string;
  settings: Record<string, unknown>;
  permissions: string[];
  quotas: Record<string, number>;
}

export interface OrganizationCacheEntry {
  id: string;
  name: string;
  settings: Record<string, unknown>;
  quotas: Record<string, number>;
  features: string[];
}

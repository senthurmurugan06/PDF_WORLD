/**
 * Conversion Cache - Caching support for conversion results
 *
 * This module provides caching for conversion results to improve
 * performance and reduce redundant conversions.
 *
 * Features:
 * - In-memory caching with LRU eviction
 * - File hash-based cache keys
 * - Configurable TTL (Time To Live)
 * - Cache statistics
 * - Persistent caching (optional)
 */

/**
 * Cache entry
 */
interface CacheEntry {
  key: string;
  hash: string;
  inputFormat: string;
  outputFormat: string;
  result: ArrayBuffer;
  timestamp: number;
  ttl: number;
  accessCount: number;
  lastAccessed: number;
}

/**
 * Cache configuration
 */
export interface ConversionCacheConfig {
  /**
   * Maximum cache size in bytes
   */
  readonly maxSize: number;

  /**
   * Default TTL in milliseconds
   */
  readonly defaultTtl: number;

  /**
   * Enable persistent caching (IndexedDB)
   */
  readonly persistent: boolean;

  /**
   * Cache key prefix
   */
  readonly keyPrefix: string;
}

/**
 * Default configuration
 */
export const DEFAULT_CACHE_CONFIG: ConversionCacheConfig = {
  maxSize: 100 * 1024 * 1024, // 100MB
  defaultTtl: 3600000, // 1 hour
  persistent: false,
  keyPrefix: 'pdfworld_cache_',
};

/**
 * Cache statistics
 */
export interface CacheStats {
  hits: number;
  misses: number;
  evictions: number;
  size: number;
  count: number;
}

/**
 * Conversion Cache
 */
export class ConversionCache {
  private cache: Map<string, CacheEntry> = new Map();
  private config: ConversionCacheConfig;
  private stats: CacheStats = {
    hits: 0,
    misses: 0,
    evictions: 0,
    size: 0,
    count: 0,
  };

  constructor(config: Partial<ConversionCacheConfig> = {}) {
    this.config = {
      ...DEFAULT_CACHE_CONFIG,
      ...config,
    };
  }

  /**
   * Get cached result
   */
  get(
    hash: string,
    inputFormat: string,
    outputFormat: string,
  ): ArrayBuffer | null {
    const key = this.generateKey(hash, inputFormat, outputFormat);
    const entry = this.cache.get(key);

    if (!entry) {
      this.stats.misses++;
      return null;
    }

    // Check TTL
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      this.stats.misses++;
      this.updateStats();
      return null;
    }

    // Update access info
    entry.lastAccessed = Date.now();
    entry.accessCount++;
    this.stats.hits++;

    return entry.result;
  }

  /**
   * Set cached result
   */
  set(
    hash: string,
    inputFormat: string,
    outputFormat: string,
    result: ArrayBuffer,
    ttl?: number,
  ): void {
    const key = this.generateKey(hash, inputFormat, outputFormat);
    const entrySize = result.byteLength;

    // Check if we need to evict
    while (this.stats.size + entrySize > this.config.maxSize && this.cache.size > 0) {
      this.evictOldest();
    }

    // Add entry
    const entry: CacheEntry = {
      key,
      hash,
      inputFormat,
      outputFormat,
      result,
      timestamp: Date.now(),
      ttl: ttl || this.config.defaultTtl,
      accessCount: 0,
      lastAccessed: Date.now(),
    };

    this.cache.set(key, entry);
    this.updateStats();
  }

  /**
   * Check if result is cached
   */
  has(
    hash: string,
    inputFormat: string,
    outputFormat: string,
  ): boolean {
    const key = this.generateKey(hash, inputFormat, outputFormat);
    const entry = this.cache.get(key);

    if (!entry) {
      return false;
    }

    // Check TTL
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  /**
   * Delete cached result
   */
  delete(
    hash: string,
    inputFormat: string,
    outputFormat: string,
  ): boolean {
    const key = this.generateKey(hash, inputFormat, outputFormat);
    const deleted = this.cache.delete(key);
    if (deleted) {
      this.updateStats();
    }
    return deleted;
  }

  /**
   * Clear cache
   */
  clear(): void {
    this.cache.clear();
    this.updateStats();
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return { ...this.stats };
  }

  /**
   * Generate cache key
   */
  private generateKey(
    hash: string,
    inputFormat: string,
    outputFormat: string,
  ): string {
    return `${this.config.keyPrefix}${hash}_${inputFormat}_${outputFormat}`;
  }

  /**
   * Evict oldest entry
   */
  private evictOldest(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.cache) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
      this.stats.evictions++;
    }
  }

  /**
   * Update statistics
   */
  private updateStats(): void {
    let totalSize = 0;
    for (const entry of this.cache.values()) {
      totalSize += entry.result.byteLength;
    }
    this.stats.size = totalSize;
    this.stats.count = this.cache.size;
  }
}

/**
 * Generate file hash
 */
export async function generateFileHash(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Create conversion cache
 */
export function createConversionCache(
  config?: Partial<ConversionCacheConfig>,
): ConversionCache {
  return new ConversionCache(config);
}

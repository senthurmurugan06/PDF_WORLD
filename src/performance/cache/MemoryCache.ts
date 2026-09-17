// ============================================================
// PDFWorld Performance - Memory Cache
// ============================================================

import { CacheEntry, CacheMetadata, CacheOptions, CacheStats, EvictionPolicy } from '../types';

export interface MemoryCacheConfig {
  maxSize: number;
  defaultTTL: number;
  evictionPolicy: EvictionPolicy;
  checkInterval: number;
  maxEntrySize: number;
}

export class MemoryCache {
  private cache: Map<string, CacheEntry> = new Map();
  private config: MemoryCacheConfig;
  private stats: CacheStats;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(config: Partial<MemoryCacheConfig> = {}) {
    this.config = {
      maxSize: config.maxSize || 100 * 1024 * 1024, // 100MB
      defaultTTL: config.defaultTTL || 5 * 60 * 1000, // 5 minutes
      evictionPolicy: config.evictionPolicy || 'lru',
      checkInterval: config.checkInterval || 60 * 1000, // 1 minute
      maxEntrySize: config.maxEntrySize || 10 * 1024 * 1024, // 10MB
    };

    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      evictions: 0,
      memoryUsed: 0,
      memoryTotal: this.config.maxSize,
      hitRate: 0,
      averageGetTime: 0,
      averageSetTime: 0,
    };

    this.startCleanup();
  }

  async get<T>(key: string): Promise<T | null> {
    const startTime = Date.now();
    const entry = this.cache.get(key);

    if (!entry) {
      this.stats.misses++;
      this.updateHitRate();
      return null;
    }

    if (this.isExpired(entry)) {
      this.cache.delete(key);
      this.stats.misses++;
      this.updateHitRate();
      return null;
    }

    entry.metadata.accessedAt = Date.now();
    entry.metadata.accessCount++;
    this.stats.hits++;
    this.updateHitRate();

    const duration = Date.now() - startTime;
    this.stats.averageGetTime = (this.stats.averageGetTime + duration) / 2;

    return entry.value as T;
  }

  async set<T>(key: string, value: T, options: CacheOptions = {}): Promise<void> {
    const startTime = Date.now();
    const ttl = options.ttl || this.config.defaultTTL;
    const now = Date.now();

    const size = this.estimateSize(value);
    if (size > this.config.maxEntrySize) {
      throw new Error(`Entry size ${size} exceeds max entry size ${this.config.maxEntrySize}`);
    }

    while (this.stats.memoryUsed + size > this.config.maxSize && this.cache.size > 0) {
      this.evict();
    }

    const metadata: CacheMetadata = {
      createdAt: now,
      accessedAt: now,
      expiresAt: now + ttl,
      accessCount: 0,
      size,
      tags: options.tags || [],
      version: 1,
      tenantId: options.tenantId,
    };

    this.cache.set(key, { key, value, metadata });
    this.stats.memoryUsed += size;
    this.stats.sets++;

    const duration = Date.now() - startTime;
    this.stats.averageSetTime = (this.stats.averageSetTime + duration) / 2;
  }

  async delete(key: string): Promise<boolean> {
    const entry = this.cache.get(key);
    if (!entry) return false;

    this.stats.memoryUsed -= entry.metadata.size;
    this.cache.delete(key);
    this.stats.deletes++;
    return true;
  }

  async has(key: string): Promise<boolean> {
    const entry = this.cache.get(key);
    if (!entry) return false;

    if (this.isExpired(entry)) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  async clear(): Promise<void> {
    this.cache.clear();
    this.stats.memoryUsed = 0;
  }

  async getStats(): Promise<CacheStats> {
    return { ...this.stats };
  }

  async keys(pattern?: string): Promise<string[]> {
    const keys = Array.from(this.cache.keys());
    if (!pattern) return keys;

    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    return keys.filter((key) => regex.test(key));
  }

  async size(): Promise<number> {
    return this.cache.size;
  }

  async getMany<T>(keys: string[]): Promise<Map<string, T | null>> {
    const results = new Map<string, T | null>();
    for (const key of keys) {
      results.set(key, await this.get<T>(key));
    }
    return results;
  }

  async setMany<T>(entries: Map<string, T>, options: CacheOptions = {}): Promise<void> {
    for (const [key, value] of entries) {
      await this.set(key, value, options);
    }
  }

  async invalidateByTag(tag: string): Promise<number> {
    let count = 0;
    for (const [key, entry] of this.cache.entries()) {
      if (entry.metadata.tags.includes(tag)) {
        this.stats.memoryUsed -= entry.metadata.size;
        this.cache.delete(key);
        count++;
      }
    }
    return count;
  }

  async invalidateByTenant(tenantId: string): Promise<number> {
    let count = 0;
    for (const [key, entry] of this.cache.entries()) {
      if (entry.metadata.tenantId === tenantId) {
        this.stats.memoryUsed -= entry.metadata.size;
        this.cache.delete(key);
        count++;
      }
    }
    return count;
  }

  async getOrSet<T>(
    key: string,
    factory: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const value = await factory();
    await this.set(key, value, options);
    return value;
  }

  async wrap<T>(
    key: string,
    fn: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    return this.getOrSet(key, fn, options);
  }

  private isExpired(entry: CacheEntry): boolean {
    return Date.now() > entry.metadata.expiresAt;
  }

  private estimateSize(value: unknown): number {
    try {
      const str = JSON.stringify(value);
      return Buffer.byteLength(str, 'utf-8');
    } catch {
      return 1024;
    }
  }

  private evict(): void {
    let keyToEvict: string | null = null;

    switch (this.config.evictionPolicy) {
      case 'lru':
        keyToEvict = this.findLRU();
        break;
      case 'lfu':
        keyToEvict = this.findLFU();
        break;
      case 'fifo':
        keyToEvict = this.findFIFO();
        break;
      case 'random':
        keyToEvict = this.findRandom();
        break;
      case 'ttl':
        keyToEvict = this.findShortestTTL();
        break;
      default:
        keyToEvict = this.findLRU();
    }

    if (keyToEvict) {
      const entry = this.cache.get(keyToEvict);
      if (entry) {
        this.stats.memoryUsed -= entry.metadata.size;
        this.cache.delete(keyToEvict);
        this.stats.evictions++;
      }
    }
  }

  private findLRU(): string | null {
    let oldest: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.metadata.accessedAt < oldestTime) {
        oldestTime = entry.metadata.accessedAt;
        oldest = key;
      }
    }
    return oldest;
  }

  private findLFU(): string | null {
    let leastUsed: string | null = null;
    let minCount = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.metadata.accessCount < minCount) {
        minCount = entry.metadata.accessCount;
        leastUsed = key;
      }
    }
    return leastUsed;
  }

  private findFIFO(): string | null {
    let oldest: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.metadata.createdAt < oldestTime) {
        oldestTime = entry.metadata.createdAt;
        oldest = key;
      }
    }
    return oldest;
  }

  private findRandom(): string | null {
    const keys = Array.from(this.cache.keys());
    if (keys.length === 0) return null;
    return keys[Math.floor(Math.random() * keys.length)];
  }

  private findShortestTTL(): string | null {
    let shortest: string | null = null;
    let shortestTTL = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      const remainingTTL = entry.metadata.expiresAt - Date.now();
      if (remainingTTL < shortestTTL) {
        shortestTTL = remainingTTL;
        shortest = key;
      }
    }
    return shortest;
  }

  private updateHitRate(): void {
    const total = this.stats.hits + this.stats.misses;
    this.stats.hitRate = total > 0 ? this.stats.hits / total : 0;
  }

  private startCleanup(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, this.config.checkInterval);
  }

  private cleanup(): void {
    for (const [key, entry] of this.cache.entries()) {
      if (this.isExpired(entry)) {
        this.stats.memoryUsed -= entry.metadata.size;
        this.cache.delete(key);
      }
    }
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.cache.clear();
  }
}

export const createMemoryCache = (config?: Partial<MemoryCacheConfig>): MemoryCache => {
  return new MemoryCache(config);
};

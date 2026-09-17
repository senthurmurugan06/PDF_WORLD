/**
 * Cache Manager
 *
 * Manages file caching with LRU eviction, expiration, and size limits.
 */

import type {
  CacheEntry,
  CacheConfiguration,
  StorageProviderType,
} from './StorageTypes';

// ── Cache Manager ───────────────────────────────────────────────

export class CacheManager {
  private config: CacheConfiguration;
  private cache: Map<string, CacheEntry> = new Map();
  private cacheProvider: StorageProviderType | null = null;
  private hitCount = 0;
  private missCount = 0;

  constructor(config?: Partial<CacheConfiguration>) {
    this.config = {
      enabled: true,
      maxSize: 100 * 1024 * 1024, // 100MB
      maxEntries: 1000,
      defaultTtlMs: 60 * 60 * 1000, // 1 hour
      evictionPolicy: 'lru',
      ...config,
    };
  }

  /**
   * Set cache provider
   */
  setProvider(provider: StorageProviderType): void {
    this.cacheProvider = provider;
  }

  /**
   * Check if cache is enabled
   */
  isEnabled(): boolean {
    return this.config.enabled;
  }

  /**
   * Get cache entry
   */
  async get(key: string): Promise<CacheEntry | null> {
    if (!this.config.enabled) {
      this.missCount++;
      return null;
    }

    const entry = this.cache.get(key);
    if (!entry) {
      this.missCount++;
      return null;
    }

    // Check expiration
    if (entry.expiresAt && new Date() > entry.expiresAt) {
      this.cache.delete(key);
      this.missCount++;
      return null;
    }

    // Update hit count and last accessed time
    const updatedEntry: CacheEntry = {
      ...entry,
      hitCount: entry.hitCount + 1,
      lastAccessedAt: new Date(),
    };
    this.cache.set(key, updatedEntry);
    this.hitCount++;

    return updatedEntry;
  }

  /**
   * Set cache entry
   */
  async set(
    key: string,
    fileId: string,
    size: number,
    ttlMs?: number
  ): Promise<CacheEntry | null> {
    if (!this.config.enabled) return null;

    // Check capacity
    if (this.cache.size >= this.config.maxEntries) {
      this.evict();
    }

    // Check total size
    const currentSize = this.getTotalSize();
    if (currentSize + size > this.config.maxSize) {
      this.evict();
    }

    const now = new Date();
    const entry: CacheEntry = {
      fileId,
      key,
      size,
      hitCount: 0,
      lastAccessedAt: now,
      createdAt: now,
      expiresAt: ttlMs ? new Date(now.getTime() + ttlMs) : null,
    };

    this.cache.set(key, entry);
    return entry;
  }

  /**
   * Delete cache entry
   */
  async delete(key: string): Promise<boolean> {
    return this.cache.delete(key);
  }

  /**
   * Check if key exists
   */
  async has(key: string): Promise<boolean> {
    const entry = this.cache.get(key);
    if (!entry) return false;

    // Check expiration
    if (entry.expiresAt && new Date() > entry.expiresAt) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  /**
   * Get cache entry by file ID
   */
  getByFileId(fileId: string): CacheEntry | null {
    for (const entry of this.cache.values()) {
      if (entry.fileId === fileId) {
        return entry;
      }
    }
    return null;
  }

  /**
   * Delete cache entry by file ID
   */
  deleteByFileId(fileId: string): boolean {
    for (const [key, entry] of this.cache.entries()) {
      if (entry.fileId === fileId) {
        this.cache.delete(key);
        return true;
      }
    }
    return false;
  }

  /**
   * Clear cache
   */
  async clear(): Promise<void> {
    this.cache.clear();
    this.hitCount = 0;
    this.missCount = 0;
  }

  /**
   * Get cache size
   */
  getTotalSize(): number {
    let totalSize = 0;
    for (const entry of this.cache.values()) {
      totalSize += entry.size;
    }
    return totalSize;
  }

  /**
   * Get cache entry count
   */
  getEntryCount(): number {
    return this.cache.size;
  }

  /**
   * Get cache hit rate
   */
  getHitRate(): number {
    const total = this.hitCount + this.missCount;
    return total > 0 ? this.hitCount / total : 0;
  }

  /**
   * Get cache statistics
   */
  getStatistics(): {
    enabled: boolean;
    entryCount: number;
    totalSize: number;
    hitCount: number;
    missCount: number;
    hitRate: number;
    evictionPolicy: string;
    maxSize: number;
    maxEntries: number;
  } {
    return {
      enabled: this.config.enabled,
      entryCount: this.cache.size,
      totalSize: this.getTotalSize(),
      hitCount: this.hitCount,
      missCount: this.missCount,
      hitRate: this.getHitRate(),
      evictionPolicy: this.config.evictionPolicy,
      maxSize: this.config.maxSize,
      maxEntries: this.config.maxEntries,
    };
  }

  /**
   * Evict cache entries
   */
  private evict(): void {
    const entries = Array.from(this.cache.entries());

    switch (this.config.evictionPolicy) {
      case 'lru':
        this.evictLRU(entries);
        break;
      case 'lfu':
        this.evictLFU(entries);
        break;
      case 'fifo':
        this.evictFIFO(entries);
        break;
      case 'random':
        this.evictRandom(entries);
        break;
    }
  }

  /**
   * Evict least recently used
   */
  private evictLRU(entries: Array<[string, CacheEntry]>): void {
    entries.sort((a, b) => a[1].lastAccessedAt.getTime() - b[1].lastAccessedAt.getTime());
    const toEvict = Math.ceil(entries.length * 0.1); // Evict 10%
    for (let i = 0; i < toEvict && i < entries.length; i++) {
      this.cache.delete(entries[i][0]);
    }
  }

  /**
   * Evict least frequently used
   */
  private evictLFU(entries: Array<[string, CacheEntry]>): void {
    entries.sort((a, b) => a[1].hitCount - b[1].hitCount);
    const toEvict = Math.ceil(entries.length * 0.1); // Evict 10%
    for (let i = 0; i < toEvict && i < entries.length; i++) {
      this.cache.delete(entries[i][0]);
    }
  }

  /**
   * Evict first in first out
   */
  private evictFIFO(entries: Array<[string, CacheEntry]>): void {
    entries.sort((a, b) => a[1].createdAt.getTime() - b[1].createdAt.getTime());
    const toEvict = Math.ceil(entries.length * 0.1); // Evict 10%
    for (let i = 0; i < toEvict && i < entries.length; i++) {
      this.cache.delete(entries[i][0]);
    }
  }

  /**
   * Evict random entries
   */
  private evictRandom(entries: Array<[string, CacheEntry]>): void {
    const toEvict = Math.ceil(entries.length * 0.1); // Evict 10%
    for (let i = 0; i < toEvict; i++) {
      const randomIndex = Math.floor(Math.random() * entries.length);
      this.cache.delete(entries[randomIndex][0]);
    }
  }

  /**
   * Cleanup expired entries
   */
  cleanupExpired(): number {
    const now = new Date();
    let cleanedCount = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt && now > entry.expiresAt) {
        this.cache.delete(key);
        cleanedCount++;
      }
    }

    return cleanedCount;
  }

  /**
   * Get all cache entries
   */
  getAllEntries(): readonly CacheEntry[] {
    return Array.from(this.cache.values());
  }

  /**
   * Update configuration
   */
  updateConfig(updates: Partial<CacheConfiguration>): void {
    this.config = { ...this.config, ...updates };
  }

  /**
   * Get configuration
   */
  getConfiguration(): CacheConfiguration {
    return { ...this.config };
  }
}

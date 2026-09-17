// ============================================================
// PDFWorld AI Platform - Cache Service
// ============================================================

import { CacheConfig, CacheEntry } from '../types';

// ============================================================
// Cache Service
// ============================================================

export class CacheService {
  private cache: Map<string, CacheEntry<unknown>>;
  private config: CacheConfig;

  constructor(config: Partial<CacheConfig> = {}) {
    this.cache = new Map();
    this.config = {
      ttl: config.ttl || 3600000, // 1 hour
      maxSize: config.maxSize || 10000,
      strategy: config.strategy || 'lru'
    };
  }

  async get<T>(key: string): Promise<T | null> {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }

    if (Date.now() > entry.expiresAt.getTime()) {
      this.cache.delete(key);
      return null;
    }

    entry.hits++;
    return entry.value as T;
  }

  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    if (this.cache.size >= this.config.maxSize) {
      this.evict();
    }

    const expiresAt = new Date(Date.now() + (ttl || this.config.ttl));
    
    this.cache.set(key, {
      key,
      value,
      createdAt: new Date(),
      expiresAt,
      hits: 0
    });
  }

  async has(key: string): Promise<boolean> {
    const entry = this.cache.get(key);
    if (!entry) return false;
    
    if (Date.now() > entry.expiresAt.getTime()) {
      this.cache.delete(key);
      return false;
    }
    
    return true;
  }

  async delete(key: string): Promise<boolean> {
    return this.cache.delete(key);
  }

  async clear(): Promise<void> {
    this.cache.clear();
  }

  async size(): Promise<number> {
    return this.cache.size;
  }

  async getOrSet<T>(
    key: string, 
    factory: () => Promise<T>, 
    ttl?: number
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const value = await factory();
    await this.set(key, value, ttl);
    return value;
  }

  async getStats(): Promise<{
    size: number;
    hits: number;
    misses: number;
    hitRate: number;
  }> {
    let hits = 0;
    let misses = 0;

    for (const entry of this.cache.values()) {
      hits += entry.hits;
    }

    const total = hits + misses;
    return {
      size: this.cache.size,
      hits,
      misses,
      hitRate: total > 0 ? hits / total : 0
    };
  }

  private evict(): void {
    if (this.config.strategy === 'lru') {
      this.evictLRU();
    } else if (this.config.strategy === 'lfu') {
      this.evictLFU();
    } else {
      this.evictFIFO();
    }
  }

  private evictLRU(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.createdAt.getTime() <= oldestTime) {
        oldestTime = entry.createdAt.getTime();
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
    }
  }

  private evictLFU(): void {
    let leastFrequentKey: string | null = null;
    let leastHits = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.hits < leastHits) {
        leastHits = entry.hits;
        leastFrequentKey = key;
      }
    }

    if (leastFrequentKey) {
      this.cache.delete(leastFrequentKey);
    }
  }

  private evictFIFO(): void {
    const firstKey = this.cache.keys().next().value;
    if (firstKey) {
      this.cache.delete(firstKey);
    }
  }

  generateKey(...parts: (string | number)[]): string {
    return parts.join(':');
  }

  generateEmbeddingKey(text: string, model: string): string {
    const hash = this.simpleHash(text);
    return `embedding:${model}:${hash}`;
  }

  generateSummaryKey(documentId: string, style: string): string {
    return `summary:${documentId}:${style}`;
  }

  generateTranslationKey(text: string, targetLang: string): string {
    const hash = this.simpleHash(text);
    return `translation:${targetLang}:${hash}`;
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }
}

export default CacheService;

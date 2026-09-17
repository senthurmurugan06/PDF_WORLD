// ============================================================
// PDFWorld Performance - Cache Manager
// ============================================================

import { CacheOptions, CacheStats, CacheLayer } from '../types';
import { MemoryCache, createMemoryCache } from './MemoryCache';
import { RedisCache, createRedisCache, RedisConfig } from './RedisCache';
import { BrowserCache, createBrowserCache, BrowserCacheConfig } from './BrowserCache';
import { CachePolicy, cachePolicy } from './CachePolicy';
import { CacheInvalidation, createCacheInvalidation, InvalidationConfig } from './CacheInvalidation';
import { CacheMetrics, createCacheMetrics, CacheMetricsConfig } from './CacheMetrics';

export interface CacheManagerConfig {
  memory: {
    maxSize: number;
    defaultTTL: number;
  };
  redis?: RedisConfig;
  browser?: BrowserCacheConfig;
  invalidation: InvalidationConfig;
  metrics: CacheMetricsConfig;
}

export class CacheManager {
  private memoryCache: MemoryCache;
  private redisCache: RedisCache | null = null;
  private browserCache: BrowserCache | null = null;
  private policy: CachePolicy;
  private invalidation: CacheInvalidation;
  private metrics: CacheMetrics;
  private config: CacheManagerConfig;

  constructor(config: Partial<CacheManagerConfig> = {}) {
    this.config = {
      memory: {
        maxSize: config.memory?.maxSize || 100 * 1024 * 1024,
        defaultTTL: config.memory?.defaultTTL || 300000,
      },
      redis: config.redis,
      browser: config.browser,
      invalidation: config.invalidation || { strategy: 'immediate' },
      metrics: config.metrics || { collectionInterval: 60000, retentionPeriod: 86400000, enableAlerts: true, alertThresholds: { hitRate: 0.8, memoryUsage: 0.9, latency: 100 } },
    };

    this.memoryCache = createMemoryCache({
      maxSize: this.config.memory.maxSize,
      defaultTTL: this.config.memory.defaultTTL,
    });

    if (this.config.redis) {
      this.redisCache = createRedisCache(this.config.redis);
    }

    if (this.config.browser) {
      this.browserCache = createBrowserCache(this.config.browser);
    }

    this.policy = cachePolicy;
    this.invalidation = createCacheInvalidation(
      this.memoryCache,
      this.redisCache || undefined,
      this.browserCache || undefined,
      this.config.invalidation
    );
    this.metrics = createCacheMetrics(
      this.memoryCache,
      this.redisCache || undefined,
      this.browserCache || undefined,
      this.config.metrics
    );
  }

  async initialize(): Promise<void> {
    if (this.redisCache) {
      try {
        await this.redisCache.connect();
      } catch (error) {
        console.warn('Redis connection failed, using memory cache only:', error);
        this.redisCache = null;
      }
    }

    await this.metrics.start();
  }

  async shutdown(): Promise<void> {
    await this.metrics.stop();
    this.memoryCache.destroy();

    if (this.redisCache) {
      await this.redisCache.disconnect();
    }
  }

  async get<T>(key: string, options: CacheOptions = {}): Promise<T | null> {
    const cached = await this.memoryCache.get<T>(key);
    if (cached !== null) return cached;

    if (this.redisCache) {
      const cached = await this.redisCache.get<T>(key);
      if (cached !== null) {
        await this.memoryCache.set(key, cached, options);
        return cached;
      }
    }

    if (this.browserCache) {
      const cached = await this.browserCache.get<T>(key);
      if (cached !== null) {
        await this.memoryCache.set(key, cached, options);
        return cached;
      }
    }

    return null;
  }

  async set<T>(key: string, value: T, options: CacheOptions = {}): Promise<void> {
    await this.memoryCache.set(key, value, options);

    if (this.redisCache) {
      await this.redisCache.set(key, value, options);
    }

    if (this.browserCache) {
      await this.browserCache.set(key, value, options);
    }
  }

  async delete(key: string): Promise<void> {
    await this.memoryCache.delete(key);

    if (this.redisCache) {
      await this.redisCache.delete(key);
    }

    if (this.browserCache) {
      await this.browserCache.delete(key);
    }
  }

  async has(key: string): Promise<boolean> {
    if (await this.memoryCache.has(key)) return true;
    if (this.redisCache && (await this.redisCache.has(key))) return true;
    if (this.browserCache && (await this.browserCache.has(key))) return true;
    return false;
  }

  async clear(): Promise<void> {
    await this.memoryCache.clear();
    if (this.redisCache) await this.redisCache.clear();
    if (this.browserCache) await this.browserCache.clear();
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

  async invalidate(key: string): Promise<void> {
    await this.invalidation.invalidate(key);
  }

  async invalidateByPattern(pattern: string): Promise<void> {
    await this.invalidation.invalidateByPattern(pattern);
  }

  async invalidateByTags(tags: string[]): Promise<void> {
    await this.invalidation.invalidateByTags(tags);
  }

  async invalidateByTenant(tenantId: string): Promise<void> {
    await this.invalidation.invalidateByTenant(tenantId);
  }

  async invalidateConversion(documentId: string): Promise<void> {
    await this.invalidation.invalidateConversion(documentId);
  }

  async invalidateAI(prompt: string, model: string): Promise<void> {
    await this.invalidation.invalidateAI(prompt, model);
  }

  async invalidateOCR(imageHash: string): Promise<void> {
    await this.invalidation.invalidateOCR(imageHash);
  }

  async invalidateEmbedding(text: string, model: string): Promise<void> {
    await this.invalidation.invalidateEmbedding(text, model);
  }

  async invalidateUserSettings(userId: string): Promise<void> {
    await this.invalidation.invalidateUserSettings(userId);
  }

  async invalidateOrgSettings(organizationId: string): Promise<void> {
    await this.invalidation.invalidateOrgSettings(organizationId);
  }

  async invalidateApiKey(organizationId: string): Promise<void> {
    await this.invalidation.invalidateApiKey(organizationId);
  }

  async invalidateSession(sessionId: string): Promise<void> {
    await this.invalidation.invalidateSession(sessionId);
  }

  async invalidateOnEvent(event: string, data: Record<string, unknown>): Promise<void> {
    await this.invalidation.invalidateOnEvent(event, data);
  }

  async getStats(): Promise<CacheStats> {
    return this.metrics.getCurrentMetrics().then((m) => m.combined);
  }

  async getMetrics() {
    return this.metrics.getCurrentMetrics();
  }

  async getReport() {
    return this.metrics.generateReport();
  }

  async getHitRate(layer?: CacheLayer): Promise<number> {
    return this.metrics.getHitRate(layer);
  }

  async getMemoryUsage() {
    return this.metrics.getMemoryUsage();
  }

  async getLatencyStats() {
    return this.metrics.getLatencyStats();
  }

  async getEfficiencyScore(): Promise<number> {
    return this.metrics.getEfficiencyScore();
  }

  async keys(pattern?: string): Promise<string[]> {
    return this.memoryCache.keys(pattern);
  }

  async size(): Promise<number> {
    return this.memoryCache.size();
  }

  getPolicy(): CachePolicy {
    return this.policy;
  }

  getInvalidation(): CacheInvalidation {
    return this.invalidation;
  }

  getMetricsCollector(): CacheMetrics {
    return this.metrics;
  }
}

let defaultInstance: CacheManager | null = null;

export const getCacheManager = (config?: Partial<CacheManagerConfig>): CacheManager => {
  if (!defaultInstance) {
    defaultInstance = new CacheManager(config);
  }
  return defaultInstance;
};

export const createCacheManager = (config: Partial<CacheManagerConfig> = {}): CacheManager => {
  return new CacheManager(config);
};

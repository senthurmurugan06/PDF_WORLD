// ============================================================
// PDFWorld Performance - Cache Invalidation
// ============================================================

import { CacheInvalidationEvent } from '../types';
import { MemoryCache } from './MemoryCache';
import { RedisCache } from './RedisCache';
import { BrowserCache } from './BrowserCache';

export type InvalidationStrategy = 
  | 'immediate'
  | 'delayed'
  | 'batch'
  | 'tag_based'
  | 'tenant_based'
  | 'event_driven';

export interface InvalidationConfig {
  strategy: InvalidationStrategy;
  delay?: number;
  batchSize?: number;
  retryAttempts?: number;
  retryDelay?: number;
}

export class CacheInvalidation {
  private memoryCache: MemoryCache;
  private redisCache: RedisCache | null;
  private browserCache: BrowserCache | null;
  private config: InvalidationConfig;
  private eventQueue: CacheInvalidationEvent[] = [];
  private processing: boolean = false;

  constructor(
    memoryCache: MemoryCache,
    redisCache?: RedisCache,
    browserCache?: BrowserCache,
    config: Partial<InvalidationConfig> = {}
  ) {
    this.memoryCache = memoryCache;
    this.redisCache = redisCache || null;
    this.browserCache = browserCache || null;

    this.config = {
      strategy: config.strategy || 'immediate',
      delay: config.delay || 1000,
      batchSize: config.batchSize || 100,
      retryAttempts: config.retryAttempts || 3,
      retryDelay: config.retryDelay || 1000,
    };
  }

  async invalidate(key: string): Promise<void> {
    const event: CacheInvalidationEvent = {
      type: 'delete',
      key,
      timestamp: Date.now(),
    };

    if (this.config.strategy === 'immediate') {
      await this.processEvent(event);
    } else {
      this.eventQueue.push(event);
      if (!this.processing) {
        await this.processQueue();
      }
    }
  }

  async invalidateByPattern(pattern: string): Promise<void> {
    const event: CacheInvalidationEvent = {
      type: 'delete',
      pattern,
      timestamp: Date.now(),
    };

    if (this.config.strategy === 'immediate') {
      await this.processEvent(event);
    } else {
      this.eventQueue.push(event);
      if (!this.processing) {
        await this.processQueue();
      }
    }
  }

  async invalidateByTags(tags: string[]): Promise<void> {
    const event: CacheInvalidationEvent = {
      type: 'delete',
      tags,
      timestamp: Date.now(),
    };

    if (this.config.strategy === 'immediate') {
      await this.processEvent(event);
    } else {
      this.eventQueue.push(event);
      if (!this.processing) {
        await this.processQueue();
      }
    }
  }

  async invalidateByTenant(tenantId: string): Promise<void> {
    const event: CacheInvalidationEvent = {
      type: 'delete',
      tenantId,
      timestamp: Date.now(),
    };

    if (this.config.strategy === 'immediate') {
      await this.processEvent(event);
    } else {
      this.eventQueue.push(event);
      if (!this.processing) {
        await this.processQueue();
      }
    }
  }

  async flush(): Promise<void> {
    await this.memoryCache.clear();
    if (this.redisCache) {
      await this.redisCache.clear();
    }
    if (this.browserCache) {
      await this.browserCache.clear();
    }
  }

  async invalidateConversion(documentId: string): Promise<void> {
    await this.invalidate(`conversion:${documentId}`);
    await this.invalidateByTags(['conversion', documentId]);
  }

  async invalidateAI(prompt: string, model: string): Promise<void> {
    const key = this.generateAIKey(prompt, model);
    await this.invalidate(`ai:${key}`);
    await this.invalidateByTags(['ai', model]);
  }

  async invalidateOCR(imageHash: string): Promise<void> {
    await this.invalidate(`ocr:${imageHash}`);
    await this.invalidateByTags(['ocr']);
  }

  async invalidateEmbedding(text: string, model: string): Promise<void> {
    const key = this.generateEmbeddingKey(text, model);
    await this.invalidate(`embedding:${key}`);
    await this.invalidateByTags(['embedding', model]);
  }

  async invalidateUserSettings(userId: string): Promise<void> {
    await this.invalidateByPattern(`user_settings:${userId}:*`);
    await this.invalidateByTags(['user_settings', userId]);
  }

  async invalidateOrgSettings(organizationId: string): Promise<void> {
    await this.invalidateByPattern(`org_settings:${organizationId}:*`);
    await this.invalidateByTags(['org_settings', organizationId]);
  }

  async invalidateApiKey(organizationId: string): Promise<void> {
    await this.invalidateByPattern(`api_key:${organizationId}:*`);
    await this.invalidateByTags(['api_key', organizationId]);
  }

  async invalidateSession(sessionId: string): Promise<void> {
    await this.invalidate(`session:${sessionId}`);
    await this.invalidateByTags(['session']);
  }

  async invalidateOnEvent(event: string, data: Record<string, unknown>): Promise<void> {
    switch (event) {
      case 'file.update':
        await this.invalidateConversion(data.documentId as string);
        break;
      case 'ai.model.update':
        await this.invalidateByTags(['ai']);
        break;
      case 'user.logout':
        await this.invalidateSession(data.sessionId as string);
        await this.invalidateUserSettings(data.userId as string);
        break;
      case 'org.update':
        await this.invalidateOrgSettings(data.organizationId as string);
        break;
      case 'api_key.rotate':
        await this.invalidateApiKey(data.organizationId as string);
        break;
      default:
        console.log(`No invalidation handler for event: ${event}`);
    }
  }

  async getQueueSize(): Promise<number> {
    return this.eventQueue.length;
  }

  async isProcessing(): Promise<boolean> {
    return this.processing;
  }

  async processQueue(): Promise<void> {
    if (this.processing || this.eventQueue.length === 0) return;

    this.processing = true;

    try {
      while (this.eventQueue.length > 0) {
        const batch = this.eventQueue.splice(0, this.config.batchSize);
        
        for (const event of batch) {
          await this.processEvent(event);
        }

        if (this.config.delay && this.eventQueue.length > 0) {
          await this.delay(this.config.delay);
        }
      }
    } finally {
      this.processing = false;
    }
  }

  private async processEvent(event: CacheInvalidationEvent): Promise<void> {
    let attempts = 0;
    const maxAttempts = this.config.retryAttempts || 3;

    while (attempts < maxAttempts) {
      try {
        await this.executeInvalidation(event);
        return;
      } catch (error) {
        attempts++;
        if (attempts < maxAttempts) {
          await this.delay(this.config.retryDelay || 1000);
        } else {
          console.error('Invalidation failed after max attempts:', error);
        }
      }
    }
  }

  private async executeInvalidation(event: CacheInvalidationEvent): Promise<void> {
    switch (event.type) {
      case 'delete':
        if (event.key) {
          await this.memoryCache.delete(event.key);
          if (this.redisCache) {
            await this.redisCache.delete(event.key);
          }
        }

        if (event.pattern) {
          const memoryKeys = await this.memoryCache.keys(event.pattern);
          for (const key of memoryKeys) {
            await this.memoryCache.delete(key);
          }

          if (this.redisCache) {
            const redisKeys = await this.redisCache.keys(event.pattern);
            for (const key of redisKeys) {
              await this.redisCache.delete(key);
            }
          }
        }

        if (event.tags) {
          for (const tag of event.tags) {
            await this.memoryCache.invalidateByTag(tag);
            if (this.redisCache) {
              await this.redisCache.invalidateByTag(tag);
            }
          }
        }

        if (event.tenantId) {
          await this.memoryCache.invalidateByTenant(event.tenantId);
          if (this.redisCache) {
            await this.redisCache.invalidateByTenant(event.tenantId);
          }
        }
        break;

      case 'update':
        if (event.key) {
          await this.memoryCache.delete(event.key);
          if (this.redisCache) {
            await this.redisCache.delete(event.key);
          }
        }
        break;

      case 'expire':
        if (event.key) {
          await this.memoryCache.delete(event.key);
          if (this.redisCache) {
            await this.redisCache.delete(event.key);
          }
        }
        break;

      case 'flush':
        await this.flush();
        break;
    }
  }

  private generateAIKey(prompt: string, model: string): string {
    const hash = this.simpleHash(`${model}:${prompt}`);
    return hash;
  }

  private generateEmbeddingKey(text: string, model: string): string {
    const hash = this.simpleHash(`${model}:${text}`);
    return hash;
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

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const createCacheInvalidation = (
  memoryCache: MemoryCache,
  redisCache?: RedisCache,
  browserCache?: BrowserCache,
  config?: Partial<InvalidationConfig>
): CacheInvalidation => {
  return new CacheInvalidation(memoryCache, redisCache, browserCache, config);
};

// ============================================================
// PDFWorld Performance - Cache Policy
// ============================================================

import { CacheOptions, CacheLayer, EvictionPolicy } from '../types';

export type CachePolicyType = 
  | 'ttl'
  | 'lru'
  | 'lfu'
  | 'fifo'
  | 'write_through'
  | 'write_back'
  | 'read_through'
  | 'cache_aside'
  | 'refresh_ahead';

export interface CachePolicyConfig {
  type: CachePolicyType;
  ttl?: number;
  maxEntries?: number;
  maxMemory?: number;
  evictionPolicy?: EvictionPolicy;
  refreshThreshold?: number;
  writeDelay?: number;
}

export class CachePolicy {
  private policies: Map<string, CachePolicyConfig> = new Map();
  private defaultPolicy: CachePolicyConfig;

  constructor() {
    this.defaultPolicy = {
      type: 'ttl',
      ttl: 300000, // 5 minutes
      maxEntries: 10000,
      maxMemory: 100 * 1024 * 1024, // 100MB
      evictionPolicy: 'lru',
      refreshThreshold: 0.8,
      writeDelay: 0,
    };

    this.initializeDefaultPolicies();
  }

  private initializeDefaultPolicies(): void {
    this.policies.set('conversion', {
      type: 'ttl',
      ttl: 3600000, // 1 hour
      maxEntries: 1000,
      evictionPolicy: 'lru',
    });

    this.policies.set('ai_response', {
      type: 'ttl',
      ttl: 1800000, // 30 minutes
      maxEntries: 500,
      evictionPolicy: 'lru',
    });

    this.policies.set('ocr_result', {
      type: 'ttl',
      ttl: 7200000, // 2 hours
      maxEntries: 2000,
      evictionPolicy: 'lfu',
    });

    this.policies.set('embedding', {
      type: 'ttl',
      ttl: 86400000, // 24 hours
      maxEntries: 10000,
      evictionPolicy: 'lru',
    });

    this.policies.set('font', {
      type: 'lru',
      maxEntries: 100,
      evictionPolicy: 'lru',
    });

    this.policies.set('template', {
      type: 'lru',
      maxEntries: 50,
      evictionPolicy: 'lru',
    });

    this.policies.set('user_settings', {
      type: 'write_through',
      ttl: 600000, // 10 minutes
      evictionPolicy: 'lru',
    });

    this.policies.set('org_settings', {
      type: 'write_through',
      ttl: 300000, // 5 minutes
      evictionPolicy: 'lru',
    });

    this.policies.set('benchmark', {
      type: 'ttl',
      ttl: 86400000, // 24 hours
      maxEntries: 100,
      evictionPolicy: 'lru',
    });

    this.policies.set('session', {
      type: 'ttl',
      ttl: 1800000, // 30 minutes
      maxEntries: 10000,
      evictionPolicy: 'lru',
    });

    this.policies.set('api_key', {
      type: 'write_through',
      ttl: 3600000, // 1 hour
      evictionPolicy: 'lru',
    });

    this.policies.set('quota', {
      type: 'write_through',
      ttl: 60000, // 1 minute
      evictionPolicy: 'lru',
    });
  }

  getPolicy(name: string): CachePolicyConfig {
    return this.policies.get(name) || this.defaultPolicy;
  }

  setPolicy(name: string, config: CachePolicyConfig): void {
    this.policies.set(name, config);
  }

  getOptionsForPolicy(name: string): CacheOptions {
    const policy = this.getPolicy(name);
    return {
      ttl: policy.ttl,
      priority: 'medium',
    };
  }

  shouldCache(_key: string, value: unknown): boolean {
    if (value === null || value === undefined) return false;
    if (typeof value === 'string' && value.length === 0) return false;
    return true;
  }

  getTTL(name: string): number {
    const policy = this.getPolicy(name);
    return policy.ttl || this.defaultPolicy.ttl || 300000;
  }

  getMaxEntries(name: string): number {
    const policy = this.getPolicy(name);
    return policy.maxEntries || this.defaultPolicy.maxEntries || 10000;
  }

  getEvictionPolicy(name: string): EvictionPolicy {
    const policy = this.getPolicy(name);
    return policy.evictionPolicy || this.defaultPolicy.evictionPolicy || 'lru';
  }

  getCacheLayer(name: string): CacheLayer {
    const policy = this.getPolicy(name);

    switch (policy.type) {
      case 'write_through':
      case 'write_back':
        return 'redis';
      case 'read_through':
      case 'cache_aside':
        return 'memory';
      default:
        return 'memory';
    }
  }

  shouldRefresh(name: string, accessCount: number, maxAccess: number): boolean {
    const policy = this.getPolicy(name);
    if (policy.type !== 'refresh_ahead') return false;

    const threshold = policy.refreshThreshold || 0.8;
    return accessCount / maxAccess >= threshold;
  }

  shouldWriteBehind(name: string): boolean {
    const policy = this.getPolicy(name);
    return policy.type === 'write_back';
  }

  getWriteDelay(name: string): number {
    const policy = this.getPolicy(name);
    return policy.writeDelay || 0;
  }

  invalidateOnEvent(name: string, event: string): boolean {
    const invalidationRules: Record<string, string[]> = {
      conversion: ['file.update', 'engine.update'],
      ai_response: ['ai.model.update', 'prompt.update'],
      ocr_result: ['ocr.model.update', 'image.update'],
      embedding: ['embedding.model.update'],
      font: ['font.update', 'template.update'],
      template: ['template.update'],
      user_settings: ['user.logout', 'user.delete'],
      org_settings: ['org.update', 'org.delete'],
      session: ['user.logout', 'session.expire'],
      api_key: ['api_key.rotate', 'api_key.delete'],
      quota: ['quota.exceed', 'plan.upgrade'],
    };

    const rules = invalidationRules[name] || [];
    return rules.includes(event);
  }

  getLayers(name: string): CacheLayer[] {
    const policy = this.getPolicy(name);

    switch (policy.type) {
      case 'write_through':
        return ['memory', 'redis'];
      case 'write_back':
        return ['memory'];
      case 'read_through':
        return ['memory', 'redis'];
      case 'cache_aside':
        return ['memory'];
      default:
        return ['memory'];
    }
  }

  getStats(): {
    totalPolicies: number;
    policyTypes: Record<string, number>;
  } {
    const policyTypes: Record<string, number> = {};

    for (const [, policy] of this.policies) {
      policyTypes[policy.type] = (policyTypes[policy.type] || 0) + 1;
    }

    return {
      totalPolicies: this.policies.size,
      policyTypes,
    };
  }
}

export const cachePolicy = new CachePolicy();

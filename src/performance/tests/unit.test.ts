// ============================================================
// PDFWorld Performance - Unit Tests
// ============================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryCache } from '../cache/MemoryCache';
import { CachePolicy } from '../cache/CachePolicy';
import { CacheManager } from '../cache/CacheManager';
import { PerformanceManager } from '../optimization/PerformanceManager';
import { QueryOptimizer } from '../optimization/QueryOptimizer';
import { WorkerOptimizer } from '../optimization/WorkerOptimizer';
import { StreamingEngine } from '../optimization/StreamingEngine';
import { CompressionManager } from '../optimization/CompressionManager';
import { PreloadService } from '../preload/PreloadService';
import { MonitoringService } from '../monitoring/MonitoringService';

describe('Memory Cache', () => {
  let cache: MemoryCache;

  beforeEach(() => {
    cache = new MemoryCache({ maxSize: 10 * 1024 * 1024, defaultTTL: 60000 });
  });

  it('should store and retrieve values', async () => {
    await cache.set('key1', { data: 'test' });
    const value = await cache.get('key1');
    expect(value).toEqual({ data: 'test' });
  });

  it('should return null for missing keys', async () => {
    const value = await cache.get('missing');
    expect(value).toBeNull();
  });

  it('should delete values', async () => {
    await cache.set('key1', 'value1');
    await cache.delete('key1');
    const value = await cache.get('key1');
    expect(value).toBeNull();
  });

  it('should check if key exists', async () => {
    await cache.set('key1', 'value1');
    expect(await cache.has('key1')).toBe(true);
    expect(await cache.has('missing')).toBe(false);
  });

  it('should clear all entries', async () => {
    await cache.set('key1', 'value1');
    await cache.set('key2', 'value2');
    await cache.clear();
    expect(await cache.size()).toBe(0);
  });

  it('should respect TTL', async () => {
    await cache.set('key1', 'value1', { ttl: 1 });
    const value = await cache.get('key1');
    expect(value).toBe('value1');
  });

  it('should get or set', async () => {
    const value = await cache.getOrSet('key1', async () => 'computed');
    expect(value).toBe('computed');
    const cached = await cache.getOrSet('key1', async () => 'other');
    expect(cached).toBe('computed');
  });

  it('should return stats', async () => {
    await cache.set('key1', 'value1');
    await cache.get('key1');
    await cache.get('missing');
    const stats = await cache.getStats();
    expect(stats.hits).toBe(1);
    expect(stats.misses).toBe(1);
  });
});

describe('Cache Policy', () => {
  let policy: CachePolicy;

  beforeEach(() => {
    policy = new CachePolicy();
  });

  it('should have default policies', () => {
    const convPolicy = policy.getPolicy('conversion');
    expect(convPolicy).toBeDefined();
    expect(convPolicy.ttl).toBe(3600000);
  });

  it('should return custom policies', () => {
    const customPolicy = policy.getPolicy('custom');
    expect(customPolicy).toBeDefined();
  });

  it('should get options for policy', () => {
    const options = policy.getOptionsForPolicy('conversion');
    expect(options.ttl).toBe(3600000);
  });

  it('should validate cache decisions', () => {
    expect(policy.shouldCache('key', 'value')).toBe(true);
    expect(policy.shouldCache('key', null)).toBe(false);
    expect(policy.shouldCache('key', '')).toBe(false);
  });

  it('should get TTL for policy', () => {
    expect(policy.getTTL('conversion')).toBe(3600000);
    expect(policy.getTTL('ai_response')).toBe(1800000);
  });

  it('should get stats', () => {
    const stats = policy.getStats();
    expect(stats.totalPolicies).toBeGreaterThan(0);
  });
});

describe('Cache Manager', () => {
  let manager: CacheManager;

  beforeEach(() => {
    manager = new CacheManager({
      memory: { maxSize: 10 * 1024 * 1024, defaultTTL: 60000 },
      invalidation: { strategy: 'immediate' },
      metrics: { collectionInterval: 60000, retentionPeriod: 86400000, enableAlerts: false, alertThresholds: { hitRate: 0.8, memoryUsage: 0.9, latency: 100 } },
    });
  });

  it('should store and retrieve values', async () => {
    await manager.set('key1', { data: 'test' });
    const value = await manager.get('key1');
    expect(value).toEqual({ data: 'test' });
  });

  it('should delete values', async () => {
    await manager.set('key1', 'value1');
    await manager.delete('key1');
    const value = await manager.get('key1');
    expect(value).toBeNull();
  });

  it('should get or set', async () => {
    const value = await manager.getOrSet('key1', async () => 'computed');
    expect(value).toBe('computed');
  });

  it('should return stats', async () => {
    const stats = await manager.getStats();
    expect(stats).toBeDefined();
  });

  it('should return metrics', async () => {
    const metrics = await manager.getMetrics();
    expect(metrics).toBeDefined();
  });
});

describe('Performance Manager', () => {
  let manager: PerformanceManager;

  beforeEach(() => {
    manager = new PerformanceManager();
  });

  it('should get metrics', async () => {
    const metrics = await manager.getMetrics();
    expect(metrics).toBeDefined();
  });

  it('should measure operations', async () => {
    const { result, duration } = await manager.measure('test', async () => {
      return 42;
    });
    expect(result).toBe(42);
    expect(duration).toBeGreaterThan(0);
  });
});

describe('Query Optimizer', () => {
  let optimizer: QueryOptimizer;

  beforeEach(() => {
    optimizer = new QueryOptimizer();
  });

  it('should analyze queries', async () => {
    const plan = await optimizer.analyzeQuery('SELECT * FROM users');
    expect(plan).toBeDefined();
    expect(plan.query).toBe('SELECT * FROM users');
  });

  it('should optimize queries', async () => {
    const { optimized, suggestions } = await optimizer.optimizeQuery('SELECT * FROM users WHERE id = 1');
    expect(optimized).toContain('LIMIT');
    expect(suggestions.length).toBeGreaterThan(0);
  });

  it('should get index suggestions', async () => {
    const suggestions = await optimizer.getIndexSuggestions('organizations');
    expect(suggestions.length).toBeGreaterThan(0);
  });

  it('should return stats', async () => {
    const stats = await optimizer.getQueryStats();
    expect(stats.totalQueries).toBe(0);
  });
});

describe('Worker Optimizer', () => {
  let optimizer: WorkerOptimizer;

  beforeEach(() => {
    optimizer = new WorkerOptimizer({ poolSize: 2 });
  });

  it('should execute tasks', async () => {
    const result = await optimizer.executeTask('test', { data: 'test' });
    expect(result.success).toBe(true);
  });

  it('should get pool status', async () => {
    const pool = await optimizer.getPool();
    expect(pool.size).toBe(2);
  });

  it('should return stats', async () => {
    await optimizer.executeTask('test', {});
    const stats = await optimizer.getStats();
    expect(stats.totalTasks).toBe(1);
  });
});

describe('Streaming Engine', () => {
  let engine: StreamingEngine;

  beforeEach(() => {
    engine = new StreamingEngine();
  });

  it('should create chunked upload', async () => {
    const upload = await engine.createChunkedUpload(1024 * 1024);
    expect(upload).toBeDefined();
    expect(upload.totalSize).toBe(1024 * 1024);
  });

  it('should upload chunks', async () => {
    const upload = await engine.createChunkedUpload(1024, 512);
    await engine.uploadChunk(upload.id, new ArrayBuffer(512));
    const status = await engine.getUploadStatus(upload.id);
    expect(status?.uploadedChunks).toBe(1);
  });

  it('should return stats', async () => {
    const stats = await engine.getStats();
    expect(stats.activeUploads).toBe(0);
  });
});

describe('Compression Manager', () => {
  let manager: CompressionManager;

  beforeEach(() => {
    manager = new CompressionManager();
  });

  it('should compress data', async () => {
    const data = Buffer.from('Hello, World! This is test data for compression.');
    const result = await manager.compress(data);
    expect(result).toBeDefined();
    expect(result.algorithm).toBe('gzip');
  });

  it('should check if compression needed', async () => {
    const small = Buffer.alloc(100);
    const large = Buffer.alloc(2000);
    expect(await manager.shouldCompress(small)).toBe(false);
    expect(await manager.shouldCompress(large)).toBe(true);
  });
});

describe('Preload Service', () => {
  let service: PreloadService;

  beforeEach(() => {
    service = new PreloadService();
  });

  it('should preload items', async () => {
    await service.preload('item1', 'font', async () => 'font-data');
    const item = await service.get('item1');
    expect(item).toBe('font-data');
  });

  it('should check if item exists', async () => {
    await service.preload('item1', 'font', async () => 'font-data');
    expect(await service.has('item1')).toBe(true);
    expect(await service.has('missing')).toBe(false);
  });

  it('should invalidate items', async () => {
    await service.preload('item1', 'font', async () => 'font-data');
    await service.invalidate('item1');
    expect(await service.has('item1')).toBe(false);
  });

  it('should return stats', async () => {
    await service.preload('item1', 'font', async () => 'data');
    await service.preload('item2', 'template', async () => 'data');
    const stats = await service.getStats();
    expect(stats.total).toBe(2);
  });
});

describe('Monitoring Service', () => {
  let service: MonitoringService;

  beforeEach(() => {
    service = new MonitoringService({ enableAlerts: false });
  });

  it('should collect metrics', async () => {
    const metrics = await service.collectMetrics();
    expect(metrics).toBeDefined();
    expect(metrics.cpu).toBeGreaterThanOrEqual(0);
  });

  it('should get current metrics', async () => {
    await service.collectMetrics();
    const metrics = await service.getMetrics();
    expect(metrics).toBeDefined();
  });

  it('should get history', async () => {
    await service.collectMetrics();
    await service.collectMetrics();
    const history = await service.getHistory();
    expect(history.length).toBeGreaterThanOrEqual(2);
  });
});

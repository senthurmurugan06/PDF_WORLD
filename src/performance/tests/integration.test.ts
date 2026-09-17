// ============================================================
// PDFWorld Performance - Integration Tests
// ============================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { createPerformancePlatform } from '../index';


describe('Performance Platform Integration', () => {
  let platform: ReturnType<typeof createPerformancePlatform>;

  beforeEach(() => {
    platform = createPerformancePlatform();
  });

  describe('Cache System', () => {
    it('should cache conversion results', async () => {
      const key = 'conversion:doc123:pdf-to-docx';
      const value = { result: 'converted', size: 1024 };

      await platform.cache.set(key, value, { ttl: 3600000 });
      const cached = await platform.cache.get<typeof value>(key);

      expect(cached).toEqual(value);
    });

    it('should cache AI responses', async () => {
      const key = 'ai:summarize:doc456';
      const value = { summary: 'Test summary', tokens: 150 };

      await platform.cache.set(key, value, { ttl: 1800000 });
      const cached = await platform.cache.get<typeof value>(key);

      expect(cached).toEqual(value);
    });

    it('should cache OCR results', async () => {
      const key = 'ocr:image789';
      const value = { text: 'Extracted text', confidence: 0.95 };

      await platform.cache.set(key, value, { ttl: 7200000 });
      const cached = await platform.cache.get<typeof value>(key);

      expect(cached).toEqual(value);
    });

    it('should cache embeddings', async () => {
      const key = 'embedding:model:text';
      const value = { vector: [0.1, 0.2, 0.3], model: 'text-embedding-ada-002' };

      await platform.cache.set(key, value, { ttl: 86400000 });
      const cached = await platform.cache.get<typeof value>(key);

      expect(cached).toEqual(value);
    });

    it('should invalidate cache on file update', async () => {
      const key = 'conversion:doc123:pdf-to-docx';
      await platform.cache.set(key, { result: 'old' });

      await platform.cache.invalidate(key);
      const cached = await platform.cache.get(key);

      expect(cached).toBeNull();
    });

    it('should invalidate cache by tenant', async () => {
      await platform.cache.set('key1', 'value1', { tenantId: 'org1' });
      await platform.cache.set('key2', 'value2', { tenantId: 'org2' });

      await platform.cache.invalidateByTenant('org1');

      expect(await platform.cache.get('key1')).toBeNull();
      expect(await platform.cache.get('key2')).toBe('value2');
    });
  });

  describe('Performance Optimization', () => {
    it('should measure operation latency', async () => {
      const { result, duration } = await platform.performance.measure('test', async () => {
        return 42;
      });

      expect(result).toBe(42);
      expect(duration).toBeGreaterThan(0);
    });

    it('should track performance metrics', async () => {
      const metrics = await platform.performance.getMetrics();
      expect(metrics).toBeDefined();
    });
  });

  describe('Preloading', () => {
    it('should preload fonts', async () => {
      await platform.preload.preloadFonts(['Arial', 'Times New Roman']);

      const stats = await platform.preload.getStats();
      expect(stats.byType.font).toBe(2);
    });

    it('should preload templates', async () => {
      await platform.preload.preloadTemplates(['report', 'invoice']);

      const stats = await platform.preload.getStats();
      expect(stats.byType.template).toBe(2);
    });

    it('should preload and retrieve settings', async () => {
      await platform.preload.preloadSettings('user123', async () => ({
        theme: 'dark',
        language: 'en',
      }));

      const settings = await platform.preload.get('settings:user123');
      expect(settings).toEqual({ theme: 'dark', language: 'en' });
    });
  });

  describe('Cross-Service Integration', () => {
    it('should handle complete conversion workflow with caching', async () => {
      const documentId = 'doc123';
      const conversionKey = `conversion:${documentId}:pdf-to-docx`;

      await platform.cache.set(conversionKey, {
        documentId,
        result: 'converted',
        timestamp: Date.now(),
      }, { tags: ['conversion', documentId] });

      const cached = await platform.cache.get(conversionKey);
      expect(cached).toBeDefined();

      await platform.cache.invalidateConversion(documentId);
      const invalidated = await platform.cache.get(conversionKey);
      expect(invalidated).toBeNull();
    });

    it('should handle multi-tenant cache isolation', async () => {
      const org1Key = 'settings:org1';
      const org2Key = 'settings:org2';

      await platform.cache.set(org1Key, { plan: 'pro' }, { tenantId: 'org1' });
      await platform.cache.set(org2Key, { plan: 'enterprise' }, { tenantId: 'org2' });

      expect(await platform.cache.get(org1Key)).toEqual({ plan: 'pro' });
      expect(await platform.cache.get(org2Key)).toEqual({ plan: 'enterprise' });

      await platform.cache.invalidateByTenant('org1');

      expect(await platform.cache.get(org1Key)).toBeNull();
      expect(await platform.cache.get(org2Key)).toEqual({ plan: 'enterprise' });
    });

    it('should generate performance report', async () => {
      await platform.cache.set('key1', 'value1');
      await platform.cache.get('key1');

      const report = await platform.cache.getReport();
      expect(report).toBeDefined();
      expect(report.summary).toBeDefined();
      expect(report.layers).toBeDefined();
    });
  });
});

// ============================================================
// PDFWorld Performance - Main Index
// ============================================================

export * from './types';

export { MemoryCache, createMemoryCache } from './cache/MemoryCache';
export { RedisCache, createRedisCache } from './cache/RedisCache';
export { BrowserCache, createBrowserCache } from './cache/BrowserCache';
export { CachePolicy, cachePolicy } from './cache/CachePolicy';
export { CacheInvalidation, createCacheInvalidation } from './cache/CacheInvalidation';
export { CacheMetrics, createCacheMetrics } from './cache/CacheMetrics';
export { CacheManager, createCacheManager, getCacheManager } from './cache/CacheManager';

export { PerformanceManager, createPerformanceManager } from './optimization/PerformanceManager';
export { QueryOptimizer, createQueryOptimizer } from './optimization/QueryOptimizer';
export { WorkerOptimizer, createWorkerOptimizer } from './optimization/WorkerOptimizer';
export { StreamingEngine, createStreamingEngine } from './optimization/StreamingEngine';
export { CompressionManager, createCompressionManager } from './optimization/CompressionManager';

export { PreloadService, createPreloadService } from './preload/PreloadService';
export { MonitoringService, createMonitoringService } from './monitoring/MonitoringService';

import { CacheManager, createCacheManager } from './cache/CacheManager';
import { PerformanceManager, createPerformanceManager } from './optimization/PerformanceManager';
import { PreloadService, createPreloadService } from './preload/PreloadService';
import { MonitoringService, createMonitoringService } from './monitoring/MonitoringService';

export interface PerformancePlatform {
  cache: CacheManager;
  performance: PerformanceManager;
  preload: PreloadService;
  monitoring: MonitoringService;
}

export function createPerformancePlatform(): PerformancePlatform {
  const cache = createCacheManager();
  const performance = createPerformanceManager();
  const preload = createPreloadService();
  const monitoring = createMonitoringService();

  return {
    cache,
    performance,
    preload,
    monitoring,
  };
}

export const performancePlatform = createPerformancePlatform();

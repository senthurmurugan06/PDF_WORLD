// ============================================================
// PDFWorld Performance - Cache Metrics
// ============================================================

import { CacheStats, CacheLayer } from '../types';
import { MemoryCache } from './MemoryCache';
import { RedisCache } from './RedisCache';
import { BrowserCache } from './BrowserCache';

export interface CacheMetricsConfig {
  collectionInterval: number;
  retentionPeriod: number;
  enableAlerts: boolean;
  alertThresholds: {
    hitRate: number;
    memoryUsage: number;
    latency: number;
  };
}

export interface CacheMetricSnapshot {
  timestamp: number;
  memory: CacheStats;
  redis?: CacheStats;
  browser?: CacheStats;
  combined: CacheStats;
}

export interface CacheAlert {
  type: 'hit_rate' | 'memory' | 'latency' | 'error';
  severity: 'warning' | 'critical';
  message: string;
  value: number;
  threshold: number;
  timestamp: number;
}

export class CacheMetrics {
  private memoryCache: MemoryCache;
  private redisCache: RedisCache | null;
  private browserCache: BrowserCache | null;
  private config: CacheMetricsConfig;
  private snapshots: CacheMetricSnapshot[] = [];
  private alerts: CacheAlert[] = [];
  private collectionInterval: NodeJS.Timeout | null = null;

  constructor(
    memoryCache: MemoryCache,
    redisCache?: RedisCache,
    browserCache?: BrowserCache,
    config: Partial<CacheMetricsConfig> = {}
  ) {
    this.memoryCache = memoryCache;
    this.redisCache = redisCache || null;
    this.browserCache = browserCache || null;

    this.config = {
      collectionInterval: config.collectionInterval || 60000, // 1 minute
      retentionPeriod: config.retentionPeriod || 24 * 60 * 60 * 1000, // 24 hours
      enableAlerts: config.enableAlerts ?? true,
      alertThresholds: {
        hitRate: config.alertThresholds?.hitRate || 0.8,
        memoryUsage: config.alertThresholds?.memoryUsage || 0.9,
        latency: config.alertThresholds?.latency || 100,
      },
    };
  }

  async start(): Promise<void> {
    this.collectionInterval = setInterval(async () => {
      await this.collectMetrics();
    }, this.config.collectionInterval);

    await this.collectMetrics();
  }

  async stop(): Promise<void> {
    if (this.collectionInterval) {
      clearInterval(this.collectionInterval);
      this.collectionInterval = null;
    }
  }

  async collectMetrics(): Promise<CacheMetricSnapshot> {
    const memoryStats = await this.memoryCache.getStats();
    let redisStats: CacheStats | undefined;
    let browserStats: CacheStats | undefined;

    if (this.redisCache) {
      redisStats = await this.redisCache.getStats();
    }

    if (this.browserCache) {
      browserStats = await this.browserCache.getStats();
    }

    const combined = this.combineStats(memoryStats, redisStats, browserStats);

    const snapshot: CacheMetricSnapshot = {
      timestamp: Date.now(),
      memory: memoryStats,
      redis: redisStats,
      browser: browserStats,
      combined,
    };

    this.snapshots.push(snapshot);

    this.cleanupOldSnapshots();

    if (this.config.enableAlerts) {
      await this.checkAlerts(snapshot);
    }

    return snapshot;
  }

  async getCurrentMetrics(): Promise<CacheMetricSnapshot> {
    if (this.snapshots.length > 0) {
      return this.snapshots[this.snapshots.length - 1];
    }
    return this.collectMetrics();
  }

  async getMetricsHistory(duration?: number): Promise<CacheMetricSnapshot[]> {
    const cutoff = duration ? Date.now() - duration : 0;
    return this.snapshots.filter((s) => s.timestamp >= cutoff);
  }

  async getAlerts(): Promise<CacheAlert[]> {
    return [...this.alerts];
  }

  async clearAlerts(): Promise<void> {
    this.alerts = [];
  }

  async getHitRate(layer?: CacheLayer): Promise<number> {
    const snapshot = await this.getCurrentMetrics();

    switch (layer) {
      case 'memory':
        return snapshot.memory.hitRate;
      case 'redis':
        return snapshot.redis?.hitRate || 0;
      case 'browser':
        return snapshot.browser?.hitRate || 0;
      default:
        return snapshot.combined.hitRate;
    }
  }

  async getMemoryUsage(): Promise<{
    memory: number;
    redis: number;
    total: number;
    percentage: number;
  }> {
    const snapshot = await this.getCurrentMetrics();

    const memoryUsed = snapshot.memory.memoryUsed;
    const redisUsed = snapshot.redis?.memoryUsed || 0;
    const total = snapshot.memory.memoryTotal + (snapshot.redis?.memoryTotal || 0);

    return {
      memory: memoryUsed,
      redis: redisUsed,
      total: memoryUsed + redisUsed,
      percentage: total > 0 ? (memoryUsed + redisUsed) / total : 0,
    };
  }

  async getLatencyStats(): Promise<{
    averageGet: number;
    averageSet: number;
    p95: number;
    p99: number;
  }> {
    const snapshot = await this.getCurrentMetrics();

    return {
      averageGet: snapshot.combined.averageGetTime,
      averageSet: snapshot.combined.averageSetTime,
      p95: this.calculatePercentile(95),
      p99: this.calculatePercentile(99),
    };
  }

  async getThroughput(): Promise<{
    readsPerSecond: number;
    writesPerSecond: number;
    totalOperations: number;
  }> {
    const recentSnapshots = this.getRecentSnapshots(60000);

    if (recentSnapshots.length < 2) {
      return { readsPerSecond: 0, writesPerSecond: 0, totalOperations: 0 };
    }

    const first = recentSnapshots[0];
    const last = recentSnapshots[recentSnapshots.length - 1];
    const timeDiff = (last.timestamp - first.timestamp) / 1000;

    if (timeDiff === 0) {
      return { readsPerSecond: 0, writesPerSecond: 0, totalOperations: 0 };
    }

    const readDiff =
      last.combined.hits + last.combined.misses -
      (first.combined.hits + first.combined.misses);

    const writeDiff = last.combined.sets - first.combined.sets;

    return {
      readsPerSecond: readDiff / timeDiff,
      writesPerSecond: writeDiff / timeDiff,
      totalOperations: readDiff + writeDiff,
    };
  }

  async getEfficiencyScore(): Promise<number> {
    const snapshot = await this.getCurrentMetrics();
    const hitRate = snapshot.combined.hitRate;
    const memoryUsage = await this.getMemoryUsage();
    const latency = await this.getLatencyStats();

    let score = 0;

    score += hitRate * 40;

    score += (1 - memoryUsage.percentage) * 30;

    const latencyScore = Math.max(0, 1 - latency.averageGet / 100);
    score += latencyScore * 30;

    return Math.round(score);
  }

  async generateReport(): Promise<{
    summary: {
      hitRate: number;
      memoryUsage: number;
      latency: number;
      efficiency: number;
    };
    layers: Record<string, CacheStats>;
    alerts: CacheAlert[];
    recommendations: string[];
  }> {
    const snapshot = await this.getCurrentMetrics();
    const memoryUsage = await this.getMemoryUsage();
    const latency = await this.getLatencyStats();
    const efficiency = await this.getEfficiencyScore();

    const recommendations: string[] = [];

    if (snapshot.combined.hitRate < 0.7) {
      recommendations.push('Consider increasing cache TTL or size to improve hit rate');
    }

    if (memoryUsage.percentage > 0.8) {
      recommendations.push('Memory usage is high, consider increasing memory limit or reducing TTL');
    }

    if (latency.averageGet > 50) {
      recommendations.push('Cache get latency is high, check for performance bottlenecks');
    }

    if (snapshot.combined.evictions > snapshot.combined.hits * 0.1) {
      recommendations.push('High eviction rate, consider increasing cache size');
    }

    return {
      summary: {
        hitRate: snapshot.combined.hitRate,
        memoryUsage: memoryUsage.percentage,
        latency: latency.averageGet,
        efficiency,
      },
      layers: {
        memory: snapshot.memory,
        ...(snapshot.redis ? { redis: snapshot.redis } : {}),
        ...(snapshot.browser ? { browser: snapshot.browser } : {}),
      },
      alerts: this.alerts,
      recommendations,
    };
  }

  private combineStats(
    memory: CacheStats,
    redis?: CacheStats,
    browser?: CacheStats
  ): CacheStats {
    const hits = memory.hits + (redis?.hits || 0) + (browser?.hits || 0);
    const misses = memory.misses + (redis?.misses || 0) + (browser?.misses || 0);
    const sets = memory.sets + (redis?.sets || 0) + (browser?.sets || 0);
    const deletes = memory.deletes + (redis?.deletes || 0) + (browser?.deletes || 0);
    const evictions = memory.evictions + (redis?.evictions || 0) + (browser?.evictions || 0);

    const total = hits + misses;

    return {
      hits,
      misses,
      sets,
      deletes,
      evictions,
      memoryUsed: memory.memoryUsed + (redis?.memoryUsed || 0),
      memoryTotal: memory.memoryTotal + (redis?.memoryTotal || 0),
      hitRate: total > 0 ? hits / total : 0,
      averageGetTime: this.weightedAverage(
        memory.averageGetTime,
        memory.hits,
        redis?.averageGetTime,
        redis?.hits,
        browser?.averageGetTime,
        browser?.hits
      ),
      averageSetTime: this.weightedAverage(
        memory.averageSetTime,
        memory.sets,
        redis?.averageSetTime,
        redis?.sets,
        browser?.averageSetTime,
        browser?.sets
      ),
    };
  }

  private weightedAverage(
    avg1: number,
    count1: number,
    avg2?: number,
    count2?: number,
    avg3?: number,
    count3?: number
  ): number {
    const total = count1 + (count2 || 0) + (count3 || 0);
    if (total === 0) return 0;

    return (
      (avg1 * count1 + (avg2 || 0) * (count2 || 0) + (avg3 || 0) * (count3 || 0)) /
      total
    );
  }

  private calculatePercentile(percentile: number): number {
    const recentSnapshots = this.getRecentSnapshots(300000);
    if (recentSnapshots.length === 0) return 0;

    const latencies = recentSnapshots.map((s) => s.combined.averageGetTime);
    latencies.sort((a, b) => a - b);

    const index = Math.ceil((percentile / 100) * latencies.length) - 1;
    return latencies[Math.max(0, index)];
  }

  private getRecentSnapshots(duration: number): CacheMetricSnapshot[] {
    const cutoff = Date.now() - duration;
    return this.snapshots.filter((s) => s.timestamp >= cutoff);
  }

  private cleanupOldSnapshots(): void {
    const cutoff = Date.now() - this.config.retentionPeriod;
    this.snapshots = this.snapshots.filter((s) => s.timestamp >= cutoff);
  }

  private async checkAlerts(snapshot: CacheMetricSnapshot): Promise<void> {
    if (snapshot.combined.hitRate < this.config.alertThresholds.hitRate) {
      this.alerts.push({
        type: 'hit_rate',
        severity: snapshot.combined.hitRate < 0.5 ? 'critical' : 'warning',
        message: `Cache hit rate dropped to ${(snapshot.combined.hitRate * 100).toFixed(1)}%`,
        value: snapshot.combined.hitRate,
        threshold: this.config.alertThresholds.hitRate,
        timestamp: Date.now(),
      });
    }

    const memoryUsage = await this.getMemoryUsage();
    if (memoryUsage.percentage > this.config.alertThresholds.memoryUsage) {
      this.alerts.push({
        type: 'memory',
        severity: memoryUsage.percentage > 0.95 ? 'critical' : 'warning',
        message: `Cache memory usage at ${(memoryUsage.percentage * 100).toFixed(1)}%`,
        value: memoryUsage.percentage,
        threshold: this.config.alertThresholds.memoryUsage,
        timestamp: Date.now(),
      });
    }

    if (snapshot.combined.averageGetTime > this.config.alertThresholds.latency) {
      this.alerts.push({
        type: 'latency',
        severity: snapshot.combined.averageGetTime > 200 ? 'critical' : 'warning',
        message: `Cache latency at ${snapshot.combined.averageGetTime.toFixed(1)}ms`,
        value: snapshot.combined.averageGetTime,
        threshold: this.config.alertThresholds.latency,
        timestamp: Date.now(),
      });
    }

    this.alerts = this.alerts.filter(
      (a) => Date.now() - a.timestamp < 3600000
    );
  }
}

export const createCacheMetrics = (
  memoryCache: MemoryCache,
  redisCache?: RedisCache,
  browserCache?: BrowserCache,
  config?: Partial<CacheMetricsConfig>
): CacheMetrics => {
  return new CacheMetrics(memoryCache, redisCache, browserCache, config);
};

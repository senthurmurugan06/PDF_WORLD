// ============================================================
// PDFWorld AI Platform - Monitoring Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { AIMetrics, RequestMetric, TokenUsage, AIProvider } from '../types';

// ============================================================
// Monitoring Service
// ============================================================

export class MonitoringService {
  private metrics: AIMetrics;
  private requestLog: RequestMetric[];
  private maxLogSize: number;

  constructor() {
    this.metrics = {
      requestCount: 0,
      errorCount: 0,
      averageLatencyMs: 0,
      p95LatencyMs: 0,
      p99LatencyMs: 0,
      totalTokensUsed: 0,
      totalCost: 0,
      cacheHitRate: 0,
      hallucinationRate: 0
    };
    this.requestLog = [];
    this.maxLogSize = 10000;
  }

  logRequest(metric: Omit<RequestMetric, 'requestId'>): string {
    const requestId = uuidv4();
    
    const fullMetric: RequestMetric = {
      ...metric,
      requestId
    };

    this.requestLog.push(fullMetric);

    if (this.requestLog.length > this.maxLogSize) {
      this.requestLog = this.requestLog.slice(-this.maxLogSize);
    }

    this.updateMetrics(fullMetric);

    return requestId;
  }

  logError(requestId: string, error: string): void {
    const metric = this.requestLog.find(m => m.requestId === requestId);
    if (metric) {
      metric.success = false;
      metric.error = error;
      this.metrics.errorCount++;
    }
  }

  logTokens(requestId: string, tokens: TokenUsage): void {
    const metric = this.requestLog.find(m => m.requestId === requestId);
    if (metric) {
      metric.tokensUsed = tokens;
      this.metrics.totalTokensUsed += tokens.totalTokens;
      this.metrics.totalCost += tokens.cost;
    }
  }

  logCacheHit(): void {
    const totalRequests = this.metrics.requestCount || 1;
    const currentHits = this.metrics.cacheHitRate * (totalRequests - 1);
    this.metrics.cacheHitRate = (currentHits + 1) / totalRequests;
  }

  logCacheMiss(): void {
    const totalRequests = this.metrics.requestCount || 1;
    const currentHits = this.metrics.cacheHitRate * (totalRequests - 1);
    this.metrics.cacheHitRate = currentHits / totalRequests;
  }

  getMetrics(): AIMetrics {
    return { ...this.metrics };
  }

  getRequestLog(options: {
    limit?: number;
    offset?: number;
    provider?: AIProvider;
    model?: string;
    success?: boolean;
    startDate?: Date;
    endDate?: Date;
  } = {}): RequestMetric[] {
    let filtered = [...this.requestLog];

    if (options.provider) {
      filtered = filtered.filter(m => m.provider === options.provider);
    }

    if (options.model) {
      filtered = filtered.filter(m => m.model === options.model);
    }

    if (options.success !== undefined) {
      filtered = filtered.filter(m => m.success === options.success);
    }

    if (options.startDate) {
      filtered = filtered.filter(m => m.timestamp >= options.startDate!);
    }

    if (options.endDate) {
      filtered = filtered.filter(m => m.timestamp <= options.endDate!);
    }

    const offset = options.offset || 0;
    const limit = options.limit || 100;

    return filtered.slice(offset, offset + limit);
  }

  getLatencyPercentile(percentile: number): number {
    const latencies = this.requestLog
      .map(m => m.latencyMs)
      .sort((a, b) => a - b);

    if (latencies.length === 0) return 0;

    const index = Math.floor(latencies.length * (percentile / 100));
    return latencies[Math.min(index, latencies.length - 1)];
  }

  getProviderStats(): Record<AIProvider, {
    requestCount: number;
    totalTokens: number;
    totalCost: number;
    averageLatency: number;
  }> {
    const stats: Record<string, {
      requestCount: number;
      totalTokens: number;
      totalCost: number;
      totalLatency: number;
    }> = {};

    for (const metric of this.requestLog) {
      if (!stats[metric.provider]) {
        stats[metric.provider] = {
          requestCount: 0,
          totalTokens: 0,
          totalCost: 0,
          totalLatency: 0
        };
      }

      const providerStats = stats[metric.provider];
      providerStats.requestCount++;
      providerStats.totalTokens += metric.tokensUsed.totalTokens;
      providerStats.totalCost += metric.tokensUsed.cost;
      providerStats.totalLatency += metric.latencyMs;
    }

    const result: Record<string, any> = {};
    for (const [provider, providerStats] of Object.entries(stats)) {
      result[provider] = {
        requestCount: providerStats.requestCount,
        totalTokens: providerStats.totalTokens,
        totalCost: providerStats.totalCost,
        averageLatency: providerStats.totalLatency / providerStats.requestCount
      };
    }

    return result as Record<AIProvider, any>;
  }

  getModelStats(): Record<string, {
    requestCount: number;
    totalTokens: number;
    averageLatency: number;
  }> {
    const stats: Record<string, {
      requestCount: number;
      totalTokens: number;
      totalLatency: number;
    }> = {};

    for (const metric of this.requestLog) {
      if (!stats[metric.model]) {
        stats[metric.model] = {
          requestCount: 0,
          totalTokens: 0,
          totalLatency: 0
        };
      }

      const modelStats = stats[metric.model];
      modelStats.requestCount++;
      modelStats.totalTokens += metric.tokensUsed.totalTokens;
      modelStats.totalLatency += metric.latencyMs;
    }

    const result: Record<string, any> = {};
    for (const [model, modelStats] of Object.entries(stats)) {
      result[model] = {
        requestCount: modelStats.requestCount,
        totalTokens: modelStats.totalTokens,
        averageLatency: modelStats.totalLatency / modelStats.requestCount
      };
    }

    return result;
  }

  getHourlyStats(hours: number = 24): Array<{
    hour: string;
    requestCount: number;
    errorCount: number;
    averageLatency: number;
  }> {
    const now = new Date();
    const stats: Array<{
      hour: string;
      requestCount: number;
      errorCount: number;
      totalLatency: number;
    }> = [];

    for (let i = 0; i < hours; i++) {
      const hour = new Date(now.getTime() - i * 60 * 60 * 1000);
      const hourString = hour.toISOString().substring(0, 13);
      
      stats.push({
        hour: hourString,
        requestCount: 0,
        errorCount: 0,
        totalLatency: 0
      });
    }

    for (const metric of this.requestLog) {
      const metricHour = metric.timestamp.toISOString().substring(0, 13);
      const hourStats = stats.find(s => s.hour === metricHour);
      
      if (hourStats) {
        hourStats.requestCount++;
        hourStats.totalLatency += metric.latencyMs;
        if (!metric.success) {
          hourStats.errorCount++;
        }
      }
    }

    return stats.map(s => ({
      hour: s.hour,
      requestCount: s.requestCount,
      errorCount: s.errorCount,
      averageLatency: s.requestCount > 0 ? s.totalLatency / s.requestCount : 0
    }));
  }

  clearLogs(): void {
    this.requestLog = [];
    this.metrics = {
      requestCount: 0,
      errorCount: 0,
      averageLatencyMs: 0,
      p95LatencyMs: 0,
      p99LatencyMs: 0,
      totalTokensUsed: 0,
      totalCost: 0,
      cacheHitRate: 0,
      hallucinationRate: 0
    };
  }

  private updateMetrics(metric: RequestMetric): void {
    this.metrics.requestCount++;
    
    if (!metric.success) {
      this.metrics.errorCount++;
    }

    const totalRequests = this.metrics.requestCount;
    this.metrics.averageLatencyMs = 
      (this.metrics.averageLatencyMs * (totalRequests - 1) + metric.latencyMs) / totalRequests;

    this.metrics.totalTokensUsed += metric.tokensUsed.totalTokens;
    this.metrics.totalCost += metric.tokensUsed.cost;

    this.metrics.p95LatencyMs = this.getLatencyPercentile(95);
    this.metrics.p99LatencyMs = this.getLatencyPercentile(99);
  }
}

export const monitoringService = new MonitoringService();
export default MonitoringService;

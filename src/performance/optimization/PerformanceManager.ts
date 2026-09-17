// ============================================================
// PDFWorld Performance - Performance Manager
// ============================================================

import { PerformanceConfig, PerformanceMetrics } from '../types';

export class PerformanceManager {
  private config: PerformanceConfig;
  private metrics: PerformanceMetrics;
  constructor(config: Partial<PerformanceConfig> = {}) {
    this.config = {
      enableCompression: config.enableCompression ?? true,
      enableStreaming: config.enableStreaming ?? true,
      enableParallelProcessing: config.enableParallelProcessing ?? true,
      maxConcurrentJobs: config.maxConcurrentJobs || 10,
      chunkSize: config.chunkSize || 1024 * 1024, // 1MB
      bufferSize: config.bufferSize || 64 * 1024, // 64KB
      workerPoolSize: config.workerPoolSize || 4,
    };

    this.metrics = {
      cpuUsage: 0,
      memoryUsage: 0,
      activeConnections: 0,
      requestQueueSize: 0,
      averageResponseTime: 0,
      throughput: 0,
      errorRate: 0,
    };

  }

  async getMetrics(): Promise<PerformanceMetrics> {
    return { ...this.metrics };
  }

  async updateMetrics(update: Partial<PerformanceMetrics>): Promise<void> {
    this.metrics = { ...this.metrics, ...update };
  }

  async measure<T>(name: string, fn: () => Promise<T>): Promise<{ result: T; duration: number }> {
    const start = performance.now();
    const result = await fn();
    const duration = performance.now() - start;

    await this.recordMetric(name, duration);

    return { result, duration };
  }

  async recordMetric(name: string, value: number): Promise<void> {
    if (name.includes('response_time')) {
      this.metrics.averageResponseTime = 
        (this.metrics.averageResponseTime + value) / 2;
    }
  }

  async optimize() {
    return {
      compressionEnabled: this.config.enableCompression,
      streamingEnabled: this.config.enableStreaming,
      parallelProcessingEnabled: this.config.enableParallelProcessing,
    };
  }
}

export const createPerformanceManager = (config?: Partial<PerformanceConfig>): PerformanceManager => {
  return new PerformanceManager(config);
};

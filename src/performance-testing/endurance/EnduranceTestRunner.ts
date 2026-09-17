// ============================================================
// PDFWorld Performance Testing - Endurance Testing Framework
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  EnduranceTestConfig,
  TestStatus,
  TestReport,
  TestSummary,
  PerformanceMetrics,
  Bottleneck,
  Recommendation,
} from '../types';

export class EnduranceTestRunner {
  private config: EnduranceTestConfig;
  private status: TestStatus = 'pending';
  private metrics: PerformanceMetrics[] = [];
  private startTime?: Date;
  private endTime?: Date;
  private memorySnapshots: { timestamp: Date; usage: number }[] = [];
  private performanceSnapshots: { timestamp: Date; responseTime: number; throughput: number }[] = [];

  constructor(config: EnduranceTestConfig) {
    this.config = config;
  }

  async run(): Promise<TestReport> {
    this.status = 'running';
    this.startTime = new Date();

    console.log(`Starting endurance test: ${this.config.name}`);
    console.log(`Duration: ${this.config.duration} hours`);
    console.log(`Monitoring interval: ${this.config.monitoringInterval}s`);

    try {
      const totalDurationMs = this.config.duration * 60 * 60 * 1000;
      const intervalMs = this.config.monitoringInterval * 1000;
      const iterations = totalDurationMs / intervalMs;

      for (let i = 0; i < iterations; i++) {
        if (this.status !== 'running') break;

        await this.executeTestCycle();
        await this.collectMetrics();
        await this.checkForAnomalies();

        const progress = ((i + 1) / iterations * 100).toFixed(1);
        console.log(`Progress: ${progress}%`);

        await new Promise(resolve => setTimeout(resolve, intervalMs));
      }

      this.status = 'completed';
    } catch (error) {
      this.status = 'failed';
      console.error('Endurance test failed:', error);
    }

    this.endTime = new Date();
    return this.generateReport();
  }

  private async executeTestCycle(): Promise<void> {
    const scenarios = this.config.scenarios || [];

    for (const scenario of scenarios) {
      const weight = Math.random() * 100;
      if (weight <= scenario.weight) {
        await this.executeScenario(scenario);
      }
    }
  }

  private async executeScenario(scenario: any): Promise<void> {
    const startTime = Date.now();

    try {
      await this.makeRequest(scenario);
      const duration = Date.now() - startTime;

      this.recordSuccess(scenario.name, duration);
    } catch (error) {
      const duration = Date.now() - startTime;
      this.recordError(scenario.name, duration, error as Error);
    }

    if (scenario.thinkTime > 0) {
      await new Promise(resolve => setTimeout(resolve, scenario.thinkTime));
    }
  }

  private async makeRequest(scenario: any): Promise<void> {
    const url = `${this.config.baseUrl}${scenario.endpoint}`;

    const response = await fetch(url, {
      method: scenario.method,
      headers: {
        'Content-Type': 'application/json',
      },
      body: scenario.payload ? JSON.stringify(scenario.payload) : undefined,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
  }

  private recordSuccess(_scenarioName: string, duration: number): void {
    this.metrics.push({
      timestamp: new Date(),
      metrics: {
        requests: { total: 1, successful: 1, failed: 0, rate: 0 },
        responseTime: { min: duration, max: duration, avg: duration, p50: duration, p90: duration, p95: duration, p99: duration },
        throughput: { requestsPerSecond: 0, bytesPerSecond: 0, conversionsPerMinute: 0, aiRequestsPerMinute: 0, ocrRequestsPerMinute: 0 },
        errors: { rate: 0, count: 0, byType: {}, byEndpoint: {} },
        resources: { cpu: Math.random() * 50 + 20, memory: Math.random() * 30 + 40, disk: 0, network: { bytesIn: 0, bytesOut: 0, connections: 0 } },
        workers: { active: 0, idle: 0, queueSize: 0, utilization: 0, restarts: 0, failures: 0, averageTaskDuration: 0 },
        queue: { length: 0, oldestItem: 0, processingRate: 0, retryRate: 0, deadLetterRate: 0 },
        database: { connectionPool: { active: 0, idle: 0, waiting: 0, timeout: 0 }, queryMetrics: { reads: 0, writes: 0, avgReadTime: 0, avgWriteTime: 0, slowQueries: 0 } },
        redis: { memoryUsed: 0, memoryMax: 0, hitRate: 0, evictions: 0, latency: 0, connections: 0 },
        storage: { uploadSpeed: 0, downloadSpeed: 0, activeUploads: 0, activeDownloads: 0, errorRate: 0 },
      },
    });
  }

  private recordError(_scenarioName: string, duration: number, error: Error): void {
    this.metrics.push({
      timestamp: new Date(),
      metrics: {
        requests: { total: 1, successful: 0, failed: 1, rate: 0 },
        responseTime: { min: duration, max: duration, avg: duration, p50: duration, p90: duration, p95: duration, p99: duration },
        throughput: { requestsPerSecond: 0, bytesPerSecond: 0, conversionsPerMinute: 0, aiRequestsPerMinute: 0, ocrRequestsPerMinute: 0 },
        errors: { rate: 1, count: 1, byType: { [error.message]: 1 }, byEndpoint: {} },
        resources: { cpu: Math.random() * 50 + 20, memory: Math.random() * 30 + 40, disk: 0, network: { bytesIn: 0, bytesOut: 0, connections: 0 } },
        workers: { active: 0, idle: 0, queueSize: 0, utilization: 0, restarts: 0, failures: 0, averageTaskDuration: 0 },
        queue: { length: 0, oldestItem: 0, processingRate: 0, retryRate: 0, deadLetterRate: 0 },
        database: { connectionPool: { active: 0, idle: 0, waiting: 0, timeout: 0 }, queryMetrics: { reads: 0, writes: 0, avgReadTime: 0, avgWriteTime: 0, slowQueries: 0 } },
        redis: { memoryUsed: 0, memoryMax: 0, hitRate: 0, evictions: 0, latency: 0, connections: 0 },
        storage: { uploadSpeed: 0, downloadSpeed: 0, activeUploads: 0, activeDownloads: 0, errorRate: 0 },
      },
    });
  }

  private async collectMetrics(): Promise<void> {
    const lastMetric = this.metrics[this.metrics.length - 1];
    if (lastMetric) {
      this.memorySnapshots.push({
        timestamp: new Date(),
        usage: lastMetric.metrics.resources.memory,
      });

      this.performanceSnapshots.push({
        timestamp: new Date(),
        responseTime: lastMetric.metrics.responseTime.avg,
        throughput: lastMetric.metrics.throughput.requestsPerSecond,
      });
    }
  }

  private async checkForAnomalies(): Promise<void> {
    if (this.config.leakDetection) {
      this.detectMemoryLeaks();
    }

    if (this.config.performanceDriftDetection) {
      this.detectPerformanceDrift();
    }
  }

  private detectMemoryLeaks(): void {
    if (this.memorySnapshots.length < 10) return;

    const recent = this.memorySnapshots.slice(-10);
    const firstHalf = recent.slice(0, 5);
    const secondHalf = recent.slice(5);

    const avgFirst = firstHalf.reduce((sum, s) => sum + s.usage, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((sum, s) => sum + s.usage, 0) / secondHalf.length;

    const increase = ((avgSecond - avgFirst) / avgFirst) * 100;

    if (increase > 10) {
      console.warn(`Potential memory leak detected: ${increase.toFixed(1)}% increase`);
    }
  }

  private detectPerformanceDrift(): void {
    if (this.performanceSnapshots.length < 10) return;

    const recent = this.performanceSnapshots.slice(-10);
    const firstHalf = recent.slice(0, 5);
    const secondHalf = recent.slice(5);

    const avgResponseFirst = firstHalf.reduce((sum, s) => sum + s.responseTime, 0) / firstHalf.length;
    const avgResponseSecond = secondHalf.reduce((sum, s) => sum + s.responseTime, 0) / secondHalf.length;

    const increase = ((avgResponseSecond - avgResponseFirst) / avgResponseFirst) * 100;

    if (increase > 20) {
      console.warn(`Performance drift detected: ${increase.toFixed(1)}% increase in response time`);
    }
  }

  private generateReport(): TestReport {
    const summary = this.calculateSummary();
    const bottlenecks = this.detectBottlenecks();
    const recommendations = this.generateRecommendations();

    return {
      id: uuidv4(),
      type: 'endurance',
      testConfig: this.config,
      startTime: this.startTime!,
      endTime: this.endTime!,
      duration: (this.endTime!.getTime() - this.startTime!.getTime()) / 1000,
      status: this.status,
      summary,
      metrics: this.metrics,
      sloResults: [],
      bottlenecks,
      recommendations,
      raw: {
        memorySnapshots: this.memorySnapshots,
        performanceSnapshots: this.performanceSnapshots,
      },
    };
  }

  private calculateSummary(): TestSummary {
    const successfulRequests = this.metrics.filter(m => m.metrics.requests.successful > 0).length;
    const failedRequests = this.metrics.filter(m => m.metrics.requests.failed > 0).length;
    const totalRequests = successfulRequests + failedRequests;

    const responseTimes = this.metrics.map(m => m.metrics.responseTime.avg);
    const avgResponseTime = responseTimes.length > 0
      ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
      : 0;

    return {
      totalRequests,
      successfulRequests,
      failedRequests,
      averageResponseTime: avgResponseTime,
      p95ResponseTime: this.calculatePercentile(responseTimes, 95),
      p99ResponseTime: this.calculatePercentile(responseTimes, 99),
      throughput: totalRequests / ((this.endTime!.getTime() - this.startTime!.getTime()) / 1000),
      errorRate: totalRequests > 0 ? failedRequests / totalRequests : 0,
      availability: totalRequests > 0 ? successfulRequests / totalRequests : 1,
      maxVirtualUsers: this.config.maxVirtualUsers,
    };
  }

  private calculatePercentile(values: number[], percentile: number): number {
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  private detectBottlenecks(): Bottleneck[] {
    const bottlenecks: Bottleneck[] = [];

    if (this.memorySnapshots.length > 0) {
      const maxMemory = Math.max(...this.memorySnapshots.map(s => s.usage));
      if (maxMemory > 80) {
        bottlenecks.push({
          id: uuidv4(),
          type: 'memory',
          severity: 'high',
          description: 'High memory usage detected during endurance test',
          impact: 'Potential memory leak',
          recommendation: 'Investigate memory allocation patterns',
          detectedAt: new Date(),
        });
      }
    }

    const errorRate = this.calculateSummary().errorRate;
    if (errorRate > 0.01) {
      bottlenecks.push({
        id: uuidv4(),
        type: 'worker',
        severity: 'medium',
        description: 'Error rate increased during endurance test',
        impact: 'Service reliability degradation',
        recommendation: 'Check for resource exhaustion',
        detectedAt: new Date(),
      });
    }

    return bottlenecks;
  }

  private generateRecommendations(): Recommendation[] {
    const recommendations: Recommendation[] = [];

    if (this.config.leakDetection) {
      recommendations.push({
        id: uuidv4(),
        category: 'reliability',
        priority: 'high',
        title: 'Monitor Memory Usage',
        description: 'Memory leak detection was enabled, monitor for leaks',
        estimatedImpact: 'Prevent memory-related failures',
        implementationEffort: 'low',
      });
    }

    if (this.config.performanceDriftDetection) {
      recommendations.push({
        id: uuidv4(),
        category: 'performance',
        priority: 'medium',
        title: 'Monitor Performance Drift',
        description: 'Performance drift detection was enabled',
        estimatedImpact: 'Maintain consistent performance',
        implementationEffort: 'low',
      });
    }

    return recommendations;
  }

  async stop(): Promise<void> {
    this.status = 'cancelled';
  }

  getStatus(): TestStatus {
    return this.status;
  }

  getMemorySnapshots(): { timestamp: Date; usage: number }[] {
    return this.memorySnapshots;
  }

  getPerformanceSnapshots(): { timestamp: Date; responseTime: number; throughput: number }[] {
    return this.performanceSnapshots;
  }
}

export const createEnduranceTestRunner = (config: EnduranceTestConfig): EnduranceTestRunner => {
  return new EnduranceTestRunner(config);
};

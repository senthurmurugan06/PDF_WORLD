// ============================================================
// PDFWorld Performance Testing - Stress Testing Framework
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  StressTestConfig,
  StressStage,
  TestStatus,
  TestReport,
  TestSummary,
  PerformanceMetrics,
  Bottleneck,
  Recommendation,
} from '../types';

export class StressTestRunner {
  private config: StressTestConfig;
  private status: TestStatus = 'pending';
  private metrics: PerformanceMetrics[] = [];
  private startTime?: Date;
  private endTime?: Date;
  private breakingPoint?: number;

  constructor(config: StressTestConfig) {
    this.config = config;
  }

  async run(): Promise<TestReport> {
    this.status = 'running';
    this.startTime = new Date();

    console.log(`Starting stress test: ${this.config.name}`);
    console.log(`Duration: ${this.config.duration}s, Breaking point: ${this.config.breakingPoint || 'auto-detect'}`);

    try {
      for (const stage of this.config.stages) {
        const result = await this.executeStage(stage);

        if (result.breakingPointDetected) {
          console.log(`Breaking point detected at ${result.virtualUsers} virtual users`);
          this.breakingPoint = result.virtualUsers;
          break;
        }
      }

      this.status = 'completed';
    } catch (error) {
      this.status = 'failed';
      console.error('Stress test failed:', error);
    }

    this.endTime = new Date();
    return this.generateReport();
  }

  private async executeStage(stage: StressStage): Promise<{
    breakingPointDetected: boolean;
    virtualUsers: number;
  }> {
    console.log(`Executing stage: ${stage.target} users for ${stage.duration}s`);

    const interval = 1000;
    const iterations = stage.duration * 1000 / interval;
    let consecutiveFailures = 0;

    for (let i = 0; i < iterations; i++) {
      if (this.status !== 'running') break;

      const currentUsers = Math.min(
        stage.target,
        Math.floor((i / iterations) * stage.target)
      );

      const result = await this.simulateUsers(currentUsers);

      if (result.failureRate > 0.5) {
        consecutiveFailures++;
        if (consecutiveFailures >= 5) {
          return { breakingPointDetected: true, virtualUsers: currentUsers };
        }
      } else {
        consecutiveFailures = 0;
      }

      await this.collectMetrics();
      await new Promise(resolve => setTimeout(resolve, interval));
    }

    return { breakingPointDetected: false, virtualUsers: stage.target };
  }

  private async simulateUsers(count: number): Promise<{ successRate: number; failureRate: number }> {
    const promises: Promise<boolean>[] = [];

    for (let i = 0; i < count; i++) {
      promises.push(this.simulateUser(i));
    }

    const results = await Promise.allSettled(promises);
    const successes = results.filter(r => r.status === 'fulfilled' && r.value === true).length;
    const failures = results.length - successes;

    return {
      successRate: results.length > 0 ? successes / results.length : 1,
      failureRate: results.length > 0 ? failures / results.length : 0,
    };
  }

  private async simulateUser(userId: number): Promise<boolean> {
    for (const scenario of this.config.scenarios) {
      const weight = Math.random() * 100;
      if (weight <= scenario.weight) {
        try {
          await this.executeScenario(scenario, userId);
        } catch {
          return false;
        }
      }
    }
    return true;
  }

  private async executeScenario(scenario: any, _userId: number): Promise<void> {
    const startTime = Date.now();

    try {
      await this.makeRequest(scenario);
      const duration = Date.now() - startTime;

      this.recordSuccess(scenario.name, duration);
    } catch (error) {
      const duration = Date.now() - startTime;
      this.recordError(scenario.name, duration, error as Error);
      throw error;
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
        resources: { cpu: 0, memory: 0, disk: 0, network: { bytesIn: 0, bytesOut: 0, connections: 0 } },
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
        resources: { cpu: 0, memory: 0, disk: 0, network: { bytesIn: 0, bytesOut: 0, connections: 0 } },
        workers: { active: 0, idle: 0, queueSize: 0, utilization: 0, restarts: 0, failures: 0, averageTaskDuration: 0 },
        queue: { length: 0, oldestItem: 0, processingRate: 0, retryRate: 0, deadLetterRate: 0 },
        database: { connectionPool: { active: 0, idle: 0, waiting: 0, timeout: 0 }, queryMetrics: { reads: 0, writes: 0, avgReadTime: 0, avgWriteTime: 0, slowQueries: 0 } },
        redis: { memoryUsed: 0, memoryMax: 0, hitRate: 0, evictions: 0, latency: 0, connections: 0 },
        storage: { uploadSpeed: 0, downloadSpeed: 0, activeUploads: 0, activeDownloads: 0, errorRate: 0 },
      },
    });
  }

  private async collectMetrics(): Promise<void> {
    // Simulated metrics collection
  }

  private generateReport(): TestReport {
    const summary = this.calculateSummary();
    const bottlenecks = this.detectBottlenecks();
    const recommendations = this.generateRecommendations();

    return {
      id: uuidv4(),
      type: 'stress',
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
      raw: { breakingPoint: this.breakingPoint },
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
    const summary = this.calculateSummary();

    if (this.breakingPoint) {
      bottlenecks.push({
        id: uuidv4(),
        type: 'worker',
        severity: 'critical',
        description: `System breaking point detected at ${this.breakingPoint} virtual users`,
        impact: 'Service degradation beyond this point',
        recommendation: 'Scale horizontally or optimize critical paths',
        detectedAt: new Date(),
      });
    }

    if (summary.errorRate > 0.1) {
      bottlenecks.push({
        id: uuidv4(),
        type: 'network',
        severity: 'high',
        description: 'High error rate under stress',
        impact: 'Service unreliability',
        recommendation: 'Implement circuit breakers and retry logic',
        detectedAt: new Date(),
      });
    }

    return bottlenecks;
  }

  private generateRecommendations(): Recommendation[] {
    const recommendations: Recommendation[] = [];

    if (this.breakingPoint && this.breakingPoint < 1000) {
      recommendations.push({
        id: uuidv4(),
        category: 'scalability',
        priority: 'high',
        title: 'Increase System Capacity',
        description: `Breaking point at ${this.breakingPoint} VUs is below target`,
        estimatedImpact: 'Support more concurrent users',
        implementationEffort: 'high',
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

  getBreakingPoint(): number | undefined {
    return this.breakingPoint;
  }
}

export const createStressTestRunner = (config: StressTestConfig): StressTestRunner => {
  return new StressTestRunner(config);
};

export const defaultStressTestConfig: StressTestConfig = {
  id: 'stress-test-1',
  name: 'Standard Stress Test',
  type: 'stress',
  baseUrl: 'http://localhost:3000',
  duration: 600,
  rampUpDuration: 120,
  rampDownDuration: 120,
  maxVirtualUsers: 5000,
  breakingPoint: 3000,
  thresholds: {
    http_req_duration: { p95: 1000, p99: 2000 },
    http_req_failed: { max: 0.05 },
    http_reqs: { min: 50 },
    conversion_duration: { max: 60000 },
    api_response_time: { max: 1000 },
    error_rate: { max: 0.05 },
    availability: { min: 0.95 },
  },
  scenarios: [
    {
      name: 'API Health Check',
      weight: 20,
      endpoint: '/api/health',
      method: 'GET',
      thinkTime: 500,
    },
    {
      name: 'Document Upload',
      weight: 30,
      endpoint: '/api/documents/upload',
      method: 'POST',
      payload: { name: 'test.pdf', size: 1024 },
      thinkTime: 1000,
    },
    {
      name: 'Document Convert',
      weight: 40,
      endpoint: '/api/convert',
      method: 'POST',
      payload: { documentId: 'test', targetFormat: 'docx' },
      thinkTime: 3000,
    },
    {
      name: 'AI Request',
      weight: 10,
      endpoint: '/api/ai/summarize',
      method: 'POST',
      payload: { documentId: 'test' },
      thinkTime: 2000,
    },
  ],
  tags: ['stress', 'standard'],
};

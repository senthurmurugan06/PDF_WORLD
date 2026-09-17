// ============================================================
// PDFWorld Performance Testing - Load Testing Framework
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  LoadTestConfig,
  LoadStage,
  LoadScenario,
  TestStatus,
  TestReport,
  TestSummary,
  PerformanceMetrics,
  Bottleneck,
  Recommendation,
} from '../types';

export class LoadTestRunner {
  private config: LoadTestConfig;
  private status: TestStatus = 'pending';
  private metrics: PerformanceMetrics[] = [];
  private startTime?: Date;
  private endTime?: Date;

  constructor(config: LoadTestConfig) {
    this.config = config;
  }

  async run(): Promise<TestReport> {
    this.status = 'running';
    this.startTime = new Date();

    console.log(`Starting load test: ${this.config.name}`);
    console.log(`Duration: ${this.config.duration}s, Max VUs: ${this.config.maxVirtualUsers}`);

    try {
      for (const stage of this.config.stages) {
        await this.executeStage(stage);
      }

      this.status = 'completed';
    } catch (error) {
      this.status = 'failed';
      console.error('Load test failed:', error);
    }

    this.endTime = new Date();
    return this.generateReport();
  }

  private async executeStage(stage: LoadStage): Promise<void> {
    console.log(`Executing stage: ${stage.target} users for ${stage.duration}s`);

    const interval = 1000;
    const iterations = stage.duration * 1000 / interval;

    for (let i = 0; i < iterations; i++) {
      if (this.status !== 'running') break;

      const currentUsers = Math.min(
        stage.target,
        Math.floor((i / iterations) * stage.target)
      );

      await this.simulateUsers(currentUsers);
      await this.collectMetrics();

      await new Promise(resolve => setTimeout(resolve, interval));
    }
  }

  private async simulateUsers(count: number): Promise<void> {
    const promises: Promise<void>[] = [];

    for (let i = 0; i < count; i++) {
      promises.push(this.simulateUser(i));
    }

    await Promise.allSettled(promises);
  }

  private async simulateUser(userId: number): Promise<void> {
    for (const scenario of this.config.scenarios) {
      const weight = Math.random() * 100;
      if (weight <= scenario.weight) {
        await this.executeScenario(scenario, userId);
      }
    }
  }

  private async executeScenario(scenario: LoadScenario, _userId: number): Promise<void> {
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

  private async makeRequest(scenario: LoadScenario): Promise<void> {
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
      type: 'load',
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

    if (summary.averageResponseTime > 1000) {
      bottlenecks.push({
        id: uuidv4(),
        type: 'network',
        severity: 'high',
        description: 'High response times detected',
        impact: 'User experience degraded',
        recommendation: 'Optimize API endpoints and consider CDN',
        detectedAt: new Date(),
      });
    }

    if (summary.errorRate > 0.05) {
      bottlenecks.push({
        id: uuidv4(),
        type: 'worker',
        severity: 'critical',
        description: 'High error rate detected',
        impact: 'Service availability affected',
        recommendation: 'Check worker health and error handling',
        detectedAt: new Date(),
      });
    }

    return bottlenecks;
  }

  private generateRecommendations(): Recommendation[] {
    const recommendations: Recommendation[] = [];
    const summary = this.calculateSummary();

    if (summary.p95ResponseTime > 500) {
      recommendations.push({
        id: uuidv4(),
        category: 'performance',
        priority: 'high',
        title: 'Optimize P95 Response Time',
        description: 'P95 response time exceeds 500ms threshold',
        estimatedImpact: 'Improved user experience',
        implementationEffort: 'medium',
      });
    }

    if (summary.errorRate > 0.01) {
      recommendations.push({
        id: uuidv4(),
        category: 'reliability',
        priority: 'high',
        title: 'Reduce Error Rate',
        description: 'Error rate exceeds 1% threshold',
        estimatedImpact: 'Improved service reliability',
        implementationEffort: 'medium',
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

  getMetrics(): PerformanceMetrics[] {
    return this.metrics;
  }
}

export const createLoadTestRunner = (config: LoadTestConfig): LoadTestRunner => {
  return new LoadTestRunner(config);
};

export const defaultLoadTestConfig: LoadTestConfig = {
  id: 'load-test-1',
  name: 'Standard Load Test',
  type: 'load',
  baseUrl: 'http://localhost:3000',
  duration: 300,
  rampUpDuration: 60,
  rampDownDuration: 60,
  maxVirtualUsers: 1000,
  stages: [
    { duration: 60, target: 100 },
    { duration: 180, target: 1000 },
    { duration: 60, target: 0 },
  ],
  thresholds: {
    http_req_duration: { p95: 500, p99: 1000 },
    http_req_failed: { max: 0.01 },
    http_reqs: { min: 100 },
    conversion_duration: { max: 30000 },
    api_response_time: { max: 500 },
    error_rate: { max: 0.01 },
    availability: { min: 0.999 },
  },
  scenarios: [
    {
      name: 'API Health Check',
      weight: 30,
      endpoint: '/api/health',
      method: 'GET',
      thinkTime: 1000,
    },
    {
      name: 'Document Upload',
      weight: 20,
      endpoint: '/api/documents/upload',
      method: 'POST',
      payload: { name: 'test.pdf', size: 1024 },
      thinkTime: 2000,
    },
    {
      name: 'Document Convert',
      weight: 30,
      endpoint: '/api/convert',
      method: 'POST',
      payload: { documentId: 'test', targetFormat: 'docx' },
      thinkTime: 5000,
    },
    {
      name: 'AI Request',
      weight: 20,
      endpoint: '/api/ai/summarize',
      method: 'POST',
      payload: { documentId: 'test' },
      thinkTime: 3000,
    },
  ],
  tags: ['load', 'standard'],
};

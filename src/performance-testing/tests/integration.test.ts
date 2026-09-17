// ============================================================
// PDFWorld Performance Testing - Integration Tests
// ============================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { createPerformanceTestingPlatform } from '../index';

describe('Performance Testing Platform Integration', () => {
  let platform: ReturnType<typeof createPerformanceTestingPlatform>;

  beforeEach(() => {
    platform = createPerformanceTestingPlatform();
  });

  describe('Load Testing', () => {
    it('should create load test runner', () => {
      const runner = platform.loadTest();
      expect(runner).toBeDefined();
      expect(runner.getStatus()).toBe('pending');
    });

    it('should create load test with custom config', () => {
      const runner = platform.loadTest({
        id: 'custom-test',
        name: 'Custom Load Test',
        type: 'load',
        baseUrl: 'http://localhost:3000',
        duration: 60,
        rampUpDuration: 10,
        rampDownDuration: 10,
        maxVirtualUsers: 100,
        thresholds: {
          http_req_duration: { p95: 500, p99: 1000 },
          http_req_failed: { max: 0.01 },
          http_reqs: { min: 100 },
          conversion_duration: { max: 30000 },
          api_response_time: { max: 500 },
          error_rate: { max: 0.01 },
          availability: { min: 0.999 },
        },
        scenarios: [],
        tags: ['custom'],
      });

      expect(runner).toBeDefined();
    });
  });

  describe('Stress Testing', () => {
    it('should create stress test runner', () => {
      const runner = platform.stressTest();
      expect(runner).toBeDefined();
      expect(runner.getStatus()).toBe('pending');
    });
  });

  describe('Chaos Engineering', () => {
    it('should create chaos experiment', async () => {
      const experiment = await platform.chaos.createExperiment({
        name: 'Worker Crash Test',
        type: 'worker_crash',
        description: 'Test worker recovery',
        hypothesis: 'Workers should recover within 30 seconds',
        duration: 60,
        target: { service: 'worker' },
      });

      expect(experiment).toBeDefined();
      expect(experiment.status).toBe('pending');
    });

    it('should get chaos stats', async () => {
      const stats = await platform.chaos.getStats();
      expect(stats).toBeDefined();
      expect(stats.totalExperiments).toBe(0);
    });
  });

  describe('Test Data Generation', () => {
    it('should generate test users', async () => {
      const users = await platform.testData.generateUsers(10);
      expect(users.length).toBe(10);
    });

    it('should generate test documents', async () => {
      const docs = await platform.testData.generateDocuments(20);
      expect(docs.length).toBe(20);
    });

    it('should generate mixed workload', async () => {
      const workload = await platform.testData.generateMixedWorkload({
        users: 5,
        documents: 10,
        conversions: 10,
        aiRequests: 5,
        ocrJobs: 5,
      });

      expect(workload.users.length).toBe(5);
      expect(workload.documents.length).toBe(10);
    });
  });

  describe('SLO Validation', () => {
    it('should have default SLOs', async () => {
      const slos = await platform.slo.getAllSLOs();
      expect(slos.length).toBeGreaterThan(0);
    });

    it('should validate SLO', async () => {
      const metrics = {
        timestamp: new Date(),
        metrics: {
          requests: { total: 1000, successful: 999, failed: 1, rate: 0 },
          responseTime: { min: 50, max: 200, avg: 100, p50: 90, p90: 150, p95: 180, p99: 195 },
          throughput: { requestsPerSecond: 100, bytesPerSecond: 0, conversionsPerMinute: 0, aiRequestsPerMinute: 0, ocrRequestsPerMinute: 0 },
          errors: { rate: 0.001, count: 1, byType: {}, byEndpoint: {} },
          resources: { cpu: 50, memory: 60, disk: 0, network: { bytesIn: 0, bytesOut: 0, connections: 0 } },
          workers: { active: 0, idle: 0, queueSize: 0, utilization: 0, restarts: 0, failures: 0, averageTaskDuration: 0 },
          queue: { length: 0, oldestItem: 0, processingRate: 0, retryRate: 0, deadLetterRate: 0 },
          database: { connectionPool: { active: 0, idle: 0, waiting: 0, timeout: 0 }, queryMetrics: { reads: 0, writes: 0, avgReadTime: 0, avgWriteTime: 0, slowQueries: 0 } },
          redis: { memoryUsed: 0, memoryMax: 0, hitRate: 0, evictions: 0, latency: 0, connections: 0 },
          storage: { uploadSpeed: 0, downloadSpeed: 0, activeUploads: 0, activeDownloads: 0, errorRate: 0 },
        },
      };

      const result = await platform.slo.validateSLO('slo-api-availability', metrics);
      expect(result.targetMet).toBe(true);
    });
  });

  describe('Report Generation', () => {
    it('should generate test report', async () => {
      const report = await platform.reports.generateReport({
        type: 'load',
        config: {},
        startTime: new Date(Date.now() - 60000),
        endTime: new Date(),
        status: 'completed',
        metrics: [],
      });

      expect(report).toBeDefined();
      expect(report.summary).toBeDefined();
    });
  });

  describe('Cross-Service Integration', () => {
    it('should run complete performance test workflow', async () => {
      // 1. Generate test data
      const workload = await platform.testData.generateMixedWorkload({
        users: 10,
        documents: 20,
        conversions: 20,
        aiRequests: 10,
        ocrJobs: 10,
      });

      expect(workload.users.length).toBe(10);

      // 2. Create chaos experiment
      const experiment = await platform.chaos.createExperiment({
        name: 'Integration Test',
        type: 'worker_crash',
        description: 'Test during load',
        hypothesis: 'System should remain stable',
        duration: 30,
        target: { service: 'worker' },
      });

      expect(experiment).toBeDefined();

      // 3. Validate SLOs
      const metrics = {
        timestamp: new Date(),
        metrics: {
          requests: { total: 1000, successful: 995, failed: 5, rate: 0 },
          responseTime: { min: 50, max: 300, avg: 120, p50: 100, p90: 200, p95: 250, p99: 290 },
          throughput: { requestsPerSecond: 100, bytesPerSecond: 0, conversionsPerMinute: 0, aiRequestsPerMinute: 0, ocrRequestsPerMinute: 0 },
          errors: { rate: 0.005, count: 5, byType: {}, byEndpoint: {} },
          resources: { cpu: 60, memory: 70, disk: 0, network: { bytesIn: 0, bytesOut: 0, connections: 0 } },
          workers: { active: 0, idle: 0, queueSize: 0, utilization: 0, restarts: 0, failures: 0, averageTaskDuration: 0 },
          queue: { length: 0, oldestItem: 0, processingRate: 0, retryRate: 0, deadLetterRate: 0 },
          database: { connectionPool: { active: 0, idle: 0, waiting: 0, timeout: 0 }, queryMetrics: { reads: 0, writes: 0, avgReadTime: 0, avgWriteTime: 0, slowQueries: 0 } },
          redis: { memoryUsed: 0, memoryMax: 0, hitRate: 0, evictions: 0, latency: 0, connections: 0 },
          storage: { uploadSpeed: 0, downloadSpeed: 0, activeUploads: 0, activeDownloads: 0, errorRate: 0 },
        },
      };

      const sloResults = await platform.slo.validateAllSLOs(metrics);
      expect(sloResults.length).toBeGreaterThan(0);

      // 4. Generate report
      const report = await platform.reports.generateReport({
        type: 'load',
        config: {},
        startTime: new Date(Date.now() - 60000),
        endTime: new Date(),
        status: 'completed',
        metrics: [metrics],
        sloResults,
      });

      expect(report.summary.totalRequests).toBeGreaterThanOrEqual(0);
      expect(report.summary.availability).toBeGreaterThanOrEqual(0);

      // 5. Export report
      const json = await platform.reports.exportReport(report.id, 'json');
      expect(json).toBeDefined();

      const md = await platform.reports.exportReport(report.id, 'markdown');
      expect(md).toContain('Performance Test Report');
    });
  });
});

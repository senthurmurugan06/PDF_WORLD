// ============================================================
// PDFWorld Performance Testing - Unit Tests
// ============================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { LoadTestRunner, defaultLoadTestConfig } from '../load/LoadTestRunner';
import { StressTestRunner, defaultStressTestConfig } from '../stress/StressTestRunner';
import { ChaosEngineeringFramework } from '../chaos/ChaosEngineeringFramework';

import { TestDataGenerator } from '../datasets/TestDataGenerator';
import { SLOValidator } from '../tests/SLOValidator';
import { ReportGenerator } from '../reports/ReportGenerator';

describe('Load Test Runner', () => {
  let runner: LoadTestRunner;

  beforeEach(() => {
    runner = new LoadTestRunner({
      ...defaultLoadTestConfig,
      duration: 5,
      maxVirtualUsers: 10,
    });
  });

  it('should initialize with correct config', () => {
    expect(runner.getStatus()).toBe('pending');
  });

  it('should have correct test type', () => {
    expect(defaultLoadTestConfig.type).toBe('load');
  });

  it('should have scenarios configured', () => {
    expect(defaultLoadTestConfig.scenarios.length).toBeGreaterThan(0);
  });

  it('should have thresholds configured', () => {
    expect(defaultLoadTestConfig.thresholds).toBeDefined();
    expect(defaultLoadTestConfig.thresholds.http_req_duration).toBeDefined();
  });
});

describe('Stress Test Runner', () => {
  let runner: StressTestRunner;

  beforeEach(() => {
    runner = new StressTestRunner({
      ...defaultStressTestConfig,
      duration: 5,
      maxVirtualUsers: 100,
    });
  });

  it('should initialize with correct config', () => {
    expect(runner.getStatus()).toBe('pending');
  });

  it('should have correct test type', () => {
    expect(defaultStressTestConfig.type).toBe('stress');
  });

  it('should have breaking point configured', () => {
    expect(defaultStressTestConfig.breakingPoint).toBeDefined();
  });
});

describe('Chaos Engineering Framework', () => {
  let framework: ChaosEngineeringFramework;

  beforeEach(() => {
    framework = new ChaosEngineeringFramework();
  });

  it('should create experiment', async () => {
    const experiment = await framework.createExperiment({
      name: 'Test Experiment',
      type: 'worker_crash',
      description: 'Test worker crash recovery',
      hypothesis: 'System should recover within 30 seconds',
      duration: 60,
      target: { service: 'worker' },
    });

    expect(experiment).toBeDefined();
    expect(experiment.status).toBe('pending');
  });

  it('should get experiment', async () => {
    const experiment = await framework.createExperiment({
      name: 'Test',
      type: 'redis_failure',
      description: 'Test',
      hypothesis: 'Test',
      duration: 30,
      target: { service: 'redis' },
    });

    const retrieved = await framework.getExperiment(experiment.id);
    expect(retrieved).toBeDefined();
  });

  it('should get stats', async () => {
    const stats = await framework.getStats();
    expect(stats.totalExperiments).toBe(0);
  });
});

describe('Test Data Generator', () => {
  let generator: TestDataGenerator;

  beforeEach(() => {
    generator = new TestDataGenerator();
  });

  it('should generate users', async () => {
    const users = await generator.generateUsers(10);
    expect(users.length).toBe(10);
    expect(users[0].id).toBeDefined();
    expect(users[0].email).toBeDefined();
  });

  it('should generate organizations', async () => {
    const orgs = await generator.generateOrganizations(5);
    expect(orgs.length).toBe(5);
    expect(orgs[0].id).toBeDefined();
  });

  it('should generate documents', async () => {
    const docs = await generator.generateDocuments(20);
    expect(docs.length).toBe(20);
    expect(docs[0].content).toBeDefined();
  });

  it('should generate conversion jobs', async () => {
    const jobs = await generator.generateConversionJobs(15);
    expect(jobs.length).toBe(15);
    expect(jobs[0].sourceFormat).toBeDefined();
    expect(jobs[0].targetFormat).toBeDefined();
  });

  it('should generate AI requests', async () => {
    const requests = await generator.generateAIRequests(10);
    expect(requests.length).toBe(10);
    expect(requests[0].type).toBeDefined();
  });

  it('should generate mixed workload', async () => {
    const workload = await generator.generateMixedWorkload({
      users: 5,
      documents: 10,
      conversions: 10,
      aiRequests: 5,
      ocrJobs: 5,
    });

    expect(workload.users.length).toBe(5);
    expect(workload.documents.length).toBe(10);
    expect(workload.conversions.length).toBe(10);
  });

  it('should return stats', async () => {
    await generator.generateUsers(5);
    await generator.generateDocuments(10);

    const stats = generator.getStats();
    expect(stats.users).toBe(5);
    expect(stats.documents).toBe(10);
  });
});

describe('SLO Validator', () => {
  let validator: SLOValidator;

  beforeEach(() => {
    validator = new SLOValidator();
  });

  it('should have default SLOs', async () => {
    const slos = await validator.getAllSLOs();
    expect(slos.length).toBeGreaterThan(0);
  });

  it('should get SLO by id', async () => {
    const slo = await validator.getSLO('slo-api-availability');
    expect(slo).toBeDefined();
    expect(slo?.name).toBe('API Availability');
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

    const result = await validator.validateSLO('slo-api-availability', metrics);
    expect(result).toBeDefined();
    expect(result.targetMet).toBe(true);
  });

  it('should get SLO status', async () => {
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

    await validator.validateAllSLOs(metrics);
    const status = await validator.getSLOStatus();
    expect(status.total).toBeGreaterThan(0);
  });
});

describe('Report Generator', () => {
  let generator: ReportGenerator;

  beforeEach(() => {
    generator = new ReportGenerator();
  });

  it('should generate report', async () => {
    const report = await generator.generateReport({
      type: 'load',
      config: defaultLoadTestConfig,
      startTime: new Date(Date.now() - 60000),
      endTime: new Date(),
      status: 'completed',
      metrics: [],
    });

    expect(report).toBeDefined();
    expect(report.id).toBeDefined();
    expect(report.summary).toBeDefined();
  });

  it('should export report as JSON', async () => {
    const report = await generator.generateReport({
      type: 'load',
      config: defaultLoadTestConfig,
      startTime: new Date(Date.now() - 60000),
      endTime: new Date(),
      status: 'completed',
      metrics: [],
    });

    const json = await generator.exportReport(report.id, 'json');
    expect(json).toBeDefined();
    expect(JSON.parse(json)).toBeDefined();
  });

  it('should export report as markdown', async () => {
    const report = await generator.generateReport({
      type: 'load',
      config: defaultLoadTestConfig,
      startTime: new Date(Date.now() - 60000),
      endTime: new Date(),
      status: 'completed',
      metrics: [],
    });

    const md = await generator.exportReport(report.id, 'markdown');
    expect(md).toBeDefined();
    expect(md).toContain('# Performance Test Report');
  });

  it('should export report as HTML', async () => {
    const report = await generator.generateReport({
      type: 'load',
      config: defaultLoadTestConfig,
      startTime: new Date(Date.now() - 60000),
      endTime: new Date(),
      status: 'completed',
      metrics: [],
    });

    const html = await generator.exportReport(report.id, 'html');
    expect(html).toBeDefined();
    expect(html).toContain('<!DOCTYPE html>');
  });
});

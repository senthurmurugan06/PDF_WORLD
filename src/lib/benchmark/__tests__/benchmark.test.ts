import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  BenchmarkManager,
  DatasetRegistry,
  DatasetManager,
  BenchmarkRunner,
  BenchmarkScorer,
  RegressionAnalyzer,
  BaselineManager,
  EngineComparator,
  BenchmarkReporter,
  HistoricalAnalyzer,
  BenchmarkMetricsCollector,
  BenchmarkEventManager,
  BenchmarkLogger,
  benchmarkEventManager,
  benchmarkLogger,
  benchmarkMetricsCollector,
  benchmarkScorer,
  benchmarkReporter,
  regressionAnalyzer,
  baselineManager,
  historicalAnalyzer,
} from '../index';
import {
  IBenchmarkDataset,
  IBenchmarkResult,
  IBenchmarkRun,
  IBaseline,
  
} from '../BenchmarkTypes';

const createMockDataset = (overrides: Partial<IBenchmarkDataset> = {}): IBenchmarkDataset => ({
  id: 'test-dataset',
  name: 'Test Dataset',
  type: 'document',
  language: 'en',
  complexity: 'simple',
  fileSize: 50000,
  pageCount: 5,
  operation: 'word-to-pdf',
  inputPath: '/test/input.docx',
  expectedSimilarity: 0.95,
  expectedQuality: 0.9,
  expectedRuntime: 5000,
  tags: ['test'],
  createdAt: new Date(),
  ...overrides,
});

const createMockResult = (overrides: Partial<IBenchmarkResult> = {}): IBenchmarkResult => ({
  id: 'test-result',
  datasetId: 'test-dataset',
  engineId: 'test-engine',
  operation: 'word-to-pdf',
  executionTime: 5000,
  queueTime: 100,
  similarityScore: 0.95,
  qualityScore: 0.9,
  cpuUsage: 0.5,
  memoryUsage: 100 * 1024 * 1024,
  storageUsage: 50 * 1024 * 1024,
  workerTime: 4500,
  retryCount: 0,
  failureRate: 0,
  successRate: 1,
  outputSize: 100 * 1024,
  success: true,
  timestamp: new Date(),
  ...overrides,
});

const createMockBaseline = (overrides: Partial<IBaseline> = {}): IBaseline => ({
  engineId: 'test-engine',
  operation: 'word-to-pdf',
  qualityBaseline: 0.9,
  similarityBaseline: 0.95,
  performanceBaseline: 5000,
  memoryBaseline: 100 * 1024 * 1024,
  runtimeBaseline: 5000,
  updatedAt: new Date(),
  updatedBy: 'test',
  ...overrides,
});

describe('DatasetRegistry', () => {
  let registry: DatasetRegistry;

  beforeEach(() => {
    registry = new DatasetRegistry();
  });

  it('should create an instance', () => {
    expect(registry).toBeInstanceOf(DatasetRegistry);
  });

  it('should register and retrieve datasets', () => {
    const dataset = createMockDataset();
    registry.registerDataset(dataset);
    expect(registry.getDataset('test-dataset')).toBeDefined();
    expect(registry.getDatasetCount()).toBe(1);
  });

  it('should throw on duplicate registration', () => {
    registry.registerDataset(createMockDataset());
    expect(() => registry.registerDataset(createMockDataset())).toThrow();
  });

  it('should unregister datasets', () => {
    registry.registerDataset(createMockDataset());
    registry.unregisterDataset('test-dataset');
    expect(registry.getDataset('test-dataset')).toBeUndefined();
  });

  it('should get datasets by operation', () => {
    registry.registerDataset(createMockDataset({ id: '1', operation: 'word-to-pdf' }));
    registry.registerDataset(createMockDataset({ id: '2', operation: 'excel-to-pdf' }));
    expect(registry.getDatasetsByOperation('word-to-pdf')).toHaveLength(1);
  });

  it('should get datasets by complexity', () => {
    registry.registerDataset(createMockDataset({ id: '1', complexity: 'simple' }));
    registry.registerDataset(createMockDataset({ id: '2', complexity: 'complex' }));
    expect(registry.getDatasetsByComplexity('simple')).toHaveLength(1);
  });

  it('should register default datasets', () => {
    registry.registerDefaultDatasets();
    expect(registry.getDatasetCount()).toBeGreaterThan(0);
  });
});

describe('DatasetManager', () => {
  let manager: DatasetManager;
  let registry: DatasetRegistry;

  beforeEach(() => {
    registry = new DatasetRegistry();
    registry.registerDefaultDatasets();
    manager = new DatasetManager(registry);
  });

  it('should create an instance', () => {
    expect(manager).toBeInstanceOf(DatasetManager);
  });

  it('should get datasets for operation', () => {
    const datasets = manager.getDatasetsForOperation('word-to-pdf');
    expect(datasets.length).toBeGreaterThan(0);
  });

  it('should select datasets', () => {
    const datasets = manager.selectDatasets(['word-to-pdf', 'excel-to-pdf']);
    expect(datasets.length).toBeGreaterThan(0);
  });

  it('should validate dataset', () => {
    const valid = manager.validateDataset(createMockDataset());
    expect(valid).toBe(true);
  });

  it('should get dataset stats', () => {
    const stats = manager.getDatasetStats();
    expect(stats.total).toBeGreaterThan(0);
  });
});

describe('BenchmarkRunner', () => {
  let runner: BenchmarkRunner;

  beforeEach(() => {
    const executeFn = async (dataset: IBenchmarkDataset): Promise<IBenchmarkResult> => {
      return createMockResult({ datasetId: dataset.id });
    };
    runner = new BenchmarkRunner(executeFn);
  });

  it('should create an instance', () => {
    expect(runner).toBeInstanceOf(BenchmarkRunner);
  });

  it('should run single benchmark', async () => {
    const result = await runner.runSingle(createMockDataset(), 'test-engine');
    expect(result).toBeDefined();
    expect(result.success).toBe(true);
  });

  it('should run batch benchmark', async () => {
    const datasets = [createMockDataset({ id: '1' }), createMockDataset({ id: '2' })];
    const run = await runner.runBatch(datasets, 'test-engine');
    expect(run).toBeDefined();
    expect(run.results.length).toBe(2);
    expect(run.status).toBe('completed');
  });

  it('should run comparison benchmark', async () => {
    const datasets = [createMockDataset()];
    const run = await runner.runComparison(datasets, ['engine-1', 'engine-2']);
    expect(run).toBeDefined();
    expect(run.results.length).toBe(2);
  });
});

describe('BenchmarkScorer', () => {
  it('should create an instance', () => {
    expect(benchmarkScorer).toBeInstanceOf(BenchmarkScorer);
  });

  it('should calculate scores', () => {
    const results = [createMockResult()];
    const datasets = [createMockDataset()];
    const scores = benchmarkScorer.calculateScores(results, datasets);
    expect(scores.overall).toBeGreaterThan(0);
    expect(scores.quality).toBeGreaterThan(0);
    expect(scores.similarity).toBeGreaterThan(0);
  });

  it('should calculate engine scores', () => {
    const results = [
      createMockResult({ engineId: 'engine-1' }),
      createMockResult({ engineId: 'engine-2' }),
    ];
    const datasets = [createMockDataset()];
    const scores = benchmarkScorer.calculateEngineScores(results, datasets);
    expect(scores.size).toBe(2);
  });
});

describe('RegressionAnalyzer', () => {
  it('should create an instance', () => {
    expect(regressionAnalyzer).toBeInstanceOf(RegressionAnalyzer);
  });

  it('should analyze regressions', () => {
    const results = [createMockResult({ qualityScore: 0.5 })];
    const baselines = [createMockBaseline({ qualityBaseline: 0.9 })];
    const regressions = regressionAnalyzer.analyzeRegressions(results, baselines);
    expect(regressions.length).toBeGreaterThan(0);
  });

  it('should get regressions by severity', () => {
    const regressions = regressionAnalyzer.getRegressionsBySeverity(
      [{ severity: 'warning' } as any, { severity: 'critical' } as any],
      'warning'
    );
    expect(regressions.length).toBe(1);
  });
});

describe('BaselineManager', () => {
  it('should create an instance', () => {
    expect(baselineManager).toBeInstanceOf(BaselineManager);
  });

  it('should set and get baseline', () => {
    const baseline = createMockBaseline();
    baselineManager.setBaseline(baseline);
    const retrieved = baselineManager.getBaseline('test-engine', 'word-to-pdf');
    expect(retrieved).toBeDefined();
  });

  it('should get baselines for engine', () => {
    baselineManager.setBaseline(createMockBaseline({ engineId: 'engine-1' }));
    baselineManager.setBaseline(createMockBaseline({ engineId: 'engine-2' }));
    const baselines = baselineManager.getBaselinesForEngine('engine-1');
    expect(baselines.length).toBe(1);
  });
});

describe('EngineComparator', () => {
  let comparator: EngineComparator;

  beforeEach(() => {
    comparator = new EngineComparator(benchmarkScorer);
  });

  it('should create an instance', () => {
    expect(comparator).toBeInstanceOf(EngineComparator);
  });

  it('should compare engines', () => {
    const results = [
      createMockResult({ engineId: 'engine-1', qualityScore: 0.9 }),
      createMockResult({ engineId: 'engine-2', qualityScore: 0.85 }),
    ];
    const datasets = [createMockDataset()];
    const rankings = comparator.compareEngines(results, datasets);
    expect(rankings.length).toBe(2);
    expect(rankings[0].rank).toBe(1);
  });

  it('should get top engines', () => {
    const results = [
      createMockResult({ engineId: 'engine-1' }),
      createMockResult({ engineId: 'engine-2' }),
    ];
    const datasets = [createMockDataset()];
    const top = comparator.getTopEngines(results, datasets, 1);
    expect(top.length).toBe(1);
  });
});

describe('BenchmarkReporter', () => {
  it('should create an instance', () => {
    expect(benchmarkReporter).toBeInstanceOf(BenchmarkReporter);
  });

  it('should generate summary', () => {
    const run: IBenchmarkRun = {
      id: 'run-1',
      type: 'batch',
      engineIds: ['engine-1'],
      datasetIds: ['dataset-1'],
      results: [createMockResult()],
      startTime: new Date(),
      status: 'completed',
    };
    const summary = benchmarkReporter.generateSummary(run);
    expect(summary.totalBenchmarks).toBe(1);
    expect(summary.completedBenchmarks).toBe(1);
  });
});

describe('HistoricalAnalyzer', () => {
  it('should create an instance', () => {
    expect(historicalAnalyzer).toBeInstanceOf(HistoricalAnalyzer);
  });

  it('should add and retrieve results', () => {
    historicalAnalyzer.addResult(new Date(), [createMockResult()], {
      overall: 0.9,
      performance: 0.85,
      quality: 0.9,
      similarity: 0.95,
      reliability: 0.98,
      efficiency: 0.88,
    });
    expect(historicalAnalyzer.getResultCount()).toBe(1);
  });

  it('should get trend', () => {
    historicalAnalyzer.addResult(new Date(Date.now() - 86400000), [], {
      overall: 0.8,
      performance: 0.8,
      quality: 0.8,
      similarity: 0.8,
      reliability: 0.8,
      efficiency: 0.8,
    });
    historicalAnalyzer.addResult(new Date(), [], {
      overall: 0.9,
      performance: 0.9,
      quality: 0.9,
      similarity: 0.9,
      reliability: 0.9,
      efficiency: 0.9,
    });
    const trend = historicalAnalyzer.getTrend('overall', 7);
    expect(trend.trend).toBe('increasing');
  });
});

describe('BenchmarkMetricsCollector', () => {
  it('should create an instance', () => {
    expect(benchmarkMetricsCollector).toBeInstanceOf(BenchmarkMetricsCollector);
  });

  it('should record run', () => {
    const run: IBenchmarkRun = {
      id: 'run-1',
      type: 'batch',
      engineIds: ['engine-1'],
      datasetIds: ['dataset-1'],
      results: [createMockResult()],
      startTime: new Date(),
      status: 'completed',
    };
    benchmarkMetricsCollector.recordRun(run);
    const metrics = benchmarkMetricsCollector.getMetrics();
    expect(metrics.totalRuns).toBe(1);
    expect(metrics.totalBenchmarks).toBe(1);
  });
});

describe('BenchmarkEventManager', () => {
  it('should create an instance', () => {
    expect(benchmarkEventManager).toBeInstanceOf(BenchmarkEventManager);
  });

  it('should emit and listen to events', () => {
    const listener = vi.fn();
    benchmarkEventManager.on('BenchmarkCompleted', listener);
    benchmarkEventManager.emitBenchmarkCompleted({
      id: 'run-1',
      type: 'batch',
      engineIds: ['engine-1'],
      datasetIds: ['dataset-1'],
      results: [],
      startTime: new Date(),
      status: 'completed',
    });
    expect(listener).toHaveBeenCalled();
  });
});

describe('BenchmarkLogger', () => {
  it('should create an instance', () => {
    expect(benchmarkLogger).toBeInstanceOf(BenchmarkLogger);
  });

  it('should log messages', () => {
    benchmarkLogger.info('Test message');
    const logs = benchmarkLogger.getLogs();
    expect(logs.length).toBeGreaterThan(0);
  });

  it('should filter by level', () => {
    benchmarkLogger.clearLogs();
    benchmarkLogger.info('Info');
    benchmarkLogger.warn('Warn');
    const infoLogs = benchmarkLogger.getLogs('info');
    expect(infoLogs.length).toBe(1);
  });
});

describe('BenchmarkManager', () => {
  let manager: BenchmarkManager;

  beforeEach(() => {
    const executeFn = async (dataset: IBenchmarkDataset): Promise<IBenchmarkResult> => {
      return createMockResult({ datasetId: dataset.id });
    };
    manager = new BenchmarkManager(executeFn);
  });

  it('should create an instance', () => {
    expect(manager).toBeInstanceOf(BenchmarkManager);
  });

  it('should run benchmark', async () => {
    const report = await manager.runBenchmark('test-engine', ['word-to-pdf']);
    expect(report).toBeDefined();
    expect(report.summary.totalBenchmarks).toBeGreaterThan(0);
  });

  it('should run comparison', async () => {
    const report = await manager.runComparison(['engine-1', 'engine-2'], ['word-to-pdf']);
    expect(report).toBeDefined();
    expect(report.rankings.length).toBe(2);
  });

  it('should run regression', async () => {
    const report = await manager.runRegression('test-engine', ['word-to-pdf']);
    expect(report).toBeDefined();
  });

  it('should get run history', async () => {
    await manager.runBenchmark('test-engine', ['word-to-pdf']);
    expect(manager.getRunHistory().length).toBe(1);
  });

  it('should get config', () => {
    const config = manager.getConfig();
    expect(config.maxConcurrentBenchmarks).toBe(5);
  });
});

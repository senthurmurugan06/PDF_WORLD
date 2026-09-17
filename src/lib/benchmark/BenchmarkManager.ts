import {
  IBenchmarkDataset,
  IBenchmarkResult,
  IBenchmarkRun,
  IBenchmarkReport,
  
  
  
  
  
  IBenchmarkConfig,
  BenchmarkOperation,
} from './BenchmarkTypes';
import { DatasetRegistry } from './DatasetRegistry';
import { DatasetManager } from './DatasetManager';
import { BenchmarkRunner } from './BenchmarkRunner';
import { BenchmarkScorer } from './BenchmarkScorer';
import { RegressionAnalyzer } from './RegressionAnalyzer';
import { BaselineManager } from './BaselineManager';
import { EngineComparator } from './EngineComparator';
import { BenchmarkReporter } from './BenchmarkReporter';
import { HistoricalAnalyzer } from './HistoricalAnalyzer';
import { BenchmarkMetricsCollector } from './BenchmarkMetrics';
import { BenchmarkEventManager } from './BenchmarkEvents';
import { BenchmarkLogger } from './BenchmarkLogger';

export class BenchmarkManager {
  private datasetRegistry: DatasetRegistry;
  private datasetManager: DatasetManager;
  private benchmarkRunner: BenchmarkRunner;
  private scorer: BenchmarkScorer;
  private regressionAnalyzer: RegressionAnalyzer;
  private baselineManager: BaselineManager;
  private engineComparator: EngineComparator;
  private reporter: BenchmarkReporter;
  private historicalAnalyzer: HistoricalAnalyzer;
  private metricsCollector: BenchmarkMetricsCollector;
  private eventManager: BenchmarkEventManager;
  private logger: BenchmarkLogger;
  private config: IBenchmarkConfig;

  private runHistory: IBenchmarkRun[] = [];

  constructor(executeFn: (dataset: IBenchmarkDataset) => Promise<IBenchmarkResult>) {
    this.datasetRegistry = new DatasetRegistry();
    this.datasetManager = new DatasetManager(this.datasetRegistry);
    this.benchmarkRunner = new BenchmarkRunner(executeFn);
    this.scorer = new BenchmarkScorer();
    this.regressionAnalyzer = new RegressionAnalyzer();
    this.baselineManager = new BaselineManager();
    this.engineComparator = new EngineComparator(this.scorer);
    this.reporter = new BenchmarkReporter();
    this.historicalAnalyzer = new HistoricalAnalyzer();
    this.metricsCollector = new BenchmarkMetricsCollector();
    this.eventManager = new BenchmarkEventManager();
    this.logger = new BenchmarkLogger();

    this.config = {
      maxConcurrentBenchmarks: 5,
      timeoutMs: 300000,
      retryCount: 3,
      regressionThresholds: {
        performance: 0.15,
        quality: 0.1,
        similarity: 0.1,
        memory: 0.2,
        runtime: 0.2,
        failure: 0.05,
      },
    };

    this.datasetRegistry.registerDefaultDatasets();
  }

  async runBenchmark(
    engineId: string,
    operations: BenchmarkOperation[]
  ): Promise<IBenchmarkReport> {
    const datasets = this.datasetManager.selectDatasets(operations);
    this.logger.info(`Starting benchmark for ${engineId}`, { operations, datasetCount: datasets.length });

    const run = await this.benchmarkRunner.runBatch(datasets, engineId);
    this.runHistory.push(run);
    this.metricsCollector.recordRun(run);
    this.eventManager.emitBenchmarkCompleted(run);

    const scores = this.scorer.calculateEngineScores(run.results, datasets);
    const regressions = this.regressionAnalyzer.analyzeRegressions(
      run.results,
      this.baselineManager.getAllBaselines()
    );
    const rankings = this.engineComparator.compareEngines(run.results, datasets);

    for (const regression of regressions) {
      this.eventManager.emitRegressionDetected(regression);
      this.metricsCollector.recordRegression();
    }

    const report = this.reporter.generateReport(run, scores, regressions, rankings);
    this.logger.info(`Benchmark completed for ${engineId}`, { overallScore: report.summary.overallScore });

    return report;
  }

  async runComparison(
    engineIds: string[],
    operations: BenchmarkOperation[]
  ): Promise<IBenchmarkReport> {
    const datasets = this.datasetManager.selectDatasets(operations);
    this.logger.info(`Starting comparison benchmark`, { engineIds, datasetCount: datasets.length });

    const run = await this.benchmarkRunner.runComparison(datasets, engineIds);
    this.runHistory.push(run);
    this.metricsCollector.recordRun(run);
    this.eventManager.emitBenchmarkCompleted(run);

    const scores = this.scorer.calculateEngineScores(run.results, datasets);
    const regressions = this.regressionAnalyzer.analyzeRegressions(
      run.results,
      this.baselineManager.getAllBaselines()
    );
    const rankings = this.engineComparator.compareEngines(run.results, datasets);

    this.eventManager.emitEngineRankChanged(rankings);

    const report = this.reporter.generateReport(run, scores, regressions, rankings);
    this.logger.info(`Comparison benchmark completed`, { winner: rankings[0]?.engineId });

    return report;
  }

  async runRegression(
    engineId: string,
    operations: BenchmarkOperation[]
  ): Promise<IBenchmarkReport> {
    const datasets = this.datasetManager.selectDatasets(operations);
    const baselines = this.baselineManager.getBaselinesForEngine(engineId);

    this.logger.info(`Starting regression benchmark for ${engineId}`);

    const run = await this.benchmarkRunner.runRegression(datasets, engineId, []);
    this.runHistory.push(run);
    this.metricsCollector.recordRun(run);
    this.eventManager.emitBenchmarkCompleted(run);

    const scores = this.scorer.calculateEngineScores(run.results, datasets);
    const regressions = this.regressionAnalyzer.analyzeRegressions(run.results, baselines);
    const rankings = this.engineComparator.compareEngines(run.results, datasets);

    for (const regression of regressions) {
      this.eventManager.emitRegressionDetected(regression);
      this.metricsCollector.recordRegression();
    }

    const report = this.reporter.generateReport(run, scores, regressions, rankings);
    this.logger.info(`Regression benchmark completed`, { regressionCount: regressions.length });

    return report;
  }

  getDatasetManager(): DatasetManager {
    return this.datasetManager;
  }

  getBaselineManager(): BaselineManager {
    return this.baselineManager;
  }

  getHistoricalAnalyzer(): HistoricalAnalyzer {
    return this.historicalAnalyzer;
  }

  getMetricsCollector(): BenchmarkMetricsCollector {
    return this.metricsCollector;
  }

  getEventManager(): BenchmarkEventManager {
    return this.eventManager;
  }

  getLogger(): BenchmarkLogger {
    return this.logger;
  }

  getRunHistory(): IBenchmarkRun[] {
    return [...this.runHistory];
  }

  setConfig(config: Partial<IBenchmarkConfig>): void {
    this.config = { ...this.config, ...config };
    this.regressionAnalyzer.setThresholds(config.regressionThresholds || {});
  }

  getConfig(): IBenchmarkConfig {
    return { ...this.config };
  }
}

export function createBenchmarkManager(
  executeFn: (dataset: IBenchmarkDataset) => Promise<IBenchmarkResult>
): BenchmarkManager {
  return new BenchmarkManager(executeFn);
}

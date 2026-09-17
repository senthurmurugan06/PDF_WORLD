import {
  IBenchmarkDataset,
  IBenchmarkResult,
  IBenchmarkRun,
  
  
} from './BenchmarkTypes';

type ExecuteFn = (dataset: IBenchmarkDataset) => Promise<IBenchmarkResult>;

export class BenchmarkRunner {
  private executeFn: ExecuteFn;
  private activeRuns = new Map<string, IBenchmarkRun>();

  constructor(executeFn: ExecuteFn) {
    this.executeFn = executeFn;
  }

  async runSingle(dataset: IBenchmarkDataset, engineId: string): Promise<IBenchmarkResult> {
    const result = await this.executeFn(dataset);
    result.engineId = engineId;
    return result;
  }

  async runBatch(
    datasets: IBenchmarkDataset[],
    engineId: string
  ): Promise<IBenchmarkRun> {
    const runId = this.generateRunId();
    const run: IBenchmarkRun = {
      id: runId,
      type: 'batch',
      engineIds: [engineId],
      datasetIds: datasets.map((d) => d.id),
      results: [],
      startTime: new Date(),
      status: 'running',
    };

    this.activeRuns.set(runId, run);

    try {
      for (const dataset of datasets) {
        const result = await this.executeFn(dataset);
        result.engineId = engineId;
        run.results.push(result);
      }

      run.status = 'completed';
      run.endTime = new Date();
      run.duration = run.endTime.getTime() - run.startTime.getTime();
    } catch (error) {
      run.status = 'failed';
      run.endTime = new Date();
      run.duration = run.endTime.getTime() - run.startTime.getTime();
    }

    this.activeRuns.delete(runId);
    return run;
  }

  async runComparison(
    datasets: IBenchmarkDataset[],
    engineIds: string[]
  ): Promise<IBenchmarkRun> {
    const runId = this.generateRunId();
    const run: IBenchmarkRun = {
      id: runId,
      type: 'comparison',
      engineIds,
      datasetIds: datasets.map((d) => d.id),
      results: [],
      startTime: new Date(),
      status: 'running',
    };

    this.activeRuns.set(runId, run);

    try {
      for (const engineId of engineIds) {
        for (const dataset of datasets) {
          const result = await this.executeFn(dataset);
          result.engineId = engineId;
          run.results.push(result);
        }
      }

      run.status = 'completed';
      run.endTime = new Date();
      run.duration = run.endTime.getTime() - run.startTime.getTime();
    } catch (error) {
      run.status = 'failed';
      run.endTime = new Date();
      run.duration = run.endTime.getTime() - run.startTime.getTime();
    }

    this.activeRuns.delete(runId);
    return run;
  }

  async runRegression(
    datasets: IBenchmarkDataset[],
    engineId: string,
    _baselineResults: IBenchmarkResult[]
  ): Promise<IBenchmarkRun> {
    const runId = this.generateRunId();
    const run: IBenchmarkRun = {
      id: runId,
      type: 'regression',
      engineIds: [engineId],
      datasetIds: datasets.map((d) => d.id),
      results: [],
      startTime: new Date(),
      status: 'running',
    };

    this.activeRuns.set(runId, run);

    try {
      for (const dataset of datasets) {
        const result = await this.executeFn(dataset);
        result.engineId = engineId;
        run.results.push(result);
      }

      run.status = 'completed';
      run.endTime = new Date();
      run.duration = run.endTime.getTime() - run.startTime.getTime();
    } catch (error) {
      run.status = 'failed';
      run.endTime = new Date();
      run.duration = run.endTime.getTime() - run.startTime.getTime();
    }

    this.activeRuns.delete(runId);
    return run;
  }

  getActiveRun(runId: string): IBenchmarkRun | undefined {
    return this.activeRuns.get(runId);
  }

  getActiveRuns(): IBenchmarkRun[] {
    return Array.from(this.activeRuns.values());
  }

  cancelRun(runId: string): boolean {
    const run = this.activeRuns.get(runId);
    if (!run) return false;

    run.status = 'failed';
    run.endTime = new Date();
    run.duration = run.endTime.getTime() - run.startTime.getTime();

    this.activeRuns.delete(runId);
    return true;
  }

  private generateRunId(): string {
    return `bench-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }
}

export function createBenchmarkRunner(executeFn: ExecuteFn): BenchmarkRunner {
  return new BenchmarkRunner(executeFn);
}

export type BenchmarkOperation =
  | 'word-to-pdf' | 'excel-to-pdf' | 'powerpoint-to-pdf'
  | 'pdf-to-word' | 'pdf-to-excel' | 'pdf-to-powerpoint'
  | 'ocr' | 'compression' | 'repair' | 'pdfa'
  | 'merge' | 'split' | 'images-to-pdf' | 'pdf-to-images'
  | 'ai-summarization' | 'translation' | 'markdown';

export type BenchmarkType = 'single' | 'batch' | 'scheduled' | 'nightly' | 'regression' | 'release' | 'comparison';

export type RegressionType = 'performance' | 'quality' | 'similarity' | 'memory' | 'runtime' | 'failure';

export type SeverityLevel = 'info' | 'warning' | 'critical';

export interface IBenchmarkDataset {
  id: string;
  name: string;
  type: string;
  language: string;
  complexity: 'simple' | 'medium' | 'complex';
  fileSize: number;
  pageCount: number;
  operation: BenchmarkOperation;
  inputPath: string;
  expectedEngine?: string;
  expectedSimilarity?: number;
  expectedQuality?: number;
  expectedRuntime?: number;
  expectedMemory?: number;
  expectedOutputHash?: string;
  tags: string[];
  createdAt: Date;
}

export interface IBenchmarkResult {
  id: string;
  datasetId: string;
  engineId: string;
  operation: BenchmarkOperation;
  executionTime: number;
  queueTime: number;
  similarityScore: number;
  qualityScore: number;
  cpuUsage: number;
  memoryUsage: number;
  storageUsage: number;
  workerTime: number;
  retryCount: number;
  failureRate: number;
  successRate: number;
  outputSize: number;
  success: boolean;
  error?: string;
  timestamp: Date;
}

export interface IBenchmarkRun {
  id: string;
  type: BenchmarkType;
  engineIds: string[];
  datasetIds: string[];
  results: IBenchmarkResult[];
  startTime: Date;
  endTime?: Date;
  duration?: number;
  status: 'running' | 'completed' | 'failed';
}

export interface IBenchmarkScores {
  overall: number;
  performance: number;
  quality: number;
  similarity: number;
  reliability: number;
  efficiency: number;
}

export interface IBenchmarkReport {
  runId: string;
  timestamp: Date;
  engineScores: Map<string, IBenchmarkScores>;
  operationScores: Map<BenchmarkOperation, IBenchmarkScores>;
  regressions: IRegression[];
  rankings: IEngineRanking[];
  summary: IBenchmarkSummary;
}

export interface IBenchmarkSummary {
  totalBenchmarks: number;
  completedBenchmarks: number;
  failedBenchmarks: number;
  averageExecutionTime: number;
  averageQualityScore: number;
  averageSimilarityScore: number;
  overallScore: number;
}

export interface IRegression {
  id: string;
  type: RegressionType;
  engineId: string;
  operation: BenchmarkOperation;
  currentValue: number;
  baselineValue: number;
  threshold: number;
  severity: SeverityLevel;
  message: string;
  detectedAt: Date;
}

export interface IBaseline {
  engineId: string;
  operation: BenchmarkOperation;
  qualityBaseline: number;
  similarityBaseline: number;
  performanceBaseline: number;
  memoryBaseline: number;
  runtimeBaseline: number;
  updatedAt: Date;
  updatedBy: string;
}

export interface IEngineRanking {
  engineId: string;
  rank: number;
  overallScore: number;
  performanceScore: number;
  qualityScore: number;
  similarityScore: number;
  reliabilityScore: number;
}

export interface IHistoricalResult {
  date: Date;
  results: IBenchmarkResult[];
  scores: IBenchmarkScores;
}

export interface IBenchmarkMetrics {
  totalRuns: number;
  totalBenchmarks: number;
  averageExecutionTime: number;
  averageQualityScore: number;
  averageSimilarityScore: number;
  regressionCount: number;
  lastRunDate?: Date;
}

export interface IBenchmarkConfig {
  maxConcurrentBenchmarks: number;
  timeoutMs: number;
  retryCount: number;
  regressionThresholds: {
    performance: number;
    quality: number;
    similarity: number;
    memory: number;
    runtime: number;
    failure: number;
  };
}

export interface IBenchmarkEvent {
  type: string;
  timestamp: Date;
  data: Record<string, unknown>;
}

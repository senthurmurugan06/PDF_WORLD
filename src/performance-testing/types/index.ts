// ============================================================
// PDFWorld Performance Testing - Core Types
// ============================================================

// ============================================================
// Test Configuration Types
// ============================================================

export type TestType = 'load' | 'stress' | 'spike' | 'endurance' | 'volume' | 'scalability' | 'soak' | 'recovery' | 'chaos';
export type TestStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
export type MetricUnit = 'ms' | 's' | 'req/s' | 'mb' | 'gb' | 'percent' | 'count';

export interface TestConfig {
  id: string;
  name: string;
  type: TestType;
  description?: string;
  baseUrl: string;
  duration: number;
  rampUpDuration: number;
  rampDownDuration: number;
  maxVirtualUsers: number;
  thresholds: Thresholds;
  scenarios: Scenario[];
  tags: string[];
}

export interface Thresholds {
  http_req_duration: { p95: number; p99: number };
  http_req_failed: { max: number };
  http_reqs: { min: number };
  conversion_duration: { max: number };
  api_response_time: { max: number };
  error_rate: { max: number };
  availability: { min: number };
}

export interface Scenario {
  name: string;
  weight: number;
  steps?: TestStep[];
  endpoint?: string;
  method?: string;
  payload?: unknown;
  thinkTime?: number;
}

export interface TestStep {
  name: string;
  type: 'http' | 'websocket' | 'grpc' | 'database' | 'cache' | 'storage' | 'conversion' | 'ai' | 'ocr';
  method?: string;
  url?: string;
  body?: unknown;
  headers?: Record<string, string>;
  timeout?: number;
 thinkTime?: number;
  conditional?: (context: TestContext) => boolean;
}

export interface TestContext {
  iteration: number;
  virtualUser: number;
  timestamp: number;
  data: Record<string, unknown>;
}

// ============================================================
// Load Testing Types
// ============================================================

export interface LoadTestConfig extends TestConfig {
  type: 'load';
  stages: LoadStage[];
  scenarios: LoadScenario[];
}

export interface LoadStage {
  duration: number;
  target: number;
}

export interface LoadScenario {
  name: string;
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  weight: number;
  payload?: unknown;
  thinkTime: number;
  steps?: TestStep[];
}

// ============================================================
// Stress Testing Types
// ============================================================

export interface StressTestConfig extends TestConfig {
  type: 'stress';
  stages: StressStage[];
  breakingPoint?: number;
}

export interface StressStage {
  duration: number;
  target: number;
}

// ============================================================
// Chaos Engineering Types
// ============================================================

export type ChaosExperimentType = 
  | 'libreoffice_crash'
  | 'worker_crash'
  | 'redis_failure'
  | 'database_failure'
  | 'disk_full'
  | 'high_cpu'
  | 'high_memory'
  | 'network_latency'
  | 'packet_loss'
  | 'api_failure'
  | 'object_storage_failure'
  | 'process_kill'
  | 'resource_exhaustion'
  | 'clock_skew'
  | 'dns_failure';

export type ChaosExperimentStatus = 'pending' | 'running' | 'completed' | 'failed' | 'rolled_back';

export interface ChaosExperiment {
  id: string;
  name: string;
  type: ChaosExperimentType;
  description: string;
  hypothesis: string;
  duration: number;
  target: ChaosTarget;
  parameters: Record<string, unknown>;
  status: ChaosExperimentStatus;
  startTime?: Date;
  endTime?: Date;
  results?: ChaosExperimentResults;
  rollbackOnFailure: boolean;
}

export interface ChaosTarget {
  service: string;
  component?: string;
  instances?: number;
  region?: string;
}

export interface ChaosExperimentResults {
  steadyStateHypothesis: boolean;
  actualBehavior: string;
  observations: ChaosObservation[];
  metrics: ChaosMetrics;
  concluded: boolean;
  abortReason?: string;
}

export interface ChaosObservation {
  timestamp: Date;
  metric: string;
  value: number;
  expected?: number;
  deviation?: number;
}

export interface ChaosMetrics {
  availability: number;
  latency: number;
  errorRate: number;
  recoveryTime: number;
  dataLoss: boolean;
  serviceDegradation: boolean;
}

// ============================================================
// Endurance Testing Types
// ============================================================

export interface EnduranceTestConfig extends TestConfig {
  type: 'endurance';
  duration: number; // in hours
  monitoringInterval: number; // in seconds
  leakDetection: boolean;
  performanceDriftDetection: boolean;
}

// ============================================================
// Metrics Types
// ============================================================

export interface PerformanceMetrics {
  timestamp: Date;
  metrics: {
    requests: RequestMetrics;
    responseTime: ResponseTimeMetrics;
    throughput: ThroughputMetrics;
    errors: ErrorMetrics;
    resources: ResourceMetrics;
    workers: WorkerMetrics;
    queue: QueueMetrics;
    database: DatabaseMetrics;
    redis: RedisMetrics;
    storage: StorageMetrics;
  };
}

export interface RequestMetrics {
  total: number;
  successful: number;
  failed: number;
  rate: number;
}

export interface ResponseTimeMetrics {
  min: number;
  max: number;
  avg: number;
  p50: number;
  p90: number;
  p95: number;
  p99: number;
}

export interface ThroughputMetrics {
  requestsPerSecond: number;
  bytesPerSecond: number;
  conversionsPerMinute: number;
  aiRequestsPerMinute: number;
  ocrRequestsPerMinute: number;
}

export interface ErrorMetrics {
  rate: number;
  count: number;
  byType: Record<string, number>;
  byEndpoint: Record<string, number>;
}

export interface ResourceMetrics {
  cpu: number;
  memory: number;
  disk: number;
  network: NetworkMetrics;
}

export interface NetworkMetrics {
  bytesIn: number;
  bytesOut: number;
  connections: number;
}

export interface WorkerMetrics {
  active: number;
  idle: number;
  queueSize: number;
  utilization: number;
  restarts: number;
  failures: number;
  averageTaskDuration: number;
}

export interface QueueMetrics {
  length: number;
  oldestItem: number;
  processingRate: number;
  retryRate: number;
  deadLetterRate: number;
}

export interface DatabaseMetrics {
  connectionPool: ConnectionPoolMetrics;
  queryMetrics: QueryMetrics;
}

export interface ConnectionPoolMetrics {
  active: number;
  idle: number;
  waiting: number;
  timeout: number;
}

export interface QueryMetrics {
  reads: number;
  writes: number;
  avgReadTime: number;
  avgWriteTime: number;
  slowQueries: number;
}

export interface RedisMetrics {
  memoryUsed: number;
  memoryMax: number;
  hitRate: number;
  evictions: number;
  latency: number;
  connections: number;
}

export interface StorageMetrics {
  uploadSpeed: number;
  downloadSpeed: number;
  activeUploads: number;
  activeDownloads: number;
  errorRate: number;
}

// ============================================================
// SLO Types
// ============================================================

export interface SLODefinition {
  id: string;
  name: string;
  description: string;
  type: 'availability' | 'latency' | 'throughput' | 'error_rate' | 'durability';
  target: number;
  window: 'rolling' | 'calendar';
  windowDuration: number;
  sloQueries: SLOQuery[];
}

export interface SLOQuery {
  metric: string;
  filter?: string;
  aggregation: 'avg' | 'sum' | 'count' | 'min' | 'max' | 'percentile';
  percentile?: number;
}

export interface SLOResult {
  slo: SLODefinition;
  actualValue: number;
  targetMet: boolean;
  errorBudget: number;
  errorBudgetRemaining: number;
  burnRate: number;
  status: 'healthy' | 'warning' | 'breached';
}

// ============================================================
// Report Types
// ============================================================

export type ReportType = 'load' | 'stress' | 'chaos' | 'recovery' | 'performance' | 'scalability' | 'bottleneck' | 'capacity' | 'endurance';

export interface TestReport {
  id: string;
  type: ReportType;
  testConfig: TestConfig;
  startTime: Date;
  endTime: Date;
  duration: number;
  status: TestStatus;
  summary: TestSummary;
  metrics: PerformanceMetrics[];
  sloResults: SLOResult[];
  bottlenecks: Bottleneck[];
  recommendations: Recommendation[];
  raw?: unknown;
}

export interface TestSummary {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  throughput: number;
  errorRate: number;
  availability: number;
  maxVirtualUsers: number;
}

export interface Bottleneck {
  id: string;
  type: 'cpu' | 'memory' | 'disk' | 'network' | 'database' | 'cache' | 'worker' | 'queue';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  impact: string;
  recommendation: string;
  detectedAt: Date;
}

export interface Recommendation {
  id: string;
  category: 'performance' | 'reliability' | 'scalability' | 'security' | 'cost';
  priority: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  estimatedImpact: string;
  implementationEffort: 'low' | 'medium' | 'high';
}

// ============================================================
// Test Data Types
// ============================================================

export interface SyntheticUser {
  id: string;
  name: string;
  email: string;
  organizationId: string;
  role: string;
  preferences: Record<string, unknown>;
}

export interface SyntheticDocument {
  id: string;
  name: string;
  type: 'pdf' | 'docx' | 'xlsx' | 'pptx';
  size: number;
  content: Buffer;
  metadata: Record<string, unknown>;
}

export interface SyntheticOrganization {
  id: string;
  name: string;
  plan: string;
  settings: Record<string, unknown>;
}

// ============================================================
// k6 Script Types
// ============================================================

export interface K6Script {
  id: string;
  name: string;
  description: string;
  type: TestType;
  script: string;
  options: K6Options;
}

export interface K6Options {
  stages: { duration: string; target: number }[];
  thresholds: Record<string, unknown>;
  ext: {
    loadimpact: {
      projectID: number;
      name: string;
    };
  };
}

// ============================================================
// Locust Types
// ============================================================

export interface LocustUser {
  name: string;
  weight: number;
  tasks: LocustTask[];
  waitTime: [number, number];
}

export interface LocustTask {
  name: string;
  method: string;
  path: string;
  weight: number;
}

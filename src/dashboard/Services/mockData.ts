// ============================================================
// Mock Data Service for Dashboard Development & Testing
// ============================================================

import type {
  SystemHealth,
  SystemMetrics,
  ConversionMetrics,
  EngineMetric,
  DashboardJob,
  JobStatistics,
  BenchmarkResult,
  RegressionAlert,
  AIMetrics,
  UserAnalytics,
  QueueMetrics,
  StorageMetrics,
  SystemLog,
  Alert,
  SecurityMetrics,
  Report,
  LogCategory,
  LogLevel,
  AlertType,
  JobStatus,
  ComponentStatus,
  TrendPoint
} from '../types';

// ============================================================
// Helpers
// ============================================================
function randomBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function randomInt(min: number, max: number): number {
  return Math.floor(randomBetween(min, max + 1));
}

function randomItem<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function generateTrend(points: number, base: number, variance: number): TrendPoint[] {
  const now = new Date();
  return Array.from({ length: points }, (_, i) => {
    const date = new Date(now.getTime() - (points - 1 - i) * 3600000);
    return {
      timestamp: date.toISOString(),
      value: base + randomBetween(-variance, variance),
      label: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    };
  });
}

// ============================================================
// Mock Data Generators
// ============================================================
export function mockSystemHealth(): SystemHealth {
  const statuses: ComponentStatus[] = ['healthy', 'healthy', 'healthy', 'degraded'];
  return {
    api: { name: 'API', status: 'healthy', latencyMs: randomBetween(5, 50), uptime: 99.99, lastChecked: new Date().toISOString() },
    workers: { name: 'Workers', status: randomItem(statuses), latencyMs: randomBetween(10, 100), uptime: 99.95, lastChecked: new Date().toISOString() },
    libreoffice: { name: 'LibreOffice', status: 'healthy', latencyMs: randomBetween(100, 500), uptime: 99.9, lastChecked: new Date().toISOString() },
    browserEngine: { name: 'Browser Engine', status: 'healthy', latencyMs: randomBetween(20, 200), uptime: 99.98, lastChecked: new Date().toISOString() },
    redis: { name: 'Redis', status: 'healthy', latencyMs: randomBetween(1, 10), uptime: 99.99, lastChecked: new Date().toISOString() },
    database: { name: 'PostgreSQL', status: 'healthy', latencyMs: randomBetween(5, 30), uptime: 99.99, lastChecked: new Date().toISOString() },
    storage: { name: 'Storage', status: 'healthy', latencyMs: randomBetween(10, 50), uptime: 99.99, lastChecked: new Date().toISOString() },
    queue: { name: 'Queue', status: 'healthy', latencyMs: randomBetween(1, 5), uptime: 99.99, lastChecked: new Date().toISOString() }
  };
}

export function mockSystemMetrics(): SystemMetrics {
  return {
    cpu: randomBetween(20, 80),
    memory: randomBetween(40, 85),
    disk: randomBetween(30, 70),
    network: {
      bytesIn: randomInt(1000000, 50000000),
      bytesOut: randomInt(5000000, 100000000),
      connectionsActive: randomInt(10, 200),
      requestsPerSecond: randomBetween(50, 500)
    },
    activeUsers: randomInt(10, 500),
    activeJobs: randomInt(0, 50)
  };
}

export function mockConversionMetrics(): ConversionMetrics {
  return {
    today: randomInt(100, 1000),
    thisMonth: randomInt(5000, 30000),
    successRate: randomBetween(95, 99.9),
    failureRate: randomBetween(0.1, 5),
    averageTime: randomBetween(5, 30),
    averageSimilarity: randomBetween(90, 99),
    topFileTypes: [
      { format: 'PDF', count: randomInt(500, 2000), percentage: 35, averageTime: randomBetween(5, 15) },
      { format: 'DOCX', count: randomInt(300, 1500), percentage: 25, averageTime: randomBetween(8, 20) },
      { format: 'XLSX', count: randomInt(200, 1000), percentage: 15, averageTime: randomBetween(10, 25) },
      { format: 'PPTX', count: randomInt(150, 800), percentage: 12, averageTime: randomBetween(15, 35) },
      { format: 'HTML', count: randomInt(100, 500), percentage: 8, averageTime: randomBetween(3, 10) },
      { format: 'JPG', count: randomInt(50, 300), percentage: 5, averageTime: randomBetween(2, 8) }
    ],
    averageFileSize: randomBetween(1, 20) * 1024 * 1024,
    engineUsage: [
      { engine: 'Browser', count: randomInt(200, 1000), percentage: 40, averageTime: randomBetween(5, 15), successRate: 99.5 },
      { engine: 'LibreOffice', count: randomInt(150, 800), percentage: 35, averageTime: randomBetween(10, 30), successRate: 98.8 },
      { engine: 'CloudAPI', count: randomInt(50, 300), percentage: 15, averageTime: randomBetween(8, 20), successRate: 99.2 },
      { engine: 'OnlyOffice', count: randomInt(20, 150), percentage: 10, averageTime: randomBetween(12, 25), successRate: 99.0 }
    ],
    hourlyTrend: generateTrend(24, 50, 20),
    dailyTrend: generateTrend(30, 800, 200)
  };
}

export function mockEngineMetrics(): EngineMetric[] {
  const engines = ['Browser', 'LibreOffice', 'CloudAPI', 'OnlyOffice', 'MicrosoftOffice'];
  return engines.map((name) => ({
    name,
    status: randomItem(['healthy', 'healthy', 'healthy', 'degraded'] as ComponentStatus[]),
    health: randomBetween(85, 100),
    latency: randomBetween(5, 500),
    runtime: randomBetween(1, 100),
    queueDepth: randomInt(0, 20),
    failures: randomInt(0, 10),
    averageSimilarity: randomBetween(90, 99),
    currentLoad: randomBetween(0, 100),
    memoryUsage: randomBetween(100, 2000),
    totalProcessed: randomInt(1000, 50000),
    successRate: randomBetween(95, 99.9),
    uptime: randomBetween(99, 100)
  }));
}

export function mockJobs(count: number = 20): DashboardJob[] {
  const statuses: JobStatus[] = ['queued', 'running', 'completed', 'failed', 'cancelled'];
  const formats = ['PDF', 'DOCX', 'XLSX', 'PPTX', 'HTML', 'JPG', 'PNG'];
  const engines = ['Browser', 'LibreOffice', 'CloudAPI'];

  return Array.from({ length: count }, (_, i) => {
    const status = randomItem(statuses);
    const createdAt = new Date(Date.now() - randomInt(0, 86400000)).toISOString();
    return {
      id: generateId(),
      name: `conversion-${i + 1}`,
      status,
      priority: randomItem(['low', 'normal', 'high', 'urgent'] as const),
      inputFormat: randomItem(formats),
      outputFormat: 'PDF',
      engine: randomItem(engines),
      progress: status === 'completed' ? 100 : status === 'failed' ? randomInt(0, 80) : randomInt(0, 95),
      estimatedCompletion: status === 'running' ? new Date(Date.now() + randomInt(5000, 120000)).toISOString() : undefined,
      startedAt: status !== 'queued' ? createdAt : undefined,
      completedAt: status === 'completed' || status === 'failed' ? new Date(Date.now() - randomInt(0, 3600000)).toISOString() : undefined,
      createdAt,
      fileSize: randomInt(10240, 104857600),
      error: status === 'failed' ? 'Conversion timeout exceeded' : undefined
    };
  });
}

export function mockJobStatistics(): JobStatistics {
  return {
    queued: randomInt(0, 10),
    running: randomInt(1, 20),
    completed: randomInt(100, 1000),
    failed: randomInt(0, 20),
    cancelled: randomInt(0, 5),
    averageProcessingTime: randomBetween(5, 30),
    throughputPerHour: randomBetween(50, 200)
  };
}

export function mockBenchmarks(count: number = 10): BenchmarkResult[] {
  const engines = ['Browser', 'LibreOffice', 'CloudAPI'];
  const formats = ['DOCX', 'XLSX', 'PPTX'];

  return Array.from({ length: count }, () => ({
    id: generateId(),
    engine: randomItem(engines),
    inputFormat: randomItem(formats),
    overallSimilarity: randomBetween(88, 99.5),
    processingTime: randomBetween(3, 45),
    timestamp: new Date(Date.now() - randomInt(0, 604800000)).toISOString(),
    metrics: {
      visual: randomBetween(85, 99),
      structural: randomBetween(90, 99),
      text: randomBetween(92, 99.5),
      layout: randomBetween(88, 98),
      font: randomBetween(90, 99),
      image: randomBetween(85, 98)
    }
  }));
}

export function mockRegressions(count: number = 3): RegressionAlert[] {
  const metrics = ['visual', 'structural', 'text', 'layout', 'font'];
  return Array.from({ length: count }, () => ({
    id: generateId(),
    engine: randomItem(['Browser', 'LibreOffice']),
    metric: randomItem(metrics),
    expected: randomBetween(90, 98),
    actual: randomBetween(80, 89),
    severity: randomItem(['warning', 'critical'] as const),
    timestamp: new Date(Date.now() - randomInt(0, 86400000)).toISOString()
  }));
}

export function mockAIMetrics(): AIMetrics {
  return {
    summaries: randomInt(50, 500),
    translations: randomInt(30, 300),
    chatSessions: randomInt(20, 200),
    markdownConversions: randomInt(10, 100),
    averageResponseTime: randomBetween(1, 5),
    modelUsage: [
      { model: 'gpt-4', calls: randomInt(200, 1000), tokens: randomInt(100000, 500000), averageTime: randomBetween(1, 3) },
      { model: 'gpt-3.5-turbo', calls: randomInt(100, 500), tokens: randomInt(50000, 200000), averageTime: randomBetween(0.5, 1.5) },
      { model: 'claude-3', calls: randomInt(50, 300), tokens: randomInt(30000, 150000), averageTime: randomBetween(1, 2.5) }
    ],
    tokenUsage: {
      input: randomInt(500000, 2000000),
      output: randomInt(200000, 1000000),
      total: randomInt(700000, 3000000)
    },
    failureRate: randomBetween(0.5, 3),
    hourlyTrend: generateTrend(24, 20, 10)
  };
}

export function mockUserAnalytics(): UserAnalytics {
  return {
    dailyActive: randomInt(50, 500),
    monthlyActive: randomInt(500, 5000),
    registered: randomInt(1000, 10000),
    anonymous: randomInt(200, 2000),
    mostUsedTools: [
      { tool: 'PDF to Word', usageCount: randomInt(500, 2000), uniqueUsers: randomInt(100, 500), averageDuration: randomBetween(30, 120) },
      { tool: 'Merge PDF', usageCount: randomInt(400, 1500), uniqueUsers: randomInt(80, 400), averageDuration: randomBetween(20, 60) },
      { tool: 'PDF to Excel', usageCount: randomInt(300, 1200), uniqueUsers: randomInt(60, 300), averageDuration: randomBetween(40, 150) },
      { tool: 'Compress PDF', usageCount: randomInt(250, 1000), uniqueUsers: randomInt(50, 250), averageDuration: randomBetween(15, 45) },
      { tool: 'AI Summarizer', usageCount: randomInt(200, 800), uniqueUsers: randomInt(40, 200), averageDuration: randomBetween(60, 180) }
    ],
    conversionVolume: randomInt(1000, 10000),
    averageSessionTime: randomBetween(120, 600),
    geographicDistribution: [
      { country: 'United States', users: randomInt(200, 2000), percentage: 35 },
      { country: 'United Kingdom', users: randomInt(100, 800), percentage: 15 },
      { country: 'Germany', users: randomInt(80, 600), percentage: 12 },
      { country: 'India', users: randomInt(60, 500), percentage: 10 },
      { country: 'Others', users: randomInt(200, 1500), percentage: 28 }
    ],
    registrationTrend: generateTrend(30, 30, 15),
    activityTrend: generateTrend(30, 200, 80)
  };
}

export function mockQueueMetrics(): QueueMetrics {
  return {
    length: randomInt(5, 50),
    pending: randomInt(2, 30),
    running: randomInt(1, 15),
    workerUtilization: randomBetween(30, 90),
    retryQueue: randomInt(0, 10),
    deadLetterQueue: randomInt(0, 5),
    averageWaitTime: randomBetween(5, 60),
    throughputPerMinute: randomBetween(5, 30),
    historicalDepth: generateTrend(24, 20, 15)
  };
}

export function mockStorageMetrics(): StorageMetrics {
  return {
    totalUsed: randomBetween(5, 50) * 1024 * 1024 * 1024,
    temporaryFiles: randomInt(100, 1000),
    permanentFiles: randomInt(500, 5000),
    cacheUsage: randomBetween(500, 5000) * 1024 * 1024,
    largestFiles: [
      { name: 'dataset-sample.pdf', size: 50 * 1024 * 1024, lastAccessed: new Date().toISOString(), type: 'application/pdf' },
      { name: 'training-data.docx', size: 25 * 1024 * 1024, lastAccessed: new Date().toISOString(), type: 'application/docx' },
      { name: 'presentation.pptx', size: 15 * 1024 * 1024, lastAccessed: new Date().toISOString(), type: 'application/pptx' }
    ],
    cleanupStatus: {
      lastRun: new Date(Date.now() - 3600000).toISOString(),
      filesCleaned: randomInt(50, 200),
      spaceFreed: randomBetween(100, 500) * 1024 * 1024,
      nextScheduled: new Date(Date.now() + 3600000).toISOString()
    },
    usageTrend: generateTrend(30, 20, 5)
  };
}

export function mockLogs(count: number = 50): SystemLog[] {
  const categories: LogCategory[] = ['api', 'worker', 'libreoffice', 'auth', 'error', 'system'];
  const levels: LogLevel[] = ['debug', 'info', 'warn', 'error'];
  const messages = [
    'Request processed successfully',
    'Conversion completed',
    'Health check passed',
    'User authenticated',
    'Cache hit',
    'Job queued',
    'Worker idle',
    'Memory usage normal',
    'Connection established',
    'Rate limit applied',
    'Invalid input rejected',
    'Timeout exceeded',
    'Service unavailable',
    'Authentication failed',
    'Permission denied'
  ];

  return Array.from({ length: count }, () => ({
    id: generateId(),
    timestamp: new Date(Date.now() - randomInt(0, 86400000)).toISOString(),
    level: randomItem(levels),
    category: randomItem(categories),
    source: randomItem(['api-gateway', 'worker-1', 'worker-2', 'libreoffice-1', 'auth-service', 'storage-service']),
    message: randomItem(messages),
    metadata: Math.random() > 0.7 ? { requestId: generateId(), duration: randomInt(10, 5000) } : undefined
  }));
}

export function mockAlerts(count: number = 8): Alert[] {
  const types: AlertType[] = [
    'critical_error', 'high_memory', 'worker_offline', 'libreoffice_failure',
    'benchmark_failure', 'queue_overflow', 'storage_warning', 'certificate_expiry'
  ];

  return Array.from({ length: count }, (_, i) => {
    const type = types[i % types.length];
    return {
      id: generateId(),
      type,
      severity: type === 'critical_error' || type === 'worker_offline' ? 'critical' : type === 'queue_overflow' ? 'warning' : 'info',
      title: type.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
      message: `Alert: ${type.replace(/_/g, ' ')}`,
      source: randomItem(['monitoring', 'health-check', 'alert-manager']),
      timestamp: new Date(Date.now() - randomInt(0, 86400000)).toISOString(),
      acknowledged: Math.random() > 0.5,
      resolvedAt: Math.random() > 0.7 ? new Date().toISOString() : undefined
    };
  });
}

export function mockSecurityMetrics(): SecurityMetrics {
  return {
    loginAttempts: randomInt(100, 1000),
    failedLogins: randomInt(5, 50),
    apiKeyUsage: [
      { keyId: generateId(), name: 'Production API Key', requests: randomInt(1000, 10000), lastUsed: new Date().toISOString() },
      { keyId: generateId(), name: 'Staging API Key', requests: randomInt(100, 1000), lastUsed: new Date().toISOString() },
      { keyId: generateId(), name: 'Development Key', requests: randomInt(50, 500), lastUsed: new Date().toISOString() }
    ],
    jwtActivity: [{
      tokensIssued: randomInt(100, 500),
      tokensRefreshed: randomInt(50, 300),
      tokensRevoked: randomInt(0, 20),
      activeSessions: randomInt(10, 100)
    }],
    permissionChanges: [
      { userId: generateId(), change: 'Role upgraded to admin', timestamp: new Date().toISOString(), performedBy: 'system' },
      { userId: generateId(), change: 'API key revoked', timestamp: new Date().toISOString(), performedBy: 'admin' }
    ],
    auditLogs: [
      { id: generateId(), action: 'LOGIN', userId: generateId(), resource: 'auth', timestamp: new Date().toISOString(), details: 'Successful login' },
      { id: generateId(), action: 'CONVERSION', userId: generateId(), resource: 'job', timestamp: new Date().toISOString(), details: 'PDF to Word conversion' },
      { id: generateId(), action: 'API_KEY_CREATE', userId: generateId(), resource: 'api-key', timestamp: new Date().toISOString(), details: 'New API key created' }
    ]
  };
}

export function mockReports(count: number = 5): Report[] {
  const types = ['daily', 'weekly', 'monthly', 'conversion', 'performance'] as const;
  return Array.from({ length: count }, (_, i) => ({
    id: generateId(),
    type: types[i % types.length],
    title: `${types[i % types.length].charAt(0).toUpperCase() + types[i % types.length].slice(1)} Report`,
    generatedAt: new Date().toISOString(),
    period: {
      start: new Date(Date.now() - 86400000 * 7).toISOString(),
      end: new Date().toISOString()
    },
    summary: `Report summary for ${types[i % types.length]} period`,
    data: {}
  }));
}

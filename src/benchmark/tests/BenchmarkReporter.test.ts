import { describe, it, expect, beforeEach } from 'vitest'
import { BenchmarkReporter } from '../BenchmarkReporter'
import type { BenchmarkResult, BenchmarkConfig } from '../BenchmarkTypes'

describe('BenchmarkReporter', () => {
  let reporter: BenchmarkReporter

  beforeEach(() => {
    reporter = new BenchmarkReporter()
  })

  const createMockResult = (
    documentId: string,
    engineType: 'browser' | 'libreoffice',
    status: 'passed' | 'failed' | 'warning',
    similarity: number,
    runtime: number
  ): BenchmarkResult => ({
    id: `result-${Date.now()}-${Math.random()}`,
    documentId,
    engineId: engineType,
    engineType,
    timestamp: new Date(),
    status,
    conversionResult: {
      success: status !== 'failed',
      outputSize: 10000,
      outputHash: 'abc123',
      conversionTime: runtime,
      outputFormat: 'pdf',
    },
    similarityResult: {
      visualSimilarity: similarity,
      structuralSimilarity: similarity,
      textSimilarity: similarity,
      ocrSimilarity: similarity,
      layoutSimilarity: similarity,
      fontAccuracy: similarity,
      imageAccuracy: similarity,
      tableAccuracy: similarity,
      chartAccuracy: similarity,
      pageCountAccuracy: 1,
      metadataAccuracy: similarity,
      overallSimilarity: similarity,
    },
    performanceResult: {
      conversionTime: runtime,
      uploadTime: 100,
      downloadTime: 100,
      engineRuntime: runtime,
      memoryUsage: 100,
      cpuUsage: 0.5,
      peakMemory: 150,
      workerUtilization: 0.8,
      queueTime: 0,
      throughput: 60000 / runtime,
    },
    qualityResult: {
      passed: status === 'passed',
      score: similarity,
      threshold: 0.95,
      details: [],
    },
    regressionResult: status === 'warning' ? {
      hasRegression: true,
      regressionType: 'rendering',
      severity: 'minor',
      details: [],
      changePercentage: 5,
    } : undefined,
    errors: [],
    warnings: [],
  })

  const mockConfig: BenchmarkConfig = {
    engines: ['browser', 'libreoffice'],
    documentTypes: ['word', 'excel'],
    categories: ['simple'],
    similarityThresholds: {
      word: 0.95,
      excel: 0.95,
      powerpoint: 0.98,
      pdf: 0.99,
      default: 0.90,
    },
    performanceThresholds: {
      maxConversionTimeMs: 60000,
      maxMemoryUsageMB: 512,
      maxCpuUsage: 0.9,
      minThroughput: 10,
    },
    regressionDetection: {
      enabled: true,
      sensitivity: 'medium',
      minChangePercentage: 5,
      baselineWindow: 30,
      requireMultipleRuns: false,
    },
    datasetPath: './benchmark/datasets',
    expectedPath: './benchmark/expected',
    reportsPath: './benchmark/reports',
    parallel: false,
    maxConcurrency: 4,
    timeout: 120000,
    retries: 2,
  }

  it('creates reporter instance', () => {
    expect(reporter).toBeDefined()
  })

  describe('generateReport', () => {
    it('generates report from results', () => {
      const results = [
        createMockResult('doc-1', 'browser', 'passed', 0.95, 1000),
        createMockResult('doc-1', 'libreoffice', 'passed', 0.98, 1500),
        createMockResult('doc-2', 'browser', 'failed', 0.80, 1200),
      ]

      const report = reporter.generateReport(results, mockConfig)

      expect(report.id).toBeDefined()
      expect(report.summary.totalBenchmarks).toBe(3)
      expect(report.summary.passedBenchmarks).toBe(2)
      expect(report.summary.failedBenchmarks).toBe(1)
      expect(report.engineResults.length).toBe(2)
    })

    it('calculates summary correctly', () => {
      const results = [
        createMockResult('doc-1', 'browser', 'passed', 0.95, 1000),
        createMockResult('doc-2', 'browser', 'passed', 0.90, 1200),
        createMockResult('doc-3', 'browser', 'warning', 0.88, 1500),
      ]

      const report = reporter.generateReport(results, mockConfig)

      expect(report.summary.totalDocuments).toBe(3)
      expect(report.summary.totalEngines).toBe(1)
      expect(report.summary.successRate).toBeCloseTo(2 / 3)
    })

    it('generates engine summaries', () => {
      const results = [
        createMockResult('doc-1', 'browser', 'passed', 0.95, 1000),
        createMockResult('doc-1', 'libreoffice', 'passed', 0.98, 1500),
        createMockResult('doc-2', 'browser', 'passed', 0.90, 1200),
      ]

      const report = reporter.generateReport(results, mockConfig)

      const browserSummary = report.engineResults.find(e => e.engineType === 'browser')
      const libreofficeSummary = report.engineResults.find(e => e.engineType === 'libreoffice')

      expect(browserSummary).toBeDefined()
      expect(browserSummary!.totalDocuments).toBe(2)
      expect(libreofficeSummary).toBeDefined()
      expect(libreofficeSummary!.totalDocuments).toBe(1)
    })

    it('generates document summaries', () => {
      const results = [
        createMockResult('doc-1', 'browser', 'passed', 0.95, 1000),
        createMockResult('doc-1', 'libreoffice', 'passed', 0.98, 1500),
      ]

      const report = reporter.generateReport(results, mockConfig)

      expect(report.documentResults.length).toBe(1)
      expect(report.documentResults[0].engineResults.length).toBe(2)
    })

    it('identifies regressions', () => {
      const results = [
        createMockResult('doc-1', 'browser', 'passed', 0.95, 1000),
        createMockResult('doc-2', 'browser', 'warning', 0.85, 1200),
      ]

      const report = reporter.generateReport(results, mockConfig)

      expect(report.regressions.length).toBe(1)
    })
  })

  describe('generateSummary', () => {
    it('generates summary from empty results', () => {
      const summary = reporter.generateSummary([])

      expect(summary.totalBenchmarks).toBe(0)
      expect(summary.successRate).toBe(0)
    })

    it('generates summary from results', () => {
      const results = [
        createMockResult('doc-1', 'browser', 'passed', 0.95, 1000),
        createMockResult('doc-2', 'browser', 'failed', 0.80, 1200),
      ]

      const summary = reporter.generateSummary(results)

      expect(summary.totalBenchmarks).toBe(2)
      expect(summary.passedBenchmarks).toBe(1)
      expect(summary.failedBenchmarks).toBe(1)
      expect(summary.successRate).toBe(0.5)
    })
  })

  describe('generateEngineSummaries', () => {
    it('generates engine summaries', () => {
      const results = [
        createMockResult('doc-1', 'browser', 'passed', 0.95, 1000),
        createMockResult('doc-2', 'browser', 'passed', 0.90, 1200),
        createMockResult('doc-1', 'libreoffice', 'passed', 0.98, 1500),
      ]

      const summaries = reporter.generateEngineSummaries(results)

      expect(summaries.length).toBe(2)
      expect(summaries.find(s => s.engineType === 'browser')!.totalDocuments).toBe(2)
      expect(summaries.find(s => s.engineType === 'libreoffice')!.totalDocuments).toBe(1)
    })
  })

  describe('generateDocumentSummaries', () => {
    it('generates document summaries', () => {
      const results = [
        createMockResult('doc-1', 'browser', 'passed', 0.95, 1000),
        createMockResult('doc-1', 'libreoffice', 'passed', 0.98, 1500),
        createMockResult('doc-2', 'browser', 'passed', 0.90, 1200),
      ]

      const summaries = reporter.generateDocumentSummaries(results)

      expect(summaries.length).toBe(2)
    })

    it('identifies best and worst engines', () => {
      const results = [
        createMockResult('doc-1', 'browser', 'passed', 0.90, 1000),
        createMockResult('doc-1', 'libreoffice', 'passed', 0.98, 1500),
      ]

      const summaries = reporter.generateDocumentSummaries(results)

      expect(summaries[0].bestEngine).toBe('libreoffice')
      expect(summaries[0].worstEngine).toBe('browser')
    })
  })

  describe('generateTrends', () => {
    it('generates trends from results', () => {
      const results = [
        createMockResult('doc-1', 'browser', 'passed', 0.95, 1000),
        createMockResult('doc-2', 'browser', 'passed', 0.90, 1200),
      ]

      const trends = reporter.generateTrends(results)

      expect(trends.length).toBeGreaterThan(0)
    })
  })

  describe('formatReport', () => {
    it('formats report as text', () => {
      const results = [
        createMockResult('doc-1', 'browser', 'passed', 0.95, 1000),
        createMockResult('doc-2', 'browser', 'failed', 0.80, 1200),
      ]

      const report = reporter.generateReport(results, mockConfig)
      const text = reporter.formatReport(report)

      expect(text).toContain('ENTERPRISE BENCHMARK REPORT')
      expect(text).toContain('SUMMARY')
      expect(text).toContain('ENGINE PERFORMANCE')
      expect(text).toContain('Browser Engine')
    })
  })
})

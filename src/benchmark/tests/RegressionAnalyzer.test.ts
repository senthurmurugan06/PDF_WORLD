import { describe, it, expect, beforeEach } from 'vitest'
import { RegressionAnalyzer } from '../RegressionAnalyzer'
import type { BenchmarkResult} from '../BenchmarkTypes'

describe('RegressionAnalyzer', () => {
  let analyzer: RegressionAnalyzer

  beforeEach(() => {
    analyzer = new RegressionAnalyzer({
      enabled: true,
      sensitivity: 'medium',
      minChangePercentage: 5,
    })
  })

  const createMockResult = (
    documentId: string,
    engineType: 'browser' | 'libreoffice',
    similarity: number,
    runtime: number,
    memory: number
  ): BenchmarkResult => ({
    id: `result-${Date.now()}`,
    documentId,
    engineId: engineType,
    engineType,
    timestamp: new Date(),
    status: 'passed',
    conversionResult: {
      success: true,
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
      memoryUsage: memory,
      cpuUsage: 0.5,
      peakMemory: memory * 1.5,
      workerUtilization: 0.8,
      queueTime: 0,
      throughput: 60000 / runtime,
    },
    qualityResult: {
      passed: true,
      score: similarity,
      threshold: 0.95,
      details: [],
    },
    errors: [],
    warnings: [],
  })

  it('creates analyzer instance', () => {
    expect(analyzer).toBeDefined()
  })

  describe('analyzeRegression', () => {
    it('returns no regression when no baseline', () => {
      const current = createMockResult('doc-1', 'browser', 0.95, 1000, 100)
      const result = analyzer.analyzeRegression(current)

      expect(result.hasRegression).toBe(false)
      expect(result.severity).toBe('none')
    })

    it('detects similarity regression', () => {
      const baseline = createMockResult('doc-1', 'browser', 0.95, 1000, 100)
      analyzer.storeBaseline(baseline)

      const current = createMockResult('doc-1', 'browser', 0.80, 1000, 100)
      const result = analyzer.analyzeRegression(current, baseline)

      expect(result.hasRegression).toBe(true)
      expect(result.details.length).toBeGreaterThan(0)
      expect(result.changePercentage).toBeGreaterThan(0)
    })

    it('detects performance regression', () => {
      const baseline = createMockResult('doc-1', 'browser', 0.95, 1000, 100)
      analyzer.storeBaseline(baseline)

      const current = createMockResult('doc-1', 'browser', 0.95, 5000, 100)
      const result = analyzer.analyzeRegression(current, baseline)

      expect(result.hasRegression).toBe(true)
      expect(result.details.some(d => d.type === 'performance')).toBe(true)
    })

    it('detects memory regression', () => {
      const baseline = createMockResult('doc-1', 'browser', 0.95, 1000, 100)
      analyzer.storeBaseline(baseline)

      const current = createMockResult('doc-1', 'browser', 0.95, 1000, 500)
      const result = analyzer.analyzeRegression(current, baseline)

      expect(result.hasRegression).toBe(true)
      expect(result.details.some(d => d.type === 'performance')).toBe(true)
    })

    it('returns no regression when metrics are stable', () => {
      const baseline = createMockResult('doc-1', 'browser', 0.95, 1000, 100)
      analyzer.storeBaseline(baseline)

      const current = createMockResult('doc-1', 'browser', 0.94, 1020, 102)
      const result = analyzer.analyzeRegression(current, baseline)

      expect(result.hasRegression).toBe(false)
    })

    it('handles disabled analyzer', () => {
      const disabledAnalyzer = new RegressionAnalyzer({ enabled: false })
      const baseline = createMockResult('doc-1', 'browser', 0.95, 1000, 100)
      const current = createMockResult('doc-1', 'browser', 0.50, 5000, 500)

      const result = disabledAnalyzer.analyzeRegression(current, baseline)

      expect(result.hasRegression).toBe(false)
    })
  })

  describe('storeBaseline', () => {
    it('stores a baseline', () => {
      const result = createMockResult('doc-1', 'browser', 0.95, 1000, 100)
      analyzer.storeBaseline(result)

      const baselines = analyzer.getBaselines()
      expect(baselines.length).toBe(1)
      expect(baselines[0].documentId).toBe('doc-1')
    })

    it('overwrites existing baseline', () => {
      const result1 = createMockResult('doc-1', 'browser', 0.95, 1000, 100)
      const result2 = createMockResult('doc-1', 'browser', 0.96, 1100, 110)

      analyzer.storeBaseline(result1)
      analyzer.storeBaseline(result2)

      const baselines = analyzer.getBaselines()
      expect(baselines.length).toBe(1)
      expect(baselines[0].similarity).toBe(0.96)
    })
  })

  describe('addToHistory', () => {
    it('adds result to history', () => {
      const result = createMockResult('doc-1', 'browser', 0.95, 1000, 100)
      analyzer.addToHistory(result)

      const avg = analyzer.getHistoricalAverage('doc-1', 'browser', 'similarity')
      expect(avg).toBe(0.95)
    })

    it('calculates historical average', () => {
      const result1 = createMockResult('doc-1', 'browser', 0.95, 1000, 100)
      const result2 = createMockResult('doc-1', 'browser', 0.90, 1100, 110)

      analyzer.addToHistory(result1)
      analyzer.addToHistory(result2)

      const avg = analyzer.getHistoricalAverage('doc-1', 'browser', 'similarity')
      expect(avg).toBe(0.925)
    })

    it('limits history size', () => {
      for (let i = 0; i < 50; i++) {
        const result = createMockResult('doc-1', 'browser', 0.95, 1000, 100)
        analyzer.addToHistory(result)
      }

      const avg = analyzer.getHistoricalAverage('doc-1', 'browser', 'similarity')
      expect(avg).toBeCloseTo(0.95)
    })
  })

  describe('getHistoricalAverage', () => {
    it('returns null for no history', () => {
      const avg = analyzer.getHistoricalAverage('doc-1', 'browser', 'similarity')
      expect(avg).toBeNull()
    })

    it('calculates average for similarity', () => {
      analyzer.addToHistory(createMockResult('doc-1', 'browser', 0.90, 1000, 100))
      analyzer.addToHistory(createMockResult('doc-1', 'browser', 0.95, 1000, 100))

      const avg = analyzer.getHistoricalAverage('doc-1', 'browser', 'similarity')
      expect(avg).toBe(0.925)
    })

    it('calculates average for runtime', () => {
      analyzer.addToHistory(createMockResult('doc-1', 'browser', 0.95, 1000, 100))
      analyzer.addToHistory(createMockResult('doc-1', 'browser', 0.95, 1200, 100))

      const avg = analyzer.getHistoricalAverage('doc-1', 'browser', 'runtime')
      expect(avg).toBe(1100)
    })
  })

  describe('getRegressionTrend', () => {
    it('returns stable for insufficient data', () => {
      const trend = analyzer.getRegressionTrend('doc-1', 'browser', 'similarity')
      expect(trend).toBe('stable')
    })

    it('detects improving trend', () => {
      // Add older results with lower similarity
      for (let i = 0; i < 3; i++) {
        analyzer.addToHistory(createMockResult('doc-1', 'browser', 0.85, 1000, 100))
      }
      // Add recent results with higher similarity
      for (let i = 0; i < 3; i++) {
        analyzer.addToHistory(createMockResult('doc-1', 'browser', 0.95, 1000, 100))
      }

      const trend = analyzer.getRegressionTrend('doc-1', 'browser', 'similarity')
      expect(trend).toBe('improving')
    })

    it('detects degrading trend', () => {
      // Add older results with higher similarity
      for (let i = 0; i < 3; i++) {
        analyzer.addToHistory(createMockResult('doc-1', 'browser', 0.95, 1000, 100))
      }
      // Add recent results with lower similarity
      for (let i = 0; i < 3; i++) {
        analyzer.addToHistory(createMockResult('doc-1', 'browser', 0.85, 1000, 100))
      }

      const trend = analyzer.getRegressionTrend('doc-1', 'browser', 'similarity')
      expect(trend).toBe('degrading')
    })
  })

  describe('clearHistory', () => {
    it('clears all history and baselines', () => {
      analyzer.storeBaseline(createMockResult('doc-1', 'browser', 0.95, 1000, 100))
      analyzer.addToHistory(createMockResult('doc-1', 'browser', 0.95, 1000, 100))

      analyzer.clearHistory()

      expect(analyzer.getBaselines().length).toBe(0)
      expect(analyzer.getHistoricalAverage('doc-1', 'browser', 'similarity')).toBeNull()
    })
  })
})

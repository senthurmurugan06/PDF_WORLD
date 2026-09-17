import { describe, it, expect, beforeEach } from 'vitest'
import { PerformanceAnalyzer } from '../PerformanceAnalyzer'
import type { PerformanceBenchmarkResult } from '../BenchmarkTypes'

describe('PerformanceAnalyzer', () => {
  let analyzer: PerformanceAnalyzer

  beforeEach(() => {
    analyzer = new PerformanceAnalyzer()
  })

  const createMockPerformanceResult = (
    conversionTime: number,
    memoryUsage: number
  ): PerformanceBenchmarkResult => ({
    conversionTime,
    uploadTime: 100,
    downloadTime: 100,
    engineRuntime: conversionTime,
    memoryUsage,
    cpuUsage: 0.5,
    peakMemory: memoryUsage * 1.5,
    workerUtilization: 0.8,
    queueTime: 0,
    throughput: 60000 / conversionTime,
  })

  it('creates analyzer instance', () => {
    expect(analyzer).toBeDefined()
  })

  describe('addResult', () => {
    it('adds a result', () => {
      const result = createMockPerformanceResult(1000, 100)
      analyzer.addResult('browser', 'word', result)

      const stats = analyzer.getStatistics('browser', 'word')
      expect(stats.totalSamples).toBe(1)
    })

    it('limits results to sample size', () => {
      for (let i = 0; i < 150; i++) {
        analyzer.addResult('browser', 'word', createMockPerformanceResult(1000, 100))
      }

      const stats = analyzer.getStatistics('browser', 'word')
      expect(stats.totalSamples).toBe(100)
    })
  })

  describe('getPerformanceComparison', () => {
    it('returns null for no data', () => {
      const comparison = analyzer.getPerformanceComparison('browser', 'word')
      expect(comparison).toBeNull()
    })

    it('returns comparison with metrics', () => {
      analyzer.addResult('browser', 'word', createMockPerformanceResult(1000, 100))
      analyzer.addResult('browser', 'word', createMockPerformanceResult(1200, 120))
      analyzer.addResult('browser', 'word', createMockPerformanceResult(800, 90))

      const comparison = analyzer.getPerformanceComparison('browser', 'word')

      expect(comparison).not.toBeNull()
      expect(comparison!.engineType).toBe('browser')
      expect(comparison!.documentType).toBe('word')
      expect(comparison!.avgConversionTime).toBe(1000)
      expect(comparison!.minConversionTime).toBe(800)
      expect(comparison!.maxConversionTime).toBe(1200)
      expect(comparison!.sampleSize).toBe(3)
    })

    it('calculates percentiles correctly', () => {
      for (let i = 1; i <= 100; i++) {
        analyzer.addResult('browser', 'word', createMockPerformanceResult(i * 10, 100))
      }

      const comparison = analyzer.getPerformanceComparison('browser', 'word')

      expect(comparison!.p50ConversionTime).toBe(500)
      expect(comparison!.p95ConversionTime).toBe(950)
      expect(comparison!.p99ConversionTime).toBe(990)
    })
  })

  describe('getEngineRanking', () => {
    it('returns empty array for no data', () => {
      const ranking = analyzer.getEngineRanking('word')
      expect(ranking).toEqual([])
    })

    it('ranks engines by performance', () => {
      analyzer.addResult('browser', 'word', createMockPerformanceResult(1000, 100))
      analyzer.addResult('libreoffice', 'word', createMockPerformanceResult(800, 120))

      const ranking = analyzer.getEngineRanking('word')

      expect(ranking.length).toBe(2)
      expect(ranking[0].engineType).toBe('libreoffice')
      expect(ranking[0].rank).toBe(1)
      expect(ranking[1].engineType).toBe('browser')
      expect(ranking[1].rank).toBe(2)
    })
  })

  describe('getDocumentRanking', () => {
    it('returns empty array for no data', () => {
      const ranking = analyzer.getDocumentRanking('browser')
      expect(ranking).toEqual([])
    })

    it('ranks documents by performance', () => {
      analyzer.addResult('browser', 'word', createMockPerformanceResult(1000, 100))
      analyzer.addResult('browser', 'excel', createMockPerformanceResult(800, 100))
      analyzer.addResult('browser', 'powerpoint', createMockPerformanceResult(1200, 100))

      const ranking = analyzer.getDocumentRanking('browser')

      expect(ranking.length).toBe(3)
      expect(ranking[0].documentType).toBe('excel')
      expect(ranking[1].documentType).toBe('word')
      expect(ranking[2].documentType).toBe('powerpoint')
    })
  })

  describe('getStatistics', () => {
    it('returns zero statistics for no data', () => {
      const stats = analyzer.getStatistics()
      expect(stats.totalSamples).toBe(0)
      expect(stats.avgConversionTime).toBe(0)
    })

    it('calculates statistics correctly', () => {
      analyzer.addResult('browser', 'word', createMockPerformanceResult(1000, 100))
      analyzer.addResult('browser', 'word', createMockPerformanceResult(2000, 150))

      const stats = analyzer.getStatistics('browser', 'word')

      expect(stats.totalSamples).toBe(2)
      expect(stats.avgConversionTime).toBe(1500)
      expect(stats.avgMemoryUsage).toBe(125)
    })

    it('calculates statistics for all results', () => {
      analyzer.addResult('browser', 'word', createMockPerformanceResult(1000, 100))
      analyzer.addResult('libreoffice', 'word', createMockPerformanceResult(1500, 120))

      const stats = analyzer.getStatistics()

      expect(stats.totalSamples).toBe(2)
      expect(stats.avgConversionTime).toBe(1250)
    })
  })

  describe('clear', () => {
    it('clears all results', () => {
      analyzer.addResult('browser', 'word', createMockPerformanceResult(1000, 100))
      analyzer.clear()

      const stats = analyzer.getStatistics()
      expect(stats.totalSamples).toBe(0)
    })
  })
})

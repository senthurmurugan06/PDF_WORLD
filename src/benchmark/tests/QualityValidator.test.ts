import { describe, it, expect, beforeEach } from 'vitest'
import { QualityValidator } from '../QualityValidator'
import type { SimilarityBenchmarkResult } from '../BenchmarkTypes'

describe('QualityValidator', () => {
  let validator: QualityValidator

  beforeEach(() => {
    validator = new QualityValidator()
  })

  const createMockSimilarityResult = (
    overrides: Partial<SimilarityBenchmarkResult> = {}
  ): SimilarityBenchmarkResult => ({
    visualSimilarity: 0.95,
    structuralSimilarity: 0.93,
    textSimilarity: 0.98,
    ocrSimilarity: 0.96,
    layoutSimilarity: 0.92,
    fontAccuracy: 0.94,
    imageAccuracy: 0.93,
    tableAccuracy: 0.91,
    chartAccuracy: 0.90,
    pageCountAccuracy: 1.0,
    metadataAccuracy: 0.97,
    overallSimilarity: 0.94,
    ...overrides,
  })

  it('creates validator instance', () => {
    expect(validator).toBeDefined()
  })

  describe('validateQuality', () => {
    it('validates quality for word document', () => {
      const similarity = createMockSimilarityResult({
        overallSimilarity: 0.96,
        textSimilarity: 0.99,
        layoutSimilarity: 0.92,
        fontAccuracy: 0.95,
        imageAccuracy: 0.94,
      })

      const result = validator.validateQuality('word', similarity)

      expect(result.passed).toBe(true)
      expect(result.score).toBeGreaterThan(0.9)
      expect(result.details.length).toBe(5)
    })

    it('fails when similarity below threshold', () => {
      const similarity = createMockSimilarityResult({
        overallSimilarity: 0.80,
        textSimilarity: 0.99,
        layoutSimilarity: 0.92,
        fontAccuracy: 0.95,
        imageAccuracy: 0.94,
      })

      const result = validator.validateQuality('word', similarity)

      expect(result.passed).toBe(false)
      expect(result.details.some(d => d.metric === 'overallSimilarity' && !d.passed)).toBe(true)
    })

    it('validates quality for excel document', () => {
      const similarity = createMockSimilarityResult({
        overallSimilarity: 0.96,
        textSimilarity: 0.99,
        layoutSimilarity: 0.94,
        fontAccuracy: 0.90,
        imageAccuracy: 0.90,
      })

      const result = validator.validateQuality('excel', similarity)

      expect(result.passed).toBe(true)
    })

    it('validates quality for powerpoint document', () => {
      const similarity = createMockSimilarityResult({
        overallSimilarity: 0.99,
        textSimilarity: 0.99,
        layoutSimilarity: 0.96,
        fontAccuracy: 0.95,
        imageAccuracy: 0.95,
      })

      const result = validator.validateQuality('powerpoint', similarity)

      expect(result.passed).toBe(true)
    })

    it('validates quality for pdf document', () => {
      const similarity = createMockSimilarityResult({
        overallSimilarity: 0.99,
        textSimilarity: 0.99,
        layoutSimilarity: 0.99,
        fontAccuracy: 0.98,
        imageAccuracy: 0.98,
      })

      const result = validator.validateQuality('pdf', similarity)

      expect(result.passed).toBe(true)
    })

    it('validates quality for unknown document type', () => {
      const similarity = createMockSimilarityResult({
        overallSimilarity: 0.92,
        textSimilarity: 0.96,
        layoutSimilarity: 0.88,
        fontAccuracy: 0.90,
        imageAccuracy: 0.90,
      })

      const result = validator.validateQuality('html', similarity)

      expect(result.passed).toBe(true)
    })
  })

  describe('validateConversion', () => {
    it('validates successful conversion', () => {
      const result = validator.validateConversion(true, 10000, 5000)

      expect(result.passed).toBe(true)
      expect(result.details.length).toBe(3)
    })

    it('fails for failed conversion', () => {
      const result = validator.validateConversion(false, 0, 0)

      expect(result.passed).toBe(false)
      expect(result.details.some(d => d.metric === 'conversionSuccess' && !d.passed)).toBe(true)
    })

    it('fails for too small output', () => {
      const result = validator.validateConversion(true, 50, 5000)

      expect(result.passed).toBe(false)
      expect(result.details.some(d => d.metric === 'outputSize' && !d.passed)).toBe(true)
    })

    it('fails for exceeded time limit', () => {
      const result = validator.validateConversion(true, 10000, 400000)

      expect(result.passed).toBe(false)
      expect(result.details.some(d => d.metric === 'conversionTime' && !d.passed)).toBe(true)
    })
  })

  describe('getThreshold', () => {
    it('returns word threshold for word documents', () => {
      const threshold = validator.getThreshold('word')
      expect(threshold.minSimilarity).toBe(0.95)
    })

    it('returns word threshold for docx', () => {
      const threshold = validator.getThreshold('docx')
      expect(threshold.minSimilarity).toBe(0.95)
    })

    it('returns excel threshold for excel documents', () => {
      const threshold = validator.getThreshold('excel')
      expect(threshold.minSimilarity).toBe(0.95)
    })

    it('returns powerpoint threshold for powerpoint documents', () => {
      const threshold = validator.getThreshold('powerpoint')
      expect(threshold.minSimilarity).toBe(0.98)
    })

    it('returns pdf threshold for pdf documents', () => {
      const threshold = validator.getThreshold('pdf')
      expect(threshold.minSimilarity).toBe(0.99)
    })

    it('returns default threshold for unknown types', () => {
      const threshold = validator.getThreshold('html')
      expect(threshold.minSimilarity).toBe(0.90)
    })
  })

  describe('updateThresholds', () => {
    it('updates thresholds', () => {
      validator.updateThresholds({
        word: { minSimilarity: 0.90, minTextSimilarity: 0.95, minLayoutSimilarity: 0.85, minFontAccuracy: 0.85, minImageAccuracy: 0.85 },
      })

      const threshold = validator.getThreshold('word')
      expect(threshold.minSimilarity).toBe(0.90)
    })
  })

  describe('getThresholds', () => {
    it('returns all thresholds', () => {
      const thresholds = validator.getThresholds()

      expect(thresholds.word).toBeDefined()
      expect(thresholds.excel).toBeDefined()
      expect(thresholds.powerpoint).toBeDefined()
      expect(thresholds.pdf).toBeDefined()
      expect(thresholds.default).toBeDefined()
    })
  })
})

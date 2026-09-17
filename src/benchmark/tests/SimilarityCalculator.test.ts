import { describe, it, expect, beforeEach } from 'vitest'
import { SimilarityCalculator } from '../SimilarityCalculator'

describe('SimilarityCalculator', () => {
  let calculator: SimilarityCalculator

  beforeEach(() => {
    calculator = new SimilarityCalculator()
  })

  it('creates calculator instance', () => {
    expect(calculator).toBeDefined()
  })

  describe('calculateVisualSimilarity', () => {
    it('returns 1 for identical data', () => {
      const data = new Uint8Array([1, 2, 3, 4, 5])
      const similarity = calculator.calculateVisualSimilarity(data, data)
      expect(similarity).toBe(1)
    })

    it('returns high similarity for similar data', () => {
      const data1 = new Uint8Array([1, 2, 3, 4, 5])
      const data2 = new Uint8Array([1, 2, 3, 4, 6])
      const similarity = calculator.calculateVisualSimilarity(data1, data2)
      expect(similarity).toBeGreaterThan(0.8)
    })

    it('returns low similarity for different data', () => {
      const data1 = new Uint8Array([1, 2, 3, 4, 5])
      const data2 = new Uint8Array([100, 101, 102, 103, 104])
      const similarity = calculator.calculateVisualSimilarity(data1, data2)
      expect(similarity).toBeLessThan(0.8)
    })

    it('returns 0 for empty data', () => {
      const data = new Uint8Array([])
      const similarity = calculator.calculateVisualSimilarity(data, data)
      expect(similarity).toBe(0)
    })
  })

  describe('calculateStructuralSimilarity', () => {
    it('returns 1 for identical structures', () => {
      const data = new Uint8Array(1024).fill(128)
      const similarity = calculator.calculateStructuralSimilarity(data, data)
      expect(similarity).toBe(1)
    })

    it('returns high similarity for similar structures', () => {
      const data1 = new Uint8Array(1024).fill(128)
      const data2 = new Uint8Array(1024).fill(130)
      const similarity = calculator.calculateStructuralSimilarity(data1, data2)
      expect(similarity).toBeGreaterThan(0.7)
    })

    it('returns 0 for empty data', () => {
      const data = new Uint8Array([])
      const similarity = calculator.calculateStructuralSimilarity(data, data)
      expect(similarity).toBe(0)
    })
  })

  describe('calculateTextSimilarity', () => {
    it('returns 1 for identical text', () => {
      const text = 'Hello World'
      const similarity = calculator.calculateTextSimilarity(text, text)
      expect(similarity).toBe(1)
    })

    it('returns high similarity for similar text', () => {
      const text1 = 'Hello World'
      const text2 = 'Hello Worlds'
      const similarity = calculator.calculateTextSimilarity(text1, text2)
      expect(similarity).toBeGreaterThan(0.8)
    })

    it('returns low similarity for different text', () => {
      const text1 = 'Hello World'
      const text2 = 'Goodbye Universe'
      const similarity = calculator.calculateTextSimilarity(text1, text2)
      expect(similarity).toBeLessThan(0.5)
    })

    it('returns 0.5 when text not available', () => {
      const similarity = calculator.calculateTextSimilarity(undefined, undefined)
      expect(similarity).toBe(0.5)
    })
  })

  describe('calculateOCRSimilarity', () => {
    it('returns 1 for identical normalized text', () => {
      const text = 'Hello World'
      const similarity = calculator.calculateOCRSimilarity(text, text)
      expect(similarity).toBe(1)
    })

    it('handles case differences', () => {
      const text1 = 'Hello World'
      const text2 = 'hello world'
      const similarity = calculator.calculateOCRSimilarity(text1, text2)
      expect(similarity).toBe(1)
    })

    it('handles extra spaces', () => {
      const text1 = 'Hello World'
      const text2 = 'Hello  World'
      const similarity = calculator.calculateOCRSimilarity(text1, text2)
      expect(similarity).toBeGreaterThan(0.9)
    })
  })

  describe('calculateLayoutSimilarity', () => {
    it('returns 1 for identical layouts', () => {
      const data = new Uint8Array(1024)
      const similarity = calculator.calculateLayoutSimilarity(data, data)
      expect(similarity).toBe(1)
    })

    it('returns 0 for empty data', () => {
      const data = new Uint8Array([])
      const similarity = calculator.calculateLayoutSimilarity(data, data)
      expect(similarity).toBe(0)
    })
  })

  describe('calculateOverallSimilarity', () => {
    it('calculates weighted average', () => {
      const comparison = {
        originalPath: '',
        convertedPath: '',
        visualSimilarity: 0.9,
        structuralSimilarity: 0.85,
        textSimilarity: 0.95,
        ocrSimilarity: 0.92,
        layoutSimilarity: 0.88,
        pixelDifference: 0.1,
        differentPixelCount: 100,
        totalPixelCount: 10000,
      }

      const overall = calculator.calculateOverallSimilarity(comparison)
      expect(overall).toBeGreaterThan(0.85)
      expect(overall).toBeLessThan(1)
    })
  })

  describe('calculateSimilarity', () => {
    it('returns comprehensive comparison', () => {
      const original = new Uint8Array([1, 2, 3, 4, 5])
      const converted = new Uint8Array([1, 2, 3, 4, 5])

      const result = calculator.calculateSimilarity(original, converted)

      expect(result.visualSimilarity).toBeGreaterThan(0)
      expect(result.structuralSimilarity).toBeGreaterThan(0)
      expect(result.textSimilarity).toBe(0.5) // No text provided
      expect(result.ocrSimilarity).toBe(0.5) // No text provided
      expect(result.layoutSimilarity).toBeGreaterThan(0)
    })
  })
})

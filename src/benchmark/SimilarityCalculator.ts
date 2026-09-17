// ============================================================
// Similarity Calculator
// Calculates various similarity metrics between documents
// ============================================================

import type { SimilarityComparison } from './BenchmarkTypes'

export class SimilarityCalculator {
  private readonly _defaultThreshold = 0.85

  /**
   * Calculate comprehensive similarity between two documents
   */
  calculateSimilarity(
    originalData: Uint8Array,
    convertedData: Uint8Array,
    originalText?: string,
    convertedText?: string
  ): SimilarityComparison {
    const visualSimilarity = this.calculateVisualSimilarity(originalData, convertedData)
    const structuralSimilarity = this.calculateStructuralSimilarity(originalData, convertedData)
    const textSimilarity = this.calculateTextSimilarity(originalText, convertedText)
    const ocrSimilarity = this.calculateOCRSimilarity(originalText, convertedText)
    const layoutSimilarity = this.calculateLayoutSimilarity(originalData, convertedData)
    const pixelStats = this.calculatePixelDifference(originalData, convertedData)

    return {
      originalPath: '',
      convertedPath: '',
      visualSimilarity,
      structuralSimilarity,
      textSimilarity,
      ocrSimilarity,
      layoutSimilarity,
      pixelDifference: pixelStats.difference,
      differentPixelCount: pixelStats.differentCount,
      totalPixelCount: pixelStats.totalCount,
    }
  }

  /**
   * Calculate visual similarity (0-1)
   */
  calculateVisualSimilarity(
    originalData: Uint8Array,
    convertedData: Uint8Array
  ): number {
    if (originalData.length === 0 || convertedData.length === 0) {
      return 0
    }

    // Compare file sizes as a basic indicator
    const sizeRatio = Math.min(originalData.length, convertedData.length) /
      Math.max(originalData.length, convertedData.length)

    // Compare byte distribution
    const originalDist = this.getByteDistribution(originalData)
    const convertedDist = this.getByteDistribution(convertedData)
    const distributionSimilarity = this.compareDistributions(originalDist, convertedDist)

    // Combine metrics
    return (sizeRatio * 0.3 + distributionSimilarity * 0.7)
  }

  /**
   * Calculate structural similarity (SSIM-like) (0-1)
   */
  calculateStructuralSimilarity(
    originalData: Uint8Array,
    convertedData: Uint8Array
  ): number {
    if (originalData.length === 0 || convertedData.length === 0) {
      return 0
    }

    // Analyze structure by comparing byte patterns
    const originalStructure = this.analyzeStructure(originalData)
    const convertedStructure = this.analyzeStructure(convertedData)

    return this.compareStructures(originalStructure, convertedStructure)
  }

  /**
   * Calculate text similarity using Levenshtein distance
   */
  calculateTextSimilarity(
    originalText?: string,
    convertedText?: string
  ): number {
    if (!originalText || !convertedText) {
      return 0.5 // Neutral score when text not available
    }

    if (originalText === convertedText) {
      return 1
    }

    const distance = this.levenshteinDistance(originalText, convertedText)
    const maxLength = Math.max(originalText.length, convertedText.length)

    if (maxLength === 0) return 1

    return 1 - (distance / maxLength)
  }

  /**
   * Calculate OCR similarity
   */
  calculateOCRSimilarity(
    originalText?: string,
    convertedText?: string
  ): number {
    if (!originalText || !convertedText) {
      return 0.5
    }

    // Normalize texts for OCR comparison
    const normalizedOriginal = this.normalizeForOCR(originalText)
    const normalizedConverted = this.normalizeForOCR(convertedText)

    return this.calculateTextSimilarity(normalizedOriginal, normalizedConverted)
  }

  /**
   * Calculate layout similarity (0-1)
   */
  calculateLayoutSimilarity(
    originalData: Uint8Array,
    convertedData: Uint8Array
  ): number {
    if (originalData.length === 0 || convertedData.length === 0) {
      return 0
    }

    // Extract layout features (simplified)
    const originalLayout = this.extractLayoutFeatures(originalData)
    const convertedLayout = this.extractLayoutFeatures(convertedData)

    return this.compareLayouts(originalLayout, convertedLayout)
  }

  /**
   * Calculate overall similarity score
   */
  calculateOverallSimilarity(comparison: SimilarityComparison): number {
    const weights = {
      visual: 0.25,
      structural: 0.20,
      text: 0.25,
      layout: 0.15,
      ocr: 0.15,
    }

    return (
      comparison.visualSimilarity * weights.visual +
      comparison.structuralSimilarity * weights.structural +
      comparison.textSimilarity * weights.text +
      comparison.layoutSimilarity * weights.layout +
      comparison.ocrSimilarity * weights.ocr
    )
  }

  /**
   * Compare pixel-level differences
   */
  private calculatePixelDifference(
    originalData: Uint8Array,
    convertedData: Uint8Array
  ): { difference: number; differentCount: number; totalCount: number } {
    const minLength = Math.min(originalData.length, convertedData.length)
    const maxLength = Math.max(originalData.length, convertedData.length)

    if (minLength === 0) {
      return { difference: 1, differentCount: maxLength, totalCount: maxLength }
    }

    let diffSum = 0
    let differentCount = 0

    for (let i = 0; i < minLength; i++) {
      const diff = Math.abs(originalData[i] - convertedData[i])
      diffSum += diff
      if (diff > 10) {
        differentCount++
      }
    }

    // Add difference for length mismatch
    differentCount += maxLength - minLength

    return {
      difference: diffSum / (minLength * 255),
      differentCount,
      totalCount: maxLength,
    }
  }

  /**
   * Get byte distribution
   */
  private getByteDistribution(data: Uint8Array): number[] {
    const distribution = new Array(256).fill(0)
    for (let i = 0; i < data.length; i++) {
      distribution[data[i]]++
    }
    // Normalize
    const total = data.length
    return distribution.map(count => count / total)
  }

  /**
   * Compare two distributions using cosine similarity
   */
  private compareDistributions(dist1: number[], dist2: number[]): number {
    let dotProduct = 0
    let norm1 = 0
    let norm2 = 0

    for (let i = 0; i < dist1.length; i++) {
      dotProduct += dist1[i] * dist2[i]
      norm1 += dist1[i] * dist1[i]
      norm2 += dist2[i] * dist2[i]
    }

    if (norm1 === 0 || norm2 === 0) return 0

    return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2))
  }

  /**
   * Analyze document structure
   */
  private analyzeStructure(data: Uint8Array): {
    headerSize: number
    bodyPatterns: number[]
    footerSize: number
    objectCount: number
  } {
    // Simplified structure analysis
    const headerSize = Math.min(1024, data.length)
    const footerSize = Math.min(1024, data.length)
    const bodyPatterns = this.extractPatterns(data.slice(headerSize, data.length - footerSize))
    const objectCount = this.countObjects(data)

    return { headerSize, bodyPatterns, footerSize, objectCount }
  }

  /**
   * Extract patterns from data
   */
  private extractPatterns(data: Uint8Array): number[] {
    const patterns: number[] = []
    const patternSize = 8

    for (let i = 0; i < data.length - patternSize; i += patternSize) {
      let pattern = 0
      for (let j = 0; j < patternSize; j++) {
        pattern = (pattern << 8) | data[i + j]
      }
      patterns.push(pattern % 1000) // Simplified
    }

    return patterns.slice(0, 100) // Limit for performance
  }

  /**
   * Count objects in document
   */
  private countObjects(data: Uint8Array): number {
    let count = 0
    // Look for common PDF/Office object markers
    for (let i = 0; i < data.length - 4; i++) {
      if (data[i] === 0x25 && data[i + 1] === 0x50 && data[i + 2] === 0x44 && data[i + 3] === 0x46) {
        count++ // PDF marker
      }
    }
    return count
  }

  /**
   * Compare structures
   */
  private compareStructures(
    original: { headerSize: number; bodyPatterns: number[]; footerSize: number; objectCount: number },
    converted: { headerSize: number; bodyPatterns: number[]; footerSize: number; objectCount: number }
  ): number {
    const headerSimilarity = 1 - Math.abs(original.headerSize - converted.headerSize) /
      Math.max(original.headerSize, converted.headerSize, 1)

    const footerSimilarity = 1 - Math.abs(original.footerSize - converted.footerSize) /
      Math.max(original.footerSize, converted.footerSize, 1)

    const objectSimilarity = 1 - Math.abs(original.objectCount - converted.objectCount) /
      Math.max(original.objectCount, converted.objectCount, 1)

    return (headerSimilarity + footerSimilarity + objectSimilarity) / 3
  }

  /**
   * Extract layout features
   */
  private extractLayoutFeatures(_data: Uint8Array): {
    pageWidth: number
    pageHeight: number
    marginIndicators: number[]
    columnIndicators: number[]
  } {
    // Simplified layout extraction
    return {
      pageWidth: 612, // Default letter width in points
      pageHeight: 792, // Default letter height in points
      marginIndicators: [72, 72, 72, 72], // Default margins
      columnIndicators: [1],
    }
  }

  /**
   * Compare layouts
   */
  private compareLayouts(
    original: { pageWidth: number; pageHeight: number; marginIndicators: number[]; columnIndicators: number[] },
    converted: { pageWidth: number; pageHeight: number; marginIndicators: number[]; columnIndicators: number[] }
  ): number {
    const widthSimilarity = 1 - Math.abs(original.pageWidth - converted.pageWidth) /
      Math.max(original.pageWidth, converted.pageWidth, 1)

    const heightSimilarity = 1 - Math.abs(original.pageHeight - converted.pageHeight) /
      Math.max(original.pageHeight, converted.pageHeight, 1)

    return (widthSimilarity + heightSimilarity) / 2
  }

  /**
   * Calculate Levenshtein distance
   */
  private levenshteinDistance(str1: string, str2: string): number {
    const m = str1.length
    const n = str2.length
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))

    for (let i = 0; i <= m; i++) dp[i][0] = i
    for (let j = 0; j <= n; j++) dp[0][j] = j

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (str1[i - 1] === str2[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1]
        } else {
          dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
        }
      }
    }

    return dp[m][n]
  }

  /**
   * Normalize text for OCR comparison
   */
  private normalizeForOCR(text: string): string {
    return text
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[^\w\s]/g, '')
      .trim()
  }
}

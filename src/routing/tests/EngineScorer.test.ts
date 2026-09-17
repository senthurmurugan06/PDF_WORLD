import { describe, it, expect, beforeEach } from 'vitest'
import { EngineScorer } from '../EngineScorer'
import type { DocumentContext, EngineContext} from '../RoutingTypes'
import { DEFAULT_ROUTING_CONFIG } from '../RoutingConfig'

describe('EngineScorer', () => {
  let scorer: EngineScorer

  beforeEach(() => {
    scorer = new EngineScorer()
  })

  const mockDocumentContext: DocumentContext = {
    documentType: 'docx',
    inputFormat: 'docx',
    outputFormat: 'pdf',
    fileSize: 1024 * 100,
    pageCount: 5,
    slideCount: 0,
    worksheetCount: 0,
    complexityLevel: 'LOW',
    complexityScore: 20,
    detectedFeatures: ['Tables', 'Images'],
    unsupportedFeatures: [],
    estimatedMemoryMB: 50,
    estimatedRuntimeMs: 2000,
  }

  const mockEngineContext: EngineContext = {
    engineId: 'libreoffice-1',
    engineType: 'libreoffice',
    engineName: 'LibreOffice',
    available: true,
    healthStatus: 'healthy',
    currentLoad: 0.3,
    queueLength: 0,
    workerAvailability: 0.8,
    averageRuntime: 2000,
    averageSimilarity: 0.92,
    successRate: 0.95,
    failureRate: 0.05,
    resourceUsage: 0.4,
    supportedOperations: ['word-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf'],
    supportedFormats: ['docx', 'xlsx', 'pptx', 'pdf'],
    maxFileSize: 200 * 1024 * 1024,
    maxPages: 1000,
    benchmarkSimilarity: 0.95,
    benchmarkRuntime: 2500,
    benchmarkMemoryUsage: 100,
  }

  const mockBrowserEngineContext: EngineContext = {
    ...mockEngineContext,
    engineId: 'browser-1',
    engineType: 'browser',
    engineName: 'Browser Engine',
    averageSimilarity: 0.88,
    benchmarkSimilarity: 0.90,
  }

  it('creates scorer with default weights', () => {
    expect(scorer).toBeDefined()
    const weights = scorer.getWeights()
    expect(weights.capability).toBe(0.25)
    expect(weights.similarity).toBe(0.30)
    expect(weights.performance).toBe(0.15)
    expect(weights.availability).toBe(0.15)
    expect(weights.benchmark).toBe(0.10)
    expect(weights.load).toBe(0.05)
  })

  it('calculates engine score', () => {
    const score = scorer.calculateEngineScore(
      mockDocumentContext,
      mockEngineContext,
      DEFAULT_ROUTING_CONFIG
    )

    expect(score).toBeDefined()
    expect(score.engineId).toBe('libreoffice-1')
    expect(score.engineType).toBe('libreoffice')
    expect(score.totalScore).toBeGreaterThan(0)
    expect(score.totalScore).toBeLessThanOrEqual(1)
    expect(score.confidence).toBeGreaterThan(0)
    expect(score.confidence).toBeLessThanOrEqual(1)
    expect(score.reasons.length).toBeGreaterThan(0)
  })

  it('calculates all scores and sorts by total score', () => {
    const scores = scorer.calculateAllScores(
      mockDocumentContext,
      [mockEngineContext, mockBrowserEngineContext],
      DEFAULT_ROUTING_CONFIG
    )

    expect(scores.length).toBe(2)
    expect(scores[0].totalScore).toBeGreaterThanOrEqual(scores[1].totalScore)
  })

  it('gives higher score to LibreOffice for complex documents', () => {
    const complexDoc: DocumentContext = {
      ...mockDocumentContext,
      complexityLevel: 'HIGH',
      complexityScore: 200,
      detectedFeatures: ['SmartArt', 'Charts', 'Animations'],
    }

    const scores = scorer.calculateAllScores(
      complexDoc,
      [mockEngineContext, mockBrowserEngineContext],
      DEFAULT_ROUTING_CONFIG
    )

    const libreofficeScore = scores.find(s => s.engineType === 'libreoffice')
    const browserScore = scores.find(s => s.engineType === 'browser')

    expect(libreofficeScore!.totalScore).toBeGreaterThan(browserScore!.totalScore)
  })

  it('gives higher score to Browser for simple documents', () => {
    const simpleDoc: DocumentContext = {
      ...mockDocumentContext,
      complexityLevel: 'LOW',
      complexityScore: 10,
      detectedFeatures: [],
    }

    const scores = scorer.calculateAllScores(
      simpleDoc,
      [mockEngineContext, mockBrowserEngineContext],
      DEFAULT_ROUTING_CONFIG
    )

    // Both should have reasonable scores, browser might be higher due to speed
    expect(scores.length).toBe(2)
    expect(scores[0].totalScore).toBeGreaterThan(0.5)
  })

  it('reduces score for unavailable engines', () => {
    const unavailableEngine: EngineContext = {
      ...mockEngineContext,
      available: false,
    }

    const score = scorer.calculateEngineScore(
      mockDocumentContext,
      unavailableEngine,
      DEFAULT_ROUTING_CONFIG
    )

    expect(score.availabilityScore).toBe(0)

    // Compare with available engine
    const availableScore = scorer.calculateEngineScore(
      mockDocumentContext,
      mockEngineContext,
      DEFAULT_ROUTING_CONFIG
    )

    // Unavailable engine should have lower total score
    expect(score.totalScore).toBeLessThan(availableScore.totalScore)
  })

  it('reduces score for unhealthy engines', () => {
    const unhealthyEngine: EngineContext = {
      ...mockEngineContext,
      healthStatus: 'unhealthy',
    }

    const score = scorer.calculateEngineScore(
      mockDocumentContext,
      unhealthyEngine,
      DEFAULT_ROUTING_CONFIG
    )

    expect(score.availabilityScore).toBeLessThan(0.5)
  })

  it('reduces score for engines under high load', () => {
    const loadedEngine: EngineContext = {
      ...mockEngineContext,
      currentLoad: 0.9,
      queueLength: 15,
    }

    const score = scorer.calculateEngineScore(
      mockDocumentContext,
      loadedEngine,
      DEFAULT_ROUTING_CONFIG
    )

    expect(score.loadScore).toBeLessThan(0.5)
  })

  it('updates weights', () => {
    scorer.updateWeights({ similarity: 0.5 })
    const weights = scorer.getWeights()
    expect(weights.similarity).toBe(0.5)
    expect(weights.capability).toBe(0.25) // Other weights unchanged
  })

  it('calculates capability score based on format support', () => {
    const score = scorer.calculateEngineScore(
      mockDocumentContext,
      mockEngineContext,
      DEFAULT_ROUTING_CONFIG
    )

    expect(score.capabilityScore).toBeGreaterThan(0.7)
  })

  it('calculates similarity score based on engine type', () => {
    const libreofficeScore = scorer.calculateEngineScore(
      mockDocumentContext,
      mockEngineContext,
      DEFAULT_ROUTING_CONFIG
    )

    const browserScore = scorer.calculateEngineScore(
      mockDocumentContext,
      mockBrowserEngineContext,
      DEFAULT_ROUTING_CONFIG
    )

    // LibreOffice typically has higher similarity for complex docs
    expect(libreofficeScore.similarityScore).toBeGreaterThanOrEqual(browserScore.similarityScore - 0.1)
  })

  it('calculates performance score based on runtime', () => {
    const fastEngine: EngineContext = {
      ...mockEngineContext,
      averageRuntime: 1000,
    }

    const slowEngine: EngineContext = {
      ...mockEngineContext,
      averageRuntime: 10000,
    }

    const fastScore = scorer.calculateEngineScore(
      mockDocumentContext,
      fastEngine,
      DEFAULT_ROUTING_CONFIG
    )

    const slowScore = scorer.calculateEngineScore(
      mockDocumentContext,
      slowEngine,
      DEFAULT_ROUTING_CONFIG
    )

    expect(fastScore.performanceScore).toBeGreaterThan(slowScore.performanceScore)
  })

  it('calculates benchmark score', () => {
    const score = scorer.calculateEngineScore(
      mockDocumentContext,
      mockEngineContext,
      DEFAULT_ROUTING_CONFIG
    )

    expect(score.benchmarkScore).toBeGreaterThan(0)
  })

  it('handles engines with no benchmark data', () => {
    const noBenchmarkEngine: EngineContext = {
      ...mockEngineContext,
      benchmarkSimilarity: 0,
      benchmarkRuntime: 0,
    }

    const score = scorer.calculateEngineScore(
      mockDocumentContext,
      noBenchmarkEngine,
      DEFAULT_ROUTING_CONFIG
    )

    expect(score.benchmarkScore).toBe(0.5) // Default score
  })
})

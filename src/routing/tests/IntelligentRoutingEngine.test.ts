
import { IntelligentRoutingEngine } from '../IntelligentRoutingEngine'
import type { RoutingRequest, EngineContext } from '../RoutingTypes'

describe('IntelligentRoutingEngine', () => {
  let engine: IntelligentRoutingEngine

  beforeEach(() => {
    engine = new IntelligentRoutingEngine()

    // Register mock engines
    const browserContext: EngineContext = {
      engineId: 'browser-1',
      engineType: 'browser',
      engineName: 'Browser Engine',
      available: true,
      healthStatus: 'healthy',
      currentLoad: 0.3,
      queueLength: 0,
      workerAvailability: 0.8,
      averageRuntime: 1500,
      averageSimilarity: 0.88,
      successRate: 0.95,
      failureRate: 0.05,
      resourceUsage: 0.4,
      supportedOperations: ['word-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf'],
      supportedFormats: ['docx', 'xlsx', 'pptx', 'pdf'],
      maxFileSize: 200 * 1024 * 1024,
      maxPages: 1000,
      benchmarkSimilarity: 0.90,
      benchmarkRuntime: 2000,
      benchmarkMemoryUsage: 80,
    }

    const libreofficeContext: EngineContext = {
      engineId: 'libreoffice-1',
      engineType: 'libreoffice',
      engineName: 'LibreOffice',
      available: true,
      healthStatus: 'healthy',
      currentLoad: 0.2,
      queueLength: 0,
      workerAvailability: 0.9,
      averageRuntime: 2000,
      averageSimilarity: 0.92,
      successRate: 0.98,
      failureRate: 0.02,
      resourceUsage: 0.3,
      supportedOperations: ['word-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf'],
      supportedFormats: ['docx', 'xlsx', 'pptx', 'pdf'],
      maxFileSize: 200 * 1024 * 1024,
      maxPages: 1000,
      benchmarkSimilarity: 0.95,
      benchmarkRuntime: 2500,
      benchmarkMemoryUsage: 100,
    }

    engine.registerEngine(browserContext)
    engine.registerEngine(libreofficeContext)
  })

  it('creates engine with default config', () => {
    expect(engine).toBeDefined()
    const config = engine.getConfig()
    expect(config.mode).toBe('automatic')
  })

  it('registers and retrieves engines', () => {
    const contexts = engine.getEngineContexts()
    expect(contexts.length).toBe(2)
  })

  it('gets engine context by ID', () => {
    const context = engine.getEngineContext('browser-1')
    expect(context).toBeDefined()
    expect(context?.engineType).toBe('browser')
  })

  it('unregisters engine', () => {
    const result = engine.unregisterEngine('browser-1')
    expect(result).toBe(true)
    expect(engine.getEngineContexts().length).toBe(1)
  })

  it('updates configuration', () => {
    engine.updateConfig({ mode: 'quality_priority' })
    expect(engine.getConfig().mode).toBe('quality_priority')
  })

  it('selects engine for simple DOCX', async () => {
    const request: RoutingRequest = {
      operation: 'word-to-pdf',
      inputFormat: 'docx',
      outputFormat: 'pdf',
      data: new ArrayBuffer(1024),
    }

    const result = await engine.selectEngine(request)

    expect(result.success).toBe(true)
    expect(result.decision).toBeDefined()
    expect(result.report).toBeDefined()
    expect(result.processingTimeMs).toBeGreaterThanOrEqual(0)
  })

  it('selects engine for complex DOCX', async () => {
    const request: RoutingRequest = {
      operation: 'word-to-pdf',
      inputFormat: 'docx',
      outputFormat: 'pdf',
      data: new ArrayBuffer(10 * 1024 * 1024),
      options: { complexity: 'HIGH' },
    }

    const result = await engine.selectEngine(request)

    expect(result.success).toBe(true)
    expect(result.decision.selectedEngine).toBeDefined()
  })

  it('selects engine for XLSX', async () => {
    const request: RoutingRequest = {
      operation: 'excel-to-pdf',
      inputFormat: 'xlsx',
      outputFormat: 'pdf',
      data: new ArrayBuffer(1024),
    }

    const result = await engine.selectEngine(request)

    expect(result.success).toBe(true)
  })

  it('selects engine for PPTX', async () => {
    const request: RoutingRequest = {
      operation: 'powerpoint-to-pdf',
      inputFormat: 'pptx',
      outputFormat: 'pdf',
      data: new ArrayBuffer(1024),
    }

    const result = await engine.selectEngine(request)

    expect(result.success).toBe(true)
  })

  it('handles routing mode override', async () => {
    const request: RoutingRequest = {
      operation: 'word-to-pdf',
      inputFormat: 'docx',
      outputFormat: 'pdf',
      data: new ArrayBuffer(1024),
      routingMode: 'speed_priority',
    }

    const result = await engine.selectEngine(request)

    expect(result.success).toBe(true)
    expect(result.decision.routingMode).toBe('speed_priority')
  })

  it('calculates scores for all engines', () => {
    const documentContext = {
      documentType: 'docx' as const,
      inputFormat: 'docx',
      outputFormat: 'pdf',
      fileSize: 1024,
      pageCount: 5,
      slideCount: 0,
      worksheetCount: 0,
      complexityLevel: 'LOW' as const,
      complexityScore: 20,
      detectedFeatures: [],
      unsupportedFeatures: [],
      estimatedMemoryMB: 50,
      estimatedRuntimeMs: 2000,
    }

    const scores = engine.calculateScores(documentContext, engine.getEngineContexts())

    expect(scores.length).toBe(2)
    expect(scores[0].totalScore).toBeGreaterThanOrEqual(scores[1].totalScore)
  })

  it('evaluates capabilities', () => {
    const documentContext = {
      documentType: 'docx' as const,
      inputFormat: 'docx',
      outputFormat: 'pdf',
      fileSize: 1024,
      pageCount: 5,
      slideCount: 0,
      worksheetCount: 0,
      complexityLevel: 'LOW' as const,
      complexityScore: 20,
      detectedFeatures: [],
      unsupportedFeatures: [],
      estimatedMemoryMB: 50,
      estimatedRuntimeMs: 2000,
    }

    const result = engine.evaluateCapabilities(documentContext)

    expect(result.supportedEngines.length).toBeGreaterThan(0)
    expect(result.recommendedEngine).toBeDefined()
    expect(result.confidence).toBeGreaterThan(0)
  })

  it('evaluates complexity', () => {
    const documentContext = {
      documentType: 'docx' as const,
      inputFormat: 'docx',
      outputFormat: 'pdf',
      fileSize: 1024,
      pageCount: 5,
      slideCount: 0,
      worksheetCount: 0,
      complexityLevel: 'HIGH' as const,
      complexityScore: 200,
      detectedFeatures: [],
      unsupportedFeatures: [],
      estimatedMemoryMB: 50,
      estimatedRuntimeMs: 2000,
    }

    const result = engine.evaluateComplexity(documentContext)

    expect(result.level).toBe('HIGH')
    expect(result.score).toBe(200)
    expect(result.recommendedEngine).toBe('libreoffice')
  })

  it('estimates similarity', () => {
    const documentContext = {
      documentType: 'docx' as const,
      inputFormat: 'docx',
      outputFormat: 'pdf',
      fileSize: 1024,
      pageCount: 5,
      slideCount: 0,
      worksheetCount: 0,
      complexityLevel: 'LOW' as const,
      complexityScore: 20,
      detectedFeatures: [],
      unsupportedFeatures: [],
      estimatedMemoryMB: 50,
      estimatedRuntimeMs: 2000,
    }

    const similarity = engine.estimateSimilarity(documentContext, 'libreoffice')

    expect(similarity).toBeGreaterThan(0)
    expect(similarity).toBeLessThanOrEqual(1)
  })

  it('estimates runtime', () => {
    const documentContext = {
      documentType: 'docx' as const,
      inputFormat: 'docx',
      outputFormat: 'pdf',
      fileSize: 1024,
      pageCount: 5,
      slideCount: 0,
      worksheetCount: 0,
      complexityLevel: 'LOW' as const,
      complexityScore: 20,
      detectedFeatures: [],
      unsupportedFeatures: [],
      estimatedMemoryMB: 50,
      estimatedRuntimeMs: 2000,
    }

    const browserRuntime = engine.estimateRuntime(documentContext, 'browser')
    const libreofficeRuntime = engine.estimateRuntime(documentContext, 'libreoffice')

    expect(browserRuntime).toBeLessThan(libreofficeRuntime)
  })

  it('determines fallback engine', () => {
    const documentContext = {
      documentType: 'docx' as const,
      inputFormat: 'docx',
      outputFormat: 'pdf',
      fileSize: 1024,
      pageCount: 5,
      slideCount: 0,
      worksheetCount: 0,
      complexityLevel: 'LOW' as const,
      complexityScore: 20,
      detectedFeatures: [],
      unsupportedFeatures: [],
      estimatedMemoryMB: 50,
      estimatedRuntimeMs: 2000,
    }

    const fallback = engine.determineFallback('libreoffice', documentContext)

    expect(fallback).toBe('browser')
  })

  it('generates decision report', async () => {
    const request: RoutingRequest = {
      operation: 'word-to-pdf',
      inputFormat: 'docx',
      outputFormat: 'pdf',
      data: new ArrayBuffer(1024),
    }

    const result = await engine.selectEngine(request)
    const report = engine.generateDecisionReport(result.decision)

    expect(report).toContain('ROUTING DECISION REPORT')
    expect(report).toContain('docx')
  })

  it('gets routing rules', () => {
    const rules = engine.getRules()

    expect(rules.length).toBeGreaterThan(0)
  })

  it('adds custom rule', () => {
    const initialCount = engine.getRules().length

    engine.addRule({
      id: 'custom-rule',
      name: 'Custom Rule',
      description: 'A custom routing rule',
      priority: 100,
      enabled: true,
      conditions: [
        { field: 'documentType', operator: 'equals', value: 'docx' },
      ],
      action: { engine: 'libreoffice', reason: 'Custom rule', confidence: 0.99 },
    })

    expect(engine.getRules().length).toBe(initialCount + 1)
  })

  it('handles invalid request gracefully', async () => {
    const request: RoutingRequest = {
      operation: '' as any,
      inputFormat: '',
      outputFormat: '',
      data: null as any,
    }

    const result = await engine.selectEngine(request)

    expect(result.success).toBe(false)
    expect(result.error).toBeDefined()
  })

  it('handles no available engines', async () => {
    const freshEngine = new IntelligentRoutingEngine()

    const request: RoutingRequest = {
      operation: 'word-to-pdf',
      inputFormat: 'docx',
      outputFormat: 'pdf',
      data: new ArrayBuffer(1024),
    }

    const result = await freshEngine.selectEngine(request)

    expect(result.success).toBe(false)
    expect(result.error).toContain('No engines available')
  })

  it('gets statistics', () => {
    const stats = engine.getStatistics()

    expect(stats).toBeDefined()
    expect(stats.totalDecisions).toBeGreaterThanOrEqual(0)
  })
})

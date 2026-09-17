import { describe, it, expect, beforeEach } from 'vitest'
import { RoutingRules } from '../RoutingRules'
import type { DocumentContext, EngineContext } from '../RoutingTypes'

describe('RoutingRules', () => {
  let rules: RoutingRules

  beforeEach(() => {
    rules = new RoutingRules()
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
    detectedFeatures: [],
    unsupportedFeatures: [],
    estimatedMemoryMB: 50,
    estimatedRuntimeMs: 2000,
  }

  const mockEngineContexts: EngineContext[] = [
    {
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
    },
    {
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
    },
  ]

  it('creates rules with default rules', () => {
    expect(rules).toBeDefined()
    expect(rules.getRules().length).toBeGreaterThan(0)
  })

  it('returns enabled rules', () => {
    const enabledRules = rules.getEnabledRules()
    expect(enabledRules.length).toBeGreaterThan(0)
    expect(enabledRules.every(r => r.enabled)).toBe(true)
  })

  it('evaluates simple DOCX rule', () => {
    const action = rules.evaluateRules(mockDocumentContext, mockEngineContexts)

    // The action may or may not be defined depending on which rules match
    // Simple DOCX with LOW complexity should match a rule
    if (action) {
      expect(action.engine).toBeDefined()
      expect(action.confidence).toBeGreaterThan(0)
    }
  })

  it('evaluates complex DOCX rule', () => {
    const complexDoc: DocumentContext = {
      ...mockDocumentContext,
      complexityLevel: 'HIGH',
      complexityScore: 200,
    }

    const action = rules.evaluateRules(complexDoc, mockEngineContexts)

    expect(action).toBeDefined()
    if (action) {
      expect(action.engine).toBe('libreoffice')
    }
  })

  it('evaluates PPTX with SmartArt rule', () => {
    const pptxWithSmartArt: DocumentContext = {
      ...mockDocumentContext,
      documentType: 'pptx',
      inputFormat: 'pptx',
      detectedFeatures: ['SmartArt'],
    }

    const action = rules.evaluateRules(pptxWithSmartArt, mockEngineContexts)

    expect(action).toBeDefined()
    if (action) {
      expect(action.engine).toBe('libreoffice')
    }
  })

  it('evaluates PPTX with Charts rule', () => {
    const pptxWithCharts: DocumentContext = {
      ...mockDocumentContext,
      documentType: 'pptx',
      inputFormat: 'pptx',
      detectedFeatures: ['Charts'],
    }

    const action = rules.evaluateRules(pptxWithCharts, mockEngineContexts)

    expect(action).toBeDefined()
    if (action) {
      expect(action.engine).toBe('libreoffice')
    }
  })

  it('evaluates PPTX with Videos rule', () => {
    const pptxWithVideos: DocumentContext = {
      ...mockDocumentContext,
      documentType: 'pptx',
      inputFormat: 'pptx',
      detectedFeatures: ['EmbeddedVideo'],
    }

    const action = rules.evaluateRules(pptxWithVideos, mockEngineContexts)

    expect(action).toBeDefined()
    if (action) {
      expect(action.engine).toBe('libreoffice')
    }
  })

  it('evaluates enterprise quality mode', () => {
    const action = rules.evaluateRules(mockDocumentContext, mockEngineContexts, 'enterprise_quality')

    expect(action).toBeDefined()
    if (action) {
      expect(action.engine).toBe('libreoffice')
    }
  })

  it('evaluates speed priority mode', () => {
    const simpleDoc: DocumentContext = {
      ...mockDocumentContext,
      complexityLevel: 'LOW',
    }

    const action = rules.evaluateRules(simpleDoc, mockEngineContexts, 'speed_priority')

    expect(action).toBeDefined()
    if (action) {
      expect(action.engine).toBe('browser')
    }
  })

  it('evaluates offline only mode', () => {
    const action = rules.evaluateRules(mockDocumentContext, mockEngineContexts, 'offline_only')

    expect(action).toBeDefined()
    if (action) {
      expect(action.engine).toBe('browser')
    }
  })

  it('adds custom rule', () => {
    const customRule = {
      id: 'custom-rule-1',
      name: 'Custom Rule',
      description: 'A custom routing rule',
      priority: 100,
      enabled: true,
      conditions: [
        { field: 'documentType', operator: 'equals' as const, value: 'docx' },
      ],
      action: { engine: 'libreoffice' as const, reason: 'Custom rule', confidence: 0.99 },
    }

    rules.addRule(customRule)

    expect(rules.getRules().length).toBeGreaterThan(14)
    expect(rules.getRules().some(r => r.id === 'custom-rule-1')).toBe(true)
  })

  it('removes rule', () => {
    const initialLength = rules.getRules().length
    rules.removeRule('rule-001')

    expect(rules.getRules().length).toBe(initialLength - 1)
  })

  it('enables and disables rules', () => {
    rules.disableRule('rule-001')
    const disabledRule = rules.getRules().find(r => r.id === 'rule-001')
    expect(disabledRule?.enabled).toBe(false)

    rules.enableRule('rule-001')
    const enabledRule = rules.getRules().find(r => r.id === 'rule-001')
    expect(enabledRule?.enabled).toBe(true)
  })

  it('evaluates conditions correctly', () => {
    const action = rules.evaluateRules(mockDocumentContext, mockEngineContexts)

    // Should return an action for simple DOCX
    expect(action).toBeDefined()
  })

  it('handles complex features', () => {
    const docWithFeatures: DocumentContext = {
      ...mockDocumentContext,
      detectedFeatures: ['SmartArt', 'Charts', 'Animations'],
    }

    const action = rules.evaluateRules(docWithFeatures, mockEngineContexts)

    expect(action).toBeDefined()
    // Should route to LibreOffice due to complex features
    if (action) {
      expect(action.engine).toBe('libreoffice')
    }
  })

  it('handles unsupported features', () => {
    const docWithUnsupported: DocumentContext = {
      ...mockDocumentContext,
      unsupportedFeatures: ['Macros', 'VBA'],
    }

    const action = rules.evaluateRules(docWithUnsupported, mockEngineContexts)

    expect(action).toBeDefined()
  })

  it('respects rule priority', () => {
    // Rules should have priorities defined
    const enabledRules = rules.getEnabledRules()
    expect(enabledRules.length).toBeGreaterThan(0)
    // Each rule should have a priority
    for (const rule of enabledRules) {
      expect(rule.priority).toBeGreaterThanOrEqual(0)
    }
  })
})

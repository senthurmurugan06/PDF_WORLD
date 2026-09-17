import { describe, it, expect, beforeEach } from 'vitest'
import { RoutingValidator } from '../RoutingValidator'
import type {
  RoutingRequest,
  RoutingDecision,
  DocumentContext,
  EngineContext,
} from '../RoutingTypes'
import { DEFAULT_ROUTING_CONFIG } from '../RoutingConfig'

describe('RoutingValidator', () => {
  let validator: RoutingValidator

  beforeEach(() => {
    validator = new RoutingValidator()
  })

  describe('validateRequest', () => {
    it('validates a valid request', () => {
      const request: RoutingRequest = {
        operation: 'word-to-pdf',
        inputFormat: 'docx',
        outputFormat: 'pdf',
        data: new ArrayBuffer(100),
      }

      const result = validator.validateRequest(request)

      expect(result.valid).toBe(true)
      expect(result.errors.length).toBe(0)
    })

    it('rejects request without operation', () => {
      const request: RoutingRequest = {
        operation: '' as any,
        inputFormat: 'docx',
        outputFormat: 'pdf',
        data: new ArrayBuffer(100),
      }

      const result = validator.validateRequest(request)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Operation is required')
    })

    it('rejects request without input format', () => {
      const request: RoutingRequest = {
        operation: 'word-to-pdf',
        inputFormat: '',
        outputFormat: 'pdf',
        data: new ArrayBuffer(100),
      }

      const result = validator.validateRequest(request)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Input format is required')
    })

    it('rejects request without output format', () => {
      const request: RoutingRequest = {
        operation: 'word-to-pdf',
        inputFormat: 'docx',
        outputFormat: '',
        data: new ArrayBuffer(100),
      }

      const result = validator.validateRequest(request)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Output format is required')
    })

    it('rejects request without data', () => {
      const request: RoutingRequest = {
        operation: 'word-to-pdf',
        inputFormat: 'docx',
        outputFormat: 'pdf',
        data: null as any,
      }

      const result = validator.validateRequest(request)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Data is required')
    })

    it('rejects empty ArrayBuffer', () => {
      const request: RoutingRequest = {
        operation: 'word-to-pdf',
        inputFormat: 'docx',
        outputFormat: 'pdf',
        data: new ArrayBuffer(0),
      }

      const result = validator.validateRequest(request)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Data cannot be empty')
    })

    it('rejects empty Uint8Array', () => {
      const request: RoutingRequest = {
        operation: 'word-to-pdf',
        inputFormat: 'docx',
        outputFormat: 'pdf',
        data: new Uint8Array(0),
      }

      const result = validator.validateRequest(request)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Data cannot be empty')
    })

    it('rejects empty string', () => {
      const request: RoutingRequest = {
        operation: 'word-to-pdf',
        inputFormat: 'docx',
        outputFormat: 'pdf',
        data: '',
      }

      const result = validator.validateRequest(request)

      expect(result.valid).toBe(false)
      // Empty string is falsy, so it triggers "Data is required"
      expect(result.errors.length).toBeGreaterThan(0)
    })

    it('warns about low quality target', () => {
      const request: RoutingRequest = {
        operation: 'word-to-pdf',
        inputFormat: 'docx',
        outputFormat: 'pdf',
        data: new ArrayBuffer(100),
        qualityTarget: 0.3,
      }

      const result = validator.validateRequest(request)

      expect(result.warnings).toContain('Quality target is very low')
    })

    it('warns about very low timeout', () => {
      const request: RoutingRequest = {
        operation: 'word-to-pdf',
        inputFormat: 'docx',
        outputFormat: 'pdf',
        data: new ArrayBuffer(100),
        timeout: 500,
      }

      const result = validator.validateRequest(request)

      expect(result.warnings).toContain('Timeout is very low, may cause failures')
    })
  })

  describe('validateDecision', () => {
    const mockEngineContexts: EngineContext[] = [
      {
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
        supportedOperations: ['word-to-pdf'],
        supportedFormats: ['docx'],
        maxFileSize: 200 * 1024 * 1024,
        maxPages: 1000,
        benchmarkSimilarity: 0.95,
        benchmarkRuntime: 2500,
        benchmarkMemoryUsage: 100,
      },
    ]

    it('validates a valid decision', () => {
      const decision: RoutingDecision = {
        requestId: 'req-1',
        documentType: 'docx',
        complexity: 'LOW',
        recommendedEngine: 'LibreOffice',
        selectedEngine: 'libreoffice-1',
        selectedEngineType: 'libreoffice',
        estimatedSimilarity: 0.92,
        estimatedRuntime: 2000,
        fallbackEngine: 'Browser',
        fallbackEngineType: 'browser',
        decisionConfidence: 0.95,
        routingReason: ['Good match'],
        allScores: [{
          engineId: 'libreoffice-1',
          engineType: 'libreoffice',
          engineName: 'LibreOffice',
          totalScore: 0.95,
          capabilityScore: 0.9,
          similarityScore: 0.95,
          performanceScore: 0.9,
          availabilityScore: 1,
          benchmarkScore: 0.9,
          loadScore: 0.9,
          confidence: 0.95,
          reasons: ['Good match'],
        }],
        timestamp: new Date(),
        routingMode: 'automatic',
      }

      const result = validator.validateDecision(decision, mockEngineContexts)

      // Decision may have warnings but should be valid if engine exists
      expect(result.errors.length).toBe(0)
    })

    it('warns about unhealthy engine', () => {
      const unhealthyContexts: EngineContext[] = [
        {
          ...mockEngineContexts[0],
          healthStatus: 'unhealthy',
        },
      ]

      const decision: RoutingDecision = {
        requestId: 'req-1',
        documentType: 'docx',
        complexity: 'LOW',
        recommendedEngine: 'LibreOffice',
        selectedEngine: 'libreoffice-1',
        selectedEngineType: 'libreoffice',
        estimatedSimilarity: 0.92,
        estimatedRuntime: 2000,
        fallbackEngine: 'Browser',
        fallbackEngineType: 'browser',
        decisionConfidence: 0.95,
        routingReason: ['Good match'],
        allScores: [],
        timestamp: new Date(),
        routingMode: 'automatic',
      }

      const result = validator.validateDecision(decision, unhealthyContexts)

      // Should have warning about unhealthy engine
      expect(result.warnings.length).toBeGreaterThan(0)
    })

    it('warns about low confidence', () => {
      const decision: RoutingDecision = {
        requestId: 'req-1',
        documentType: 'docx',
        complexity: 'LOW',
        recommendedEngine: 'LibreOffice',
        selectedEngine: 'LibreOffice',
        selectedEngineType: 'libreoffice',
        estimatedSimilarity: 0.92,
        estimatedRuntime: 2000,
        fallbackEngine: 'Browser',
        fallbackEngineType: 'browser',
        decisionConfidence: 0.3,
        routingReason: ['Low confidence'],
        allScores: [],
        timestamp: new Date(),
        routingMode: 'automatic',
      }

      const result = validator.validateDecision(decision, mockEngineContexts)

      expect(result.warnings.some(w => w.includes('confidence'))).toBe(true)
    })
  })

  describe('validateDocumentContext', () => {
    it('validates a valid context', () => {
      const context: DocumentContext = {
        documentType: 'docx',
        inputFormat: 'docx',
        outputFormat: 'pdf',
        fileSize: 1024,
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

      const result = validator.validateDocumentContext(context)

      expect(result.valid).toBe(true)
    })

    it('rejects context without document type', () => {
      const context: DocumentContext = {
        documentType: '' as any,
        inputFormat: 'docx',
        outputFormat: 'pdf',
        fileSize: 1024,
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

      const result = validator.validateDocumentContext(context)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Document type is required')
    })

    it('rejects context with zero file size', () => {
      const context: DocumentContext = {
        documentType: 'docx',
        inputFormat: 'docx',
        outputFormat: 'pdf',
        fileSize: 0,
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

      const result = validator.validateDocumentContext(context)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('File size must be greater than 0')
    })

    it('warns about large file size', () => {
      const context: DocumentContext = {
        documentType: 'docx',
        inputFormat: 'docx',
        outputFormat: 'pdf',
        fileSize: 300 * 1024 * 1024,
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

      const result = validator.validateDocumentContext(context)

      expect(result.warnings.some(w => w.includes('large'))).toBe(true)
    })
  })

  describe('validateEngineContext', () => {
    it('validates a valid engine context', () => {
      const context: EngineContext = {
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
        supportedOperations: ['word-to-pdf'],
        supportedFormats: ['docx'],
        maxFileSize: 200 * 1024 * 1024,
        maxPages: 1000,
        benchmarkSimilarity: 0.95,
        benchmarkRuntime: 2500,
        benchmarkMemoryUsage: 100,
      }

      const result = validator.validateEngineContext(context)

      expect(result.valid).toBe(true)
    })

    it('rejects context without engine ID', () => {
      const context: EngineContext = {
        engineId: '',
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
        supportedOperations: ['word-to-pdf'],
        supportedFormats: ['docx'],
        maxFileSize: 200 * 1024 * 1024,
        maxPages: 1000,
        benchmarkSimilarity: 0.95,
        benchmarkRuntime: 2500,
        benchmarkMemoryUsage: 100,
      }

      const result = validator.validateEngineContext(context)

      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Engine ID is required')
    })

    it('warns about low success rate', () => {
      const context: EngineContext = {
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
        successRate: 0.7,
        failureRate: 0.3,
        resourceUsage: 0.4,
        supportedOperations: ['word-to-pdf'],
        supportedFormats: ['docx'],
        maxFileSize: 200 * 1024 * 1024,
        maxPages: 1000,
        benchmarkSimilarity: 0.95,
        benchmarkRuntime: 2500,
        benchmarkMemoryUsage: 100,
      }

      const result = validator.validateEngineContext(context)

      expect(result.warnings.some(w => w.includes('success rate'))).toBe(true)
    })

    it('warns about high resource usage', () => {
      const context: EngineContext = {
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
        resourceUsage: 0.95,
        supportedOperations: ['word-to-pdf'],
        supportedFormats: ['docx'],
        maxFileSize: 200 * 1024 * 1024,
        maxPages: 1000,
        benchmarkSimilarity: 0.95,
        benchmarkRuntime: 2500,
        benchmarkMemoryUsage: 100,
      }

      const result = validator.validateEngineContext(context)

      expect(result.warnings.some(w => w.includes('resource usage'))).toBe(true)
    })
  })

  describe('validateConfig', () => {
    it('validates a valid config', () => {
      const result = validator.validateConfig(DEFAULT_ROUTING_CONFIG)

      expect(result.valid).toBe(true)
    })

    it('rejects invalid similarity threshold', () => {
      const config = { ...DEFAULT_ROUTING_CONFIG, similarityThreshold: 1.5 }

      const result = validator.validateConfig(config)

      expect(result.valid).toBe(false)
      expect(result.errors.some(e => e.includes('Similarity threshold'))).toBe(true)
    })

    it('rejects invalid minimum confidence', () => {
      const config = { ...DEFAULT_ROUTING_CONFIG, minimumConfidence: -0.5 }

      const result = validator.validateConfig(config)

      expect(result.valid).toBe(false)
      expect(result.errors.some(e => e.includes('Minimum confidence'))).toBe(true)
    })

    it('rejects invalid maximum runtime', () => {
      const config = { ...DEFAULT_ROUTING_CONFIG, maximumRuntimeMs: -1000 }

      const result = validator.validateConfig(config)

      expect(result.valid).toBe(false)
      expect(result.errors.some(e => e.includes('Maximum runtime'))).toBe(true)
    })

    it('warns about weights sum', () => {
      const config = {
        ...DEFAULT_ROUTING_CONFIG,
        weights: {
          capability: 0.5,
          similarity: 0.5,
          performance: 0.5,
          availability: 0.5,
          benchmark: 0.5,
          load: 0.5,
        },
      }

      const result = validator.validateConfig(config)

      expect(result.warnings.some(w => w.includes('weights sum'))).toBe(true)
    })
  })

  describe('mergeValidations', () => {
    it('merges multiple validations', () => {
      const v1 = { valid: true, errors: [], warnings: ['warning1'] }
      const v2 = { valid: false, errors: ['error1'], warnings: [] }

      const merged = validator.mergeValidations(v1, v2)

      expect(merged.valid).toBe(false)
      expect(merged.errors).toContain('error1')
      expect(merged.warnings).toContain('warning1')
    })
  })
})

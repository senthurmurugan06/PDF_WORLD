// ============================================================
// Routing Validator
// Validates routing requests and decisions
// ============================================================

import type {
  RoutingRequest,
  RoutingDecision,
  RoutingValidation,
  DocumentContext,
  EngineContext,
  RoutingConfig,
} from './RoutingTypes'


export class RoutingValidator {
  /**
   * Validate a routing request
   */
  validateRequest(request: RoutingRequest): RoutingValidation {
    const errors: string[] = []
    const warnings: string[] = []

    // Validate operation
    if (!request.operation) {
      errors.push('Operation is required')
    }

    // Validate input format
    if (!request.inputFormat) {
      errors.push('Input format is required')
    }

    // Validate output format
    if (!request.outputFormat) {
      errors.push('Output format is required')
    }

    // Validate data
    if (!request.data) {
      errors.push('Data is required')
    } else if (request.data instanceof ArrayBuffer && request.data.byteLength === 0) {
      errors.push('Data cannot be empty')
    } else if (request.data instanceof Uint8Array && request.data.length === 0) {
      errors.push('Data cannot be empty')
    } else if (typeof request.data === 'string' && request.data.length === 0) {
      errors.push('Data cannot be empty')
    }

    // Validate quality target
    if (request.qualityTarget !== undefined) {
      if (request.qualityTarget < 0 || request.qualityTarget > 1) {
        errors.push('Quality target must be between 0 and 1')
      }
      if (request.qualityTarget < 0.5) {
        warnings.push('Quality target is very low')
      }
    }

    // Validate similarity target
    if (request.similarityTarget !== undefined) {
      if (request.similarityTarget < 0 || request.similarityTarget > 1) {
        errors.push('Similarity target must be between 0 and 1')
      }
    }

    // Validate timeout
    if (request.timeout !== undefined) {
      if (request.timeout < 1000) {
        warnings.push('Timeout is very low, may cause failures')
      }
      if (request.timeout > 600000) {
        warnings.push('Timeout is very high')
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    }
  }

  /**
   * Validate a routing decision
   */
  validateDecision(
    decision: RoutingDecision,
    engineContexts: readonly EngineContext[]
  ): RoutingValidation {
    const errors: string[] = []
    const warnings: string[] = []

    // Validate selected engine exists
    const selectedEngine = engineContexts.find(e => e.engineId === decision.selectedEngine)
    if (!selectedEngine) {
      errors.push(`Selected engine '${decision.selectedEngine}' not found`)
    } else {
      // Check if engine is available
      if (!selectedEngine.available) {
        errors.push(`Selected engine '${decision.selectedEngine}' is not available`)
      }

      // Check health status
      if (selectedEngine.healthStatus === 'unhealthy') {
        warnings.push(`Selected engine '${decision.selectedEngine}' is unhealthy`)
      }
    }

    // Validate fallback engine
    if (decision.fallbackEngine && decision.fallbackEngine !== 'None') {
      const fallbackEngine = engineContexts.find(e => e.engineId === decision.fallbackEngine)
      if (!fallbackEngine) {
        warnings.push(`Fallback engine '${decision.fallbackEngine}' not found`)
      } else if (!fallbackEngine.available) {
        warnings.push(`Fallback engine '${decision.fallbackEngine}' is not available`)
      }
    }

    // Validate confidence
    if (decision.decisionConfidence < 0.5) {
      warnings.push('Decision confidence is low')
    }

    // Validate similarity estimate
    if (decision.estimatedSimilarity < 0.5) {
      warnings.push('Estimated similarity is low')
    }

    // Check if all scores are available
    if (decision.allScores.length === 0) {
      errors.push('No engine scores available')
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    }
  }

  /**
   * Validate document context
   */
  validateDocumentContext(context: DocumentContext): RoutingValidation {
    const errors: string[] = []
    const warnings: string[] = []

    // Validate document type
    if (!context.documentType) {
      errors.push('Document type is required')
    }

    // Validate file size
    if (context.fileSize <= 0) {
      errors.push('File size must be greater than 0')
    }

    if (context.fileSize > 200 * 1024 * 1024) {
      warnings.push('File size is very large')
    }

    // Validate page count
    if (context.pageCount < 0) {
      errors.push('Page count cannot be negative')
    }

    // Validate complexity score
    if (context.complexityScore < 0) {
      errors.push('Complexity score cannot be negative')
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    }
  }

  /**
   * Validate engine context
   */
  validateEngineContext(context: EngineContext): RoutingValidation {
    const errors: string[] = []
    const warnings: string[] = []

    // Validate engine ID
    if (!context.engineId) {
      errors.push('Engine ID is required')
    }

    // Validate engine type
    if (!context.engineType) {
      errors.push('Engine type is required')
    }

    // Validate success rate
    if (context.successRate < 0 || context.successRate > 1) {
      errors.push('Success rate must be between 0 and 1')
    }

    // Check for poor performance
    if (context.successRate < 0.8 && context.successRate > 0) {
      warnings.push('Engine has a low success rate')
    }

    // Check resource usage
    if (context.resourceUsage > 0.9) {
      warnings.push('Engine resource usage is very high')
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    }
  }

  /**
   * Validate routing config
   */
  validateConfig(config: RoutingConfig): RoutingValidation {
    const errors: string[] = []
    const warnings: string[] = []

    // Validate similarity threshold
    if (config.similarityThreshold < 0 || config.similarityThreshold > 1) {
      errors.push('Similarity threshold must be between 0 and 1')
    }

    // Validate minimum confidence
    if (config.minimumConfidence < 0 || config.minimumConfidence > 1) {
      errors.push('Minimum confidence must be between 0 and 1')
    }

    // Validate maximum runtime
    if (config.maximumRuntimeMs <= 0) {
      errors.push('Maximum runtime must be positive')
    }

    // Validate max retries
    if (config.maxRetries < 0) {
      errors.push('Max retries cannot be negative')
    }

    // Validate weights sum
    const weightsSum = Object.values(config.weights).reduce((a, b) => a + b, 0)
    if (Math.abs(weightsSum - 1) > 0.01) {
      warnings.push(`Routing weights sum to ${weightsSum.toFixed(3)}, expected ~1.0`)
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    }
  }

  /**
   * Merge validation results
   */
  mergeValidations(...validations: RoutingValidation[]): RoutingValidation {
    const errors: string[] = []
    const warnings: string[] = []

    for (const validation of validations) {
      errors.push(...validation.errors)
      warnings.push(...validation.warnings)
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    }
  }
}

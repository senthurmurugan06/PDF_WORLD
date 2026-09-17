// ============================================================
// Routing Rules
// Rule-based decision logic for engine selection
// ============================================================

import type {
  RoutingRule,
  RoutingCondition,
  RoutingAction,
  DocumentContext,
  EngineContext,
} from './RoutingTypes'


export class RoutingRules {
  private rules: RoutingRule[] = []

  constructor() {
    this.rules = this.getDefaultRules()
  }

  /**
   * Get default routing rules
   */
  private getDefaultRules(): RoutingRule[] {
    return [
      // Simple DOCX -> LibreOffice (Primary - Production Ready)
      {
        id: 'rule-001',
        name: 'DOCX to LibreOffice',
        description: 'Route all DOCX files to LibreOffice headless for accurate rendering',
        priority: 10,
        enabled: true,
        conditions: [
          { field: 'documentType', operator: 'equals', value: 'docx' },
        ],
        action: { engine: 'libreoffice', reason: 'LibreOffice headless is primary renderer for DOCX', confidence: 0.95 },
      },

      // Complex DOCX -> LibreOffice (Higher confidence)
      {
        id: 'rule-002',
        name: 'Complex DOCX to LibreOffice',
        description: 'Route complex DOCX files to LibreOffice for accurate rendering',
        priority: 20,
        enabled: true,
        conditions: [
          { field: 'documentType', operator: 'equals', value: 'docx' },
          { field: 'complexityLevel', operator: 'in', value: ['HIGH', 'CRITICAL'] },
        ],
        action: { engine: 'libreoffice', reason: 'Complex document requires LibreOffice', confidence: 0.98 },
      },

      // XLSX -> LibreOffice (Primary - Production Ready)
      {
        id: 'rule-003',
        name: 'XLSX to LibreOffice',
        description: 'Route all XLSX files to LibreOffice headless for accurate rendering',
        priority: 10,
        enabled: true,
        conditions: [
          { field: 'documentType', operator: 'equals', value: 'xlsx' },
        ],
        action: { engine: 'libreoffice', reason: 'LibreOffice headless is primary renderer for XLSX', confidence: 0.95 },
      },

      // PPTX -> LibreOffice (Primary - Production Ready)
      {
        id: 'rule-005',
        name: 'PPTX to LibreOffice',
        description: 'Route all PPTX files to LibreOffice headless for accurate rendering',
        priority: 10,
        enabled: true,
        conditions: [
          { field: 'documentType', operator: 'equals', value: 'pptx' },
        ],
        action: { engine: 'libreoffice', reason: 'LibreOffice headless is primary renderer for PPTX', confidence: 0.95 },
      },

      // PPTX with SmartArt -> LibreOffice
      {
        id: 'rule-006',
        name: 'PPTX with SmartArt to LibreOffice',
        description: 'Route PPTX with SmartArt to LibreOffice',
        priority: 30,
        enabled: true,
        conditions: [
          { field: 'documentType', operator: 'equals', value: 'pptx' },
          { field: 'detectedFeatures', operator: 'contains', value: 'SmartArt' },
        ],
        action: { engine: 'libreoffice', reason: 'SmartArt detected, requires LibreOffice', confidence: 0.95 },
      },

      // PPTX with Charts -> LibreOffice
      {
        id: 'rule-007',
        name: 'PPTX with Charts to LibreOffice',
        description: 'Route PPTX with Charts to LibreOffice',
        priority: 30,
        enabled: true,
        conditions: [
          { field: 'documentType', operator: 'equals', value: 'pptx' },
          { field: 'detectedFeatures', operator: 'contains', value: 'Charts' },
        ],
        action: { engine: 'libreoffice', reason: 'Charts detected, requires LibreOffice', confidence: 0.95 },
      },

      // PPTX with Animations -> LibreOffice
      {
        id: 'rule-008',
        name: 'PPTX with Animations to LibreOffice',
        description: 'Route PPTX with Animations to LibreOffice',
        priority: 30,
        enabled: true,
        conditions: [
          { field: 'documentType', operator: 'equals', value: 'pptx' },
          { field: 'detectedFeatures', operator: 'contains', value: 'Animations' },
        ],
        action: { engine: 'libreoffice', reason: 'Animations detected, requires LibreOffice', confidence: 0.9 },
      },

      // PPTX with Videos -> LibreOffice
      {
        id: 'rule-009',
        name: 'PPTX with Videos to LibreOffice',
        description: 'Route PPTX with Videos to LibreOffice (reject browser)',
        priority: 40,
        enabled: true,
        conditions: [
          { field: 'documentType', operator: 'equals', value: 'pptx' },
          { field: 'detectedFeatures', operator: 'contains', value: 'EmbeddedVideo' },
        ],
        action: { engine: 'libreoffice', reason: 'Embedded video detected, browser engine not supported', confidence: 0.98 },
      },

      // Enterprise Quality Requested -> LibreOffice
      {
        id: 'rule-010',
        name: 'Enterprise Quality to LibreOffice',
        description: 'Route to LibreOffice when enterprise quality is requested',
        priority: 50,
        enabled: true,
        conditions: [
          { field: 'routingMode', operator: 'equals', value: 'enterprise_quality' },
        ],
        action: { engine: 'libreoffice', reason: 'Enterprise quality mode requires LibreOffice', confidence: 0.99 },
      },

      // Browser Engine Unavailable -> LibreOffice
      {
        id: 'rule-011',
        name: 'Browser Unavailable to LibreOffice',
        description: 'Route to LibreOffice when browser engine is unavailable',
        priority: 60,
        enabled: true,
        conditions: [
          { field: 'browserAvailable', operator: 'equals', value: false },
        ],
        action: { engine: 'libreoffice', reason: 'Browser engine unavailable', confidence: 0.95 },
      },

      // LibreOffice Unavailable -> Fallback Browser
      {
        id: 'rule-012',
        name: 'LibreOffice Unavailable to Browser',
        description: 'Route to browser when LibreOffice is unavailable',
        priority: 60,
        enabled: true,
        conditions: [
          { field: 'libreofficeAvailable', operator: 'equals', value: false },
          { field: 'complexityLevel', operator: 'in', value: ['LOW', 'MEDIUM'] },
        ],
        action: { engine: 'browser', reason: 'LibreOffice unavailable, using browser fallback', confidence: 0.8 },
      },

      // High Quality Target -> LibreOffice
      {
        id: 'rule-013',
        name: 'High Quality Target to LibreOffice',
        description: 'Route to LibreOffice when high quality is required',
        priority: 35,
        enabled: true,
        conditions: [
          { field: 'qualityTarget', operator: 'greater_than', value: 0.9 },
        ],
        action: { engine: 'libreoffice', reason: 'High quality target requires LibreOffice', confidence: 0.92 },
      },

      // Speed Priority Mode -> Browser
      {
        id: 'rule-014',
        name: 'Speed Priority to Browser',
        description: 'Route to Browser for speed priority mode',
        priority: 45,
        enabled: true,
        conditions: [
          { field: 'routingMode', operator: 'equals', value: 'speed_priority' },
          { field: 'complexityLevel', operator: 'in', value: ['LOW', 'MEDIUM'] },
        ],
        action: { engine: 'browser', reason: 'Speed priority mode', confidence: 0.88 },
      },

      // Offline Only Mode -> Browser
      {
        id: 'rule-015',
        name: 'Offline Only to Browser',
        description: 'Route to Browser for offline only mode',
        priority: 55,
        enabled: true,
        conditions: [
          { field: 'routingMode', operator: 'equals', value: 'offline_only' },
        ],
        action: { engine: 'browser', reason: 'Offline only mode requires browser engine', confidence: 0.95 },
      },
    ]
  }

  /**
   * Evaluate rules against document context
   */
  evaluateRules(
    documentContext: DocumentContext,
    engineContexts: readonly EngineContext[],
    routingMode?: string
  ): RoutingAction | null {
    // Create evaluation context
    const evalContext = this.createEvaluationContext(documentContext, engineContexts, routingMode)

    // Sort rules by priority (higher priority first)
    const sortedRules = [...this.rules]
      .filter(r => r.enabled)
      .sort((a, b) => b.priority - a.priority)

    // Evaluate rules
    for (const rule of sortedRules) {
      if (this.evaluateRule(rule, evalContext)) {
        return rule.action
      }
    }

    return null
  }

  /**
   * Create evaluation context from document and engine contexts
   */
  private createEvaluationContext(
    documentContext: DocumentContext,
    engineContexts: readonly EngineContext[],
    routingMode?: string
  ): Record<string, unknown> {
    const browserEngine = engineContexts.find(e => e.engineType === 'browser')
    const libreofficeEngine = engineContexts.find(e => e.engineType === 'libreoffice')

    return {
      documentType: documentContext.documentType,
      inputFormat: documentContext.inputFormat,
      outputFormat: documentContext.outputFormat,
      fileSize: documentContext.fileSize,
      pageCount: documentContext.pageCount,
      slideCount: documentContext.slideCount,
      worksheetCount: documentContext.worksheetCount,
      complexityLevel: documentContext.complexityLevel,
      complexityScore: documentContext.complexityScore,
      detectedFeatures: documentContext.detectedFeatures,
      unsupportedFeatures: documentContext.unsupportedFeatures,
      estimatedMemoryMB: documentContext.estimatedMemoryMB,
      estimatedRuntimeMs: documentContext.estimatedRuntimeMs,
      routingMode: routingMode || 'automatic',
      browserAvailable: browserEngine?.available ?? false,
      libreofficeAvailable: libreofficeEngine?.available ?? false,
      qualityTarget: 0.9,
    }
  }

  /**
   * Evaluate a single rule
   */
  private evaluateRule(rule: RoutingRule, context: Record<string, unknown>): boolean {
    return rule.conditions.every(condition => this.evaluateCondition(condition, context))
  }

  /**
   * Evaluate a single condition
   */
  private evaluateCondition(condition: RoutingCondition, context: Record<string, unknown>): boolean {
    const fieldValue = context[condition.field]

    switch (condition.operator) {
      case 'equals':
        return fieldValue === condition.value

      case 'not_equals':
        return fieldValue !== condition.value

      case 'greater_than':
        return typeof fieldValue === 'number' && typeof condition.value === 'number' && fieldValue > condition.value

      case 'less_than':
        return typeof fieldValue === 'number' && typeof condition.value === 'number' && fieldValue < condition.value

      case 'in':
        return Array.isArray(condition.value) && condition.value.includes(fieldValue)

      case 'not_in':
        return Array.isArray(condition.value) && !condition.value.includes(fieldValue)

      case 'contains':
        if (Array.isArray(fieldValue)) {
          return fieldValue.includes(condition.value)
        }
        return typeof fieldValue === 'string' && fieldValue.includes(condition.value as string)

      case 'not_contains':
        if (Array.isArray(fieldValue)) {
          return !fieldValue.includes(condition.value)
        }
        return typeof fieldValue === 'string' && !fieldValue.includes(condition.value as string)

      default:
        return false
    }
  }

  /**
   * Add a custom rule
   */
  addRule(rule: RoutingRule): void {
    this.rules.push(rule)
    this.rules.sort((a, b) => b.priority - a.priority)
  }

  /**
   * Remove a rule by ID
   */
  removeRule(ruleId: string): boolean {
    const initialLength = this.rules.length
    this.rules = this.rules.filter(r => r.id !== ruleId)
    return this.rules.length < initialLength
  }

  /**
   * Get all rules
   */
  getRules(): readonly RoutingRule[] {
    return this.rules
  }

  /**
   * Get enabled rules
   */
  getEnabledRules(): readonly RoutingRule[] {
    return this.rules.filter(r => r.enabled)
  }

  /**
   * Enable a rule
   */
  enableRule(ruleId: string): boolean {
    const rule = this.rules.find(r => r.id === ruleId)
    if (rule) {
      ;(rule as { enabled: boolean }).enabled = true
      return true
    }
    return false
  }

  /**
   * Disable a rule
   */
  disableRule(ruleId: string): boolean {
    const rule = this.rules.find(r => r.id === ruleId)
    if (rule) {
      ;(rule as { enabled: boolean }).enabled = false
      return true
    }
    return false
  }
}

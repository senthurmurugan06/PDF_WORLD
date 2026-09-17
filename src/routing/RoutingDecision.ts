// ============================================================
// Routing Decision
// Decision logic and types for engine selection
// ============================================================

import type {
  RoutingDecision,
  RoutingReport,
  EngineScore,
  DocumentContext,
  RoutingMode,
} from './RoutingTypes'



export function createRoutingDecision(
  requestId: string,
  documentContext: DocumentContext,
  selectedScore: EngineScore,
  allScores: EngineScore[],
  fallbackScore: EngineScore | null,
  routingMode: RoutingMode,
  _processingTimeMs: number
): RoutingDecision {
  return {
    requestId,
    documentType: documentContext.documentType,
    complexity: documentContext.complexityLevel,
    recommendedEngine: selectedScore.engineName,
    selectedEngine: selectedScore.engineName,
    selectedEngineType: selectedScore.engineType,
    estimatedSimilarity: selectedScore.similarityScore,
    estimatedRuntime: documentContext.estimatedRuntimeMs,
    fallbackEngine: fallbackScore?.engineName || 'None',
    fallbackEngineType: fallbackScore?.engineType || 'browser',
    decisionConfidence: selectedScore.confidence,
    routingReason: selectedScore.reasons,
    allScores,
    timestamp: new Date(),
    routingMode,
  }
}

export function createRoutingReport(
  decision: RoutingDecision,
  processingTimeMs: number
): RoutingReport {
  return {
    requestId: decision.requestId,
    documentType: decision.documentType,
    complexity: decision.complexity,
    fileSize: 0,
    pageCount: 0,
    selectedEngine: decision.selectedEngine,
    selectedEngineType: decision.selectedEngineType,
    estimatedSimilarity: decision.estimatedSimilarity,
    estimatedRuntime: decision.estimatedRuntime,
    fallbackEngine: decision.fallbackEngine,
    decisionConfidence: decision.decisionConfidence,
    routingReason: decision.routingReason,
    allScores: decision.allScores,
    routingMode: decision.routingMode,
    timestamp: decision.timestamp,
    processingTimeMs,
    alternativeEngines: decision.allScores
      .filter(s => s.engineId !== decision.selectedEngine)
      .slice(0, 3)
      .map(s => s.engineName),
  }
}

export function formatRoutingReport(report: RoutingReport): string {
  const lines = [
    '═══════════════════════════════════════════════════════════════',
    '                    ROUTING DECISION REPORT                   ',
    '═══════════════════════════════════════════════════════════════',
    '',
    `  Document Type:      ${report.documentType}`,
    `  Complexity:         ${report.complexity}`,
    `  Routing Mode:       ${report.routingMode}`,
    '',
    '───────────────────────────────────────────────────────────────',
    '  SELECTED ENGINE',
    '───────────────────────────────────────────────────────────────',
    `  Engine:             ${report.selectedEngine}`,
    `  Type:               ${report.selectedEngineType}`,
    `  Confidence:         ${(report.decisionConfidence * 100).toFixed(1)}%`,
    `  Est. Similarity:    ${(report.estimatedSimilarity * 100).toFixed(1)}%`,
    `  Est. Runtime:       ${report.estimatedRuntime}ms`,
    '',
    '───────────────────────────────────────────────────────────────',
    '  ROUTING REASONS',
    '───────────────────────────────────────────────────────────────',
    ...report.routingReason.map(r => `  • ${r}`),
    '',
    '───────────────────────────────────────────────────────────────',
    '  FALLBACK',
    '───────────────────────────────────────────────────────────────',
    `  Fallback Engine:    ${report.fallbackEngine}`,
    '',
    '───────────────────────────────────────────────────────────────',
    '  ALTERNATIVE ENGINES',
    '───────────────────────────────────────────────────────────────',
    ...report.alternativeEngines.map(e => `  • ${e}`),
    '',
    '═══════════════════════════════════════════════════════════════',
    `  Processing Time:    ${report.processingTimeMs}ms`,
    `  Timestamp:          ${report.timestamp.toISOString()}`,
    '═══════════════════════════════════════════════════════════════',
  ]

  return lines.join('\n')
}

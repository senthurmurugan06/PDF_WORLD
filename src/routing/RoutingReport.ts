// ============================================================
// Routing Report
// Report generation and formatting
// ============================================================

import type {
  RoutingReport,
  
  DocumentContext,
  RoutingDecision,
} from './RoutingTypes'

export function generateRoutingReport(
  decision: RoutingDecision,
  processingTimeMs: number,
  documentContext?: DocumentContext
): RoutingReport {
  return {
    requestId: decision.requestId,
    documentType: decision.documentType,
    complexity: decision.complexity,
    fileSize: documentContext?.fileSize || 0,
    pageCount: documentContext?.pageCount || 0,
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

export function formatReportSummary(report: RoutingReport): string {
  return [
    `[Routing] ${report.documentType.toUpperCase()} (${report.complexity})`,
    `  → Engine: ${report.selectedEngine} (${report.selectedEngineType})`,
    `  → Confidence: ${(report.decisionConfidence * 100).toFixed(1)}%`,
    `  → Est. Similarity: ${(report.estimatedSimilarity * 100).toFixed(1)}%`,
    `  → Est. Runtime: ${report.estimatedRuntime}ms`,
    `  → Fallback: ${report.fallbackEngine}`,
    `  → Reasons: ${report.routingReason.join('; ')}`,
  ].join('\n')
}

export function formatDetailedReport(report: RoutingReport): string {
  const lines = [
    '╔═══════════════════════════════════════════════════════════════╗',
    '║              INTELLIGENT ROUTING DECISION REPORT            ║',
    '╚═══════════════════════════════════════════════════════════════╝',
    '',
    '┌─────────────────────────────────────────────────────────────┐',
    '│ DOCUMENT ANALYSIS                                          │',
    '├─────────────────────────────────────────────────────────────┤',
    `│ Type:           ${report.documentType.toUpperCase().padEnd(40)}│`,
    `│ Complexity:     ${report.complexity.padEnd(40)}│`,
    `│ File Size:      ${formatBytes(report.fileSize).padEnd(40)}│`,
    `│ Page Count:     ${String(report.pageCount).padEnd(40)}│`,
    '└─────────────────────────────────────────────────────────────┘',
    '',
    '┌─────────────────────────────────────────────────────────────┐',
    '│ ENGINE SELECTION                                           │',
    '├─────────────────────────────────────────────────────────────┤',
    `│ Selected:       ${report.selectedEngine.padEnd(40)}│`,
    `│ Type:           ${report.selectedEngineType.padEnd(40)}│`,
    `│ Confidence:     ${((report.decisionConfidence * 100).toFixed(1) + '%').padEnd(40)}│`,
    `│ Est. Similarity:${((report.estimatedSimilarity * 100).toFixed(1) + '%').padEnd(40)}│`,
    `│ Est. Runtime:   ${(report.estimatedRuntime + 'ms').padEnd(40)}│`,
    '└─────────────────────────────────────────────────────────────┘',
    '',
    '┌─────────────────────────────────────────────────────────────┐',
    '│ ROUTING REASONS                                           │',
    '├─────────────────────────────────────────────────────────────┤',
    ...report.routingReason.map(r => `│ • ${r.padEnd(53)}│`),
    '└─────────────────────────────────────────────────────────────┘',
    '',
    '┌─────────────────────────────────────────────────────────────┐',
    '│ FALLBACK STRATEGY                                         │',
    '├─────────────────────────────────────────────────────────────┤',
    `│ Fallback:       ${report.fallbackEngine.padEnd(40)}│`,
    '└─────────────────────────────────────────────────────────────┘',
    '',
    '┌─────────────────────────────────────────────────────────────┐',
    '│ ENGINE SCORES                                             │',
    '├─────────────────────────────────────────────────────────────┤',
    ...report.allScores.slice(0, 5).map(score => [
      `│ ${score.engineName.padEnd(20)} │`,
      `Score: ${(score.totalScore.toFixed(3)).padEnd(8)} │`,
      `Conf: ${((score.confidence * 100).toFixed(1) + '%').padEnd(9)}│`,
    ].join(' ')),
    '└─────────────────────────────────────────────────────────────┘',
    '',
    '┌─────────────────────────────────────────────────────────────┐',
    '│ METADATA                                                  │',
    '├─────────────────────────────────────────────────────────────┤',
    `│ Mode:           ${report.routingMode.padEnd(40)}│`,
    `│ Processing:     ${(report.processingTimeMs + 'ms').padEnd(40)}│`,
    `│ Timestamp:      ${report.timestamp.toISOString().padEnd(40)}│`,
    `│ Request ID:     ${report.requestId.substring(0, 37).padEnd(40)}│`,
    '└─────────────────────────────────────────────────────────────┘',
  ]

  return lines.join('\n')
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

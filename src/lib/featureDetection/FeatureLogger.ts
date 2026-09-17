// ============================================================
// Feature Logger
// Logging system for Feature Detection Engine
// ============================================================

import type { OfficeDocumentType, EngineRecommendation } from "./FeatureTypes"

type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR"

interface LogEntry {
  readonly timestamp: string
  readonly level: LogLevel
  readonly component: string
  readonly message: string
  readonly data?: Record<string, unknown>
}

export class FeatureLogger {
  private readonly logs: LogEntry[] = []
  private readonly maxLogs: number
  private readonly componentName: string

  constructor(componentName: string, maxLogs = 1000) {
    this.componentName = componentName
    this.maxLogs = maxLogs
  }

  private addLog(level: LogLevel, message: string, data?: Record<string, unknown>): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      component: this.componentName,
      message,
      data,
    }

    this.logs.push(entry)
    if (this.logs.length > this.maxLogs) {
      this.logs.shift()
    }
  }

  debug(message: string, data?: Record<string, unknown>): void {
    this.addLog("DEBUG", message, data)
  }

  info(message: string, data?: Record<string, unknown>): void {
    this.addLog("INFO", message, data)
  }

  warn(message: string, data?: Record<string, unknown>): void {
    this.addLog("WARN", message, data)
  }

  error(message: string, data?: Record<string, unknown>): void {
    this.addLog("ERROR", message, data)
  }

  /**
   * Log document analysis start
   */
  logAnalysisStart(documentType: OfficeDocumentType, fileName: string, fileSize: number): void {
    this.info("Analysis started", { documentType, fileName, fileSize })
  }

  /**
   * Log document analysis complete
   */
  logAnalysisComplete(documentType: OfficeDocumentType, duration: number, featureCount: number): void {
    this.info("Analysis complete", { documentType, duration, featureCount })
  }

  /**
   * Log feature detection
   */
  logFeatureDetected(feature: string, classification: string, count: number): void {
    this.debug("Feature detected", { feature, classification, count })
  }

  /**
   * Log complexity calculation
   */
  logComplexityCalculated(level: string, score: number): void {
    this.info("Complexity calculated", { level, score })
  }

  /**
   * Log engine recommendation
   */
  logEngineRecommended(engine: EngineRecommendation, confidence: number, reason: string): void {
    this.info("Engine recommended", { engine, confidence, reason })
  }

  /**
   * Log unsupported feature
   */
  logUnsupportedFeature(feature: string, severity: string, impact: string): void {
    this.warn("Unsupported feature detected", { feature, severity, impact })
  }

  /**
   * Log validation error
   */
  logValidationError(code: string, message: string, severity: string): void {
    this.error("Validation error", { code, message, severity })
  }

  /**
   * Log memory usage
   */
  logMemoryUsage(estimatedMB: number, actualMB?: number): void {
    this.debug("Memory usage", { estimatedMB, actualMB })
  }

  /**
   * Get all logs
   */
  getLogs(): readonly LogEntry[] {
    return this.logs
  }

  /**
   * Get logs by level
   */
  getLogsByLevel(level: LogLevel): readonly LogEntry[] {
    return this.logs.filter((l) => l.level === level)
  }

  /**
   * Get recent logs
   */
  getRecentLogs(count: number): readonly LogEntry[] {
    return this.logs.slice(-count)
  }

  /**
   * Clear logs
   */
  clearLogs(): void {
    this.logs.length = 0
  }

  /**
   * Generate audit trail
   */
  generateAuditTrail(): string {
    const lines = this.logs.map(
      (l) => `[${l.timestamp}] [${l.level}] [${l.component}] ${l.message}`
    )
    return lines.join("\n")
  }
}

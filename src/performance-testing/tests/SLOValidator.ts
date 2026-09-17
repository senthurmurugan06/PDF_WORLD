// ============================================================
// PDFWorld Performance Testing - SLO Validation Framework
// ============================================================


import { SLODefinition, SLOResult, PerformanceMetrics } from '../types';

export class SLOValidator {
  private sloDefinitions: Map<string, SLODefinition> = new Map();
  private results: Map<string, SLOResult[]> = new Map();

  constructor() {
    this.initializeDefaultSLOs();
  }

  private initializeDefaultSLOs(): void {
    const defaultSLOs: SLODefinition[] = [
      {
        id: 'slo-api-availability',
        name: 'API Availability',
        description: 'API endpoints should be available 99.9% of the time',
        type: 'availability',
        target: 0.999,
        window: 'rolling',
        windowDuration: 24 * 60 * 60 * 1000,
        sloQueries: [
          { metric: 'http_requests_total', aggregation: 'sum' },
          { metric: 'http_requests_failed', aggregation: 'sum' },
        ],
      },
      {
        id: 'slo-api-latency',
        name: 'API Latency',
        description: 'API response time should be under 500ms (p95)',
        type: 'latency',
        target: 500,
        window: 'rolling',
        windowDuration: 24 * 60 * 60 * 1000,
        sloQueries: [
          { metric: 'http_request_duration_ms', aggregation: 'percentile', percentile: 95 },
        ],
      },
      {
        id: 'slo-conversion-success',
        name: 'Conversion Success Rate',
        description: 'Document conversions should succeed 99% of the time',
        type: 'availability',
        target: 0.99,
        window: 'rolling',
        windowDuration: 24 * 60 * 60 * 1000,
        sloQueries: [
          { metric: 'conversion_total', aggregation: 'sum' },
          { metric: 'conversion_failed', aggregation: 'sum' },
        ],
      },
      {
        id: 'slo-conversion-latency',
        name: 'Conversion Latency',
        description: 'Document conversion should complete within 30 seconds',
        type: 'latency',
        target: 30000,
        window: 'rolling',
        windowDuration: 24 * 60 * 60 * 1000,
        sloQueries: [
          { metric: 'conversion_duration_ms', aggregation: 'percentile', percentile: 95 },
        ],
      },
      {
        id: 'slo-queue-delay',
        name: 'Queue Delay',
        description: 'Job queue delay should be under 5 seconds',
        type: 'latency',
        target: 5000,
        window: 'rolling',
        windowDuration: 24 * 60 * 60 * 1000,
        sloQueries: [
          { metric: 'queue_delay_ms', aggregation: 'percentile', percentile: 95 },
        ],
      },
      {
        id: 'slo-worker-recovery',
        name: 'Worker Recovery',
        description: 'Workers should recover within 30 seconds after failure',
        type: 'latency',
        target: 30000,
        window: 'rolling',
        windowDuration: 24 * 60 * 60 * 1000,
        sloQueries: [
          { metric: 'worker_recovery_time_ms', aggregation: 'max' },
        ],
      },
      {
        id: 'slo-error-rate',
        name: 'Error Rate',
        description: 'Error rate should be below 1%',
        type: 'error_rate',
        target: 0.01,
        window: 'rolling',
        windowDuration: 24 * 60 * 60 * 1000,
        sloQueries: [
          { metric: 'http_requests_failed', aggregation: 'sum' },
          { metric: 'http_requests_total', aggregation: 'sum' },
        ],
      },
    ];

    for (const slo of defaultSLOs) {
      this.sloDefinitions.set(slo.id, slo);
    }
  }

  async addSLO(slo: SLODefinition): Promise<void> {
    this.sloDefinitions.set(slo.id, slo);
  }

  async removeSLO(id: string): Promise<boolean> {
    return this.sloDefinitions.delete(id);
  }

  async getSLO(id: string): Promise<SLODefinition | undefined> {
    return this.sloDefinitions.get(id);
  }

  async getAllSLOs(): Promise<SLODefinition[]> {
    return Array.from(this.sloDefinitions.values());
  }

  async validateSLO(sloId: string, metrics: PerformanceMetrics): Promise<SLOResult> {
    const slo = this.sloDefinitions.get(sloId);
    if (!slo) throw new Error(`SLO not found: ${sloId}`);

    const actualValue = this.calculateActualValue(slo, metrics);
    const targetMet = this.checkTargetMet(slo, actualValue);
    const errorBudget = this.calculateErrorBudget(slo);
    const errorBudgetRemaining = this.calculateErrorBudgetRemaining(slo, actualValue);
    const burnRate = this.calculateBurnRate(slo, actualValue);

    const result: SLOResult = {
      slo,
      actualValue,
      targetMet,
      errorBudget,
      errorBudgetRemaining,
      burnRate,
      status: this.determineStatus(targetMet, burnRate),
    };

    const results = this.results.get(sloId) || [];
    results.push(result);
    this.results.set(sloId, results);

    return result;
  }

  async validateAllSLOs(metrics: PerformanceMetrics): Promise<SLOResult[]> {
    const results: SLOResult[] = [];

    for (const [sloId] of this.sloDefinitions) {
      const result = await this.validateSLO(sloId, metrics);
      results.push(result);
    }

    return results;
  }

  async getSLOResults(sloId: string): Promise<SLOResult[]> {
    return this.results.get(sloId) || [];
  }

  async getSLOStatus(): Promise<{
    total: number;
    healthy: number;
    warning: number;
    breached: number;
    overallStatus: 'healthy' | 'warning' | 'breached';
  }> {
    const allResults: SLOResult[] = [];

    for (const [_sloId, results] of this.results) {
      if (results.length > 0) {
        allResults.push(results[results.length - 1]);
      }
    }

    const healthy = allResults.filter(r => r.status === 'healthy').length;
    const warning = allResults.filter(r => r.status === 'warning').length;
    const breached = allResults.filter(r => r.status === 'breached').length;

    let overallStatus: 'healthy' | 'warning' | 'breached' = 'healthy';
    if (breached > 0) overallStatus = 'breached';
    else if (warning > 0) overallStatus = 'warning';

    return {
      total: allResults.length,
      healthy,
      warning,
      breached,
      overallStatus,
    };
  }

  async generateSLOReport(): Promise<{
    summary: {
      total: number;
      healthy: number;
      warning: number;
      breached: number;
    };
    details: SLOResult[];
    recommendations: string[];
  }> {
    const status = await this.getSLOStatus();
    const details: SLOResult[] = [];
    const recommendations: string[] = [];

    for (const [_sloId, results] of this.results) {
      if (results.length > 0) {
        details.push(results[results.length - 1]);
      }
    }

    for (const result of details) {
      if (result.status === 'breached') {
        recommendations.push(`CRITICAL: ${result.slo.name} is breached. Immediate action required.`);
      } else if (result.status === 'warning') {
        recommendations.push(`WARNING: ${result.slo.name} is approaching threshold. Monitor closely.`);
      }
    }

    return {
      summary: status,
      details,
      recommendations,
    };
  }

  private calculateActualValue(slo: SLODefinition, metrics: PerformanceMetrics): number {
    switch (slo.type) {
      case 'availability':
        return this.calculateAvailability(metrics);
      case 'latency':
        return metrics.metrics.responseTime.p95;
      case 'throughput':
        return metrics.metrics.throughput.requestsPerSecond;
      case 'error_rate':
        return metrics.metrics.errors.rate;
      case 'durability':
        return 1;
      default:
        return 0;
    }
  }

  private calculateAvailability(metrics: PerformanceMetrics): number {
    const total = metrics.metrics.requests.total;
    const successful = metrics.metrics.requests.successful;
    return total > 0 ? successful / total : 1;
  }

  private checkTargetMet(slo: SLODefinition, actualValue: number): boolean {
    switch (slo.type) {
      case 'availability':
      case 'throughput':
        return actualValue >= slo.target;
      case 'latency':
      case 'error_rate':
        return actualValue <= slo.target;
      default:
        return actualValue === slo.target;
    }
  }

  private calculateErrorBudget(slo: SLODefinition): number {
    switch (slo.type) {
      case 'availability':
        return 1 - slo.target;
      case 'error_rate':
        return slo.target;
      default:
        return 0;
    }
  }

  private calculateErrorBudgetRemaining(slo: SLODefinition, actualValue: number): number {
    const errorBudget = this.calculateErrorBudget(slo);

    switch (slo.type) {
      case 'availability':
        return Math.max(0, errorBudget - (1 - actualValue));
      case 'error_rate':
        return Math.max(0, errorBudget - actualValue);
      default:
        return errorBudget;
    }
  }

  private calculateBurnRate(slo: SLODefinition, actualValue: number): number {
    switch (slo.type) {
      case 'availability':
        const actualErrorRate = 1 - actualValue;
        const targetErrorRate = 1 - slo.target;
        return targetErrorRate > 0 ? actualErrorRate / targetErrorRate : 0;
      case 'error_rate':
        return slo.target > 0 ? actualValue / slo.target : 0;
      default:
        return 1;
    }
  }

  private determineStatus(targetMet: boolean, burnRate: number): 'healthy' | 'warning' | 'breached' {
    if (!targetMet) return 'breached';
    if (burnRate > 0.8) return 'warning';
    return 'healthy';
  }
}

export const createSLOValidator = (): SLOValidator => {
  return new SLOValidator();
};

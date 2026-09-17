import {
  IEngineSelector,
  IEngineAdapter,
  IConversionRequest,
  IEngineConfiguration,
  ConversionOperation,
} from './EngineTypes';

interface SelectionCriteria {
  documentType: string;
  complexity: number;
  qualityTarget: number;
  similarityTarget: number;
}

export class EngineSelector implements IEngineSelector {
  private engines: IEngineAdapter[] = [];
  private configurations = new Map<string, IEngineConfiguration>();

  setEngines(engines: IEngineAdapter[]): void {
    this.engines = engines;
  }

  setConfigurations(configs: Map<string, IEngineConfiguration>): void {
    this.configurations = configs;
  }

  selectEngine(request: IConversionRequest): IEngineAdapter | null {
    const ranked = this.rankEngines(request);
    return ranked.length > 0 ? ranked[0].engine : null;
  }

  selectEngineWithFallback(request: IConversionRequest): IEngineAdapter[] {
    const ranked = this.rankEngines(request);
    return ranked.map((item) => item.engine);
  }

  rankEngines(request: IConversionRequest): Array<{ engine: IEngineAdapter; score: number }> {
    const candidates = this.getCompatibleEngines(request);
    const scored = candidates.map((engine) => ({
      engine,
      score: this.calculateScore(engine, request),
    }));

    return scored.sort((a, b) => b.score - a.score);
  }

  private getCompatibleEngines(request: IConversionRequest): IEngineAdapter[] {
    return this.engines.filter((engine) => {
      if (!engine.isAvailable()) return false;
      if (!engine.supportsOperation(request.operation)) return false;
      const config = this.configurations.get(engine.id);
      if (config && !config.enabled) return false;
      return true;
    });
  }

  private calculateScore(engine: IEngineAdapter, request: IConversionRequest): number {
    let score = 0;
    const config = this.configurations.get(engine.id);

    score += this.calculatePriorityScore(config);
    score += this.calculateWeightScore(config);
    score += this.calculateHealthScore(engine);
    score += this.calculateMetricsScore(engine);
    score += this.calculateQualityScore(engine, request);
    score += this.calculateFallbackScore(config);

    return score;
  }

  private calculatePriorityScore(config?: IEngineConfiguration): number {
    if (!config) return 50;
    return 100 - (config.priority * 10);
  }

  private calculateWeightScore(config?: IEngineConfiguration): number {
    if (!config) return 50;
    return config.weight * 20;
  }

  private calculateHealthScore(engine: IEngineAdapter): number {
    const metrics = engine.getMetrics();
    return metrics.successRate * 100;
  }

  private calculateMetricsScore(engine: IEngineAdapter): number {
    const metrics = engine.getMetrics();
    let score = 0;

    if (metrics.conversionTime > 0) {
      score += Math.max(0, 100 - (metrics.conversionTime / 1000));
    }

    if (metrics.qualityScore > 0) {
      score += metrics.qualityScore * 50;
    }

    if (metrics.similarityScore > 0) {
      score += metrics.similarityScore * 50;
    }

    return score / 3;
  }

  private calculateQualityScore(engine: IEngineAdapter, request: IConversionRequest): number {
    const metrics = engine.getMetrics();
    let score = 50;

    if (request.qualityTarget && metrics.qualityScore >= request.qualityTarget) {
      score += 30;
    }

    if (request.similarityTarget && metrics.similarityScore >= request.similarityTarget) {
      score += 20;
    }

    return score;
  }

  private calculateFallbackScore(config?: IEngineConfiguration): number {
    if (!config) return 50;
    return 100 - (config.fallbackOrder * 10);
  }

  getSelectionCriteria(request: IConversionRequest): SelectionCriteria {
    return {
      documentType: request.inputFormat,
      complexity: this.estimateComplexity(request),
      qualityTarget: request.qualityTarget || 0.8,
      similarityTarget: request.similarityTarget || 0.9,
    };
  }

  private estimateComplexity(request: IConversionRequest): number {
    let complexity = 50;

    const complexOperations: ConversionOperation[] = [
      'pdf-to-word',
      'pdf-to-excel',
      'pdf-to-powerpoint',
      'ocr',
      'ai-tools',
    ];

    if (complexOperations.includes(request.operation)) {
      complexity += 30;
    }

    return Math.min(100, complexity);
  }
}

export const engineSelector = new EngineSelector();

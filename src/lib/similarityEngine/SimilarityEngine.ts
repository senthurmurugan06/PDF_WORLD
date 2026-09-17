/**
 * Similarity Engine
 *
 * Main orchestrator for the Enterprise Similarity Engine.
 * Compares original documents with converted outputs and produces detailed similarity metrics.
 */

import type {
  ComparisonConfiguration,
  ComparisonRequest,
  ComparisonResult,
  ComparatorResult,
  DocumentInfo,
  Difference,
  DifferenceMap,
  TrendData,
  ComparisonStatus,
} from './SimilarityTypes';
import { ComparisonPipeline } from './ComparisonPipeline';
import { SimilarityScorer } from './SimilarityScorer';
import { DifferenceDetector } from './DifferenceDetector';
import { DifferenceMapGenerator } from './DifferenceMapGenerator';
import { SimilarityReportGenerator } from './SimilarityReport';
import { TrendAnalyzer } from './TrendAnalyzer';
import { SimilarityEventPublisher } from './SimilarityEvents';
import { SimilarityLogger } from './SimilarityLogger';

// ── Default Configuration ───────────────────────────────────────

const DEFAULT_CONFIGURATION: ComparisonConfiguration = {
  enabledComparators: ['layout', 'text', 'font', 'table', 'image', 'chart', 'metadata', 'ocr'],
  thresholds: {
    overall: 70,
    layout: 70,
    text: 70,
    font: 70,
    table: 70,
    image: 70,
    chart: 70,
    metadata: 70,
    ocr: 70,
    accessibility: 70,
    security: 70,
  },
  weights: {
    layout: 0.2,
    text: 0.15,
    font: 0.15,
    table: 0.1,
    image: 0.1,
    chart: 0.05,
    metadata: 0.1,
    ocr: 0.05,
    accessibility: 0.05,
    security: 0.05,
  },
  maxComparisonTimeMs: 60000,
  retryThreshold: 60,
  recommendedEngineThreshold: 80,
};

// ── Similarity Engine ───────────────────────────────────────────

export class SimilarityEngine {
  private config: ComparisonConfiguration;
  private pipeline: ComparisonPipeline;
  private scorer: SimilarityScorer;
  private differenceDetector: DifferenceDetector;
  private differenceMapGenerator: DifferenceMapGenerator;
  private reportGenerator: SimilarityReportGenerator;
  private trendAnalyzer: TrendAnalyzer;
  private eventPublisher: SimilarityEventPublisher;
  private logger: SimilarityLogger;

  constructor(config?: Partial<ComparisonConfiguration>) {
    this.config = { ...DEFAULT_CONFIGURATION, ...config };
    this.pipeline = new ComparisonPipeline(this.config);
    this.scorer = new SimilarityScorer(this.config.weights);
    this.differenceDetector = new DifferenceDetector();
    this.differenceMapGenerator = new DifferenceMapGenerator();
    this.reportGenerator = new SimilarityReportGenerator();
    this.trendAnalyzer = new TrendAnalyzer();
    this.eventPublisher = new SimilarityEventPublisher();
    this.logger = new SimilarityLogger();
  }

  /**
   * Compare documents
   */
  async compare(request: ComparisonRequest): Promise<ComparisonResult> {
    const comparisonId = `cmp-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const startTime = Date.now();

    // Log comparison started
    this.logger.logComparisonStarted(comparisonId, request.originalFileId, request.convertedFileId);
    this.eventPublisher.publishStarted(comparisonId, request.originalFileId, request.convertedFileId);

    try {
      // Execute comparison pipeline
      const comparatorResults = await this.pipeline.execute(request.originalDocument, request.convertedDocument);

      // Calculate scores
      const overallSimilarity = this.scorer.calculateOverallSimilarity(comparatorResults);
      const similarityByType = this.scorer.calculateSimilarityByType(comparatorResults);

      // Detect differences
      const differences = await this.differenceDetector.detect(request.originalDocument, request.convertedDocument);

      // Log detected differences
      this.logger.logDetectedDifferences(comparisonId, differences);

      // Determine status
      const status = this.determineStatus(differences, overallSimilarity);
      const qualityGrade = this.scorer.getQualityGrade(overallSimilarity);

      // Generate recommendations
      const recommendations = this.generateRecommendations(differences, overallSimilarity);

      // Log recommendations
      this.logger.logRecommendations(comparisonId, recommendations);

      // Determine if should retry
      const shouldRetry = this.scorer.shouldRetry(overallSimilarity, this.config.retryThreshold);
      const recommendedEngine = shouldRetry
        ? this.scorer.getRecommendedEngine(overallSimilarity, this.config.recommendedEngineThreshold)
        : null;

      // Calculate comparison duration
      const comparisonDuration = Date.now() - startTime;

      // Build result
      const result: ComparisonResult = {
        comparisonId,
        originalFileId: request.originalFileId,
        convertedFileId: request.convertedFileId,
        status,
        overallSimilarity,
        qualityGrade,
        layoutSimilarity: similarityByType['layout'] ?? 0,
        textSimilarity: similarityByType['text'] ?? 0,
        fontSimilarity: similarityByType['font'] ?? 0,
        tableSimilarity: similarityByType['table'] ?? 0,
        imageSimilarity: similarityByType['image'] ?? 0,
        chartSimilarity: similarityByType['chart'] ?? 0,
        metadataSimilarity: similarityByType['metadata'] ?? 0,
        ocrSimilarity: similarityByType['ocr'] ?? 0,
        accessibilitySimilarity: 0,
        securitySimilarity: 0,
        differences,
        recommendations,
        recommendedRetry: shouldRetry,
        recommendedEngine,
        comparisonDuration,
        timestamp: new Date(),
        comparatorResults,
      };

      // Log and publish events
      this.logger.logComparisonCompleted(result);
      this.logger.logAuditTrail(result);
      this.eventPublisher.publishCompleted(result);
      this.eventPublisher.publishSimilarityCalculated(comparisonId, overallSimilarity, qualityGrade);

      // Check if below threshold
      if (overallSimilarity < this.config.thresholds.overall) {
        this.eventPublisher.publishSimilarityBelowThreshold(comparisonId, overallSimilarity, this.config.thresholds.overall);
      }

      // Publish engine recommendation if applicable
      if (recommendedEngine) {
        this.eventPublisher.publishEngineRecommendation(comparisonId, recommendedEngine, 'Similarity below threshold');
      }

      // Record in trend analyzer
      this.trendAnalyzer.recordComparison(result);

      return result;
    } catch (error) {
      const comparisonDuration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown comparison error';

      // Log error
      this.logger.logComparisonFailed(comparisonId, errorMessage);

      // Return error result
      const errorResult: ComparisonResult = {
        comparisonId,
        originalFileId: request.originalFileId,
        convertedFileId: request.convertedFileId,
        status: 'error',
        overallSimilarity: 0,
        qualityGrade: 'FAILED',
        layoutSimilarity: 0,
        textSimilarity: 0,
        fontSimilarity: 0,
        tableSimilarity: 0,
        imageSimilarity: 0,
        chartSimilarity: 0,
        metadataSimilarity: 0,
        ocrSimilarity: 0,
        accessibilitySimilarity: 0,
        securitySimilarity: 0,
        differences: [],
        recommendations: ['Re-run comparison after fixing the issue.'],
        recommendedRetry: false,
        recommendedEngine: null,
        comparisonDuration,
        timestamp: new Date(),
        comparatorResults: [],
      };

      return errorResult;
    }
  }

  /**
   * Compare layout only
   */
  async compareLayout(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const comparator = this.pipeline.getComparator('layout');
    if (!comparator) {
      throw new Error('Layout comparator not found');
    }
    return comparator.compare(original, converted);
  }

  /**
   * Compare text only
   */
  async compareText(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const comparator = this.pipeline.getComparator('text');
    if (!comparator) {
      throw new Error('Text comparator not found');
    }
    return comparator.compare(original, converted);
  }

  /**
   * Compare fonts only
   */
  async compareFonts(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const comparator = this.pipeline.getComparator('font');
    if (!comparator) {
      throw new Error('Font comparator not found');
    }
    return comparator.compare(original, converted);
  }

  /**
   * Compare tables only
   */
  async compareTables(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const comparator = this.pipeline.getComparator('table');
    if (!comparator) {
      throw new Error('Table comparator not found');
    }
    return comparator.compare(original, converted);
  }

  /**
   * Compare images only
   */
  async compareImages(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const comparator = this.pipeline.getComparator('image');
    if (!comparator) {
      throw new Error('Image comparator not found');
    }
    return comparator.compare(original, converted);
  }

  /**
   * Compare metadata only
   */
  async compareMetadata(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const comparator = this.pipeline.getComparator('metadata');
    if (!comparator) {
      throw new Error('Metadata comparator not found');
    }
    return comparator.compare(original, converted);
  }

  /**
   * Generate difference map
   */
  generateDifferenceMap(comparisonId: string, pageCount: number, differences: ReadonlyArray<Difference>): DifferenceMap {
    return this.differenceMapGenerator.generate(comparisonId, pageCount, differences);
  }

  /**
   * Generate similarity report
   */
  generateSimilarityReport(result: ComparisonResult, differenceMap?: DifferenceMap) {
    return this.reportGenerator.generateReport(result, differenceMap);
  }

  /**
   * Get comparison history
   */
  getComparisonHistory(limit?: number): readonly ComparisonResult[] {
    return this.trendAnalyzer.getComparisonHistory(limit);
  }

  /**
   * Get trend data
   */
  getTrendData(): TrendData {
    return this.trendAnalyzer.getTrendData();
  }

  /**
   * Determine status
   */
  private determineStatus(differences: ReadonlyArray<Difference>, similarity: number): ComparisonStatus {
    const hasCritical = differences.some(d => d.severity === 'critical');
    const hasError = differences.some(d => d.severity === 'error');

    if (hasCritical || hasError) {
      return 'failed';
    }

    if (similarity < this.config.thresholds.overall) {
      return 'warning';
    }

    return 'passed';
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(differences: ReadonlyArray<Difference>, similarity: number): readonly string[] {
    const recommendations: string[] = [];

    const hasMissingPages = differences.some(d => d.type === 'missing_page');
    if (hasMissingPages) {
      recommendations.push('Consider retrying with a different engine to preserve all pages.');
    }

    const hasMissingImages = differences.some(d => d.type === 'missing_image');
    if (hasMissingImages) {
      recommendations.push('Check image embedding settings in the conversion engine.');
    }

    const hasChangedFonts = differences.some(d => d.type === 'changed_font');
    if (hasChangedFonts) {
      recommendations.push('Ensure all fonts are properly embedded during conversion.');
    }

    const hasLayoutShifts = differences.some(d => d.type === 'layout_shift');
    if (hasLayoutShifts) {
      recommendations.push('Review layout preservation settings for better fidelity.');
    }

    if (similarity < 70) {
      recommendations.push('Overall similarity is low. Consider using a different conversion engine.');
    }

    return recommendations;
  }

  /**
   * Get configuration
   */
  getConfiguration(): ComparisonConfiguration {
    return { ...this.config };
  }

  /**
   * Get event publisher
   */
  getEventPublisher(): SimilarityEventPublisher {
    return this.eventPublisher;
  }

  /**
   * Get logger
   */
  getLogger(): SimilarityLogger {
    return this.logger;
  }

  /**
   * Get pipeline
   */
  getPipeline(): ComparisonPipeline {
    return this.pipeline;
  }
}

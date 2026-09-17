/**
 * Comparison Pipeline
 *
 * Orchestrates the comparison pipeline with chain of responsibility pattern.
 */

import type {
  DocumentInfo,
  ComparatorResult,
  ComparisonConfiguration,
} from './SimilarityTypes';
import { LayoutComparator } from './LayoutComparator';
import { TextComparator } from './TextComparator';
import { FontComparator } from './FontComparator';
import { TableComparator } from './TableComparator';
import { ImageComparator } from './ImageComparator';
import { ChartComparator } from './ChartComparator';
import { MetadataComparator } from './MetadataComparator';
import { OCRComparator } from './OCRComparator';

// ── Comparator Interface ────────────────────────────────────────

export interface Comparator {
  readonly type: string;
  compare(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult>;
}

// ── Comparison Pipeline ─────────────────────────────────────────

export class ComparisonPipeline {
  private comparators: Map<string, Comparator> = new Map();
  private config: ComparisonConfiguration;

  constructor(config: ComparisonConfiguration) {
    this.config = config;
    this.initializeComparators();
  }

  /**
   * Initialize comparators
   */
  private initializeComparators(): void {
    this.comparators.set('layout', new LayoutComparator());
    this.comparators.set('text', new TextComparator());
    this.comparators.set('font', new FontComparator());
    this.comparators.set('table', new TableComparator());
    this.comparators.set('image', new ImageComparator());
    this.comparators.set('chart', new ChartComparator());
    this.comparators.set('metadata', new MetadataComparator());
    this.comparators.set('ocr', new OCRComparator());
  }

  /**
   * Execute comparison pipeline
   */
  async execute(original: DocumentInfo, converted: DocumentInfo): Promise<ReadonlyArray<ComparatorResult>> {
    const results: ComparatorResult[] = [];

    // Execute comparators based on configuration
    for (const comparatorType of this.config.enabledComparators) {
      const comparator = this.comparators.get(comparatorType);
      if (!comparator) continue;

      try {
        const result = await comparator.compare(original, converted);
        results.push(result);
      } catch (error) {
        // Record error result
        results.push({
          comparatorType,
          similarity: 0,
          differences: [{
            differenceId: `error-${Date.now()}`,
            type: 'format_change',
            severity: 'critical',
            description: error instanceof Error ? error.message : 'Unknown comparator error',
            originalValue: null,
            convertedValue: null,
            page: null,
            position: null,
            confidence: 0,
          }],
          duration: 0,
          passed: false,
        });
      }
    }

    return results;
  }

  /**
   * Get comparator
   */
  getComparator(type: string): Comparator | undefined {
    return this.comparators.get(type);
  }

  /**
   * Get all comparators
   */
  getAllComparators(): readonly Comparator[] {
    return Array.from(this.comparators.values());
  }

  /**
   * Add custom comparator
   */
  addComparator(comparator: Comparator): void {
    this.comparators.set(comparator.type, comparator);
  }

  /**
   * Remove comparator
   */
  removeComparator(type: string): boolean {
    return this.comparators.delete(type);
  }
}

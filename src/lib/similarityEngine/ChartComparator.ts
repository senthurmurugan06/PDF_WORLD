/**
 * Chart Comparator
 *
 * Compares charts between original and converted documents.
 */

import type {
  DocumentInfo,
  ComparatorResult,
  Difference,
} from './SimilarityTypes';

// ── Chart Comparator ────────────────────────────────────────────

export class ChartComparator {
  readonly type = 'chart';

  /**
   * Compare charts
   */
  async compare(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const startTime = Date.now();
    const differences: Difference[] = [];

    // Compare chart count
    const countDiff = this.compareChartCount(original, converted);
    if (countDiff) differences.push(countDiff);

    // Compare chart properties
    const propertyDiffs = this.compareChartProperties(original, converted);
    differences.push(...propertyDiffs);

    // Calculate similarity
    const similarity = this.calculateSimilarity(differences);
    const duration = Date.now() - startTime;

    return {
      comparatorType: 'chart',
      similarity,
      differences,
      duration,
      passed: similarity >= 70,
    };
  }

  /**
   * Compare chart count
   */
  private compareChartCount(original: DocumentInfo, converted: DocumentInfo): Difference | null {
    if (original.charts.length !== converted.charts.length) {
      return {
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'missing_table',
        severity: 'error',
        description: `Chart count changed from ${original.charts.length} to ${converted.charts.length}`,
        originalValue: original.charts.length,
        convertedValue: converted.charts.length,
        page: null,
        position: null,
        confidence: 1.0,
      };
    }
    return null;
  }

  /**
   * Compare chart properties
   */
  private compareChartProperties(original: DocumentInfo, converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];

    for (let i = 0; i < Math.min(original.charts.length, converted.charts.length); i++) {
      const origChart = original.charts[i];
      const convChart = converted.charts[i];

      // Compare chart type
      if (origChart.type !== convChart.type) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'format_change',
          severity: 'warning',
          description: `Chart ${i + 1} type changed from ${origChart.type} to ${convChart.type}`,
          originalValue: origChart.type,
          convertedValue: convChart.type,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }

      // Compare series count
      if (origChart.series !== convChart.series) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'missing_table',
          severity: 'warning',
          description: `Chart ${i + 1} series count changed from ${origChart.series} to ${convChart.series}`,
          originalValue: origChart.series,
          convertedValue: convChart.series,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }

      // Compare labels
      if (JSON.stringify(origChart.labels) !== JSON.stringify(convChart.labels)) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'text_change',
          severity: 'info',
          description: `Chart ${i + 1} labels changed`,
          originalValue: origChart.labels,
          convertedValue: convChart.labels,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }

      // Compare colors
      if (JSON.stringify(origChart.colors) !== JSON.stringify(convChart.colors)) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'format_change',
          severity: 'info',
          description: `Chart ${i + 1} colors changed`,
          originalValue: origChart.colors,
          convertedValue: convChart.colors,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }
    }

    return differences;
  }

  /**
   * Calculate similarity
   */
  private calculateSimilarity(differences: ReadonlyArray<Difference>): number {
    if (differences.length === 0) return 100;
    let deductions = 0;
    for (const diff of differences) {
      switch (diff.severity) {
        case 'critical': deductions += 30; break;
        case 'error': deductions += 20; break;
        case 'warning': deductions += 10; break;
        case 'info': deductions += 2; break;
      }
    }
    return Math.max(0, 100 - deductions);
  }
}

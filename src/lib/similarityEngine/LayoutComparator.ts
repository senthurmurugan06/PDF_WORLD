/**
 * Layout Comparator
 *
 * Compares layout between original and converted documents.
 */

import type {
  DocumentInfo,
  ComparatorResult,
  Difference,
} from './SimilarityTypes';

// ── Layout Comparator ───────────────────────────────────────────

export class LayoutComparator {
  readonly type = 'layout';

  /**
   * Compare layout
   */
  async compare(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const startTime = Date.now();
    const differences: Difference[] = [];

    // Compare page count
    const pageCountDiff = this.comparePageCount(original, converted);
    if (pageCountDiff) differences.push(pageCountDiff);

    // Compare page size
    const pageSizeDiff = this.comparePageSize(original, converted);
    if (pageSizeDiff) differences.push(pageSizeDiff);

    // Compare orientation
    const orientationDiff = this.compareOrientation(original, converted);
    if (orientationDiff) differences.push(orientationDiff);

    // Compare margins
    const marginDiffs = this.compareMargins(original, converted);
    differences.push(...marginDiffs);

    // Compare columns
    const columnDiff = this.compareColumns(original, converted);
    if (columnDiff) differences.push(columnDiff);

    // Calculate similarity
    const similarity = this.calculateSimilarity(differences);
    const duration = Date.now() - startTime;

    return {
      comparatorType: 'layout',
      similarity,
      differences,
      duration,
      passed: similarity >= 70,
    };
  }

  /**
   * Compare page count
   */
  private comparePageCount(original: DocumentInfo, converted: DocumentInfo): Difference | null {
    if (original.pageCount !== converted.pageCount) {
      const isMissing = original.pageCount > converted.pageCount;
      return {
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: isMissing ? 'missing_page' : 'added_page',
        severity: isMissing ? 'error' : 'warning',
        description: `Page count changed from ${original.pageCount} to ${converted.pageCount}`,
        originalValue: original.pageCount,
        convertedValue: converted.pageCount,
        page: null,
        position: null,
        confidence: 1.0,
      };
    }
    return null;
  }

  /**
   * Compare page size
   */
  private comparePageSize(original: DocumentInfo, converted: DocumentInfo): Difference | null {
    const origSize = original.pageSize;
    const convSize = converted.pageSize;

    if (origSize.width !== convSize.width || origSize.height !== convSize.height) {
      return {
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'layout_shift',
        severity: 'warning',
        description: `Page size changed from ${origSize.width}x${origSize.height} to ${convSize.width}x${convSize.height}`,
        originalValue: origSize,
        convertedValue: convSize,
        page: null,
        position: null,
        confidence: 1.0,
      };
    }
    return null;
  }

  /**
   * Compare orientation
   */
  private compareOrientation(original: DocumentInfo, converted: DocumentInfo): Difference | null {
    if (original.orientation !== converted.orientation) {
      return {
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'layout_shift',
        severity: 'warning',
        description: `Orientation changed from ${original.orientation} to ${converted.orientation}`,
        originalValue: original.orientation,
        convertedValue: converted.orientation,
        page: null,
        position: null,
        confidence: 1.0,
      };
    }
    return null;
  }

  /**
   * Compare margins
   */
  private compareMargins(_original: DocumentInfo, _converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    // In real implementation, would compare margins from document analysis
    return differences;
  }

  /**
   * Compare columns
   */
  private compareColumns(_original: DocumentInfo, _converted: DocumentInfo): Difference | null {
    // In real implementation, would compare column layouts
    return null;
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

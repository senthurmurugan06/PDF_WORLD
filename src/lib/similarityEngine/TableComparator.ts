/**
 * Table Comparator
 *
 * Compares tables between original and converted documents.
 */

import type {
  DocumentInfo,
  ComparatorResult,
  Difference,
} from './SimilarityTypes';

// ── Table Comparator ────────────────────────────────────────────

export class TableComparator {
  readonly type = 'table';

  /**
   * Compare tables
   */
  async compare(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const startTime = Date.now();
    const differences: Difference[] = [];

    // Compare table count
    const countDiff = this.compareTableCount(original, converted);
    if (countDiff) differences.push(countDiff);

    // Compare table structures
    const structureDiffs = this.compareTableStructures(original, converted);
    differences.push(...structureDiffs);

    // Compare table content
    const contentDiffs = this.compareTableContent(original, converted);
    differences.push(...contentDiffs);

    // Calculate similarity
    const similarity = this.calculateSimilarity(differences);
    const duration = Date.now() - startTime;

    return {
      comparatorType: 'table',
      similarity,
      differences,
      duration,
      passed: similarity >= 70,
    };
  }

  /**
   * Compare table count
   */
  private compareTableCount(original: DocumentInfo, converted: DocumentInfo): Difference | null {
    if (original.tables.length !== converted.tables.length) {
      return {
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'missing_table',
        severity: 'error',
        description: `Table count changed from ${original.tables.length} to ${converted.tables.length}`,
        originalValue: original.tables.length,
        convertedValue: converted.tables.length,
        page: null,
        position: null,
        confidence: 1.0,
      };
    }
    return null;
  }

  /**
   * Compare table structures
   */
  private compareTableStructures(original: DocumentInfo, converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];

    for (let i = 0; i < Math.min(original.tables.length, converted.tables.length); i++) {
      const origTable = original.tables[i];
      const convTable = converted.tables[i];

      // Compare rows
      if (origTable.rows !== convTable.rows) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'missing_table',
          severity: 'warning',
          description: `Table ${i + 1} row count changed from ${origTable.rows} to ${convTable.rows}`,
          originalValue: origTable.rows,
          convertedValue: convTable.rows,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }

      // Compare columns
      if (origTable.columns !== convTable.columns) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'missing_table',
          severity: 'warning',
          description: `Table ${i + 1} column count changed from ${origTable.columns} to ${convTable.columns}`,
          originalValue: origTable.columns,
          convertedValue: convTable.columns,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }

      // Compare merged cells
      if (origTable.hasMergedCells !== convTable.hasMergedCells) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'format_change',
          severity: 'warning',
          description: `Table ${i + 1} merged cells changed from ${origTable.hasMergedCells} to ${convTable.hasMergedCells}`,
          originalValue: origTable.hasMergedCells,
          convertedValue: convTable.hasMergedCells,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }
    }

    return differences;
  }

  /**
   * Compare table content
   */
  private compareTableContent(_original: DocumentInfo, _converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    // In real implementation, would compare cell content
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

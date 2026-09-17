/**
 * Font Comparator
 *
 * Compares fonts between original and converted documents.
 */

import type {
  DocumentInfo,
  ComparatorResult,
  Difference,
} from './SimilarityTypes';

// ── Font Comparator ─────────────────────────────────────────────

export class FontComparator {
  readonly type = 'font';

  /**
   * Compare fonts
   */
  async compare(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const startTime = Date.now();
    const differences: Difference[] = [];

    // Compare font families
    const familyDiffs = this.compareFontFamilies(original, converted);
    differences.push(...familyDiffs);

    // Compare font sizes
    const sizeDiffs = this.compareFontSizes(original, converted);
    differences.push(...sizeDiffs);

    // Compare font weights
    const weightDiffs = this.compareFontWeights(original, converted);
    differences.push(...weightDiffs);

    // Compare font styles
    const styleDiffs = this.compareFontStyles(original, converted);
    differences.push(...styleDiffs);

    // Compare font colors
    const colorDiffs = this.compareFontColors(original, converted);
    differences.push(...colorDiffs);

    // Compare embedding
    const embeddingDiffs = this.compareEmbedding(original, converted);
    differences.push(...embeddingDiffs);

    // Calculate similarity
    const similarity = this.calculateSimilarity(differences);
    const duration = Date.now() - startTime;

    return {
      comparatorType: 'font',
      similarity,
      differences,
      duration,
      passed: similarity >= 70,
    };
  }

  /**
   * Compare font families
   */
  private compareFontFamilies(original: DocumentInfo, converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    const origFonts = new Map(original.fonts.map(f => [f.family, f]));
    const convFonts = new Map(converted.fonts.map(f => [f.family, f]));

    // Check for missing fonts
    for (const [family] of origFonts) {
      if (!convFonts.has(family)) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'changed_font',
          severity: 'warning',
          description: `Font family '${family}' not found in converted document`,
          originalValue: family,
          convertedValue: null,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }
    }

    // Check for added fonts
    for (const [family] of convFonts) {
      if (!origFonts.has(family)) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'changed_font',
          severity: 'info',
          description: `New font family '${family}' found in converted document`,
          originalValue: null,
          convertedValue: family,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }
    }

    return differences;
  }

  /**
   * Compare font sizes
   */
  private compareFontSizes(_original: DocumentInfo, _converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    // In real implementation, would compare font sizes
    return differences;
  }

  /**
   * Compare font weights
   */
  private compareFontWeights(_original: DocumentInfo, _converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    // In real implementation, would compare font weights
    return differences;
  }

  /**
   * Compare font styles
   */
  private compareFontStyles(_original: DocumentInfo, _converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    // In real implementation, would compare font styles
    return differences;
  }

  /**
   * Compare font colors
   */
  private compareFontColors(_original: DocumentInfo, _converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    // In real implementation, would compare font colors
    return differences;
  }

  /**
   * Compare embedding
   */
  private compareEmbedding(_original: DocumentInfo, _converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    // In real implementation, would compare font embedding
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

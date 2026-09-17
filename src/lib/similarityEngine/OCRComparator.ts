/**
 * OCR Comparator
 *
 * Compares OCR content between original and converted documents.
 */

import type {
  DocumentInfo,
  ComparatorResult,
  Difference,
} from './SimilarityTypes';

// ── OCR Comparator ──────────────────────────────────────────────

export class OCRComparator {
  readonly type = 'ocr';

  /**
   * Compare OCR
   */
  async compare(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const startTime = Date.now();
    const differences: Difference[] = [];

    // Compare OCR layer presence
    const layerDiff = this.compareOcrLayer(original, converted);
    if (layerDiff) differences.push(layerDiff);

    // Compare OCR content
    const contentDiff = this.compareOcrContent(original, converted);
    if (contentDiff) differences.push(contentDiff);

    // Compare OCR accuracy
    const accuracyDiff = this.compareOcrAccuracy(original, converted);
    if (accuracyDiff) differences.push(accuracyDiff);

    // Calculate similarity
    const similarity = this.calculateSimilarity(differences);
    const duration = Date.now() - startTime;

    return {
      comparatorType: 'ocr',
      similarity,
      differences,
      duration,
      passed: similarity >= 70,
    };
  }

  /**
   * Compare OCR layer
   */
  private compareOcrLayer(original: DocumentInfo, converted: DocumentInfo): Difference | null {
    if (original.hasOcrLayer !== converted.hasOcrLayer) {
      return {
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'ocr_difference',
        severity: 'warning',
        description: `OCR layer presence changed from ${original.hasOcrLayer} to ${converted.hasOcrLayer}`,
        originalValue: original.hasOcrLayer,
        convertedValue: converted.hasOcrLayer,
        page: null,
        position: null,
        confidence: 1.0,
      };
    }
    return null;
  }

  /**
   * Compare OCR content
   */
  private compareOcrContent(_original: DocumentInfo, _converted: DocumentInfo): Difference | null {
    // In real implementation, would compare OCR content
    return null;
  }

  /**
   * Compare OCR accuracy
   */
  private compareOcrAccuracy(_original: DocumentInfo, _converted: DocumentInfo): Difference | null {
    // In real implementation, would compare OCR accuracy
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

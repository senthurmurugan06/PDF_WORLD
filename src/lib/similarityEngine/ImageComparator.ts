/**
 * Image Comparator
 *
 * Compares images between original and converted documents.
 */

import type {
  DocumentInfo,
  ComparatorResult,
  Difference,
} from './SimilarityTypes';

// ── Image Comparator ────────────────────────────────────────────

export class ImageComparator {
  readonly type = 'image';

  /**
   * Compare images
   */
  async compare(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const startTime = Date.now();
    const differences: Difference[] = [];

    // Compare image count
    const countDiff = this.compareImageCount(original, converted);
    if (countDiff) differences.push(countDiff);

    // Compare image properties
    const propertyDiffs = this.compareImageProperties(original, converted);
    differences.push(...propertyDiffs);

    // Calculate similarity
    const similarity = this.calculateSimilarity(differences);
    const duration = Date.now() - startTime;

    return {
      comparatorType: 'image',
      similarity,
      differences,
      duration,
      passed: similarity >= 70,
    };
  }

  /**
   * Compare image count
   */
  private compareImageCount(original: DocumentInfo, converted: DocumentInfo): Difference | null {
    if (original.images.length !== converted.images.length) {
      return {
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'missing_image',
        severity: 'error',
        description: `Image count changed from ${original.images.length} to ${converted.images.length}`,
        originalValue: original.images.length,
        convertedValue: converted.images.length,
        page: null,
        position: null,
        confidence: 1.0,
      };
    }
    return null;
  }

  /**
   * Compare image properties
   */
  private compareImageProperties(original: DocumentInfo, converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];

    for (let i = 0; i < Math.min(original.images.length, converted.images.length); i++) {
      const origImage = original.images[i];
      const convImage = converted.images[i];

      // Compare resolution
      if (origImage.resolution !== convImage.resolution) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'format_change',
          severity: 'warning',
          description: `Image ${i + 1} resolution changed from ${origImage.resolution} to ${convImage.resolution}`,
          originalValue: origImage.resolution,
          convertedValue: convImage.resolution,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }

      // Compare dimensions
      if (origImage.width !== convImage.width || origImage.height !== convImage.height) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'format_change',
          severity: 'warning',
          description: `Image ${i + 1} dimensions changed from ${origImage.width}x${origImage.height} to ${convImage.width}x${convImage.height}`,
          originalValue: { width: origImage.width, height: origImage.height },
          convertedValue: { width: convImage.width, height: convImage.height },
          page: null,
          position: null,
          confidence: 1.0,
        });
      }

      // Compare format
      if (origImage.format !== convImage.format) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'format_change',
          severity: 'info',
          description: `Image ${i + 1} format changed from ${origImage.format} to ${convImage.format}`,
          originalValue: origImage.format,
          convertedValue: convImage.format,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }

      // Compare rotation
      if (origImage.rotation !== convImage.rotation) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'format_change',
          severity: 'warning',
          description: `Image ${i + 1} rotation changed from ${origImage.rotation} to ${convImage.rotation}`,
          originalValue: origImage.rotation,
          convertedValue: convImage.rotation,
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

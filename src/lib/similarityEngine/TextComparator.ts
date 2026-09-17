/**
 * Text Comparator
 *
 * Compares text content between original and converted documents.
 */

import type {
  DocumentInfo,
  ComparatorResult,
  Difference,
} from './SimilarityTypes';

// ── Text Comparator ─────────────────────────────────────────────

export class TextComparator {
  readonly type = 'text';

  /**
   * Compare text
   */
  async compare(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const startTime = Date.now();
    const differences: Difference[] = [];

    // Compare character similarity
    const charDiff = this.compareCharacterSimilarity(original, converted);
    if (charDiff) differences.push(charDiff);

    // Compare word similarity
    const wordDiff = this.compareWordSimilarity(original, converted);
    if (wordDiff) differences.push(wordDiff);

    // Compare sentence similarity
    const sentenceDiff = this.compareSentenceSimilarity(original, converted);
    if (sentenceDiff) differences.push(sentenceDiff);

    // Compare paragraph similarity
    const paragraphDiff = this.compareParagraphSimilarity(original, converted);
    if (paragraphDiff) differences.push(paragraphDiff);

    // Compare reading order
    const readingOrderDiff = this.compareReadingOrder(original, converted);
    if (readingOrderDiff) differences.push(readingOrderDiff);

    // Compare Unicode integrity
    const unicodeDiff = this.compareUnicodeIntegrity(original, converted);
    if (unicodeDiff) differences.push(unicodeDiff);

    // Calculate similarity
    const similarity = this.calculateSimilarity(differences);
    const duration = Date.now() - startTime;

    return {
      comparatorType: 'text',
      similarity,
      differences,
      duration,
      passed: similarity >= 70,
    };
  }

  /**
   * Compare character similarity
   */
  private compareCharacterSimilarity(_original: DocumentInfo, _converted: DocumentInfo): Difference | null {
    // In real implementation, would compare character-level similarity
    return null;
  }

  /**
   * Compare word similarity
   */
  private compareWordSimilarity(_original: DocumentInfo, _converted: DocumentInfo): Difference | null {
    // In real implementation, would compare word-level similarity
    return null;
  }

  /**
   * Compare sentence similarity
   */
  private compareSentenceSimilarity(_original: DocumentInfo, _converted: DocumentInfo): Difference | null {
    // In real implementation, would compare sentence-level similarity
    return null;
  }

  /**
   * Compare paragraph similarity
   */
  private compareParagraphSimilarity(_original: DocumentInfo, _converted: DocumentInfo): Difference | null {
    // In real implementation, would compare paragraph-level similarity
    return null;
  }

  /**
   * Compare reading order
   */
  private compareReadingOrder(_original: DocumentInfo, _converted: DocumentInfo): Difference | null {
    // In real implementation, would compare reading order
    return null;
  }

  /**
   * Compare Unicode integrity
   */
  private compareUnicodeIntegrity(_original: DocumentInfo, _converted: DocumentInfo): Difference | null {
    // In real implementation, would compare Unicode integrity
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

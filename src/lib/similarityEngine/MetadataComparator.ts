/**
 * Metadata Comparator
 *
 * Compares metadata between original and converted documents.
 */

import type {
  DocumentInfo,
  ComparatorResult,
  Difference,
  DocumentMetadata,
} from './SimilarityTypes';

// ── Metadata Comparator ─────────────────────────────────────────

export class MetadataComparator {
  readonly type = 'metadata';

  /**
   * Compare metadata
   */
  async compare(original: DocumentInfo, converted: DocumentInfo): Promise<ComparatorResult> {
    const startTime = Date.now();
    const differences: Difference[] = [];

    // Compare basic metadata
    const basicDiffs = this.compareBasicMetadata(original.metadata, converted.metadata);
    differences.push(...basicDiffs);

    // Compare custom properties
    const customDiffs = this.compareCustomProperties(original.metadata, converted.metadata);
    differences.push(...customDiffs);

    // Calculate similarity
    const similarity = this.calculateSimilarity(differences);
    const duration = Date.now() - startTime;

    return {
      comparatorType: 'metadata',
      similarity,
      differences,
      duration,
      passed: similarity >= 70,
    };
  }

  /**
   * Compare basic metadata
   */
  private compareBasicMetadata(original: DocumentMetadata, converted: DocumentMetadata): Difference[] {
    const differences: Difference[] = [];

    // Compare title
    if (original.title !== converted.title) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'metadata_change',
        severity: 'info',
        description: `Title changed from '${original.title}' to '${converted.title}'`,
        originalValue: original.title,
        convertedValue: converted.title,
        page: null,
        position: null,
        confidence: 1.0,
      });
    }

    // Compare author
    if (original.author !== converted.author) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'metadata_change',
        severity: 'info',
        description: `Author changed from '${original.author}' to '${converted.author}'`,
        originalValue: original.author,
        convertedValue: converted.author,
        page: null,
        position: null,
        confidence: 1.0,
      });
    }

    // Compare subject
    if (original.subject !== converted.subject) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'metadata_change',
        severity: 'info',
        description: `Subject changed from '${original.subject}' to '${converted.subject}'`,
        originalValue: original.subject,
        convertedValue: converted.subject,
        page: null,
        position: null,
        confidence: 1.0,
      });
    }

    // Compare keywords
    if (JSON.stringify(original.keywords) !== JSON.stringify(converted.keywords)) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'metadata_change',
        severity: 'info',
        description: 'Keywords changed',
        originalValue: original.keywords,
        convertedValue: converted.keywords,
        page: null,
        position: null,
        confidence: 1.0,
      });
    }

    // Compare language
    if (original.language !== converted.language) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'metadata_change',
        severity: 'warning',
        description: `Language changed from '${original.language}' to '${converted.language}'`,
        originalValue: original.language,
        convertedValue: converted.language,
        page: null,
        position: null,
        confidence: 1.0,
      });
    }

    // Compare creator
    if (original.creator !== converted.creator) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'metadata_change',
        severity: 'info',
        description: `Creator changed from '${original.creator}' to '${converted.creator}'`,
        originalValue: original.creator,
        convertedValue: converted.creator,
        page: null,
        position: null,
        confidence: 1.0,
      });
    }

    // Compare producer
    if (original.producer !== converted.producer) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'metadata_change',
        severity: 'info',
        description: `Producer changed from '${original.producer}' to '${converted.producer}'`,
        originalValue: original.producer,
        convertedValue: converted.producer,
        page: null,
        position: null,
        confidence: 1.0,
      });
    }

    return differences;
  }

  /**
   * Compare custom properties
   */
  private compareCustomProperties(original: DocumentMetadata, converted: DocumentMetadata): Difference[] {
    const differences: Difference[] = [];
    const origKeys = Object.keys(original.customProperties);
    const convKeys = Object.keys(converted.customProperties);

    // Check for missing properties
    for (const key of origKeys) {
      if (!convKeys.includes(key)) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'metadata_change',
          severity: 'info',
          description: `Custom property '${key}' not found in converted document`,
          originalValue: original.customProperties[key],
          convertedValue: null,
          page: null,
          position: null,
          confidence: 1.0,
        });
      }
    }

    // Check for added properties
    for (const key of convKeys) {
      if (!origKeys.includes(key)) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'metadata_change',
          severity: 'info',
          description: `New custom property '${key}' found in converted document`,
          originalValue: null,
          convertedValue: converted.customProperties[key],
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

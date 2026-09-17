/**
 * Difference Detector
 *
 * Detects differences between original and converted documents.
 */

import type {
  DocumentInfo,
  Difference,
} from './SimilarityTypes';

// ── Difference Detector ─────────────────────────────────────────

export class DifferenceDetector {
  /**
   * Detect differences
   */
  async detect(original: DocumentInfo, converted: DocumentInfo): Promise<ReadonlyArray<Difference>> {
    const differences: Difference[] = [];

    // Detect missing pages
    const pageDiffs = this.detectMissingPages(original, converted);
    differences.push(...pageDiffs);

    // Detect added pages
    const addedPageDiffs = this.detectAddedPages(original, converted);
    differences.push(...addedPageDiffs);

    // Detect missing images
    const imageDiffs = this.detectMissingImages(original, converted);
    differences.push(...imageDiffs);

    // Detect missing tables
    const tableDiffs = this.detectMissingTables(original, converted);
    differences.push(...tableDiffs);

    // Detect broken hyperlinks
    const linkDiffs = this.detectBrokenHyperlinks(original, converted);
    differences.push(...linkDiffs);

    // Detect security changes
    const securityDiffs = this.detectSecurityChanges(original, converted);
    differences.push(...securityDiffs);

    return differences;
  }

  /**
   * Detect missing pages
   */
  private detectMissingPages(original: DocumentInfo, converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    if (original.pageCount > converted.pageCount) {
      for (let i = converted.pageCount; i < original.pageCount; i++) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'missing_page',
          severity: 'error',
          description: `Page ${i + 1} is missing in converted document`,
          originalValue: i + 1,
          convertedValue: null,
          page: i + 1,
          position: null,
          confidence: 1.0,
        });
      }
    }
    return differences;
  }

  /**
   * Detect added pages
   */
  private detectAddedPages(original: DocumentInfo, converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    if (converted.pageCount > original.pageCount) {
      for (let i = original.pageCount; i < converted.pageCount; i++) {
        differences.push({
          differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: 'added_page',
          severity: 'warning',
          description: `Page ${i + 1} was added in converted document`,
          originalValue: null,
          convertedValue: i + 1,
          page: i + 1,
          position: null,
          confidence: 1.0,
        });
      }
    }
    return differences;
  }

  /**
   * Detect missing images
   */
  private detectMissingImages(original: DocumentInfo, converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    if (original.images.length > converted.images.length) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'missing_image',
        severity: 'error',
        description: `${original.images.length - converted.images.length} image(s) missing in converted document`,
        originalValue: original.images.length,
        convertedValue: converted.images.length,
        page: null,
        position: null,
        confidence: 1.0,
      });
    }
    return differences;
  }

  /**
   * Detect missing tables
   */
  private detectMissingTables(original: DocumentInfo, converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    if (original.tables.length > converted.tables.length) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'missing_table',
        severity: 'error',
        description: `${original.tables.length - converted.tables.length} table(s) missing in converted document`,
        originalValue: original.tables.length,
        convertedValue: converted.tables.length,
        page: null,
        position: null,
        confidence: 1.0,
      });
    }
    return differences;
  }

  /**
   * Detect broken hyperlinks
   */
  private detectBrokenHyperlinks(_original: DocumentInfo, converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    const brokenLinks = converted.hyperlinks.filter(link => !link.isValid);
    for (const link of brokenLinks) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'broken_hyperlink',
        severity: 'warning',
        description: `Hyperlink '${link.url}' is broken in converted document`,
        originalValue: link.url,
        convertedValue: null,
        page: null,
        position: { x: link.position.x, y: link.position.y, width: 0, height: 0 },
        confidence: 1.0,
      });
    }
    return differences;
  }

  /**
   * Detect security changes
   */
  private detectSecurityChanges(original: DocumentInfo, converted: DocumentInfo): Difference[] {
    const differences: Difference[] = [];
    if (original.security.isEncrypted !== converted.security.isEncrypted) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'security_change',
        severity: 'critical',
        description: `Encryption status changed from ${original.security.isEncrypted} to ${converted.security.isEncrypted}`,
        originalValue: original.security.isEncrypted,
        convertedValue: converted.security.isEncrypted,
        page: null,
        position: null,
        confidence: 1.0,
      });
    }
    if (original.security.hasDigitalSignature !== converted.security.hasDigitalSignature) {
      differences.push({
        differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: 'security_change',
        severity: 'critical',
        description: `Digital signature status changed from ${original.security.hasDigitalSignature} to ${converted.security.hasDigitalSignature}`,
        originalValue: original.security.hasDigitalSignature,
        convertedValue: converted.security.hasDigitalSignature,
        page: null,
        position: null,
        confidence: 1.0,
      });
    }
    return differences;
  }
}

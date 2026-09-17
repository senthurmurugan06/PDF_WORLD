/**
 * Similarity Report
 *
 * Generates detailed similarity reports.
 */

import type {
  ComparisonResult,
  DifferenceMap,
  QualityGrade,
  ComparisonStatus,
} from './SimilarityTypes';

// ── Similarity Report Generator ─────────────────────────────────

export class SimilarityReportGenerator {
  /**
   * Generate report
   */
  generateReport(result: ComparisonResult, differenceMap?: DifferenceMap): SimilarityReport {
    const reportId = `report-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    return {
      reportId,
      comparisonId: result.comparisonId,
      originalFileId: result.originalFileId,
      convertedFileId: result.convertedFileId,
      generatedAt: new Date(),
      summary: this.generateSummary(result),
      findings: this.generateFindings(result),
      performance: this.generatePerformance(result),
      differenceMap: differenceMap ?? null,
      recommendations: result.recommendations,
    };
  }

  /**
   * Generate summary
   */
  private generateSummary(result: ComparisonResult): SimilaritySummary {
    const totalDifferences = result.differences.length;
    const criticalDifferences = result.differences.filter(d => d.severity === 'critical').length;
    const errorDifferences = result.differences.filter(d => d.severity === 'error').length;
    const warningDifferences = result.differences.filter(d => d.severity === 'warning').length;

    return {
      totalDifferences,
      criticalDifferences,
      errorDifferences,
      warningDifferences,
      overallSimilarity: result.overallSimilarity,
      qualityGrade: result.qualityGrade,
      status: result.status,
    };
  }

  /**
   * Generate findings
   */
  private generateFindings(result: ComparisonResult): readonly SimilarityFinding[] {
    const findings: SimilarityFinding[] = [];

    for (const diff of result.differences) {
      findings.push({
        findingId: `finding-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: diff.type,
        severity: diff.severity,
        title: this.getDifferenceTitle(diff.type),
        description: diff.description,
        page: diff.page,
        position: diff.position,
        confidence: diff.confidence,
      });
    }

    return findings;
  }

  /**
   * Generate performance
   */
  private generatePerformance(result: ComparisonResult): SimilarityPerformance {
    const comparatorDurations: Record<string, number> = {};
    for (const cr of result.comparatorResults) {
      comparatorDurations[cr.comparatorType] = cr.duration;
    }

    return {
      totalDuration: result.comparisonDuration,
      comparatorDurations,
      memoryUsed: 0, // Would be measured in real implementation
    };
  }

  /**
   * Get difference title
   */
  private getDifferenceTitle(type: string): string {
    const titles: Record<string, string> = {
      missing_page: 'Missing Page',
      added_page: 'Added Page',
      missing_image: 'Missing Image',
      missing_table: 'Missing Table',
      missing_text: 'Missing Text',
      changed_font: 'Changed Font',
      changed_margin: 'Changed Margin',
      broken_hyperlink: 'Broken Hyperlink',
      metadata_change: 'Metadata Change',
      ocr_difference: 'OCR Difference',
      security_change: 'Security Change',
      layout_shift: 'Layout Shift',
      text_change: 'Text Change',
      format_change: 'Format Change',
    };
    return titles[type] ?? 'Unknown Difference';
  }

  /**
   * Format report as text
   */
  formatReportAsText(report: SimilarityReport): string {
    const lines = [
      '═══════════════════════════════════════════════════════════',
      '                   SIMILARITY REPORT                       ',
      '═══════════════════════════════════════════════════════════',
      '',
      `Report ID: ${report.reportId}`,
      `Comparison ID: ${report.comparisonId}`,
      `Original File: ${report.originalFileId}`,
      `Converted File: ${report.convertedFileId}`,
      `Generated: ${report.generatedAt.toISOString()}`,
      '',
      '───────────────────────────────────────────────────────────',
      '                         SUMMARY                           ',
      '───────────────────────────────────────────────────────────',
      `Status: ${report.summary.status.toUpperCase()}`,
      `Quality Grade: ${report.summary.qualityGrade}`,
      `Overall Similarity: ${report.summary.overallSimilarity.toFixed(1)}%`,
      '',
      `Total Differences: ${report.summary.totalDifferences}`,
      `Critical: ${report.summary.criticalDifferences}`,
      `Errors: ${report.summary.errorDifferences}`,
      `Warnings: ${report.summary.warningDifferences}`,
      '',
      '───────────────────────────────────────────────────────────',
      '                        FINDINGS                           ',
      '───────────────────────────────────────────────────────────',
    ];

    for (const finding of report.findings) {
      lines.push(`[${finding.severity.toUpperCase()}] ${finding.title}`);
      lines.push(`  ${finding.description}`);
      if (finding.page) {
        lines.push(`  Page: ${finding.page}`);
      }
      lines.push('');
    }

    if (report.recommendations.length > 0) {
      lines.push('───────────────────────────────────────────────────────────');
      lines.push('                    RECOMMENDATIONS                        ');
      lines.push('───────────────────────────────────────────────────────────');
      for (const rec of report.recommendations) {
        lines.push(`• ${rec}`);
      }
      lines.push('');
    }

    lines.push('═══════════════════════════════════════════════════════════');

    return lines.join('\n');
  }
}

// ── Report Types ────────────────────────────────────────────────

export interface SimilarityReport {
  readonly reportId: string;
  readonly comparisonId: string;
  readonly originalFileId: string;
  readonly convertedFileId: string;
  readonly generatedAt: Date;
  readonly summary: SimilaritySummary;
  readonly findings: ReadonlyArray<SimilarityFinding>;
  readonly performance: SimilarityPerformance;
  readonly differenceMap: DifferenceMap | null;
  readonly recommendations: ReadonlyArray<string>;
}

export interface SimilaritySummary {
  readonly totalDifferences: number;
  readonly criticalDifferences: number;
  readonly errorDifferences: number;
  readonly warningDifferences: number;
  readonly overallSimilarity: number;
  readonly qualityGrade: QualityGrade;
  readonly status: ComparisonStatus;
}

export interface SimilarityFinding {
  readonly findingId: string;
  readonly type: string;
  readonly severity: string;
  readonly title: string;
  readonly description: string;
  readonly page: number | null;
  readonly position: { readonly x: number; readonly y: number; readonly width: number; readonly height: number } | null;
  readonly confidence: number;
}

export interface SimilarityPerformance {
  readonly totalDuration: number;
  readonly comparatorDurations: Record<string, number>;
  readonly memoryUsed: number;
}

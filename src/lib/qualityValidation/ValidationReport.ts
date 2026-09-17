/**
 * Validation Report
 *
 * Generates detailed validation reports.
 */

import type {
  ValidationResult,
  ValidationReport,
  ValidationSummary,
  ValidationFinding,
  ValidationPerformance,
  ValidationType,
} from './ValidationTypes';

// ── Validation Report Generator ─────────────────────────────────

export class ValidationReportGenerator {
  /**
   * Generate report from validation result
   */
  generateReport(result: ValidationResult): ValidationReport {
    const reportId = `report-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    return {
      reportId,
      validationId: result.validationId,
      fileId: result.fileId,
      jobId: result.jobId,
      generatedAt: new Date(),
      summary: this.generateSummary(result),
      findings: this.generateFindings(result),
      performance: this.generatePerformance(result),
      recommendations: result.recommendations,
    };
  }

  /**
   * Generate summary
   */
  private generateSummary(result: ValidationResult): ValidationSummary {
    const totalChecks = result.validatorResults.length;
    const passedChecks = result.validatorResults.filter(r => r.passed).length;
    const failedChecks = result.validatorResults.filter(r => r.status === 'failed').length;
    const warningChecks = result.validatorResults.filter(r => r.status === 'warning').length;

    return {
      totalChecks,
      passedChecks,
      failedChecks,
      warningChecks,
      overallScore: result.overallScore,
      qualityGrade: result.qualityGrade,
      status: result.status,
    };
  }

  /**
   * Generate findings
   */
  private generateFindings(result: ValidationResult): readonly ValidationFinding[] {
    const findings: ValidationFinding[] = [];

    for (const issue of result.errors) {
      findings.push({
        findingId: `finding-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: issue.type,
        severity: issue.severity,
        title: this.getIssueTitle(issue.code),
        description: issue.message,
        location: null,
        recommendation: this.getRecommendation(issue.code),
      });
    }

    for (const issue of result.warnings) {
      findings.push({
        findingId: `finding-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        type: issue.type,
        severity: issue.severity,
        title: this.getIssueTitle(issue.code),
        description: issue.message,
        location: null,
        recommendation: this.getRecommendation(issue.code),
      });
    }

    return findings;
  }

  /**
   * Generate performance
   */
  private generatePerformance(result: ValidationResult): ValidationPerformance {
    const validatorDurations: Record<string, number> = {};
    for (const vr of result.validatorResults) {
      validatorDurations[vr.validatorType] = vr.duration;
    }

    return {
      totalDuration: result.validationDuration,
      validatorDurations: validatorDurations as Record<ValidationType, number>,
      memoryUsed: 0, // Would be measured in real implementation
    };
  }

  /**
   * Get issue title
   */
  private getIssueTitle(code: string): string {
    const titles: Record<string, string> = {
      EMPTY_FILE: 'Empty File',
      INVALID_SIZE: 'Invalid File Size',
      INVALID_MIME_TYPE: 'Invalid MIME Type',
      EXTENSION_MIME_MISMATCH: 'Extension/MIME Mismatch',
      CORRUPTED: 'Corrupted File',
      MISSING_PAGES: 'Missing Pages',
      WRONG_FORMAT: 'Wrong Format',
      BROKEN_FONTS: 'Broken Fonts',
      MISSING_TABLES: 'Missing Tables',
      MISSING_IMAGES: 'Missing Images',
    };
    return titles[code] ?? 'Unknown Issue';
  }

  /**
   * Get recommendation
   */
  private getRecommendation(code: string): string | null {
    const recommendations: Record<string, string> = {
      EMPTY_FILE: 'Ensure the file is not empty before validation.',
      INVALID_SIZE: 'Check file size constraints.',
      INVALID_MIME_TYPE: 'Verify the file type is supported.',
      CORRUPTED: 'Regenerate the file from source.',
      MISSING_PAGES: 'Retry conversion with different settings.',
    };
    return recommendations[code] ?? null;
  }

  /**
   * Format report as text
   */
  formatReportAsText(report: ValidationReport): string {
    const lines = [
      '═══════════════════════════════════════════════════════════',
      '                    VALIDATION REPORT                      ',
      '═══════════════════════════════════════════════════════════',
      '',
      `Report ID: ${report.reportId}`,
      `Validation ID: ${report.validationId}`,
      `File ID: ${report.fileId}`,
      `Generated: ${report.generatedAt.toISOString()}`,
      '',
      '───────────────────────────────────────────────────────────',
      '                         SUMMARY                           ',
      '───────────────────────────────────────────────────────────',
      `Status: ${report.summary.status.toUpperCase()}`,
      `Quality Grade: ${report.summary.qualityGrade}`,
      `Overall Score: ${report.summary.overallScore.toFixed(1)}%`,
      '',
      `Total Checks: ${report.summary.totalChecks}`,
      `Passed: ${report.summary.passedChecks}`,
      `Failed: ${report.summary.failedChecks}`,
      `Warnings: ${report.summary.warningChecks}`,
      '',
      '───────────────────────────────────────────────────────────',
      '                       FINDINGS                            ',
      '───────────────────────────────────────────────────────────',
    ];

    for (const finding of report.findings) {
      lines.push(`[${finding.severity.toUpperCase()}] ${finding.title}`);
      lines.push(`  ${finding.description}`);
      if (finding.recommendation) {
        lines.push(`  Recommendation: ${finding.recommendation}`);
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

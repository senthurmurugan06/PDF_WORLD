export interface TestResult {
  module: string;
  test: string;
  status: 'pass' | 'fail' | 'skip';
  duration: number;
  error?: string;
}

export interface ModuleResult {
  name: string;
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  passRate: number;
  duration: number;
  tests: TestResult[];
}

export interface SystemTestReport {
  generatedAt: string;
  environment: string;
  totalTests: number;
  totalPassed: number;
  totalFailed: number;
  totalSkipped: number;
  overallPassRate: number;
  totalDuration: number;
  modules: ModuleResult[];
  summary: TestSummary;
  issues: TestIssue[];
  recommendations: string[];
}

export interface TestSummary {
  criticalFeatures: { total: number; tested: number; passRate: number };
  conversionOperations: { total: number; tested: number; passRate: number };
  aiFeatures: { total: number; tested: number; passRate: number };
  securityChecks: { total: number; tested: number; passRate: number };
  performanceMetrics: { total: number; tested: number; passRate: number };
}

export interface TestIssue {
  severity: 'critical' | 'high' | 'medium' | 'low';
  module: string;
  test: string;
  description: string;
  recommendation: string;
}

export function generateSystemTestReport(results: ModuleResult[]): SystemTestReport {
  const totalTests = results.reduce((sum, m) => sum + m.total, 0);
  const totalPassed = results.reduce((sum, m) => sum + m.passed, 0);
  const totalFailed = results.reduce((sum, m) => sum + m.failed, 0);
  const totalSkipped = results.reduce((sum, m) => sum + m.skipped, 0);
  const totalDuration = results.reduce((sum, m) => sum + m.duration, 0);

  return {
    generatedAt: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'test',
    totalTests,
    totalPassed,
    totalFailed,
    totalSkipped,
    overallPassRate: totalTests > 0 ? (totalPassed / totalTests) * 100 : 0,
    totalDuration,
    modules: results,
    summary: generateSummary(results),
    issues: extractIssues(results),
    recommendations: generateRecommendations(results),
  };
}

function generateSummary(results: ModuleResult[]): TestSummary {
  const moduleResults = new Map(results.map(m => [m.name, m]));

  return {
    criticalFeatures: {
      total: 17,
      tested: countTested(moduleResults, ['auth', 'multi-tenancy', 'api-gateway', 'dashboard', 'worker-pool', 'libreoffice', 'browser-engine', 'ai-platform', 'ocr', 'redis', 'postgresql', 'storage', 'notifications', 'reports', 'monitoring']),
      passRate: calculatePassRate(moduleResults, ['auth', 'multi-tenancy', 'api-gateway', 'dashboard', 'worker-pool', 'libreoffice', 'browser-engine', 'ai-platform', 'ocr', 'redis', 'postgresql', 'storage', 'notifications', 'reports', 'monitoring']),
    },
    conversionOperations: {
      total: 22,
      tested: countTested(moduleResults, ['conversion']),
      passRate: calculatePassRate(moduleResults, ['conversion']),
    },
    aiFeatures: {
      total: 6,
      tested: countTested(moduleResults, ['ai-features']),
      passRate: calculatePassRate(moduleResults, ['ai-features']),
    },
    securityChecks: {
      total: 12,
      tested: countTested(moduleResults, ['security']),
      passRate: calculatePassRate(moduleResults, ['security']),
    },
    performanceMetrics: {
      total: 8,
      tested: countTested(moduleResults, ['performance']),
      passRate: calculatePassRate(moduleResults, ['performance']),
    },
  };
}

function countTested(moduleResults: Map<string, ModuleResult>, moduleNames: string[]): number {
  return moduleNames.filter(name => moduleResults.has(name)).length;
}

function calculatePassRate(moduleResults: Map<string, ModuleResult>, moduleNames: string[]): number {
  const modules = moduleNames.map(name => moduleResults.get(name)).filter(Boolean) as ModuleResult[];
  const total = modules.reduce((sum, m) => sum + m.total, 0);
  const passed = modules.reduce((sum, m) => sum + m.passed, 0);
  return total > 0 ? (passed / total) * 100 : 0;
}

function extractIssues(results: ModuleResult[]): TestIssue[] {
  const issues: TestIssue[] = [];
  for (const module of results) {
    for (const test of module.tests) {
      if (test.status === 'fail') {
        issues.push({
          severity: getSeverity(module.name),
          module: module.name,
          test: test.test,
          description: test.error || 'Test failed',
          recommendation: getRecommendation(module.name),
        });
      }
    }
  }
  return issues;
}

function getSeverity(moduleName: string): 'critical' | 'high' | 'medium' | 'low' {
  const criticalModules = ['auth', 'security', 'conversion', 'worker-pool', 'storage'];
  const highModules = ['api-gateway', 'multi-tenancy', 'libreoffice', 'browser-engine', 'ai-platform'];
  if (criticalModules.includes(moduleName)) return 'critical';
  if (highModules.includes(moduleName)) return 'high';
  return 'medium';
}

function getRecommendation(moduleName: string): string {
  const recommendations: Record<string, string> = {
    auth: 'Review authentication implementation and security configuration',
    security: 'Address security vulnerability immediately',
    conversion: 'Investigate conversion pipeline and engine configuration',
    'worker-pool': 'Check worker pool configuration and resource allocation',
    storage: 'Verify storage backend connectivity and configuration',
    'api-gateway': 'Review API gateway routing and rate limiting configuration',
    'multi-tenancy': 'Verify tenant isolation and data segregation',
    libreoffice: 'Check LibreOffice service connectivity and version',
    'browser-engine': 'Review browser engine initialization and resource usage',
    'ai-platform': 'Verify AI provider API keys and connectivity',
  };
  return recommendations[moduleName] || 'Investigate test failure and apply fix';
}

function generateRecommendations(results: ModuleResult[]): string[] {
  const recommendations: string[] = [];
  const criticalFailures = results.filter(m => m.failed > 0 && ['auth', 'security', 'conversion'].includes(m.name));

  if (criticalFailures.length > 0) {
    recommendations.push('CRITICAL: Address failures in critical modules before production deployment');
  }

  const lowPassRateModules = results.filter(m => m.passRate < 95);
  if (lowPassRateModules.length > 0) {
    recommendations.push(`HIGH: Improve test coverage for modules below 95% pass rate: ${lowPassRateModules.map(m => m.name).join(', ')}`);
  }

  const allPassing = results.every(m => m.failed === 0);
  if (allPassing) {
    recommendations.push('All system tests are passing. PDFWorld is ready for production deployment.');
  }

  recommendations.push('Ensure all critical features have 100% test coverage');
  recommendations.push('Run performance benchmarks under production-like load');
  recommendations.push('Verify all security controls are properly configured');
  recommendations.push('Test disaster recovery procedures');
  recommendations.push('Validate backup and restore processes');

  return recommendations;
}

export function formatReportForConsole(report: SystemTestReport): string {
  const lines: string[] = [];
  lines.push('');
  lines.push('='.repeat(80));
  lines.push('PDFWorld Enterprise - System Test Report');
  lines.push('='.repeat(80));
  lines.push(`Generated: ${report.generatedAt}`);
  lines.push(`Environment: ${report.environment}`);
  lines.push('');
  lines.push('-'.repeat(80));
  lines.push('SUMMARY');
  lines.push('-'.repeat(80));
  lines.push(`Total Tests:     ${report.totalTests}`);
  lines.push(`Passed:          ${report.totalPassed}`);
  lines.push(`Failed:          ${report.totalFailed}`);
  lines.push(`Skipped:         ${report.totalSkipped}`);
  lines.push(`Pass Rate:       ${report.overallPassRate.toFixed(2)}%`);
  lines.push(`Duration:        ${(report.totalDuration / 1000).toFixed(2)}s`);
  lines.push('');
  lines.push('-'.repeat(80));
  lines.push('MODULE RESULTS');
  lines.push('-'.repeat(80));
  for (const module of report.modules) {
    const status = module.failed === 0 ? 'PASS' : 'FAIL';
    lines.push(`[${status}] ${module.name}: ${module.passed}/${module.total} (${module.passRate.toFixed(1)}%)`);
  }
  lines.push('');
  if (report.issues.length > 0) {
    lines.push('-'.repeat(80));
    lines.push('ISSUES');
    lines.push('-'.repeat(80));
    for (const issue of report.issues) {
      lines.push(`[${issue.severity.toUpperCase()}] ${issue.module} > ${issue.test}`);
      lines.push(`  ${issue.description}`);
      lines.push(`  Recommendation: ${issue.recommendation}`);
      lines.push('');
    }
  }
  lines.push('-'.repeat(80));
  lines.push('RECOMMENDATIONS');
  lines.push('-'.repeat(80));
  for (const rec of report.recommendations) {
    lines.push(`• ${rec}`);
  }
  lines.push('');
  lines.push('='.repeat(80));
  return lines.join('\n');
}

// ============================================================
// PDFWorld Performance Testing - Report Generator
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { TestReport, TestSummary, Bottleneck, Recommendation, PerformanceMetrics } from '../types';

export class ReportGenerator {
  private reports: Map<string, TestReport> = new Map();

  async generateReport(params: {
    type: string;
    config: any;
    startTime: Date;
    endTime: Date;
    status: string;
    metrics: PerformanceMetrics[];
    sloResults?: any[];
  }): Promise<TestReport> {
    const summary = this.calculateSummary(params.metrics);
    const bottlenecks = this.detectBottlenecks(params.metrics, summary);
    const recommendations = this.generateRecommendations(summary, bottlenecks);

    const report: TestReport = {
      id: uuidv4(),
      type: params.type as any,
      testConfig: params.config,
      startTime: params.startTime,
      endTime: params.endTime,
      duration: (params.endTime.getTime() - params.startTime.getTime()) / 1000,
      status: params.status as any,
      summary,
      metrics: params.metrics,
      sloResults: params.sloResults || [],
      bottlenecks,
      recommendations,
    };

    this.reports.set(report.id, report);
    return report;
  }

  private calculateSummary(metrics: PerformanceMetrics[]): TestSummary {
    const successfulRequests = metrics.filter(m => m.metrics.requests.successful > 0).length;
    const failedRequests = metrics.filter(m => m.metrics.requests.failed > 0).length;
    const totalRequests = successfulRequests + failedRequests;

    const responseTimes = metrics.map(m => m.metrics.responseTime.avg);
    const avgResponseTime = responseTimes.length > 0
      ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
      : 0;

    return {
      totalRequests,
      successfulRequests,
      failedRequests,
      averageResponseTime: avgResponseTime,
      p95ResponseTime: this.calculatePercentile(responseTimes, 95),
      p99ResponseTime: this.calculatePercentile(responseTimes, 99),
      throughput: totalRequests / (metrics.length || 1),
      errorRate: totalRequests > 0 ? failedRequests / totalRequests : 0,
      availability: totalRequests > 0 ? successfulRequests / totalRequests : 1,
      maxVirtualUsers: 0,
    };
  }

  private calculatePercentile(values: number[], percentile: number): number {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  private detectBottlenecks(metrics: PerformanceMetrics[], summary: TestSummary): Bottleneck[] {
    const bottlenecks: Bottleneck[] = [];

    if (summary.averageResponseTime > 1000) {
      bottlenecks.push({
        id: uuidv4(),
        type: 'network',
        severity: 'high',
        description: 'High average response time detected',
        impact: 'User experience degraded',
        recommendation: 'Optimize API endpoints and consider caching',
        detectedAt: new Date(),
      });
    }

    if (summary.errorRate > 0.05) {
      bottlenecks.push({
        id: uuidv4(),
        type: 'worker',
        severity: 'critical',
        description: 'High error rate detected',
        impact: 'Service availability affected',
        recommendation: 'Check worker health and error handling',
        detectedAt: new Date(),
      });
    }

    const cpuValues = metrics.map(m => m.metrics.resources.cpu);
    const avgCPU = cpuValues.length > 0 ? cpuValues.reduce((a, b) => a + b, 0) / cpuValues.length : 0;
    if (avgCPU > 80) {
      bottlenecks.push({
        id: uuidv4(),
        type: 'cpu',
        severity: 'high',
        description: 'High CPU usage detected',
        impact: 'Performance degradation',
        recommendation: 'Scale horizontally or optimize CPU-intensive operations',
        detectedAt: new Date(),
      });
    }

    const memoryValues = metrics.map(m => m.metrics.resources.memory);
    const avgMemory = memoryValues.length > 0 ? memoryValues.reduce((a, b) => a + b, 0) / memoryValues.length : 0;
    if (avgMemory > 80) {
      bottlenecks.push({
        id: uuidv4(),
        type: 'memory',
        severity: 'high',
        description: 'High memory usage detected',
        impact: 'Potential memory leak or resource exhaustion',
        recommendation: 'Investigate memory allocation and consider increasing memory limits',
        detectedAt: new Date(),
      });
    }

    const queueLengths = metrics.map(m => m.metrics.queue.length);
    const maxQueue = Math.max(...queueLengths, 0);
    if (maxQueue > 100) {
      bottlenecks.push({
        id: uuidv4(),
        type: 'queue',
        severity: 'medium',
        description: 'High queue length detected',
        impact: 'Job processing delays',
        recommendation: 'Scale workers or optimize job processing',
        detectedAt: new Date(),
      });
    }

    return bottlenecks;
  }

  private generateRecommendations(summary: TestSummary, bottlenecks: Bottleneck[]): Recommendation[] {
    const recommendations: Recommendation[] = [];

    if (summary.p95ResponseTime > 500) {
      recommendations.push({
        id: uuidv4(),
        category: 'performance',
        priority: 'high',
        title: 'Optimize P95 Response Time',
        description: `P95 response time is ${summary.p95ResponseTime.toFixed(0)}ms, exceeding 500ms threshold`,
        estimatedImpact: 'Improved user experience and SLO compliance',
        implementationEffort: 'medium',
      });
    }

    if (summary.errorRate > 0.01) {
      recommendations.push({
        id: uuidv4(),
        category: 'reliability',
        priority: 'high',
        title: 'Reduce Error Rate',
        description: `Error rate is ${(summary.errorRate * 100).toFixed(2)}%, exceeding 1% threshold`,
        estimatedImpact: 'Improved service reliability',
        implementationEffort: 'medium',
      });
    }

    if (summary.availability < 0.999) {
      recommendations.push({
        id: uuidv4(),
        category: 'reliability',
        priority: 'high',
        title: 'Improve Availability',
        description: `Availability is ${(summary.availability * 100).toFixed(3)}%, below 99.9% target`,
        estimatedImpact: 'Meeting SLO requirements',
        implementationEffort: 'high',
      });
    }

    const criticalBottlenecks = bottlenecks.filter(b => b.severity === 'critical');
    for (const bottleneck of criticalBottlenecks) {
      recommendations.push({
        id: uuidv4(),
        category: 'performance',
        priority: 'high',
        title: `Address ${bottleneck.type} bottleneck`,
        description: bottleneck.description,
        estimatedImpact: bottleneck.impact,
        implementationEffort: 'medium',
      });
    }

    return recommendations;
  }

  async getReport(id: string): Promise<TestReport | undefined> {
    return this.reports.get(id);
  }

  async getAllReports(): Promise<TestReport[]> {
    return Array.from(this.reports.values());
  }

  async deleteReport(id: string): Promise<boolean> {
    return this.reports.delete(id);
  }

  async exportReport(id: string, format: 'json' | 'markdown' | 'html'): Promise<string> {
    const report = this.reports.get(id);
    if (!report) throw new Error('Report not found');

    switch (format) {
      case 'json':
        return JSON.stringify(report, null, 2);
      case 'markdown':
        return this.generateMarkdown(report);
      case 'html':
        return this.generateHTML(report);
      default:
        return JSON.stringify(report, null, 2);
    }
  }

  private generateMarkdown(report: TestReport): string {
    const md = `
# Performance Test Report

## Summary
- **Test Type**: ${report.type}
- **Duration**: ${report.duration.toFixed(1)} seconds
- **Status**: ${report.status}
- **Total Requests**: ${report.summary.totalRequests}
- **Successful Requests**: ${report.summary.successfulRequests}
- **Failed Requests**: ${report.summary.failedRequests}
- **Average Response Time**: ${report.summary.averageResponseTime.toFixed(2)}ms
- **P95 Response Time**: ${report.summary.p95ResponseTime.toFixed(2)}ms
- **P99 Response Time**: ${report.summary.p99ResponseTime.toFixed(2)}ms
- **Throughput**: ${report.summary.throughput.toFixed(2)} req/s
- **Error Rate**: ${(report.summary.errorRate * 100).toFixed(2)}%
- **Availability**: ${(report.summary.availability * 100).toFixed(3)}%

## Bottlenecks
${report.bottlenecks.map(b => `
### ${b.severity.toUpperCase()}: ${b.type}
- **Description**: ${b.description}
- **Impact**: ${b.impact}
- **Recommendation**: ${b.recommendation}
`).join('')}

## Recommendations
${report.recommendations.map(r => `
### ${r.priority.toUpperCase()}: ${r.title}
- **Category**: ${r.category}
- **Description**: ${r.description}
- **Estimated Impact**: ${r.estimatedImpact}
- **Implementation Effort**: ${r.implementationEffort}
`).join('')}
`;

    return md.trim();
  }

  private generateHTML(report: TestReport): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <title>Performance Test Report - ${report.type}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; }
    h1 { color: #333; }
    h2 { color: #666; }
    .summary { background: #f5f5f5; padding: 15px; border-radius: 5px; }
    .metric { margin: 10px 0; }
    .bottleneck { background: #fff3cd; padding: 10px; margin: 10px 0; border-radius: 5px; }
    .recommendation { background: #d1ecf1; padding: 10px; margin: 10px 0; border-radius: 5px; }
  </style>
</head>
<body>
  <h1>Performance Test Report</h1>
  <div class="summary">
    <h2>Summary</h2>
    <div class="metric">Test Type: ${report.type}</div>
    <div class="metric">Duration: ${report.duration.toFixed(1)} seconds</div>
    <div class="metric">Status: ${report.status}</div>
    <div class="metric">Total Requests: ${report.summary.totalRequests}</div>
    <div class="metric">Average Response Time: ${report.summary.averageResponseTime.toFixed(2)}ms</div>
    <div class="metric">P95 Response Time: ${report.summary.p95ResponseTime.toFixed(2)}ms</div>
    <div class="metric">Error Rate: ${(report.summary.errorRate * 100).toFixed(2)}%</div>
    <div class="metric">Availability: ${(report.summary.availability * 100).toFixed(3)}%</div>
  </div>
  <h2>Bottlenecks</h2>
  ${report.bottlenecks.map(b => `
    <div class="bottleneck">
      <strong>${b.severity.toUpperCase()}: ${b.type}</strong>
      <p>${b.description}</p>
      <p><em>Recommendation: ${b.recommendation}</em></p>
    </div>
  `).join('')}
  <h2>Recommendations</h2>
  ${report.recommendations.map(r => `
    <div class="recommendation">
      <strong>${r.priority.toUpperCase()}: ${r.title}</strong>
      <p>${r.description}</p>
      <p><em>Impact: ${r.estimatedImpact}</em></p>
    </div>
  `).join('')}
</body>
</html>
    `.trim();
  }
}

export const createReportGenerator = (): ReportGenerator => {
  return new ReportGenerator();
};

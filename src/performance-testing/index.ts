// ============================================================
// PDFWorld Performance Testing - Main Index
// ============================================================

export * from './types';

export { LoadTestRunner } from './load/LoadTestRunner';
export { StressTestRunner } from './stress/StressTestRunner';
export { ChaosEngineeringFramework } from './chaos/ChaosEngineeringFramework';
export { EnduranceTestRunner } from './endurance/EnduranceTestRunner';
export { TestDataGenerator } from './datasets/TestDataGenerator';
export { SLOValidator } from './tests/SLOValidator';
export { ReportGenerator } from './reports/ReportGenerator';
import { createLoadTestRunner, defaultLoadTestConfig } from './load/LoadTestRunner';
import { createStressTestRunner, defaultStressTestConfig } from './stress/StressTestRunner';
import { createChaosFramework } from './chaos/ChaosEngineeringFramework';
import { createEnduranceTestRunner } from './endurance/EnduranceTestRunner';
import { createTestDataGenerator } from './datasets/TestDataGenerator';
import { createSLOValidator } from './tests/SLOValidator';
import { createReportGenerator } from './reports/ReportGenerator';
export { createLoadTestRunner, defaultLoadTestConfig, createStressTestRunner, defaultStressTestConfig, createChaosFramework, createEnduranceTestRunner, createTestDataGenerator, createSLOValidator, createReportGenerator };
import type { LoadTestConfig, StressTestConfig, EnduranceTestConfig } from './types';

export interface PerformanceTestingPlatform {
  loadTest: (config?: LoadTestConfig) => LoadTestRunner;
  stressTest: (config?: StressTestConfig) => StressTestRunner;
  chaos: ChaosEngineeringFramework;
  enduranceTest: (config: EnduranceTestConfig) => EnduranceTestRunner;
  testData: TestDataGenerator;
  slo: SLOValidator;
  reports: ReportGenerator;
}

export function createPerformanceTestingPlatform(): PerformanceTestingPlatform {
  return {
    loadTest: (config) => createLoadTestRunner(config || defaultLoadTestConfig),
    stressTest: (config) => createStressTestRunner(config || defaultStressTestConfig),
    chaos: createChaosFramework(),
    enduranceTest: (config) => createEnduranceTestRunner(config),
    testData: createTestDataGenerator(),
    slo: createSLOValidator(),
    reports: createReportGenerator(),
  };
}

export const performanceTestingPlatform = createPerformanceTestingPlatform();

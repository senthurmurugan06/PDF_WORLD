import { IBenchmarkDataset, BenchmarkOperation } from './BenchmarkTypes';
import { DatasetRegistry } from './DatasetRegistry';

export class DatasetManager {
  private registry: DatasetRegistry;

  constructor(registry: DatasetRegistry) {
    this.registry = registry;
  }

  getDataset(datasetId: string): IBenchmarkDataset | undefined {
    return this.registry.getDataset(datasetId);
  }

  getDatasetsForOperation(operation: BenchmarkOperation): IBenchmarkDataset[] {
    return this.registry.getDatasetsByOperation(operation);
  }

  getDatasetsForEngine(engineId: string): IBenchmarkDataset[] {
    return this.registry.getAllDatasets().filter((d) => {
      return !d.expectedEngine || d.expectedEngine === engineId;
    });
  }

  getDatasetsByComplexity(complexity: 'simple' | 'medium' | 'complex'): IBenchmarkDataset[] {
    return this.registry.getDatasetsByComplexity(complexity);
  }

  getDatasetsByLanguage(language: string): IBenchmarkDataset[] {
    return this.registry.getDatasetsByLanguage(language);
  }

  selectDatasets(
    operations: BenchmarkOperation[],
    options: {
      complexity?: 'simple' | 'medium' | 'complex';
      language?: string;
      limit?: number;
    } = {}
  ): IBenchmarkDataset[] {
    let datasets: IBenchmarkDataset[] = [];

    for (const operation of operations) {
      const operationDatasets = this.registry.getDatasetsByOperation(operation);
      datasets.push(...operationDatasets);
    }

    if (options.complexity) {
      datasets = datasets.filter((d) => d.complexity === options.complexity);
    }

    if (options.language) {
      datasets = datasets.filter((d) => d.language === options.language);
    }

    if (options.limit) {
      datasets = datasets.slice(0, options.limit);
    }

    return datasets;
  }

  validateDataset(dataset: IBenchmarkDataset): boolean {
    if (!dataset.id || !dataset.name) {
      return false;
    }
    if (!dataset.inputPath) {
      return false;
    }
    if (dataset.fileSize <= 0) {
      return false;
    }
    if (dataset.pageCount <= 0) {
      return false;
    }
    return true;
  }

  getDatasetStats(): {
    total: number;
    byOperation: Map<BenchmarkOperation, number>;
    byComplexity: Map<string, number>;
    byLanguage: Map<string, number>;
  } {
    const datasets = this.registry.getAllDatasets();
    const byOperation = new Map<BenchmarkOperation, number>();
    const byComplexity = new Map<string, number>();
    const byLanguage = new Map<string, number>();

    for (const dataset of datasets) {
      byOperation.set(dataset.operation, (byOperation.get(dataset.operation) || 0) + 1);
      byComplexity.set(dataset.complexity, (byComplexity.get(dataset.complexity) || 0) + 1);
      byLanguage.set(dataset.language, (byLanguage.get(dataset.language) || 0) + 1);
    }

    return {
      total: datasets.length,
      byOperation,
      byComplexity,
      byLanguage,
    };
  }
}

export function createDatasetManager(registry: DatasetRegistry): DatasetManager {
  return new DatasetManager(registry);
}

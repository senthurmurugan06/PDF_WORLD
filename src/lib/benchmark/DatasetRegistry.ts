import { IBenchmarkDataset, BenchmarkOperation } from './BenchmarkTypes';

export class DatasetRegistry {
  private datasets = new Map<string, IBenchmarkDataset>();

  registerDataset(dataset: IBenchmarkDataset): void {
    if (this.datasets.has(dataset.id)) {
      throw new Error(`Dataset with ID ${dataset.id} is already registered`);
    }
    this.datasets.set(dataset.id, dataset);
  }

  unregisterDataset(datasetId: string): void {
    if (!this.datasets.has(datasetId)) {
      throw new Error(`Dataset with ID ${datasetId} is not registered`);
    }
    this.datasets.delete(datasetId);
  }

  getDataset(datasetId: string): IBenchmarkDataset | undefined {
    return this.datasets.get(datasetId);
  }

  getAllDatasets(): IBenchmarkDataset[] {
    return Array.from(this.datasets.values());
  }

  getDatasetsByOperation(operation: BenchmarkOperation): IBenchmarkDataset[] {
    return this.getAllDatasets().filter((d) => d.operation === operation);
  }

  getDatasetsByComplexity(complexity: 'simple' | 'medium' | 'complex'): IBenchmarkDataset[] {
    return this.getAllDatasets().filter((d) => d.complexity === complexity);
  }

  getDatasetsByLanguage(language: string): IBenchmarkDataset[] {
    return this.getAllDatasets().filter((d) => d.language === language);
  }

  getDatasetsByType(type: string): IBenchmarkDataset[] {
    return this.getAllDatasets().filter((d) => d.type === type);
  }

  getDatasetCount(): number {
    return this.datasets.size;
  }

  searchDatasets(query: string): IBenchmarkDataset[] {
    const lowerQuery = query.toLowerCase();
    return this.getAllDatasets().filter(
      (d) =>
        d.name.toLowerCase().includes(lowerQuery) ||
        d.type.toLowerCase().includes(lowerQuery) ||
        d.language.toLowerCase().includes(lowerQuery)
    );
  }

  clear(): void {
    this.datasets.clear();
  }

  registerDefaultDatasets(): void {
    const defaults: IBenchmarkDataset[] = [
      {
        id: 'simple-word-doc',
        name: 'Simple Word Document',
        type: 'document',
        language: 'en',
        complexity: 'simple',
        fileSize: 50000,
        pageCount: 5,
        operation: 'word-to-pdf',
        inputPath: '/benchmarks/simple-word.docx',
        expectedSimilarity: 0.95,
        expectedQuality: 0.9,
        expectedRuntime: 5000,
        tags: ['word', 'simple', 'english'],
        createdAt: new Date(),
      },
      {
        id: 'complex-word-doc',
        name: 'Complex Word Document',
        type: 'document',
        language: 'en',
        complexity: 'complex',
        fileSize: 500000,
        pageCount: 50,
        operation: 'word-to-pdf',
        inputPath: '/benchmarks/complex-word.docx',
        expectedSimilarity: 0.9,
        expectedQuality: 0.85,
        expectedRuntime: 15000,
        tags: ['word', 'complex', 'english'],
        createdAt: new Date(),
      },
      {
        id: 'simple-excel',
        name: 'Simple Excel Spreadsheet',
        type: 'spreadsheet',
        language: 'en',
        complexity: 'simple',
        fileSize: 100000,
        pageCount: 3,
        operation: 'excel-to-pdf',
        inputPath: '/benchmarks/simple-excel.xlsx',
        expectedSimilarity: 0.92,
        expectedQuality: 0.88,
        expectedRuntime: 6000,
        tags: ['excel', 'simple', 'english'],
        createdAt: new Date(),
      },
      {
        id: 'complex-excel',
        name: 'Complex Excel Spreadsheet',
        type: 'spreadsheet',
        language: 'en',
        complexity: 'complex',
        fileSize: 1000000,
        pageCount: 100,
        operation: 'excel-to-pdf',
        inputPath: '/benchmarks/complex-excel.xlsx',
        expectedSimilarity: 0.88,
        expectedQuality: 0.82,
        expectedRuntime: 20000,
        tags: ['excel', 'complex', 'english'],
        createdAt: new Date(),
      },
      {
        id: 'simple-ppt',
        name: 'Simple PowerPoint Presentation',
        type: 'presentation',
        language: 'en',
        complexity: 'simple',
        fileSize: 200000,
        pageCount: 10,
        operation: 'powerpoint-to-pdf',
        inputPath: '/benchmarks/simple-ppt.pptx',
        expectedSimilarity: 0.93,
        expectedQuality: 0.89,
        expectedRuntime: 7000,
        tags: ['powerpoint', 'simple', 'english'],
        createdAt: new Date(),
      },
      {
        id: 'scanned-doc',
        name: 'Scanned Document',
        type: 'scanned',
        language: 'en',
        complexity: 'medium',
        fileSize: 2000000,
        pageCount: 10,
        operation: 'ocr',
        inputPath: '/benchmarks/scanned-doc.pdf',
        expectedSimilarity: 0.85,
        expectedQuality: 0.8,
        expectedRuntime: 30000,
        tags: ['scanned', 'ocr', 'english'],
        createdAt: new Date(),
      },
      {
        id: 'multilingual-doc',
        name: 'Multilingual Document',
        type: 'document',
        language: 'multi',
        complexity: 'complex',
        fileSize: 300000,
        pageCount: 20,
        operation: 'word-to-pdf',
        inputPath: '/benchmarks/multilingual.docx',
        expectedSimilarity: 0.88,
        expectedQuality: 0.85,
        expectedRuntime: 12000,
        tags: ['multilingual', 'complex', 'unicode'],
        createdAt: new Date(),
      },
      {
        id: 'large-images',
        name: 'Large Images Collection',
        type: 'images',
        language: 'en',
        complexity: 'medium',
        fileSize: 10000000,
        pageCount: 20,
        operation: 'images-to-pdf',
        inputPath: '/benchmarks/large-images/',
        expectedSimilarity: 0.9,
        expectedQuality: 0.88,
        expectedRuntime: 25000,
        tags: ['images', 'large', 'english'],
        createdAt: new Date(),
      },
    ];

    for (const dataset of defaults) {
      this.registerDataset(dataset);
    }
  }
}

export const datasetRegistry = new DatasetRegistry();

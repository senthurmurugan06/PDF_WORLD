// ============================================================
// PDFWorld AI Platform - Integration Tests
// ============================================================

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AIPlatform, createAIPlatform, PromptManager, CacheService } from '../index';
import { EmbeddingsService } from '../embeddings/EmbeddingsService';
import { RAGPipeline } from '../rag/RAGPipeline';
import { VectorStoreFactory } from '../vectorstore/VectorStoreService';

// ============================================================
// Mock Environment
// ============================================================

vi.mock('env', () => ({
  OPENAI_API_KEY: 'test-key'
}));

vi.mock('pdf-parse', () => ({
  default: vi.fn().mockResolvedValue({ text: 'parsed pdf text', numpages: 1 }),
}));

vi.mock('mammoth', () => ({
  default: { extractRawText: vi.fn().mockResolvedValue({ value: 'parsed docx text' }) },
}));

vi.mock('xlsx', () => ({
  default: { read: vi.fn().mockReturnValue({}), utils: { sheet_to_csv: vi.fn().mockReturnValue('col1,col2\nval1,val2') } },
}));

// ============================================================
// AI Platform Tests
// ============================================================

describe('AIPlatform', () => {
  let platform: AIPlatform;

  beforeEach(() => {
    platform = createAIPlatform({
      vectorStore: {
        provider: 'faiss'
      }
    });
  });

  it('should create platform instance', () => {
    expect(platform).toBeDefined();
  });

  it('should have gateway', () => {
    expect(platform.getGateway()).toBeDefined();
  });

  it('should have embeddings service', () => {
    expect(platform.getEmbeddingsService()).toBeDefined();
  });

  it('should have RAG pipeline', () => {
    expect(platform.getRAGPipeline()).toBeDefined();
  });

  it('should have prompt manager', () => {
    expect(platform.getPromptManager()).toBeDefined();
  });

  it('should have OCR service', () => {
    expect(platform.getOCRService()).toBeDefined();
  });

  it('should have cache service', () => {
    expect(platform.getCacheService()).toBeDefined();
  });

  it('should have validation service', () => {
    expect(platform.getValidationService()).toBeDefined();
  });
});

// ============================================================
// Embeddings Service Tests
// ============================================================

describe('EmbeddingsService', () => {
  let service: EmbeddingsService;

  beforeEach(() => {
    service = new EmbeddingsService({});
  });

  it('should create service', () => {
    expect(service).toBeDefined();
  });

  it('should get dimension', () => {
    expect(service.getDimension()).toBe(1536);
  });

  it('should calculate cosine similarity', () => {
    const similarity = service.cosineSimilarity([1, 0, 0], [1, 0, 0]);
    expect(similarity).toBe(1);
  });

  it('should calculate zero similarity for orthogonal vectors', () => {
    const similarity = service.cosineSimilarity([1, 0, 0], [0, 1, 0]);
    expect(similarity).toBe(0);
  });

  it('should manage cache', () => {
    service.clearCache();
    expect(service.getCacheSize()).toBe(0);
  });
});

// ============================================================
// Vector Store Tests
// ============================================================

describe('VectorStore', () => {
  it('should create in-memory vector store', async () => {
    const store = VectorStoreFactory.create({
      provider: 'faiss',
      dimension: 128
    });
    
    expect(store).toBeDefined();
    await store.initialize();
    
    const count = await store.getCount();
    expect(count).toBe(0);
  });

  it('should add and search vectors', async () => {
    const store = VectorStoreFactory.create({
      provider: 'faiss',
      dimension: 4
    });
    
    await store.initialize();
    
    await store.addVectors(
      [
        { id: '1', vector: [1, 0, 0, 0], dimension: 4, model: 'test', provider: 'openai' },
        { id: '2', vector: [0, 1, 0, 0], dimension: 4, model: 'test', provider: 'openai' }
      ],
      [{ content: 'doc1' }, { content: 'doc2' }]
    );
    
    const results = await store.search({
      query: [1, 0, 0, 0],
      topK: 1
    });
    
    expect(results.length).toBe(1);
    expect(results[0].id).toBe('1');
  });

  it('should delete vectors', async () => {
    const store = VectorStoreFactory.create({
      provider: 'faiss',
      dimension: 4
    });
    
    await store.initialize();
    
    await store.addVectors(
      [{ id: '1', vector: [1, 0, 0, 0], dimension: 4, model: 'test', provider: 'openai' }],
      [{ content: 'doc1' }]
    );
    
    await store.delete(['1']);
    
    const count = await store.getCount();
    expect(count).toBe(0);
  });
});

// ============================================================
// RAG Pipeline Tests
// ============================================================

describe('RAGPipeline', () => {
  let embeddingsService: EmbeddingsService;

  beforeEach(() => {
    embeddingsService = new EmbeddingsService({});
  });

  it('should create RAG pipeline', async () => {
    const pipeline = new RAGPipeline(embeddingsService, {
      provider: 'faiss'
    });
    
    expect(pipeline).toBeDefined();
    await pipeline.initialize();
  });

  it('should get vector count', async () => {
    const pipeline = new RAGPipeline(embeddingsService, {
      provider: 'faiss'
    });
    
    await pipeline.initialize();
    
    const count = await pipeline.getVectorCount();
    expect(count).toBe(0);
  });
});

// ============================================================
// Prompt Manager Integration Tests
// ============================================================

describe('PromptManager Integration', () => {
  let manager: PromptManager;

  beforeEach(() => {
    manager = new PromptManager();
  });

  it('should build all prompt types', () => {
    const ragPrompt = manager.buildRAGPrompt('question', 'context');
    expect(ragPrompt).toContain('question');
    expect(ragPrompt).toContain('context');

    const summaryPrompt = manager.buildSummarizePrompt('document');
    expect(summaryPrompt).toContain('document');

    const translatePrompt = manager.buildTranslatePrompt('text', 'Spanish');
    expect(translatePrompt).toContain('text');
    expect(translatePrompt).toContain('Spanish');

    const chatPrompt = manager.buildChatPrompt('question', 'context');
    expect(chatPrompt).toContain('question');

    const markdownPrompt = manager.buildMarkdownPrompt('content');
    expect(markdownPrompt).toContain('content');

    const extractPrompt = manager.buildExtractPrompt('document', 'fields');
    expect(extractPrompt).toContain('document');
    expect(extractPrompt).toContain('fields');

    const classifyPrompt = manager.buildClassifyPrompt('document', 'categories');
    expect(classifyPrompt).toContain('document');
    expect(classifyPrompt).toContain('categories');
  });

  it('should manage templates', () => {
    const template = manager.addTemplate({
      name: 'Test',
      description: 'Test template',
      template: 'Hello {name}',
      variables: ['name'],
      category: 'custom'
    });

    expect(manager.getTemplate(template.id)).toBeDefined();

    manager.deleteTemplate(template.id);
    expect(manager.getTemplate(template.id)).toBeUndefined();
  });
});

// ============================================================
// Cache Service Integration Tests
// ============================================================

describe('CacheService Integration', () => {
  let cache: CacheService;

  beforeEach(() => {
    cache = new CacheService({ ttl: 60000, maxSize: 100 });
  });

  it('should handle complex objects', async () => {
    const data = {
      embeddings: [1, 2, 3],
      metadata: { docId: '123' }
    };

    await cache.set('complex', data);
    const retrieved = await cache.get('complex');
    expect(retrieved).toEqual(data);
  });

  it('should generate keys', () => {
    const key = cache.generateKey('embedding', 'model', 'text');
    expect(key).toBe('embedding:model:text');
  });

  it('should generate embedding keys', () => {
    const key = cache.generateEmbeddingKey('test text', 'model-1');
    expect(key).toMatch(/^embedding:model-1:/);
  });

  it('should generate summary keys', () => {
    const key = cache.generateSummaryKey('doc-1', 'concise');
    expect(key).toBe('summary:doc-1:concise');
  });

  it('should generate translation keys', () => {
    const key = cache.generateTranslationKey('hello', 'es');
    expect(key).toMatch(/^translation:es:/);
  });
});

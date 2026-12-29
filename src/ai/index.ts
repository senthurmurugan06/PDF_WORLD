// ============================================================
// PDFWorld AI Platform - Main Index
// ============================================================

import { AIGateway, ModelRouter, aiGateway } from './gateway/AIGateway';
import { SecurityService } from './gateway/SecurityService';
import { 
  LLMProviderFactory, 
  OpenAIProvider, 
  AnthropicProvider, 
  OllamaProvider,
  GrokProvider,
  
} from './models/LLMProviders';
import { TokenManagementService, tokenManagementService } from './models/TokenManagementService';
import { ChunkingEngine } from './chunking/ChunkingEngine';
import { EmbeddingsService } from './embeddings/EmbeddingsService';
import { VectorStoreFactory, InMemoryVectorStore, ChromaVectorStore } from './vectorstore/VectorStoreService';
import { RAGPipeline } from './rag/RAGPipeline';
import { RetrievalService } from './retrieval/RetrievalService';
import { PromptManager } from './prompts/PromptManager';
import { SummarizationService } from './summarization/SummarizationService';
import { TranslationService } from './translation/TranslationService';
import { ChatService } from './chat/ChatService';
import { MarkdownService } from './markdown/MarkdownService';
import { ExtractionService } from './extraction/ExtractionService';
import { OCRService } from './ocr/OCRService';
import { CacheService } from './cache/CacheService';
import { ValidationService } from './validation/ValidationService';
import { MonitoringService, monitoringService } from './monitoring/MonitoringService';
import { DocumentProcessor } from './utils/DocumentProcessor';
import type { SecurityConfig } from './types';

// ============================================================
// Types
// ============================================================

export * from './types';

// ============================================================
// AI Platform
// ============================================================

export class AIPlatform {
  private gateway: AIGateway;
  private securityService: SecurityService;
  private tokenService: TokenManagementService;
  private embeddingsService: EmbeddingsService;
  private ragPipeline: RAGPipeline | null;
  private retrievalService: RetrievalService | null;
  private promptManager: PromptManager;
  private summarizationService: SummarizationService | null;
  private translationService: TranslationService;
  private chatService: ChatService | null;
  private markdownService: MarkdownService | null;
  private extractionService: ExtractionService | null;
  private ocrService: OCRService;
  private cacheService: CacheService;
  private validationService: ValidationService;
  private monitoringService: MonitoringService;
  private documentProcessor: DocumentProcessor;

  constructor(config: {
    apiKeys?: Record<string, string>;
    vectorStore?: {
      provider: 'chroma' | 'qdrant' | 'pinecone' | 'weaviate' | 'faiss';
      url?: string;
      apiKey?: string;
      collection?: string;
    };
    security?: Partial<SecurityConfig>;
  } = {}) {
    this.gateway = new AIGateway(config.security);
    this.securityService = new SecurityService(config.security);
    this.tokenService = tokenManagementService;
    this.promptManager = new PromptManager();
    this.ocrService = new OCRService();
    this.cacheService = new CacheService();
    this.validationService = new ValidationService();
    this.monitoringService = monitoringService;
    this.translationService = new TranslationService();

    const apiKeys = config.apiKeys || {};
    this.embeddingsService = new EmbeddingsService({
      openai: apiKeys.openai,
      google: apiKeys.google
    });

    this.ragPipeline = new RAGPipeline(
      this.embeddingsService,
      config.vectorStore
    );

    this.retrievalService = new RetrievalService(
      this.embeddingsService,
      VectorStoreFactory.create({
        provider: config.vectorStore?.provider || 'faiss',
        url: config.vectorStore?.url || '',
        apiKey: config.vectorStore?.apiKey,
        collection: config.vectorStore?.collection || 'pdfworld',
        dimension: 1536
      })
    );

    this.summarizationService = new SummarizationService(this.ragPipeline);
    this.chatService = new ChatService(this.ragPipeline);
    this.markdownService = new MarkdownService(this.ragPipeline);
    this.extractionService = new ExtractionService(this.ragPipeline);
    this.documentProcessor = new DocumentProcessor(this.embeddingsService);
  }

  async initialize(): Promise<void> {
    if (this.ragPipeline) {
      await this.ragPipeline.initialize();
    }
  }

  // ============================================================
  // Document Operations
  // ============================================================

  async processDocument(input: {
    content: Buffer | string;
    format: string;
    filename: string;
    mimeType: string;
  }): Promise<string> {
    const doc = await this.documentProcessor.processDocument({
      ...input,
      format: input.format as any
    });

    if (this.ragPipeline) {
      await this.ragPipeline.indexDocument(doc.id, doc.content, {
        filename: input.filename,
        format: input.format
      });
    }

    return doc.id;
  }

  // ============================================================
  // AI Features
  // ============================================================

  async summarize(documentId: string, options?: {
    style?: 'concise' | 'detailed' | 'bullet_points';
    maxLength?: number;
  }): Promise<{
    summary: string;
    keyPoints: string[];
  }> {
    if (!this.summarizationService) {
      throw new Error('Summarization service not initialized');
    }

    const result = await this.summarizationService.summarize({
      documentId,
      style: options?.style || 'concise',
      maxLength: options?.maxLength
    });

    return {
      summary: result.summary,
      keyPoints: result.keyPoints
    };
  }

  async translate(text: string, targetLanguage: string): Promise<{
    translatedText: string;
    sourceLanguage: string;
  }> {
    const result = await this.translationService.translate({
      text,
      targetLanguage
    });

    return {
      translatedText: result.translatedText,
      sourceLanguage: result.sourceLanguage
    };
  }

  async chat(documentId: string, message: string): Promise<{
    response: string;
    sources: Array<{ content: string; score: number }>;
  }> {
    if (!this.chatService) {
      throw new Error('Chat service not initialized');
    }

    const result = await this.chatService.chat({
      documentId,
      messages: [{ role: 'user', content: message, timestamp: new Date() }]
    });

    return {
      response: result.message.content,
      sources: result.sources.map(s => ({
        content: s.content,
        score: s.score
      }))
    };
  }

  async convertToMarkdown(documentId: string): Promise<string> {
    if (!this.markdownService) {
      throw new Error('Markdown service not initialized');
    }

    const result = await this.markdownService.convertToMarkdown({
      documentId
    });

    return result.markdown;
  }

  async extractData(documentId: string, fields?: string[]): Promise<Record<string, unknown>> {
    if (!this.extractionService) {
      throw new Error('Extraction service not initialized');
    }

    const result = await this.extractionService.extract({
      documentId,
      fields
    });

    return result.data;
  }

  async classifyDocument(documentId: string, categories: string[]): Promise<{
    category: string;
    confidence: number;
  }> {
    if (!this.extractionService) {
      throw new Error('Extraction service not initialized');
    }

    const result = await this.extractionService.classify({
      documentId,
      categories
    });

    return {
      category: result.category,
      confidence: result.confidence
    };
  }

  async search(query: string, options?: {
    topK?: number;
    documentId?: string;
  }): Promise<Array<{
    content: string;
    score: number;
    metadata: Record<string, unknown>;
  }>> {
    if (!this.retrievalService) {
      throw new Error('Retrieval service not initialized');
    }

    const results = await this.retrievalService.retrieve(query, {
      topK: options?.topK || 5,
      filter: options?.documentId ? { documentId: options.documentId } : undefined
    });

    return results.map(r => ({
      content: r.content,
      score: r.score,
      metadata: r.metadata
    }));
  }

  async ocr(buffer: Buffer, filename: string): Promise<{
    text: string;
    confidence: number;
  }> {
    const result = await this.ocrService.processImage(buffer, filename);
    return {
      text: result.text,
      confidence: result.confidence
    };
  }

  // ============================================================
  // Security
  // ============================================================

  async scanInput(input: string, userId?: string): Promise<{
    isSafe: boolean;
    threats: Array<{ type: string; severity: string; description: string }>;
  }> {
    const result = await this.securityService.scanInput(input, userId);
    return {
      isSafe: result.isSafe,
      threats: result.threats
    };
  }

  // ============================================================
  // Token Management
  // ============================================================

  async getUsage(userId: string): Promise<{
    totalTokens: number;
    totalCost: number;
  }> {
    const usage = await this.tokenService.getUsage(userId);
    return {
      totalTokens: usage.totalTokens,
      totalCost: usage.totalCost
    };
  }

  // ============================================================
  // Monitoring
  // ============================================================

  getMetrics() {
    return this.monitoringService.getMetrics();
  }

  // ============================================================
  // Cache
  // ============================================================

  async getCacheStats(): Promise<{
    size: number;
    hitRate: number;
  }> {
    const stats = await this.cacheService.getStats();
    return {
      size: stats.size,
      hitRate: stats.hitRate
    };
  }

  // ============================================================
  // Getters
  // ============================================================

  getGateway(): AIGateway {
    return this.gateway;
  }

  getEmbeddingsService(): EmbeddingsService {
    return this.embeddingsService;
  }

  getRAGPipeline(): RAGPipeline | null {
    return this.ragPipeline;
  }

  getPromptManager(): PromptManager {
    return this.promptManager;
  }

  getOCRService(): OCRService {
    return this.ocrService;
  }

  getCacheService(): CacheService {
    return this.cacheService;
  }

  getValidationService(): ValidationService {
    return this.validationService;
  }
}

// ============================================================
// Default Instance
// ============================================================

let defaultPlatform: AIPlatform | null = null;

export function createAIPlatform(config?: {
  apiKeys?: Record<string, string>;
  vectorStore?: {
    provider: 'chroma' | 'qdrant' | 'pinecone' | 'weaviate' | 'faiss';
    url?: string;
    apiKey?: string;
    collection?: string;
  };
  security?: Partial<SecurityConfig>;
}): AIPlatform {
  const platform = new AIPlatform(config);
  defaultPlatform = platform;
  return platform;
}

export function getAIPlatform(): AIPlatform {
  if (!defaultPlatform) {
    defaultPlatform = new AIPlatform();
  }
  return defaultPlatform;
}

// ============================================================
// Exports
// ============================================================

export {
  AIGateway,
  ModelRouter,
  aiGateway,
  SecurityService,
  LLMProviderFactory,
  OpenAIProvider,
  AnthropicProvider,
  OllamaProvider,
  GrokProvider,
  TokenManagementService,
  tokenManagementService,
  ChunkingEngine,
  EmbeddingsService,
  VectorStoreFactory,
  InMemoryVectorStore,
  ChromaVectorStore,
  RAGPipeline,
  RetrievalService,
  PromptManager,
  SummarizationService,
  TranslationService,
  ChatService,
  MarkdownService,
  ExtractionService,
  OCRService,
  CacheService,
  ValidationService,
  MonitoringService,
  monitoringService,
  DocumentProcessor
};

export default AIPlatform;

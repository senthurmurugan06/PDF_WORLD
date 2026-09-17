// ============================================================
// PDFWorld AI Platform - RAG Pipeline
// ============================================================


import { 
  RAGRequest, 
  RAGResponse, 
  RAGSource, 
  DocumentChunk,
  
  
} from '../types';
import { ChunkingEngine } from '../chunking/ChunkingEngine';
import { EmbeddingsService } from '../embeddings/EmbeddingsService';
import { VectorStore, VectorStoreFactory } from '../vectorstore/VectorStoreService';
import { PromptManager } from '../prompts/PromptManager';

// ============================================================
// RAG Pipeline
// ============================================================

export class RAGPipeline {
  private chunkingEngine: ChunkingEngine;
  private embeddingsService: EmbeddingsService;
  private vectorStore: VectorStore;
  private promptManager: PromptManager;
  private documentChunks: Map<string, DocumentChunk[]>;

  constructor(
    embeddingsService: EmbeddingsService,
    vectorStoreConfig?: {
      provider: 'chroma' | 'qdrant' | 'pinecone' | 'weaviate' | 'faiss';
      url?: string;
      apiKey?: string;
      collection?: string;
    }
  ) {
    this.chunkingEngine = new ChunkingEngine();
    this.embeddingsService = embeddingsService;
    this.vectorStore = VectorStoreFactory.create({
      provider: vectorStoreConfig?.provider || 'faiss',
      url: vectorStoreConfig?.url || '',
      apiKey: vectorStoreConfig?.apiKey,
      collection: vectorStoreConfig?.collection || 'pdfworld',
      dimension: embeddingsService.getDimension()
    });
    this.promptManager = new PromptManager();
    this.documentChunks = new Map();
  }

  async initialize(): Promise<void> {
    await this.vectorStore.initialize();
  }

  async indexDocument(
    documentId: string,
    content: string,
    metadata: Record<string, unknown> = {}
  ): Promise<number> {
    const chunks = await this.chunkingEngine.chunkDocument(documentId, content);
    
    const texts = chunks.map(chunk => chunk.content);
    const embeddingResponse = await this.embeddingsService.embed({ texts });
    
    const vectors = embeddingResponse.embeddings;
    const chunkMetadata = chunks.map((chunk, _index) => ({
      ...metadata,
      ...chunk.metadata,
      content: chunk.content,
      documentId,
      chunkId: chunk.id,
      chunkIndex: chunk.index
    }));

    await this.vectorStore.addVectors(vectors, chunkMetadata);
    
    chunks.forEach((chunk, index) => {
      chunk.embedding = vectors[index];
    });
    this.documentChunks.set(documentId, chunks);

    return chunks.length;
  }

  async query(request: RAGRequest): Promise<RAGResponse> {
    const startTime = Date.now();
    
    const queryEmbedding = await this.embeddingsService.embedSingle(request.query);
    
    const searchResults = await this.vectorStore.search({
      query: queryEmbedding.vector,
      topK: request.topK || 5,
      filter: request.documentId ? { documentId: request.documentId } : undefined,
      includeMetadata: true
    });

    const sources: RAGSource[] = searchResults.map(result => ({
      chunkId: result.id,
      documentId: (result.metadata.documentId as string) || '',
      content: result.content,
      score: result.score,
      metadata: result.metadata
    }));

    const context = sources.map(s => s.content).join('\n\n');
    
    const prompt = this.promptManager.buildRAGPrompt(request.query, context);
    
    const llmResponse = await this.generateResponse(prompt, request);
    
    const latencyMs = Date.now() - startTime;
    const confidence = sources.length > 0 
      ? sources.reduce((sum, s) => sum + s.score, 0) / sources.length 
      : 0;

    return {
      answer: llmResponse,
      sources,
      tokensUsed: prompt.length + llmResponse.length,
      model: 'gpt-3.5-turbo',
      latencyMs,
      confidence
    };
  }

  async retrieveRelevantChunks(
    query: string,
    topK: number = 5,
    filter?: Record<string, unknown>
  ): Promise<RAGSource[]> {
    const queryEmbedding = await this.embeddingsService.embedSingle(query);
    
    const searchResults = await this.vectorStore.search({
      query: queryEmbedding.vector,
      topK,
      filter,
      includeMetadata: true
    });

    return searchResults.map(result => ({
      chunkId: result.id,
      documentId: (result.metadata.documentId as string) || '',
      content: result.content,
      score: result.score,
      metadata: result.metadata
    }));
  }

  async deleteDocument(documentId: string): Promise<void> {
    const chunks = this.documentChunks.get(documentId);
    if (chunks) {
      const ids = chunks.map(c => c.id);
      await this.vectorStore.delete(ids);
      this.documentChunks.delete(documentId);
    }
  }

  async getDocumentChunks(documentId: string): Promise<DocumentChunk[]> {
    return this.documentChunks.get(documentId) || [];
  }

  async getVectorCount(): Promise<number> {
    return this.vectorStore.getCount();
  }

  private async generateResponse(
    prompt: string, 
    request: RAGRequest
  ): Promise<string> {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [{ role: 'user', content: prompt }],
          temperature: request.temperature || 0.7,
          max_tokens: request.maxTokens || 1000
        })
      });

      if (!response.ok) {
        throw new Error('LLM request failed');
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (error) {
      return 'I apologize, but I encountered an error processing your request. Please try again.';
    }
  }

  async close(): Promise<void> {
    await this.vectorStore.close();
  }
}

export default RAGPipeline;

// ============================================================
// PDFWorld AI Platform - Embeddings Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { 
  AIProvider, 
  EmbeddingVector, 
  EmbeddingRequest, 
  EmbeddingResponse 
} from '../types';
import { LLMProviderFactory, BaseLLMProvider } from '../models/LLMProviders';

// ============================================================
// Embeddings Cache
// ============================================================

class EmbeddingsCache {
  private cache: Map<string, EmbeddingVector>;
  private maxSize: number;

  constructor(maxSize: number = 10000) {
    this.cache = new Map();
    this.maxSize = maxSize;
  }

  get(key: string): EmbeddingVector | undefined {
    return this.cache.get(key);
  }

  set(key: string, embedding: EmbeddingVector): void {
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
    this.cache.set(key, embedding);
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }
}

// ============================================================
// Embeddings Service
// ============================================================

export class EmbeddingsService {
  private providers: Map<AIProvider, BaseLLMProvider>;
  private cache: EmbeddingsCache;
  private defaultProvider: AIProvider;
  private dimension: number;

  constructor(apiKeys: Partial<Record<AIProvider, string>>) {
    this.providers = new Map();
    this.cache = new EmbeddingsCache();
    this.defaultProvider = 'openai';
    this.dimension = 1536;

    if (apiKeys.openai) {
      const config = {
        provider: 'openai' as AIProvider,
        model: 'text-embedding-ada-002',
        maxTokens: 8191,
        temperature: 0,
        tier: 'small' as const,
        capabilities: ['embedding' as const],
        costPerInputToken: 0.0000001,
        costPerOutputToken: 0
      };
      this.providers.set('openai', LLMProviderFactory.create(config, apiKeys.openai));
    }

    if (apiKeys.google) {
      const config = {
        provider: 'google' as AIProvider,
        model: 'text-embedding-004',
        maxTokens: 2048,
        temperature: 0,
        tier: 'small' as const,
        capabilities: ['embedding' as const],
        costPerInputToken: 0.0000001,
        costPerOutputToken: 0
      };
      this.providers.set('google', LLMProviderFactory.create(config, apiKeys.google));
    }
  }

  async embed(request: EmbeddingRequest): Promise<EmbeddingResponse> {
    const provider = request.provider || this.defaultProvider;
    const texts = request.texts;

    const cachedEmbeddings: EmbeddingVector[] = [];
    const textsToEmbed: string[] = [];
    const textIndices: number[] = [];

    texts.forEach((text, index) => {
      const cacheKey = this.getCacheKey(text, provider);
      const cached = this.cache.get(cacheKey);
      if (cached) {
        cachedEmbeddings.push(cached);
      } else {
        textsToEmbed.push(text);
        textIndices.push(index);
      }
    });

    let newEmbeddings: EmbeddingVector[] = [];
    if (textsToEmbed.length > 0) {
      newEmbeddings = await this.embedTexts(textsToEmbed, provider);
      
      newEmbeddings.forEach((embedding, index) => {
        const cacheKey = this.getCacheKey(textsToEmbed[index], provider);
        this.cache.set(cacheKey, embedding);
      });
    }

    const allEmbeddings: EmbeddingVector[] = new Array(texts.length);
    
    cachedEmbeddings.forEach((embedding, index) => {
      const originalIndex = texts.findIndex(text => 
        this.getCacheKey(text, provider) === this.getCacheKey(texts[index], provider)
      );
      if (originalIndex !== -1) {
        allEmbeddings[originalIndex] = embedding;
      }
    });

    let newIndex = 0;
    textIndices.forEach(originalIndex => {
      allEmbeddings[originalIndex] = newEmbeddings[newIndex++];
    });

    return {
      embeddings: allEmbeddings,
      tokensUsed: textsToEmbed.join('').length,
      model: request.model || 'text-embedding-ada-002',
      provider
    };
  }

  private async embedTexts(texts: string[], provider: AIProvider): Promise<EmbeddingVector[]> {
    const providerInstance = this.providers.get(provider);
    if (!providerInstance) {
      throw new Error(`Provider ${provider} not configured`);
    }

    const vectors = await providerInstance.embed(texts);

    return vectors.map((vector, _index) => ({
      id: uuidv4(),
      vector,
      dimension: vector.length,
      model: 'text-embedding-ada-002',
      provider
    }));
  }

  async embedSingle(text: string, provider?: AIProvider): Promise<EmbeddingVector> {
    const response = await this.embed({
      texts: [text],
      provider: provider || this.defaultProvider
    });
    return response.embeddings[0];
  }

  cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error('Vectors must have the same length');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  private getCacheKey(text: string, provider: AIProvider): string {
    return `${provider}:${text.substring(0, 100)}`;
  }

  getDimension(): number {
    return this.dimension;
  }

  setDefaultProvider(provider: AIProvider): void {
    this.defaultProvider = provider;
  }

  getProviders(): AIProvider[] {
    return Array.from(this.providers.keys());
  }

  clearCache(): void {
    this.cache.clear();
  }

  getCacheSize(): number {
    return this.cache.size();
  }
}

export default EmbeddingsService;

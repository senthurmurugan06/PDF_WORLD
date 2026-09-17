// ============================================================
// PDFWorld AI Platform - Retrieval Service
// ============================================================

import { RAGSource, VectorSearchResult } from '../types';
import { EmbeddingsService } from '../embeddings/EmbeddingsService';
import { VectorStore } from '../vectorstore/VectorStoreService';

// ============================================================
// Retrieval Strategies
// ============================================================

export type RetrievalStrategy = 
  | 'similarity'
  | 'mmr'
  | 'hybrid'
  | 'multi_query';

export interface RetrievalConfig {
  strategy: RetrievalStrategy;
  topK: number;
  similarityThreshold: number;
  mmrLambda: number;
  enableReranking: boolean;
}

// ============================================================
// Retrieval Service
// ============================================================

export class RetrievalService {
  private embeddingsService: EmbeddingsService;
  private vectorStore: VectorStore;
  private config: RetrievalConfig;

  constructor(
    embeddingsService: EmbeddingsService,
    vectorStore: VectorStore,
    config: Partial<RetrievalConfig> = {}
  ) {
    this.embeddingsService = embeddingsService;
    this.vectorStore = vectorStore;
    this.config = {
      strategy: config.strategy || 'similarity',
      topK: config.topK || 5,
      similarityThreshold: config.similarityThreshold || 0.7,
      mmrLambda: config.mmrLambda || 0.5,
      enableReranking: config.enableReranking ?? false
    };
  }

  async retrieve(
    query: string,
    options: {
      topK?: number;
      filter?: Record<string, unknown>;
      strategy?: RetrievalStrategy;
    } = {}
  ): Promise<RAGSource[]> {
    const strategy = options.strategy || this.config.strategy;
    const topK = options.topK || this.config.topK;

    switch (strategy) {
      case 'similarity':
        return this.similarityRetrieval(query, topK, options.filter);
      case 'mmr':
        return this.mmrRetrieval(query, topK, options.filter);
      case 'hybrid':
        return this.hybridRetrieval(query, topK, options.filter);
      case 'multi_query':
        return this.multiQueryRetrieval(query, topK, options.filter);
      default:
        return this.similarityRetrieval(query, topK, options.filter);
    }
  }

  // ============================================================
  // Similarity Retrieval
  // ============================================================

  private async similarityRetrieval(
    query: string,
    topK: number,
    filter?: Record<string, unknown>
  ): Promise<RAGSource[]> {
    const queryEmbedding = await this.embeddingsService.embedSingle(query);
    
    const results = await this.vectorStore.search({
      query: queryEmbedding.vector,
      topK,
      filter,
      includeMetadata: true
    });

    return results
      .filter(r => r.score >= this.config.similarityThreshold)
      .map(r => this.transformResult(r));
  }

  // ============================================================
  // MMR Retrieval (Maximal Marginal Relevance)
  // ============================================================

  private async mmrRetrieval(
    query: string,
    topK: number,
    filter?: Record<string, unknown>
  ): Promise<RAGSource[]> {
    const queryEmbedding = await this.embeddingsService.embedSingle(query);
    
    const candidateResults = await this.vectorStore.search({
      query: queryEmbedding.vector,
      topK: topK * 3,
      filter,
      includeMetadata: true
    });

    if (candidateResults.length === 0) return [];

    const selected: VectorSearchResult[] = [candidateResults[0]];
    const remaining = candidateResults.slice(1);

    while (selected.length < topK && remaining.length > 0) {
      let bestIndex = 0;
      let bestScore = -Infinity;

      for (let i = 0; i < remaining.length; i++) {
        const relevance = remaining[i].score;
        
        let maxSimilarity = 0;
        for (const s of selected) {
          const sim = this.cosineSimilarity(
            remaining[i].metadata.vector as number[] || [],
            (s.metadata.vector as number[]) || []
          );
          maxSimilarity = Math.max(maxSimilarity, sim);
        }

        const mmrScore = this.config.mmrLambda * relevance - 
                        (1 - this.config.mmrLambda) * maxSimilarity;

        if (mmrScore > bestScore) {
          bestScore = mmrScore;
          bestIndex = i;
        }
      }

      selected.push(remaining[bestIndex]);
      remaining.splice(bestIndex, 1);
    }

    return selected.map(r => this.transformResult(r));
  }

  // ============================================================
  // Hybrid Retrieval
  // ============================================================

  private async hybridRetrieval(
    query: string,
    topK: number,
    filter?: Record<string, unknown>
  ): Promise<RAGSource[]> {
    const semanticResults = await this.similarityRetrieval(query, topK, filter);
    
    const keywordResults = await this.keywordSearch(query, topK, filter);
    
    const merged = this.mergeResults(semanticResults, keywordResults);
    
    return merged.slice(0, topK);
  }

  // ============================================================
  // Multi-Query Retrieval
  // ============================================================

  private async multiQueryRetrieval(
    query: string,
    topK: number,
    filter?: Record<string, unknown>
  ): Promise<RAGSource[]> {
    const expandedQueries = await this.expandQuery(query);
    
    const allResults: RAGSource[] = [];
    
    for (const expandedQuery of expandedQueries) {
      const results = await this.similarityRetrieval(expandedQuery, topK, filter);
      allResults.push(...results);
    }

    const uniqueResults = this.deduplicateResults(allResults);
    
    return uniqueResults
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  // ============================================================
  // Helper Methods
  // ============================================================

  private async keywordSearch(
    query: string,
    topK: number,
    filter?: Record<string, unknown>
  ): Promise<RAGSource[]> {
    const keywords = query.toLowerCase().split(/\s+/);
    
    const results = await this.vectorStore.search({
      query: query,
      topK: topK * 2,
      filter,
      includeMetadata: true
    });

    return results
      .filter(r => {
        const content = r.content.toLowerCase();
        return keywords.some(kw => content.includes(kw));
      })
      .slice(0, topK)
      .map(r => this.transformResult(r));
  }

  private mergeResults(
    semanticResults: RAGSource[],
    keywordResults: RAGSource[]
  ): RAGSource[] {
    const mergedMap = new Map<string, RAGSource>();
    
    for (const result of semanticResults) {
      mergedMap.set(result.chunkId, {
        ...result,
        score: result.score * 0.7
      });
    }
    
    for (const result of keywordResults) {
      const existing = mergedMap.get(result.chunkId);
      if (existing) {
        existing.score += result.score * 0.3;
      } else {
        mergedMap.set(result.chunkId, {
          ...result,
          score: result.score * 0.3
        });
      }
    }

    return Array.from(mergedMap.values());
  }

  private async expandQuery(query: string): Promise<string[]> {
    const expanded = [query];
    
    const variations = [
      `What is ${query}?`,
      `How to ${query}?`,
      `Explain ${query}`
    ];
    
    expanded.push(...variations);
    
    return expanded;
  }

  private deduplicateResults(results: RAGSource[]): RAGSource[] {
    const seen = new Set<string>();
    return results.filter(r => {
      if (seen.has(r.chunkId)) return false;
      seen.add(r.chunkId);
      return true;
    });
  }

  private transformResult(result: VectorSearchResult): RAGSource {
    return {
      chunkId: result.id,
      documentId: (result.metadata.documentId as string) || '',
      content: result.content,
      score: result.score,
      metadata: result.metadata
    };
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length === 0 || b.length === 0) return 0;
    if (a.length !== b.length) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
  }

  getConfig(): RetrievalConfig {
    return { ...this.config };
  }

  updateConfig(config: Partial<RetrievalConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

export default RetrievalService;

// ============================================================
// PDFWorld AI Platform - Vector Store Service
// ============================================================


import { 
  VectorStoreConfig, 
  
  VectorSearchRequest, 
  VectorSearchResult,
  EmbeddingVector,
  
} from '../types';

// ============================================================
// Vector Store Interface
// ============================================================

export interface VectorStore {
  initialize(): Promise<void>;
  addVectors(vectors: EmbeddingVector[], metadata: Record<string, unknown>[]): Promise<void>;
  search(request: VectorSearchRequest): Promise<VectorSearchResult[]>;
  delete(ids: string[]): Promise<void>;
  update(id: string, vector: number[], metadata?: Record<string, unknown>): Promise<void>;
  getCount(): Promise<number>;
  close(): Promise<void>;
}

// ============================================================
// In-Memory Vector Store (FAISS-like)
// ============================================================

export class InMemoryVectorStore implements VectorStore {
  private vectors: Map<string, { vector: number[]; metadata: Record<string, unknown> }>;
  private dimension: number;

  constructor(dimension: number = 1536) {
    this.vectors = new Map();
    this.dimension = dimension;
  }

  async initialize(): Promise<void> {
    this.vectors.clear();
  }

  async addVectors(
    vectors: EmbeddingVector[], 
    metadata: Record<string, unknown>[]
  ): Promise<void> {
    vectors.forEach((embedding, index) => {
      this.vectors.set(embedding.id, {
        vector: embedding.vector,
        metadata: metadata[index] || {}
      });
    });
  }

  async search(request: VectorSearchRequest): Promise<VectorSearchResult[]> {
    const queryVector = typeof request.query === 'string' 
      ? await this.textToVector(request.query)
      : request.query;

    const results: VectorSearchResult[] = [];

    this.vectors.forEach((entry, id) => {
      const score = this.cosineSimilarity(queryVector, entry.vector);
      results.push({
        id,
        score,
        content: entry.metadata.content as string || '',
        metadata: entry.metadata
      });
    });

    results.sort((a, b) => b.score - a.score);
    return results.slice(0, request.topK);
  }

  async delete(ids: string[]): Promise<void> {
    ids.forEach(id => this.vectors.delete(id));
  }

  async update(
    id: string, 
    vector: number[], 
    metadata?: Record<string, unknown>
  ): Promise<void> {
    const existing = this.vectors.get(id);
    if (existing) {
      this.vectors.set(id, {
        vector,
        metadata: metadata || existing.metadata
      });
    }
  }

  async getCount(): Promise<number> {
    return this.vectors.size;
  }

  async close(): Promise<void> {
    this.vectors.clear();
  }

  private cosineSimilarity(a: number[], b: number[]): number {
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

  private async textToVector(text: string): Promise<number[]> {
    const vector = new Array(this.dimension).fill(0);
    for (let i = 0; i < text.length && i < this.dimension; i++) {
      vector[i % this.dimension] = text.charCodeAt(i) / 255;
    }
    return vector;
  }
}

// ============================================================
// Chroma Vector Store
// ============================================================

export class ChromaVectorStore implements VectorStore {
  private config: VectorStoreConfig;
  private baseUrl: string;

  constructor(config: VectorStoreConfig) {
    this.config = config;
    this.baseUrl = config.url || 'http://localhost:8000';
  }

  async initialize(): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/api/v1/collections/${this.config.collection}`, {
        method: 'GET',
        headers: this.getHeaders()
      });
    } catch {
      await fetch(`${this.baseUrl}/api/v1/collections`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          name: this.config.collection,
          metadata: { dimension: this.config.dimension }
        })
      });
    }
  }

  async addVectors(
    vectors: EmbeddingVector[], 
    metadata: Record<string, unknown>[]
  ): Promise<void> {
    await fetch(`${this.baseUrl}/api/v1/collections/${this.config.collection}/add`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({
        ids: vectors.map(v => v.id),
        embeddings: vectors.map(v => v.vector),
        metadatas: metadata,
        documents: metadata.map(m => m.content as string || '')
      })
    });
  }

  async search(request: VectorSearchRequest): Promise<VectorSearchResult[]> {
    const queryVector = typeof request.query === 'string'
      ? await this.textToVector(request.query)
      : request.query;

    const response = await fetch(
      `${this.baseUrl}/api/v1/collections/${this.config.collection}/query`,
      {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          query_embeddings: [queryVector],
          n_results: request.topK,
          where: request.filter
        })
      }
    );

    const data = await response.json();
    
    return data.ids[0].map((id: string, index: number) => ({
      id,
      score: 1 - data.distances[0][index],
      content: data.documents[0][index],
      metadata: data.metadatas[0][index]
    }));
  }

  async delete(ids: string[]): Promise<void> {
    await fetch(`${this.baseUrl}/api/v1/collections/${this.config.collection}/delete`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ ids })
    });
  }

  async update(
    id: string, 
    vector: number[], 
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await fetch(`${this.baseUrl}/api/v1/collections/${this.config.collection}/update`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({
        ids: [id],
        embeddings: [vector],
        metadatas: metadata ? [metadata] : undefined
      })
    });
  }

  async getCount(): Promise<number> {
    const response = await fetch(
      `${this.baseUrl}/api/v1/collections/${this.config.collection}/count`,
      { headers: this.getHeaders() }
    );
    return response.json();
  }

  async close(): Promise<void> {}

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (this.config.apiKey) {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`;
    }
    return headers;
  }

  private async textToVector(text: string): Promise<number[]> {
    const vector = new Array(this.config.dimension).fill(0);
    for (let i = 0; i < text.length && i < this.config.dimension; i++) {
      vector[i % this.config.dimension] = text.charCodeAt(i) / 255;
    }
    return vector;
  }
}

// ============================================================
// Vector Store Factory
// ============================================================

export class VectorStoreFactory {
  static create(config: VectorStoreConfig): VectorStore {
    switch (config.provider) {
      case 'faiss':
        return new InMemoryVectorStore(config.dimension);
      case 'chroma':
        return new ChromaVectorStore(config);
      case 'qdrant':
        return new ChromaVectorStore(config);
      case 'pinecone':
        return new ChromaVectorStore(config);
      case 'weaviate':
        return new ChromaVectorStore(config);
      default:
        return new InMemoryVectorStore(config.dimension);
    }
  }
}

export default VectorStoreFactory;

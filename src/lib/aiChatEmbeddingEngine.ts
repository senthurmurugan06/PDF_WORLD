// ============================================================
// AI Chat - Embedding Engine (Future-ready interface)
// ============================================================

import type { IEmbeddingEngine } from "@/types/aiChat";

/**
 * EmbeddingEngine provides an interface for generating vector embeddings.
 * Currently uses a simple TF-IDF fallback for browser-based operation.
 * Can be extended to use actual embedding APIs (OpenAI, Cohere, etc.)
 */
export function createEmbeddingEngine(): IEmbeddingEngine {
  const generateEmbedding = async (text: string): Promise<number[]> => {
    // Simple character frequency-based embedding for browser use
    // In production, this would call an embedding API
    const embedding = new Array(128).fill(0);
    const words = text.toLowerCase().split(/\s+/);

    for (const word of words) {
      for (let i = 0; i < word.length && i < 128; i++) {
        embedding[i] += word.charCodeAt(i) / 1000;
      }
    }

    // Normalize
    const norm = Math.sqrt(embedding.reduce((sum, v) => sum + v * v, 0));
    if (norm > 0) {
      for (let i = 0; i < embedding.length; i++) {
        embedding[i] /= norm;
      }
    }

    return embedding;
  };

  const generateEmbeddings = async (texts: string[]): Promise<number[][]> => {
    const embeddings: number[][] = [];
    for (const text of texts) {
      embeddings.push(await generateEmbedding(text));
    }
    return embeddings;
  };

  const cosineSimilarity = (a: number[], b: number[]): number => {
    if (a.length !== b.length) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    return denominator > 0 ? dotProduct / denominator : 0;
  };

  return {
    generateEmbedding,
    generateEmbeddings,
    cosineSimilarity,
  };
}

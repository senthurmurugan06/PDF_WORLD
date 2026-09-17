// ============================================================
// AI Chat - Vector Search Engine (BM25/Keyword-based Browser RAG)
// ============================================================

import type {
  DocumentChunk,
  IVectorSearchEngine,
  SearchIndex,
  SearchResult,
} from "@/types/aiChat";

export function createVectorSearchEngine(): IVectorSearchEngine {
  const buildIndex = (chunks: DocumentChunk[]): SearchIndex => {
    const tfidf = new Map<string, Map<string, number>>();
    const documentFrequency = new Map<string, number>();
    const totalDocuments = chunks.length;

    // Build TF-IDF index
    for (const chunk of chunks) {
      const terms = tokenize(chunk.text);
      const termFreq = new Map<string, number>();

      for (const term of terms) {
        termFreq.set(term, (termFreq.get(term) || 0) + 1);
      }

      // Calculate TF
      const maxFreq = Math.max(...Array.from(termFreq.values()), 1);
      for (const [term, freq] of termFreq) {
        const tf = 0.5 + 0.5 * (freq / maxFreq);

        if (!tfidf.has(term)) {
          tfidf.set(term, new Map());
        }
        tfidf.get(term)!.set(chunk.id, tf);
      }

      // Track document frequency
      const uniqueTerms = new Set(terms);
      for (const term of uniqueTerms) {
        documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
      }
    }

    return {
      chunks,
      tfidf,
      documentFrequency,
      totalDocuments,
    };
  };

  const search = (query: string, index: SearchIndex, topK: number): SearchResult[] => {
    const queryTerms = tokenize(query);
    const scores = new Map<string, number>();

    // BM25 parameters
    const k1 = 1.5;
    const b = 0.75;

    // Average document length
    const avgDocLength =
      index.chunks.reduce((sum, c) => sum + c.text.length, 0) /
      Math.max(index.chunks.length, 1);

    for (const term of queryTerms) {
      const termPosting = index.tfidf.get(term);
      if (!termPosting) continue;

      const df = index.documentFrequency.get(term) || 0;
      const idf = Math.log(
        (index.totalDocuments - df + 0.5) / (df + 0.5) + 1
      );

      for (const [chunkId, tf] of termPosting) {
        const chunk = index.chunks.find((c) => c.id === chunkId);
        if (!chunk) continue;

        const docLen = chunk.text.length;
        const normalizedTf =
          (tf * (k1 + 1)) /
          (tf + k1 * (1 - b + b * (docLen / avgDocLength)));

        const score = idf * normalizedTf;
        scores.set(chunkId, (scores.get(chunkId) || 0) + score);
      }
    }

    // Boost for exact phrase matches
    const exactPhrase = query.toLowerCase();
    for (const chunk of index.chunks) {
      if (chunk.text.toLowerCase().includes(exactPhrase)) {
        const currentScore = scores.get(chunk.id) || 0;
        scores.set(chunk.id, currentScore * 1.5);
      }
    }

    // Sort by score and return top K
    const results: SearchResult[] = [];
    for (const [chunkId, score] of scores) {
      const chunk = index.chunks.find((c) => c.id === chunkId);
      if (chunk) {
        results.push({ chunk, score });
      }
    }

    results.sort((a, b) => b.score - a.score);

    // Normalize scores to 0-1 range
    if (results.length > 0) {
      const maxScore = results[0].score;
      for (const result of results) {
        result.score = maxScore > 0 ? result.score / maxScore : 0;
      }
    }

    return results.slice(0, topK);
  };

  return {
    buildIndex,
    search,
  };
}

// ============================================================
// Tokenization
// ============================================================

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for",
  "of", "with", "by", "from", "is", "was", "are", "were", "be", "been",
  "being", "have", "has", "had", "do", "does", "did", "will", "would",
  "could", "should", "may", "might", "must", "shall", "can", "need",
  "this", "that", "these", "those", "it", "its", "not", "no", "nor",
  "if", "then", "else", "when", "where", "how", "what", "which", "who",
  "whom", "whose", "why", "all", "each", "every", "both", "few", "more",
  "most", "other", "some", "such", "than", "too", "very", "just",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((term) => term.length > 2 && !STOP_WORDS.has(term));
}

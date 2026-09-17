// ============================================================
// AI Chat - Citation Engine
// ============================================================

import type {
  Citation,
  DocumentChunk,
  ICitationEngine,
  SearchResult,
} from "@/types/aiChat";

let citationIdCounter = 0;

function generateCitationId(): string {
  return `cite_${Date.now()}_${++citationIdCounter}`;
}

export function createCitationEngine(): ICitationEngine {
  const extractCitations = (
    answer: string,
    _chunks: DocumentChunk[],
    searchResults: SearchResult[]
  ): Citation[] => {
    const citations: Citation[] = [];
    const usedChunks = new Set<string>();

    // Find chunks that are referenced in the answer
    for (const result of searchResults) {
      const chunk = result.chunk;
      if (usedChunks.has(chunk.id)) continue;

      // Check if any content from this chunk appears in the answer
      const snippet = findBestSnippet(chunk.text, answer);
      if (snippet) {
        citations.push({
          id: generateCitationId(),
          pageNumber: chunk.pageNumber,
          textSnippet: snippet,
          chunkId: chunk.id,
          relevanceScore: result.score,
          startOffset: answer.toLowerCase().indexOf(snippet.toLowerCase().slice(0, 20)),
          endOffset: answer.toLowerCase().indexOf(snippet.toLowerCase().slice(0, 20)) + snippet.length,
        });
        usedChunks.add(chunk.id);
      }
    }

    // If no citations found but we have search results, add top results
    if (citations.length === 0 && searchResults.length > 0) {
      for (const result of searchResults.slice(0, 3)) {
        const chunk = result.chunk;
        const snippet = chunk.text.substring(0, 150) + (chunk.text.length > 150 ? "..." : "");
        citations.push({
          id: generateCitationId(),
          pageNumber: chunk.pageNumber,
          textSnippet: snippet,
          chunkId: chunk.id,
          relevanceScore: result.score,
          startOffset: -1,
          endOffset: -1,
        });
      }
    }

    return citations;
  };

  const highlightCitations = (text: string, citations: Citation[]): string => {
    let highlighted = text;

    for (const citation of citations) {
      if (citation.startOffset >= 0 && citation.endOffset > citation.startOffset) {
        const before = highlighted.substring(0, citation.startOffset);
        const match = highlighted.substring(citation.startOffset, citation.endOffset);
        const after = highlighted.substring(citation.endOffset);
        highlighted = `${before}<mark class="bg-yellow-200 dark:bg-yellow-800 px-0.5 rounded cursor-pointer" data-citation="${citation.id}">${match}</mark>${after}`;
      }
    }

    return highlighted;
  };

  const findBestSnippet = (chunkText: string, answer: string): string | null => {
    const chunkSentences = chunkText.split(/[.!?\n]+/).filter((s) => s.trim().length > 10);
    const answerLower = answer.toLowerCase();

    for (const sentence of chunkSentences) {
      const trimmed = sentence.trim();
      if (trimmed.length < 20) continue;

      // Check if significant portion of sentence appears in answer
      const words = trimmed.split(/\s+/);
      if (words.length < 5) continue;

      const searchPhrase = words.slice(0, 5).join(" ").toLowerCase();
      if (answerLower.includes(searchPhrase)) {
        return trimmed.length > 150 ? trimmed.substring(0, 147) + "..." : trimmed;
      }
    }

    // Fallback: return first meaningful snippet
    const firstSnippet = chunkText.substring(0, 150);
    return firstSnippet.length > 10 ? firstSnippet + "..." : null;
  };

  return {
    extractCitations,
    highlightCitations,
  };
}

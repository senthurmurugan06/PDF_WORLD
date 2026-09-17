// ============================================================
// AI Chat - Chunk Engine (Browser-based RAG)
// ============================================================

import type {
  DocumentChunk,
  IChunkEngine,
  ChunkOptions,
} from "@/types/aiChat";

let chunkIdCounter = 0;

function generateChunkId(): string {
  return `chunk_${Date.now()}_${++chunkIdCounter}`;
}

export function createChunkEngine(): IChunkEngine {
  const chunkText = (text: string, options: ChunkOptions): DocumentChunk[] => {
    const { chunkSize, chunkOverlap } = options;
    const chunks: DocumentChunk[] = [];
    const sentences = splitIntoSentences(text);

    let currentChunk = "";
    let currentStart = 0;
    let pageNumber = 1;

    for (const sentence of sentences) {
      if (currentChunk.length + sentence.length > chunkSize && currentChunk.length > 0) {
        chunks.push({
          id: generateChunkId(),
          text: currentChunk.trim(),
          pageNumber,
          startIndex: currentStart,
          endIndex: currentStart + currentChunk.length,
          tokens: estimateTokens(currentChunk),
          type: "text",
        });

        // Overlap: keep last portion of current chunk
        const overlapText = currentChunk.slice(-chunkOverlap);
        currentStart += currentChunk.length - overlapText.length;
        currentChunk = overlapText + sentence;
      } else {
        currentChunk += sentence;
      }
    }

    // Final chunk
    if (currentChunk.trim().length > 0) {
      chunks.push({
        id: generateChunkId(),
        text: currentChunk.trim(),
        pageNumber,
        startIndex: currentStart,
        endIndex: currentStart + currentChunk.length,
        tokens: estimateTokens(currentChunk),
        type: "text",
      });
    }

    return chunks;
  };

  const chunkPages = (
    pages: { pageNumber: number; text: string }[],
    options: ChunkOptions
  ): DocumentChunk[] => {
    const allChunks: DocumentChunk[] = [];

    for (const page of pages) {
      if (page.text.trim().length === 0) continue;

      const pageChunks = chunkPageText(page.text, page.pageNumber, options);
      allChunks.push(...pageChunks);
    }

    return allChunks;
  };

  const chunkPageText = (
    text: string,
    pageNumber: number,
    options: ChunkOptions
  ): DocumentChunk[] => {
    const { chunkSize } = options;
    const chunks: DocumentChunk[] = [];

    // Detect headings and sections
    const sections = detectSections(text);

    for (const section of sections) {
      if (section.text.length <= chunkSize) {
        chunks.push({
          id: generateChunkId(),
          text: section.text.trim(),
          pageNumber,
          startIndex: section.start,
          endIndex: section.start + section.text.length,
          tokens: estimateTokens(section.text),
          heading: section.heading,
          type: section.type,
        });
      } else {
        // Split large sections
        const subChunks = chunkText(section.text, options);
        for (const subChunk of subChunks) {
          chunks.push({
            ...subChunk,
            pageNumber,
            heading: section.heading,
            type: section.type,
          });
        }
      }
    }

    return chunks;
  };

  const detectSections = (text: string): SectionInfo[] => {
    const sections: SectionInfo[] = [];
    const lines = text.split("\n");

    let currentSection: SectionInfo = {
      heading: undefined,
      text: "",
      start: 0,
      type: "text",
    };

    let offset = 0;

    for (const line of lines) {
      const trimmed = line.trim();

      // Detect headings (lines that are short and don't end with period)
      if (
        trimmed.length > 0 &&
        trimmed.length < 100 &&
        !trimmed.endsWith(".") &&
        !trimmed.endsWith(",") &&
        (/^[A-Z]/.test(trimmed) || /^#{1,6}\s/.test(trimmed))
      ) {
        // Save previous section
        if (currentSection.text.trim().length > 0) {
          sections.push(currentSection);
        }

        currentSection = {
          heading: trimmed.replace(/^#{1,6}\s/, ""),
          text: "",
          start: offset,
          type: "heading",
        };
      } else if (trimmed.length > 0) {
        currentSection.text += line + "\n";
      }

      offset += line.length + 1; // +1 for newline
    }

    // Push final section
    if (currentSection.text.trim().length > 0) {
      sections.push(currentSection);
    }

    return sections;
  };

  return {
    chunkText,
    chunkPages,
  };
}

// ============================================================
// Helpers
// ============================================================

interface SectionInfo {
  heading?: string;
  text: string;
  start: number;
  type: "text" | "table" | "list" | "code" | "heading";
}

function splitIntoSentences(text: string): string[] {
  const sentences: string[] = [];
  const regex = /[^.!?\n]+[.!?]*\s*/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    sentences.push(match[0]);
  }

  // If no sentences found, split by newlines
  if (sentences.length === 0) {
    return text.split("\n").filter((s) => s.trim().length > 0);
  }

  return sentences;
}

function estimateTokens(text: string): number {
  // Rough estimate: ~4 chars per token
  return Math.ceil(text.length / 4);
}

// ============================================================
// PDFWorld AI Platform - Chunking Engine
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { 
  ChunkingConfig, 
  ChunkingStrategy, 
  DocumentChunk, 
  ChunkMetadata 
} from '../types';

// ============================================================
// Chunking Engine
// ============================================================

export class ChunkingEngine {
  private config: ChunkingConfig;

  constructor(config: Partial<ChunkingConfig> = {}) {
    this.config = {
      strategy: config.strategy || 'semantic',
      chunkSize: config.chunkSize || 1000,
      chunkOverlap: config.chunkOverlap || 200,
      minChunkSize: config.minChunkSize || 100,
      maxChunkSize: config.maxChunkSize || 2000,
      respectBoundaries: config.respectBoundaries ?? true
    };
  }

  async chunkDocument(
    documentId: string,
    content: string,
    strategy?: ChunkingStrategy
  ): Promise<DocumentChunk[]> {
    const activeStrategy = strategy || this.config.strategy;

    switch (activeStrategy) {
      case 'semantic':
        return this.semanticChunking(documentId, content);
      case 'page':
        return this.pageChunking(documentId, content);
      case 'heading':
        return this.headingChunking(documentId, content);
      case 'sliding_window':
        return this.slidingWindowChunking(documentId, content);
      case 'fixed_size':
        return this.fixedSizeChunking(documentId, content);
      case 'table':
        return this.tableAwareChunking(documentId, content);
      default:
        return this.semanticChunking(documentId, content);
    }
  }

  // ============================================================
  // Semantic Chunking
  // ============================================================

  private async semanticChunking(
    documentId: string,
    content: string
  ): Promise<DocumentChunk[]> {
    const sentences = this.splitIntoSentences(content);
    const chunks: DocumentChunk[] = [];
    let currentChunk: string[] = [];
    let currentSize = 0;
    let startOffset = 0;

    for (const sentence of sentences) {
      const sentenceSize = sentence.length;

      if (currentSize + sentenceSize > this.config.chunkSize && currentChunk.length > 0) {
        if (currentSize >= this.config.minChunkSize) {
          const chunkContent = currentChunk.join(' ');
          chunks.push(this.createChunk(
            documentId,
            chunkContent,
            chunks.length,
            startOffset,
            startOffset + chunkContent.length,
            this.detectMetadata(chunkContent)
          ));
        }

        const overlapSentences = this.getOverlapSentences(currentChunk);
        currentChunk = overlapSentences;
        currentSize = overlapSentences.join(' ').length;
        startOffset = content.indexOf(sentence);
      }

      currentChunk.push(sentence);
      currentSize += sentenceSize;
    }

    if (currentChunk.length > 0 && currentSize >= this.config.minChunkSize) {
      const chunkContent = currentChunk.join(' ');
      chunks.push(this.createChunk(
        documentId,
        chunkContent,
        chunks.length,
        startOffset,
        startOffset + chunkContent.length,
        this.detectMetadata(chunkContent)
      ));
    }

    return chunks;
  }

  // ============================================================
  // Page Chunking
  // ============================================================

  private async pageChunking(
    documentId: string,
    content: string
  ): Promise<DocumentChunk[]> {
    const pages = content.split(/\f|\n---\n|\nPage \d+\n/);
    const chunks: DocumentChunk[] = [];

    pages.forEach((page, index) => {
      if (page.trim().length >= this.config.minChunkSize) {
        const startOffset = content.indexOf(page);
        chunks.push(this.createChunk(
          documentId,
          page.trim(),
          index,
          startOffset,
          startOffset + page.length,
          {
            pageNumber: index + 1,
            isTable: false,
            isList: false,
            contentType: 'text'
          }
        ));
      }
    });

    return chunks;
  }

  // ============================================================
  // Heading Chunking
  // ============================================================

  private async headingChunking(
    documentId: string,
    content: string
  ): Promise<DocumentChunk[]> {
    const headingPattern = /^#{1,6}\s+.+$/gm;
    const chunks: DocumentChunk[] = [];
    let chunkIndex = 0;

    const headings: Array<{ match: RegExpMatchArray; index: number }> = [];
    let match;

    while ((match = headingPattern.exec(content)) !== null) {
      headings.push({ match, index: match.index });
    }

    for (let i = 0; i < headings.length; i++) {
      const currentHeading = headings[i];
      const nextHeading = headings[i + 1];

      const sectionStart = currentHeading.index;
      const sectionEnd = nextHeading ? nextHeading.index : content.length;
      const sectionContent = content.slice(sectionStart, sectionEnd).trim();

      if (sectionContent.length >= this.config.minChunkSize) {
        chunks.push(this.createChunk(
          documentId,
          sectionContent,
          chunkIndex++,
          sectionStart,
          sectionEnd,
          {
            heading: currentHeading.match[0],
            isTable: false,
            isList: false,
            contentType: 'text'
          }
        ));
      }
    }

    if (chunks.length === 0 && content.trim().length >= this.config.minChunkSize) {
      chunks.push(this.createChunk(
        documentId,
        content.trim(),
        0,
        0,
        content.length,
        this.detectMetadata(content)
      ));
    }

    return chunks;
  }

  // ============================================================
  // Sliding Window Chunking
  // ============================================================

  private async slidingWindowChunking(
    documentId: string,
    content: string
  ): Promise<DocumentChunk[]> {
    const chunks: DocumentChunk[] = [];
    const windowSize = this.config.chunkSize;
    const stride = this.config.chunkSize - this.config.chunkOverlap;

    for (let i = 0; i < content.length; i += stride) {
      const chunkContent = content.slice(i, i + windowSize);
      
      if (chunkContent.length >= this.config.minChunkSize) {
        chunks.push(this.createChunk(
          documentId,
          chunkContent,
          chunks.length,
          i,
          i + chunkContent.length,
          this.detectMetadata(chunkContent)
        ));
      }

      if (i + windowSize >= content.length) break;
    }

    return chunks;
  }

  // ============================================================
  // Fixed Size Chunking
  // ============================================================

  private async fixedSizeChunking(
    documentId: string,
    content: string
  ): Promise<DocumentChunk[]> {
    const chunks: DocumentChunk[] = [];
    const chunkSize = this.config.chunkSize;

    for (let i = 0; i < content.length; i += chunkSize) {
      const chunkContent = content.slice(i, i + chunkSize);
      
      if (chunkContent.length >= this.config.minChunkSize) {
        chunks.push(this.createChunk(
          documentId,
          chunkContent,
          chunks.length,
          i,
          i + chunkContent.length,
          this.detectMetadata(chunkContent)
        ));
      }
    }

    return chunks;
  }

  // ============================================================
  // Table-Aware Chunking
  // ============================================================

  private async tableAwareChunking(
    documentId: string,
    content: string
  ): Promise<DocumentChunk[]> {
    const chunks: DocumentChunk[] = [];
    const tablePattern = /\|.*\|[\s\S]*?\n\|[-:| ]+\|[\s\S]*?(?:\n(?!$)|$)/g;
    const segments: Array<{ content: string; isTable: boolean; start: number }> = [];

    let lastIndex = 0;
    let match;

    while ((match = tablePattern.exec(content)) !== null) {
      if (match.index > lastIndex) {
        segments.push({
          content: content.slice(lastIndex, match.index),
          isTable: false,
          start: lastIndex
        });
      }

      segments.push({
        content: match[0],
        isTable: true,
        start: match.index
      });

      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < content.length) {
      segments.push({
        content: content.slice(lastIndex),
        isTable: false,
        start: lastIndex
      });
    }

    let currentChunk = '';
    let currentStart = 0;
    let chunkIndex = 0;

    for (const segment of segments) {
      if (currentChunk.length + segment.content.length > this.config.chunkSize && currentChunk.length > 0) {
        if (currentChunk.length >= this.config.minChunkSize) {
          chunks.push(this.createChunk(
            documentId,
            currentChunk.trim(),
            chunkIndex++,
            currentStart,
            currentStart + currentChunk.length,
            this.detectMetadata(currentChunk)
          ));
        }
        currentChunk = '';
        currentStart = segment.start;
      }

      currentChunk += segment.content;
    }

    if (currentChunk.length >= this.config.minChunkSize) {
      chunks.push(this.createChunk(
        documentId,
        currentChunk.trim(),
        chunkIndex,
        currentStart,
        currentStart + currentChunk.length,
        this.detectMetadata(currentChunk)
      ));
    }

    return chunks;
  }

  // ============================================================
  // Helper Methods
  // ============================================================

  private splitIntoSentences(text: string): string[] {
    const sentenceEndings = /[.!?]+(?:\s|$)/g;
    const sentences: string[] = [];
    let lastIndex = 0;
    let match;

    while ((match = sentenceEndings.exec(text)) !== null) {
      sentences.push(text.slice(lastIndex, match.index + match[0].length).trim());
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < text.length) {
      sentences.push(text.slice(lastIndex).trim());
    }

    return sentences.filter(s => s.length > 0);
  }

  private getOverlapSentences(sentences: string[]): string[] {
    const overlapCount = Math.ceil(
      (this.config.chunkOverlap / this.config.chunkSize) * sentences.length
    );
    return sentences.slice(-overlapCount || 1);
  }

  private createChunk(
    documentId: string,
    content: string,
    index: number,
    startOffset: number,
    endOffset: number,
    metadata: ChunkMetadata
  ): DocumentChunk {
    return {
      id: uuidv4(),
      documentId,
      content,
      index,
      startOffset,
      endOffset,
      metadata
    };
  }

  private detectMetadata(content: string): ChunkMetadata {
    const isTable = /\|.*\|/.test(content) || /\t.*\t/.test(content);
    const isList = /^\s*[-*+]\s+/m.test(content) || /^\s*\d+\.\s+/m.test(content);
    const contentType = isTable ? 'table' : isList ? 'list' : 'text';

    const headingMatch = content.match(/^(#{1,6}\s+.+)$/m);

    return {
      heading: headingMatch?.[1],
      isTable,
      isList,
      contentType: contentType as 'text' | 'table' | 'list'
    };
  }

  getConfig(): ChunkingConfig {
    return { ...this.config };
  }

  updateConfig(config: Partial<ChunkingConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

export default ChunkingEngine;

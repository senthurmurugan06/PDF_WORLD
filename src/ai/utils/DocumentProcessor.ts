// ============================================================
// PDFWorld AI Platform - Document Processor
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { 
  DocumentInput, 
  ProcessedDocument, 
  
  DocumentMetadata,
  DocumentChunk,
  EmbeddingVector,
  OCRConfig
} from '../types';
import { ChunkingEngine } from '../chunking/ChunkingEngine';
import { EmbeddingsService } from '../embeddings/EmbeddingsService';
import { OCRService } from '../ocr/OCRService';

// ============================================================
// Document Processor
// ============================================================

export class DocumentProcessor {
  private chunkingEngine: ChunkingEngine;
  private embeddingsService: EmbeddingsService;
  private ocrService: OCRService;
  private processedDocuments: Map<string, ProcessedDocument>;

  constructor(
    embeddingsService: EmbeddingsService,
    ocrConfig?: Partial<OCRConfig>
  ) {
    this.chunkingEngine = new ChunkingEngine();
    this.embeddingsService = embeddingsService;
    this.ocrService = new OCRService(ocrConfig);
    this.processedDocuments = new Map();
  }

  async processDocument(input: DocumentInput): Promise<ProcessedDocument> {
    const documentId = uuidv4();

    let content = await this.extractContent(input);

    const ocrApplied = await this.needsOCR(input, content);
    if (ocrApplied) {
      content = await this.applyOCR(input, content);
    }

    const language = await this.detectLanguage(content);

    const chunks = await this.chunkingEngine.chunkDocument(documentId, content);

    const embeddings = await this.generateEmbeddings(chunks);

    const metadata: DocumentMetadata = {
      ...input.metadata,
      language,
      pageCount: this.estimatePageCount(content)
    };

    const processed: ProcessedDocument = {
      id: documentId,
      content,
      chunks,
      embeddings,
      metadata,
      format: input.format,
      processedAt: new Date(),
      ocrApplied,
      language
    };

    this.processedDocuments.set(documentId, processed);

    return processed;
  }

  async processBatch(inputs: DocumentInput[]): Promise<ProcessedDocument[]> {
    const results: ProcessedDocument[] = [];
    
    for (const input of inputs) {
      const processed = await this.processDocument(input);
      results.push(processed);
    }

    return results;
  }

  async getDocument(documentId: string): Promise<ProcessedDocument | undefined> {
    return this.processedDocuments.get(documentId);
  }

  async deleteDocument(documentId: string): Promise<boolean> {
    return this.processedDocuments.delete(documentId);
  }

  async getDocumentChunks(documentId: string): Promise<DocumentChunk[]> {
    const doc = this.processedDocuments.get(documentId);
    return doc?.chunks || [];
  }

  async getDocumentContent(documentId: string): Promise<string> {
    const doc = this.processedDocuments.get(documentId);
    return doc?.content || '';
  }

  private async extractContent(input: DocumentInput): Promise<string> {
    if (typeof input.content === 'string') {
      return input.content;
    }

    switch (input.format) {
      case 'pdf':
        return this.extractFromPDF(input.content);
      case 'docx':
        return this.extractFromDOCX(input.content);
      case 'pptx':
        return this.extractFromPPTX(input.content);
      case 'xlsx':
        return this.extractFromXLSX(input.content);
      case 'txt':
      case 'markdown':
        return input.content.toString('utf-8');
      case 'html':
        return this.extractFromHTML(input.content.toString('utf-8'));
      case 'image':
        return await this.extractFromImage(input.content);
      default:
        return input.content.toString('utf-8');
    }
  }

  private async extractFromPDF(buffer: Buffer): Promise<string> {
    try {
      const pdfModule: any = await import('pdf-parse');
      const pdfParse = pdfModule.default || pdfModule;
      const data = await pdfParse(buffer);
      return data?.text || '';
    } catch {
      return '';
    }
  }

  private async extractFromDOCX(buffer: Buffer): Promise<string> {
    try {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    } catch {
      return '';
    }
  }

  private async extractFromPPTX(_buffer: Buffer): Promise<string> {
    return '[PPTX content extraction not implemented]';
  }

  private async extractFromXLSX(buffer: Buffer): Promise<string> {
    try {
      const XLSX = await import('xlsx');
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      let content = '';
      
      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        content += XLSX.utils.sheet_to_csv(sheet) + '\n\n';
      }
      
      return content;
    } catch {
      return '';
    }
  }

  private async extractFromHTML(html: string): Promise<string> {
    const textOnly = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    
    return textOnly;
  }

  private async extractFromImage(buffer: Buffer): Promise<string> {
    const result = await this.ocrService.processImage(buffer, 'image');
    return result.text;
  }

  private async needsOCR(input: DocumentInput, content: string): Promise<boolean> {
    if (input.format === 'image') return true;
    
    if (input.format === 'pdf') {
      const trimmedContent = content.trim();
      if (trimmedContent.length < 100) return true;
      
      const hasValidText = /[a-zA-Z]{3,}/.test(trimmedContent);
      if (!hasValidText) return true;
    }

    return false;
  }

  private async applyOCR(input: DocumentInput, content: string): Promise<string> {
    if (input.format === 'image') {
      const result = await this.ocrService.processImage(
        input.content as Buffer,
        input.filename
      );
      return result.text;
    }

    if (input.format === 'pdf') {
      const results = await this.ocrService.processPDF(input.content as Buffer);
      return results.map(r => r.text).join('\n\n');
    }

    return content;
  }

  private async generateEmbeddings(
    chunks: DocumentChunk[]
  ): Promise<EmbeddingVector[]> {
    const texts = chunks.map(c => c.content);
    const response = await this.embeddingsService.embed({ texts });
    return response.embeddings;
  }

  private async detectLanguage(content: string): Promise<string> {
    const sample = content.substring(0, 1000).toLowerCase();
    
    const patterns: Record<string, RegExp[]> = {
      'en': [/\b(the|is|are|was|were|have|has|had|will|would|could|should)\b/i],
      'es': [/\b(el|la|los|las|es|son|está|están|tiene|tienen)\b/i],
      'fr': [/\b(le|la|les|est|sont|avoir|être|peut|doit)\b/i],
      'de': [/\b(der|die|das|ist|sind|haben|sein|kann|soll)\b/i],
      'it': [/\b(il|la|gli|le|è|sono|avere|essere|può|deve)\b/i],
      'pt': [/\b(o|a|os|as|é|são|ter|ser|pode|deve)\b/i],
      'ru': [/\b(это|эти|этот|эта|был|была|были|может|должен)\b/i],
      'zh': [/[\u4e00-\u9fa5]/],
      'ja': [/[\u3040-\u309f\u30a0-\u30ff]/],
      'ko': [/[\uac00-\ud7af]/]
    };

    for (const [lang, langPatterns] of Object.entries(patterns)) {
      for (const pattern of langPatterns) {
        if (pattern.test(sample)) {
          return lang;
        }
      }
    }

    return 'en';
  }

  private estimatePageCount(content: string): number {
    const wordsPerPage = 250;
    const wordCount = content.split(/\s+/).length;
    return Math.max(1, Math.ceil(wordCount / wordsPerPage));
  }

  async getStats(): Promise<{
    totalDocuments: number;
    totalChunks: number;
    totalEmbeddings: number;
    averageChunksPerDocument: number;
  }> {
    const docs = Array.from(this.processedDocuments.values());
    const totalChunks = docs.reduce((sum, doc) => sum + doc.chunks.length, 0);
    const totalEmbeddings = docs.reduce((sum, doc) => sum + doc.embeddings.length, 0);

    return {
      totalDocuments: docs.length,
      totalChunks,
      totalEmbeddings,
      averageChunksPerDocument: docs.length > 0 ? totalChunks / docs.length : 0
    };
  }
}

export default DocumentProcessor;

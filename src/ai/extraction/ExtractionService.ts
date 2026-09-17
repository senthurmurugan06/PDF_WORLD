// ============================================================
// PDFWorld AI Platform - Extraction Service
// ============================================================

import { ExtractRequest, ExtractResponse, ExtractionSchema, ClassifyRequest, ClassifyResponse } from '../types';
import { RAGPipeline } from '../rag/RAGPipeline';
import { PromptManager } from '../prompts/PromptManager';

// ============================================================
// Extraction Service
// ============================================================

export class ExtractionService {
  private ragPipeline: RAGPipeline;
  private promptManager: PromptManager;

  constructor(ragPipeline: RAGPipeline) {
    this.ragPipeline = ragPipeline;
    this.promptManager = new PromptManager();
  }

  async extract(request: ExtractRequest): Promise<ExtractResponse> {
    const chunks = await this.ragPipeline.getDocumentChunks(request.documentId);
    
    if (chunks.length === 0) {
      throw new Error('Document not found or not indexed');
    }

    const documentContent = chunks.map(c => c.content).join('\n\n');
    
    const fields = request.fields?.join(', ') || 
                   Object.keys(request.schema?.properties || {}).join(', ') ||
                   'all relevant fields';

    const prompt = this.promptManager.buildExtractPrompt(documentContent, fields);
    
    const response = await this.callLLM(prompt);
    
    const data = this.parseJSON(response);
    const confidence = this.calculateConfidence(data, request.schema);

    return {
      data,
      confidence,
      tokensUsed: prompt.length + response.length
    };
  }

  async extractMetadata(documentId: string): Promise<Record<string, unknown>> {
    const chunks = await this.ragPipeline.getDocumentChunks(documentId);
    
    if (chunks.length === 0) {
      throw new Error('Document not found or not indexed');
    }

    const firstChunk = chunks[0].content.substring(0, 2000);
    
    const prompt = `Extract the following metadata from this document and return as JSON:
- title
- author
- date
- topic
- summary

Document:
${firstChunk}

JSON:`;

    const response = await this.callLLM(prompt);
    return this.parseJSON(response);
  }

  async extractEntities(documentId: string): Promise<Array<{ type: string; value: string }>> {
    const chunks = await this.ragPipeline.getDocumentChunks(documentId);
    
    if (chunks.length === 0) {
      throw new Error('Document not found or not indexed');
    }

    const documentContent = chunks.map(c => c.content).join('\n\n').substring(0, 4000);
    
    const prompt = `Extract all named entities from this text. Return as a JSON array with "type" and "value" fields. Entity types: PERSON, ORGANIZATION, LOCATION, DATE, MONEY, OTHER.

Text:
${documentContent}

JSON:`;

    const response = await this.callLLM(prompt);
    const data = this.parseJSON(response);
    return Array.isArray(data) ? data : [];
  }

  async classify(request: ClassifyRequest): Promise<ClassifyResponse> {
    const chunks = await this.ragPipeline.getDocumentChunks(request.documentId);
    
    if (chunks.length === 0) {
      throw new Error('Document not found or not indexed');
    }

    const documentContent = chunks.map(c => c.content).join('\n\n').substring(0, 4000);
    
    const prompt = this.promptManager.buildClassifyPrompt(
      documentContent,
      request.categories.join(', ')
    );

    const response = await this.callLLM(prompt);
    const category = response.trim();
    
    const scores: Record<string, number> = {};
    request.categories.forEach(cat => {
      scores[cat] = cat.toLowerCase() === category.toLowerCase() ? 1 : 0;
    });

    return {
      category,
      confidence: 0.9,
      scores
    };
  }

  async extractTables(documentId: string): Promise<Array<Record<string, string>[]>> {
    const chunks = await this.ragPipeline.getDocumentChunks(documentId);
    
    if (chunks.length === 0) {
      throw new Error('Document not found or not indexed');
    }

    const documentContent = chunks.map(c => c.content).join('\n\n');
    
    const tableRegex = /\|.+\|\n\|[-:| ]+\|\n(?:\|.+\|\n?)*/g;
    const tables: Array<Record<string, string>[]> = [];
    let match;

    while ((match = tableRegex.exec(documentContent)) !== null) {
      const tableData = this.parseTable(match[0]);
      if (tableData.length > 0) {
        tables.push(tableData);
      }
    }

    return tables;
  }

  private parseTable(tableString: string): Record<string, string>[] {
    const lines = tableString.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];

    const headers = lines[0]
      .split('|')
      .filter(cell => cell.trim())
      .map(cell => cell.trim());

    const rows: Record<string, string>[] = [];

    for (let i = 2; i < lines.length; i++) {
      const cells = lines[i]
        .split('|')
        .filter(cell => cell.trim())
        .map(cell => cell.trim());

      if (cells.length === headers.length) {
        const row: Record<string, string> = {};
        headers.forEach((header, index) => {
          row[header] = cells[index];
        });
        rows.push(row);
      }
    }

    return rows;
  }

  private parseJSON(text: string): Record<string, unknown> {
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return {};
    } catch {
      return {};
    }
  }

  private calculateConfidence(
    data: Record<string, unknown>,
    schema?: ExtractionSchema
  ): number {
    if (!schema) return 0.8;

    const requiredFields = schema.required || [];
    const presentFields = requiredFields.filter(field => data[field] !== undefined);
    
    return requiredFields.length > 0 
      ? presentFields.length / requiredFields.length 
      : 0.8;
  }

  private async callLLM(prompt: string): Promise<string> {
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
          temperature: 0.2,
          max_tokens: 2000
        })
      });

      if (!response.ok) {
        throw new Error('LLM request failed');
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (error) {
      return '{}';
    }
  }
}

export default ExtractionService;

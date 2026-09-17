// ============================================================
// PDFWorld AI Platform - Summarization Service
// ============================================================


import { RAGPipeline } from '../rag/RAGPipeline';
import { PromptManager } from '../prompts/PromptManager';
import type { SummarizeRequest, SummarizeResponse } from '../types';

// ============================================================
// Summarization Service
// ============================================================

export class SummarizationService {
  private ragPipeline: RAGPipeline;
  private promptManager: PromptManager;

  constructor(ragPipeline: RAGPipeline) {
    this.ragPipeline = ragPipeline;
    this.promptManager = new PromptManager();
  }

  async summarize(request: SummarizeRequest): Promise<SummarizeResponse> {
    const chunks = await this.ragPipeline.getDocumentChunks(request.documentId);
    
    if (chunks.length === 0) {
      throw new Error('Document not found or not indexed');
    }

    const documentContent = chunks.map(c => c.content).join('\n\n');
    
    const prompt = this.promptManager.buildSummarizePrompt(
      documentContent,
      request.style === 'bullet_points' ? 'bullets' : 'concise'
    );

    const response = await this.callLLM(prompt);

    const keyPoints = this.extractKeyPoints(response);

    return {
      summary: response,
      keyPoints,
      tokensUsed: prompt.length + response.length,
      model: 'gpt-3.5-turbo'
    };
  }

  async summarizeWithChunks(
    documentId: string,
    maxLength?: number
  ): Promise<string> {
    const chunks = await this.ragPipeline.getDocumentChunks(documentId);
    
    if (chunks.length === 0) {
      throw new Error('Document not found or not indexed');
    }

    const summaries: string[] = [];
    
    for (const chunk of chunks.slice(0, 5)) {
      const prompt = `Summarize this text concisely:\n\n${chunk.content}`;
      const summary = await this.callLLM(prompt);
      summaries.push(summary);
    }

    const combinedSummary = summaries.join('\n\n');
    
    if (maxLength && combinedSummary.length > maxLength) {
      const trimPrompt = `Trim this summary to approximately ${maxLength} characters while keeping the most important information:\n\n${combinedSummary}`;
      return this.callLLM(trimPrompt);
    }

    return combinedSummary;
  }

  async generateKeyInsights(documentId: string): Promise<string[]> {
    const chunks = await this.ragPipeline.getDocumentChunks(documentId);
    
    if (chunks.length === 0) {
      throw new Error('Document not found or not indexed');
    }

    const documentContent = chunks.map(c => c.content).join('\n\n');
    
    const prompt = `Extract the 5 most important insights or key takeaways from this document. Return them as a numbered list:\n\n${documentContent}`;
    
    const response = await this.callLLM(prompt);
    
    return response
      .split('\n')
      .filter(line => /^\d+\./.test(line.trim()))
      .map(line => line.replace(/^\d+\.\s*/, '').trim());
  }

  private extractKeyPoints(text: string): string[] {
    const lines = text.split('\n');
    const keyPoints: string[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (/^[-•*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
        keyPoints.push(trimmed.replace(/^[-•*\d.]+\s+/, ''));
      }
    }

    return keyPoints.length > 0 ? keyPoints : [text.substring(0, 200)];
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
          temperature: 0.5,
          max_tokens: 1000
        })
      });

      if (!response.ok) {
        throw new Error('LLM request failed');
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (error) {
      return 'Unable to generate summary at this time.';
    }
  }
}

export default SummarizationService;

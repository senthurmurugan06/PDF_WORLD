// ============================================================
// PDFWorld AI Platform - Translation Service
// ============================================================

import { TranslateRequest, TranslateResponse } from '../types';
import { PromptManager } from '../prompts/PromptManager';

// ============================================================
// Supported Languages
// ============================================================

export const SUPPORTED_LANGUAGES: Record<string, string> = {
  'en': 'English',
  'es': 'Spanish',
  'fr': 'French',
  'de': 'German',
  'it': 'Italian',
  'pt': 'Portuguese',
  'ru': 'Russian',
  'zh': 'Chinese',
  'ja': 'Japanese',
  'ko': 'Korean',
  'ar': 'Arabic',
  'hi': 'Hindi',
  'nl': 'Dutch',
  'sv': 'Swedish',
  'pl': 'Polish',
  'tr': 'Turkish',
  'vi': 'Vietnamese',
  'th': 'Thai',
  'id': 'Indonesian',
  'uk': 'Ukrainian'
};

// ============================================================
// Translation Service
// ============================================================

export class TranslationService {
  private promptManager: PromptManager;
  private cache: Map<string, string>;

  constructor() {
    this.promptManager = new PromptManager();
    this.cache = new Map();
  }

  async translate(request: TranslateRequest): Promise<TranslateResponse> {
    const cacheKey = `${request.text}:${request.targetLanguage}`;
    const cached = this.cache.get(cacheKey);
    
    if (cached) {
      return {
        translatedText: cached,
        sourceLanguage: request.sourceLanguage || 'auto',
        targetLanguage: request.targetLanguage,
        tokensUsed: 0,
        model: 'cached'
      };
    }

    const sourceLang = request.sourceLanguage || await this.detectLanguage(request.text);
    const prompt = this.promptManager.buildTranslatePrompt(
      request.text,
      SUPPORTED_LANGUAGES[request.targetLanguage] || request.targetLanguage
    );

    const translatedText = await this.callLLM(prompt);
    
    this.cache.set(cacheKey, translatedText);

    return {
      translatedText,
      sourceLanguage: sourceLang,
      targetLanguage: request.targetLanguage,
      tokensUsed: prompt.length + translatedText.length,
      model: 'gpt-3.5-turbo'
    };
  }

  async translateBatch(
    texts: string[],
    targetLanguage: string,
    sourceLanguage?: string
  ): Promise<TranslateResponse[]> {
    const results: TranslateResponse[] = [];
    
    for (const text of texts) {
      const result = await this.translate({
        text,
        targetLanguage,
        sourceLanguage,
        preserveFormatting: true
      });
      results.push(result);
    }

    return results;
  }

  async detectLanguage(text: string): Promise<string> {
    const sample = text.substring(0, 500);
    
    const prompt = `Detect the language of the following text and return only the ISO 639-1 language code (e.g., "en", "es", "fr"):\n\n${sample}`;
    
    const response = await this.callLLM(prompt);
    const langCode = response.trim().toLowerCase();
    
    return SUPPORTED_LANGUAGES[langCode] ? langCode : 'en';
  }

  async getSupportedLanguages(): Promise<Record<string, string>> {
    return SUPPORTED_LANGUAGES;
  }

  async translateDocument(
    _documentId: string,
    chunks: Array<{ content: string }>,
    targetLanguage: string
  ): Promise<string> {
    const translatedChunks: string[] = [];
    
    for (const chunk of chunks) {
      const result = await this.translate({
        text: chunk.content,
        targetLanguage,
        preserveFormatting: true
      });
      translatedChunks.push(result.translatedText);
    }

    return translatedChunks.join('\n\n');
  }

  clearCache(): void {
    this.cache.clear();
  }

  getCacheSize(): number {
    return this.cache.size;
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
          temperature: 0.3,
          max_tokens: 2000
        })
      });

      if (!response.ok) {
        throw new Error('LLM request failed');
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (error) {
      throw new Error('Translation service unavailable');
    }
  }
}

export default TranslationService;

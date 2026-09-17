// ============================================================
// PDFWorld AI Platform - OCR Service
// ============================================================

import { OCRConfig, OCRResult, OCRWord } from '../types';
import { PromptManager } from '../prompts/PromptManager';

// ============================================================
// OCR Service
// ============================================================

export class OCRService {
  private promptManager: PromptManager;
  private config: OCRConfig;

  constructor(config: Partial<OCRConfig> = {}) {
    this.promptManager = new PromptManager();
    this.config = {
      language: config.language || 'eng',
      enhanceContrast: config.enhanceContrast ?? true,
      deskew: config.deskew ?? true,
      rotate: config.rotate ?? true,
      minConfidence: config.minConfidence || 0.7
    };
  }

  async processImage(
    imageData: Buffer | string,
    _filename: string
  ): Promise<OCRResult> {
    const startTime = Date.now();

    const preprocessed = await this.preprocessImage(imageData);
    
    const ocrResult = await this.runOCR(preprocessed);
    
    const cleanedText = await this.postProcess(ocrResult.text);

    const processingTimeMs = Date.now() - startTime;

    return {
      text: cleanedText,
      confidence: ocrResult.confidence,
      words: ocrResult.words,
      language: this.config.language,
      processingTimeMs
    };
  }

  async processPDF(
    pdfBuffer: Buffer,
    pageNumbers?: number[]
  ): Promise<OCRResult[]> {
    const results: OCRResult[] = [];
    
    const pages = await this.extractPDFPages(pdfBuffer, pageNumbers);
    
    for (const page of pages) {
      const result = await this.processImage(page.image, `page-${page.number}`);
      results.push({
        ...result,
        words: result.words.map(w => ({
          ...w,
          boundingBox: {
            ...w.boundingBox,
            y: w.boundingBox.y + page.offset
          }
        }))
      });
    }

    return results;
  }

  async enhanceImageQuality(
    imageData: Buffer | string
  ): Promise<Buffer | string> {
    return imageData;
  }

  async detectSkew(_imageData: Buffer | string): Promise<number> {
    return 0;
  }

  async deskewImage(imageData: Buffer | string): Promise<Buffer | string> {
    return imageData;
  }

  async rotateImage(
    imageData: Buffer | string, 
    _degrees: number
  ): Promise<Buffer | string> {
    return imageData;
  }

  async enhanceContrast(
    imageData: Buffer | string
  ): Promise<Buffer | string> {
    return imageData;
  }

  async removeNoise(
    imageData: Buffer | string
  ): Promise<Buffer | string> {
    return imageData;
  }

  async binarize(
    imageData: Buffer | string, 
    _threshold: number = 128
  ): Promise<Buffer | string> {
    return imageData;
  }

  async detectLanguage(text: string): Promise<string> {
    const prompt = `Detect the language of this OCR text and return only the language code:\n\n${text.substring(0, 500)}`;
    
    try {
      const response = await this.callLLM(prompt);
      return response.trim().toLowerCase();
    } catch {
      return this.config.language;
    }
  }

  async correctOCRErrors(text: string): Promise<string> {
    const prompt = this.promptManager.buildOCRCleanupPrompt(text);
    
    try {
      return await this.callLLM(prompt);
    } catch {
      return text;
    }
  }

  async extractStructuredData(text: string): Promise<Record<string, unknown>> {
    const prompt = `Extract structured data from this OCR text and return as JSON:\n\n${text.substring(0, 2000)}`;
    
    try {
      const response = await this.callLLM(prompt);
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      return jsonMatch ? JSON.parse(jsonMatch[0]) : {};
    } catch {
      return {};
    }
  }

  private async preprocessImage(
    imageData: Buffer | string
  ): Promise<Buffer | string> {
    let processed = imageData;

    if (this.config.enhanceContrast) {
      processed = await this.enhanceContrast(processed);
    }

    if (this.config.deskew) {
      const skewAngle = await this.detectSkew(processed);
      if (Math.abs(skewAngle) > 0.5) {
        processed = await this.deskewImage(processed);
      }
    }

    processed = await this.removeNoise(processed);
    processed = await this.binarize(processed);

    return processed;
  }

  private async runOCR(
    imageData: Buffer | string
  ): Promise<{ text: string; confidence: number; words: OCRWord[] }> {
    const base64 = typeof imageData === 'string' 
      ? imageData 
      : imageData.toString('base64');

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: 'gpt-4-vision-preview',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Extract all text from this image. Return the text exactly as it appears, preserving formatting and line breaks.'
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:image/png;base64,${base64}`
                  }
                }
              ]
            }
          ],
          max_tokens: 4000
        })
      });

      if (!response.ok) {
        throw new Error('OCR request failed');
      }

      const data = await response.json();
      const text = data.choices[0].message.content;

      return {
        text,
        confidence: 0.9,
        words: this.extractWords(text)
      };
    } catch (error) {
      return {
        text: '',
        confidence: 0,
        words: []
      };
    }
  }

  private async postProcess(text: string): Promise<string> {
    let cleaned = text;
    
    cleaned = cleaned.replace(/\s+/g, ' ');
    cleaned = cleaned.replace(/\n\s*\n/g, '\n\n');
    cleaned = cleaned.replace(/[^\S\n]+/g, ' ');
    
    cleaned = await this.correctOCRErrors(cleaned);
    
    return cleaned.trim();
  }

  private extractWords(text: string): OCRWord[] {
    const words: OCRWord[] = [];
    const lines = text.split('\n');
    
    let y = 0;
    for (const line of lines) {
      const lineWords = line.split(/\s+/).filter(w => w.length > 0);
      let x = 0;
      
      for (const word of lineWords) {
        words.push({
          text: word,
          confidence: 0.9,
          boundingBox: {
            x,
            y,
            width: word.length * 10,
            height: 20
          }
        });
        x += word.length * 10 + 5;
      }
      y += 25;
    }
    
    return words;
  }

  private async extractPDFPages(
    _pdfBuffer: Buffer,
    _pageNumbers?: number[]
  ): Promise<Array<{ image: Buffer; number: number; offset: number }>> {
    return [];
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
          max_tokens: 1000
        })
      });

      if (!response.ok) {
        throw new Error('LLM request failed');
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (error) {
      return '';
    }
  }

  getConfig(): OCRConfig {
    return { ...this.config };
  }

  updateConfig(config: Partial<OCRConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

export default OCRService;

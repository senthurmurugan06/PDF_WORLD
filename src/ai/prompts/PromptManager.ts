// ============================================================
// PDFWorld AI Platform - Prompt Manager
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { PromptTemplate, PromptCategory } from '../types';

// ============================================================
// Default Prompt Templates
// ============================================================

const DEFAULT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'summarize-concise',
    name: 'Concise Summary',
    description: 'Generate a brief summary of the document',
    template: `Please provide a concise summary of the following document in 2-3 paragraphs:

Document:
{document}

Summary:`,
    variables: ['document'],
    model: 'gpt-3.5-turbo',
    temperature: 0.5,
    maxTokens: 500,
    category: 'summarization'
  },
  {
    id: 'summarize-bullets',
    name: 'Bullet Point Summary',
    description: 'Generate a bullet point summary',
    template: `Please extract the key points from the following document and present them as bullet points:

Document:
{document}

Key Points:
- `,
    variables: ['document'],
    model: 'gpt-3.5-turbo',
    temperature: 0.5,
    maxTokens: 800,
    category: 'summarization'
  },
  {
    id: 'translate',
    name: 'Translation',
    description: 'Translate text to target language',
    template: `Translate the following text to {targetLanguage}. Maintain the original formatting and tone:

Text:
{text}

Translation:`,
    variables: ['text', 'targetLanguage'],
    model: 'gpt-3.5-turbo',
    temperature: 0.3,
    maxTokens: 2000,
    category: 'translation'
  },
  {
    id: 'chat-with-document',
    name: 'Chat with Document',
    description: 'Answer questions about a document',
    template: `You are a helpful assistant that answers questions about documents. Use the provided context to answer the question. If the answer is not in the context, say "I don't have enough information to answer that question."

Context:
{context}

Question: {question}

Answer:`,
    variables: ['context', 'question'],
    model: 'gpt-3.5-turbo',
    temperature: 0.7,
    maxTokens: 1000,
    category: 'chat'
  },
  {
    id: 'pdf-to-markdown',
    name: 'PDF to Markdown',
    description: 'Convert PDF content to Markdown format',
    template: `Convert the following PDF content to well-formatted Markdown. Preserve headings, lists, tables, and formatting:

PDF Content:
{content}

Markdown:`,
    variables: ['content'],
    model: 'gpt-3.5-turbo',
    temperature: 0.3,
    maxTokens: 4000,
    category: 'markdown'
  },
  {
    id: 'extract-data',
    name: 'Data Extraction',
    description: 'Extract structured data from text',
    template: `Extract the following fields from the document and return them as JSON:

Fields to extract: {fields}

Document:
{document}

JSON Output:`,
    variables: ['fields', 'document'],
    model: 'gpt-3.5-turbo',
    temperature: 0.2,
    maxTokens: 2000,
    category: 'extraction'
  },
  {
    id: 'classify-document',
    name: 'Document Classification',
    description: 'Classify a document into categories',
    template: `Classify the following document into one of these categories: {categories}

Document:
{document}

Category:`,
    variables: ['categories', 'document'],
    model: 'gpt-3.5-turbo',
    temperature: 0.2,
    maxTokens: 100,
    category: 'classification'
  },
  {
    id: 'ocr-cleanup',
    name: 'OCR Cleanup',
    description: 'Clean up OCR extracted text',
    template: `Clean up the following OCR-extracted text. Fix spelling errors, remove artifacts, and improve readability while preserving the original meaning:

OCR Text:
{text}

Cleaned Text:`,
    variables: ['text'],
    model: 'gpt-3.5-turbo',
    temperature: 0.2,
    maxTokens: 2000,
    category: 'ocr'
  },
  {
    id: 'rag-prompt',
    name: 'RAG Prompt',
    description: 'RAG-based question answering',
    template: `Based on the following context, answer the question. If the context doesn't contain enough information, say so.

Context:
{context}

Question: {question}

Answer:`,
    variables: ['context', 'question'],
    model: 'gpt-3.5-turbo',
    temperature: 0.7,
    maxTokens: 1000,
    category: 'chat'
  }
];

// ============================================================
// Prompt Manager
// ============================================================

export class PromptManager {
  private templates: Map<string, PromptTemplate>;

  constructor() {
    this.templates = new Map();
    DEFAULT_TEMPLATES.forEach(template => {
      this.templates.set(template.id, template);
    });
  }

  getTemplate(id: string): PromptTemplate | undefined {
    return this.templates.get(id);
  }

  getTemplatesByCategory(category: PromptCategory): PromptTemplate[] {
    return Array.from(this.templates.values()).filter(t => t.category === category);
  }

  listTemplates(): PromptTemplate[] {
    return Array.from(this.templates.values());
  }

  addTemplate(template: Omit<PromptTemplate, 'id'>): PromptTemplate {
    const id = uuidv4();
    const newTemplate: PromptTemplate = { ...template, id };
    this.templates.set(id, newTemplate);
    return newTemplate;
  }

  updateTemplate(id: string, updates: Partial<PromptTemplate>): PromptTemplate | null {
    const template = this.templates.get(id);
    if (!template) return null;

    const updatedTemplate = { ...template, ...updates };
    this.templates.set(id, updatedTemplate);
    return updatedTemplate;
  }

  deleteTemplate(id: string): boolean {
    return this.templates.delete(id);
  }

  buildPrompt(templateId: string, variables: Record<string, string>): string {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error(`Template not found: ${templateId}`);
    }

    let prompt = template.template;
    for (const [key, value] of Object.entries(variables)) {
      prompt = prompt.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
    }

    return prompt;
  }

  buildRAGPrompt(question: string, context: string): string {
    return this.buildPrompt('rag-prompt', { question, context });
  }

  buildSummarizePrompt(document: string, style: 'concise' | 'bullets' = 'concise'): string {
    const templateId = style === 'bullets' ? 'summarize-bullets' : 'summarize-concise';
    return this.buildPrompt(templateId, { document });
  }

  buildTranslatePrompt(text: string, targetLanguage: string): string {
    return this.buildPrompt('translate', { text, targetLanguage });
  }

  buildChatPrompt(question: string, context: string): string {
    return this.buildPrompt('chat-with-document', { question, context });
  }

  buildMarkdownPrompt(content: string): string {
    return this.buildPrompt('pdf-to-markdown', { content });
  }

  buildExtractPrompt(document: string, fields: string): string {
    return this.buildPrompt('extract-data', { document, fields });
  }

  buildClassifyPrompt(document: string, categories: string): string {
    return this.buildPrompt('classify-document', { document, categories });
  }

  buildOCRCleanupPrompt(text: string): string {
    return this.buildPrompt('ocr-cleanup', { text });
  }

  validateTemplate(template: PromptTemplate): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!template.name) errors.push('Name is required');
    if (!template.template) errors.push('Template is required');
    if (!template.category) errors.push('Category is required');

    const variablePattern = /\{(\w+)\}/g;
    const matches = template.template.match(variablePattern) || [];
    const declaredVariables = new Set(template.variables);
    const usedVariables = new Set(matches.map(m => m.slice(1, -1)));

    usedVariables.forEach(v => {
      if (!declaredVariables.has(v)) {
        errors.push(`Variable {${v}} is used but not declared`);
      }
    });

    declaredVariables.forEach(v => {
      if (!usedVariables.has(v)) {
        errors.push(`Variable {${v}} is declared but not used`);
      }
    });

    return {
      valid: errors.length === 0,
      errors
    };
  }
}

export default PromptManager;

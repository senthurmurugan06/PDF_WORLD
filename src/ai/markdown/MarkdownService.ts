// ============================================================
// PDFWorld AI Platform - Markdown Service
// ============================================================

import { MarkdownRequest, MarkdownResponse } from '../types';
import { RAGPipeline } from '../rag/RAGPipeline';
import { PromptManager } from '../prompts/PromptManager';

// ============================================================
// Markdown Service
// ============================================================

export class MarkdownService {
  private ragPipeline: RAGPipeline;
  private promptManager: PromptManager;

  constructor(ragPipeline: RAGPipeline) {
    this.ragPipeline = ragPipeline;
    this.promptManager = new PromptManager();
  }

  async convertToMarkdown(request: MarkdownRequest): Promise<MarkdownResponse> {
    const chunks = await this.ragPipeline.getDocumentChunks(request.documentId);
    
    if (chunks.length === 0) {
      throw new Error('Document not found or not indexed');
    }

    const documentContent = chunks.map(c => c.content).join('\n\n');
    
    const prompt = this.promptManager.buildMarkdownPrompt(documentContent);
    
    const markdown = await this.callLLM(prompt);

    const images = this.extractImageReferences(markdown);

    return {
      markdown,
      images,
      tokensUsed: prompt.length + markdown.length
    };
  }

  async convertChunkToMarkdown(content: string): Promise<string> {
    const prompt = `Convert this content to well-formatted Markdown. Preserve structure, headings, lists, and tables:\n\n${content}`;
    return this.callLLM(prompt);
  }

  async enhanceMarkdown(markdown: string): Promise<string> {
    const prompt = `Enhance this Markdown document. Fix formatting issues, improve structure, and ensure proper Markdown syntax:\n\n${markdown}`;
    return this.callLLM(prompt);
  }

  async extractTables(markdown: string): Promise<Array<{ title: string; content: string }>> {
    const tableRegex = /\|.+\|\n\|[-:| ]+\|\n(?:\|.+\|\n?)*/g;
    const tables: Array<{ title: string; content: string }> = [];
    let match;

    while ((match = tableRegex.exec(markdown)) !== null) {
      const startIndex = markdown.lastIndexOf('\n', match.index);
      let title = 'Table';
      
      if (startIndex > 0) {
        const precedingLine = markdown.substring(0, startIndex).split('\n').pop() || '';
        if (precedingLine.startsWith('#')) {
          title = precedingLine.replace(/^#+\s*/, '');
        }
      }

      tables.push({
        title,
        content: match[0]
      });
    }

    return tables;
  }

  async extractHeadings(markdown: string): Promise<Array<{ level: number; text: string }>> {
    const headingRegex = /^(#{1,6})\s+(.+)$/gm;
    const headings: Array<{ level: number; text: string }> = [];
    let match;

    while ((match = headingRegex.exec(markdown)) !== null) {
      headings.push({
        level: match[1].length,
        text: match[2]
      });
    }

    return headings;
  }

  async generateTableOfContents(markdown: string): Promise<string> {
    const headings = await this.extractHeadings(markdown);
    
    if (headings.length === 0) {
      return '';
    }

    const toc = headings
      .map(h => {
        const indent = '  '.repeat(h.level - 1);
        const anchor = h.text.toLowerCase().replace(/[^\w]+/g, '-');
        return `${indent}- [${h.text}](#${anchor})`;
      })
      .join('\n');

    return `## Table of Contents\n\n${toc}\n\n---\n\n${markdown}`;
  }

  async splitByHeadings(markdown: string): Promise<Array<{ heading: string; content: string }>> {
    const sections: Array<{ heading: string; content: string }> = [];
    const parts = markdown.split(/^(#{1,6}\s+.+)$/m);

    for (let i = 1; i < parts.length; i += 2) {
      const heading = parts[i].replace(/^#+\s*/, '');
      const content = (parts[i + 1] || '').trim();
      
      if (content) {
        sections.push({ heading, content });
      }
    }

    return sections;
  }

  async validateMarkdown(markdown: string): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    const unclosedCodeBlocks = (markdown.match(/```/g) || []).length % 2;
    if (unclosedCodeBlocks !== 0) {
      errors.push('Unclosed code block detected');
    }

    const unclosedLinks = (markdown.match(/\[/g) || []).length - 
                          (markdown.match(/\]\(/g) || []).length;
    if (unclosedLinks !== 0) {
      errors.push('Potential malformed link detected');
    }

    const lines = markdown.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.includes('\t') && line.includes('  ')) {
        errors.push(`Line ${i + 1}: Mixed tabs and spaces`);
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  private extractImageReferences(markdown: string): Array<{ url: string; alt: string }> {
    const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
    const images: Array<{ url: string; alt: string }> = [];
    let match;

    while ((match = imageRegex.exec(markdown)) !== null) {
      images.push({
        alt: match[1],
        url: match[2]
      });
    }

    return images;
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
          max_tokens: 4000
        })
      });

      if (!response.ok) {
        throw new Error('LLM request failed');
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (error) {
      return 'Error converting to Markdown';
    }
  }
}

export default MarkdownService;

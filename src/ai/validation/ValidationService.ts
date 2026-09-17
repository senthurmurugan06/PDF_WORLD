// ============================================================
// PDFWorld AI Platform - Validation Service
// ============================================================

import { ValidationResult, ValidationError } from '../types';

// ============================================================
// Validation Service
// ============================================================

export class ValidationService {
  async validateResponse(
    response: string,
    context: string,
    options: {
      checkHallucination?: boolean;
      checkLanguage?: boolean;
      checkFormatting?: boolean;
      expectedLanguage?: string;
    } = {}
  ): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];

    if (options.checkHallucination) {
      const hallucinationResult = await this.checkHallucination(response, context);
      if (!hallucinationResult.isValid) {
        errors.push(...hallucinationResult.errors);
      }
      warnings.push(...hallucinationResult.warnings);
    }

    if (options.checkLanguage && options.expectedLanguage) {
      const languageResult = await this.checkLanguageConsistency(
        response, 
        options.expectedLanguage
      );
      if (!languageResult.isValid) {
        errors.push(...languageResult.errors);
      }
    }

    if (options.checkFormatting) {
      const formatResult = this.checkFormatting(response);
      if (!formatResult.isValid) {
        errors.push(...formatResult.errors);
      }
      warnings.push(...formatResult.warnings);
    }

    return {
      isValid: errors.filter(e => e.severity === 'error').length === 0,
      errors,
      warnings
    };
  }

  async checkHallucination(
    response: string, 
    context: string
  ): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];

    const responseWords = response.toLowerCase().split(/\s+/);
    const contextWords = new Set(context.toLowerCase().split(/\s+/));

    let contextCoverage = 0;
    for (const word of responseWords) {
      if (word.length > 3 && contextWords.has(word)) {
        contextCoverage++;
      }
    }

    const coverageRatio = contextCoverage / responseWords.length;
    
    if (coverageRatio < 0.2) {
      warnings.push('Response may contain information not found in context');
    }

    const unsupportedClaims = this.detectUnsupportedClaims(response, context);
    if (unsupportedClaims.length > 0) {
      errors.push({
        type: 'hallucination',
        message: `Potentially unsupported claims: ${unsupportedClaims.join(', ')}`,
        severity: 'warning'
      });
    }

    return {
      isValid: errors.filter(e => e.severity === 'error').length === 0,
      errors,
      warnings
    };
  }

  async checkLanguageConsistency(
    text: string, 
    expectedLanguage: string
  ): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    
    const detectedLanguage = await this.detectLanguage(text);
    
    if (detectedLanguage !== expectedLanguage) {
      errors.push({
        type: 'language',
        message: `Expected ${expectedLanguage} but detected ${detectedLanguage}`,
        severity: 'error'
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: []
    };
  }

  checkFormatting(text: string): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];

    const lines = text.split('\n');
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      if (line.length > 200) {
        warnings.push(`Line ${i + 1} exceeds 200 characters`);
      }

      if (/^\s{4,}/.test(line) && !/^```/.test(line)) {
        warnings.push(`Line ${i + 1} has excessive indentation`);
      }
    }

    const unclosedQuotes = (text.match(/"/g) || []).length % 2;
    if (unclosedQuotes !== 0) {
      warnings.push('Unmatched quotes detected');
    }

    const unclosedParentheses = this.countChar(text, '(') - this.countChar(text, ')');
    if (unclosedParentheses !== 0) {
      warnings.push('Unmatched parentheses detected');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  async validateJSON(text: string): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    
    try {
      JSON.parse(text);
    } catch (e) {
      errors.push({
        type: 'formatting',
        message: `Invalid JSON: ${(e as Error).message}`,
        severity: 'error'
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: []
    };
  }

  async validateMarkdown(text: string): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];

    const codeBlocks = (text.match(/```/g) || []).length;
    if (codeBlocks % 2 !== 0) {
      errors.push({
        type: 'formatting',
        message: 'Unclosed code block',
        severity: 'error'
      });
    }

    const openBrackets = (text.match(/\[/g) || []).length;
    const closeBrackets = (text.match(/\]/g) || []).length;
    if (openBrackets !== closeBrackets) {
      warnings.push('Mismatched brackets');
    }

    const openBraces = (text.match(/\{/g) || []).length;
    const closeBraces = (text.match(/\}/g) || []).length;
    if (openBraces !== closeBraces) {
      warnings.push('Mismatched braces');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  async detectLanguage(text: string): Promise<string> {
    const sample = text.substring(0, 500).toLowerCase();
    
    const languagePatterns: Record<string, RegExp[]> = {
      'en': [/\b(the|is|are|was|were|have|has|had)\b/i],
      'es': [/\b(el|la|los|las|es|son|está|están)\b/i],
      'fr': [/\b(le|la|les|est|sont|avoir|être)\b/i],
      'de': [/\b(der|die|das|ist|sind|haben|sein)\b/i],
      'it': [/\b(il|la|gli|le|è|sono|avere|essere)\b/i],
      'pt': [/\b(o|a|os|as|é|são|ter|ser)\b/i],
      'ru': [/\b(это|эти|этот|эта|был|была|были)\b/i],
      'zh': [/[\u4e00-\u9fa5]/],
      'ja': [/[\u3040-\u309f\u30a0-\u30ff]/],
      'ko': [/[\uac00-\ud7af]/]
    };

    for (const [lang, patterns] of Object.entries(languagePatterns)) {
      for (const pattern of patterns) {
        if (pattern.test(sample)) {
          return lang;
        }
      }
    }

    return 'en';
  }

  private detectUnsupportedClaims(response: string, context: string): string[] {
    const claims: string[] = [];
    const sentences = response.split(/[.!?]+/).filter(s => s.trim().length > 10);
    
    for (const sentence of sentences) {
      const words = sentence.trim().split(/\s+/);
      if (words.length > 5) {
        const keyPhrases = words.filter(w => w.length > 4).slice(0, 3);
        const hasSupport = keyPhrases.some(phrase => 
          context.toLowerCase().includes(phrase.toLowerCase())
        );
        
        if (!hasSupport) {
          claims.push(sentence.trim().substring(0, 50) + '...');
        }
      }
    }

    return claims.slice(0, 3);
  }

  private countChar(text: string, char: string): number {
    return (text.match(new RegExp(char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  }
}

export default ValidationService;

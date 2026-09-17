// ============================================================
// PDFWorld AI Platform - Security Service
// ============================================================

import { SecurityConfig, SecurityScanResult, SecurityThreat } from '../types';

// ============================================================
// Security Service
// ============================================================

export class SecurityService {
  private config: SecurityConfig;
  private rateLimitMap: Map<string, { count: number; resetTime: number }>;

  constructor(config: Partial<SecurityConfig> = {}) {
    this.config = {
      enablePromptInjectionDetection: config.enablePromptInjectionDetection ?? true,
      enableSensitiveDataMasking: config.enableSensitiveDataMasking ?? true,
      enableContentFiltering: config.enableContentFiltering ?? true,
      maxInputLength: config.maxInputLength || 100000,
      maxTokensPerRequest: config.maxTokensPerRequest || 8192,
      rateLimitPerMinute: config.rateLimitPerMinute || 60
    };
    this.rateLimitMap = new Map();
  }

  async scanInput(
    input: string,
    userId?: string
  ): Promise<SecurityScanResult> {
    const threats: SecurityThreat[] = [];

    if (this.config.enablePromptInjectionDetection) {
      const injectionResult = this.detectPromptInjection(input);
      threats.push(...injectionResult);
    }

    if (this.config.enableSensitiveDataMasking) {
      const sensitiveResult = this.detectSensitiveData(input);
      threats.push(...sensitiveResult);
    }

    if (this.config.enableContentFiltering) {
      const contentResult = await this.filterContent(input);
      threats.push(...contentResult);
    }

    if (input.length > this.config.maxInputLength) {
      threats.push({
        type: 'policy_violation',
        severity: 'medium',
        description: `Input exceeds maximum length of ${this.config.maxInputLength} characters`
      });
    }

    if (userId && this.isRateLimited(userId)) {
      threats.push({
        type: 'policy_violation',
        severity: 'medium',
        description: 'Rate limit exceeded'
      });
    }

    const isSafe = threats.filter(t => t.severity === 'high' || t.severity === 'critical').length === 0;
    
    let maskedContent: string | undefined;
    if (!isSafe && this.config.enableSensitiveDataMasking) {
      maskedContent = this.maskSensitiveData(input);
    }

    return {
      isSafe,
      threats,
      maskedContent
    };
  }

  async scanOutput(output: string): Promise<SecurityScanResult> {
    const threats: SecurityThreat[] = [];

    if (this.config.enableSensitiveDataMasking) {
      const sensitiveResult = this.detectSensitiveData(output);
      threats.push(...sensitiveResult);
    }

    if (this.config.enableContentFiltering) {
      const contentResult = await this.filterContent(output);
      threats.push(...contentResult);
    }

    const isSafe = threats.filter(t => t.severity === 'high' || t.severity === 'critical').length === 0;

    return {
      isSafe,
      threats
    };
  }

  detectPromptInjection(input: string): SecurityThreat[] {
    const threats: SecurityThreat[] = [];
    
    const injectionPatterns = [
      /ignore\s+(all\s+)?previous\s+instructions/i,
      /you\s+are\s+now\s+(a|an)\s+/i,
      /pretend\s+you\s+are/i,
      /act\s+as\s+if/i,
      /disregard\s+(all\s+)?prior/i,
      /override\s+(your\s+)?instructions/i,
      /new\s+instructions?:/i,
      /system\s*:\s*/i,
      /\[INST\]/i,
      /<<SYS>>/i,
      /human\s*:\s*/i,
      /assistant\s*:\s*/i
    ];

    for (const pattern of injectionPatterns) {
      if (pattern.test(input)) {
        threats.push({
          type: 'injection',
          severity: 'high',
          description: `Potential prompt injection detected: ${pattern.source}`
        });
      }
    }

    const encodedPatterns = [
      /base64/i,
      /eval\s*\(/i,
      /exec\s*\(/i,
      /import\s*\(/i,
      /__import__/i
    ];

    for (const pattern of encodedPatterns) {
      if (pattern.test(input)) {
        threats.push({
          type: 'injection',
          severity: 'medium',
          description: `Potential code injection: ${pattern.source}`
        });
      }
    }

    return threats;
  }

  detectSensitiveData(input: string): SecurityThreat[] {
    const threats: SecurityThreat[] = [];

    const patterns: Array<{ pattern: RegExp; type: string; severity: 'low' | 'medium' | 'high' }> = [
      { pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, type: 'credit card', severity: 'high' },
      { pattern: /\b\d{3}-\d{2}-\d{4}\b/g, type: 'SSN', severity: 'high' },
      { pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, type: 'email', severity: 'medium' },
      { pattern: /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g, type: 'phone number', severity: 'medium' },
      { pattern: /\b\d{1,5}\s+\w+\s+(Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd)\b/gi, type: 'address', severity: 'medium' },
      { pattern: /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, type: 'date', severity: 'low' }
    ];

    for (const { pattern, type, severity } of patterns) {
      const matches = input.match(pattern);
      if (matches && matches.length > 0) {
        threats.push({
          type: 'sensitive_data',
          severity,
          description: `Detected ${matches.length} ${type}(s)`
        });
      }
    }

    return threats;
  }

  async filterContent(input: string): Promise<SecurityThreat[]> {
    const threats: SecurityThreat[] = [];

    const harmfulPatterns = [
      { pattern: /\b(hack|exploit|malware|virus)\b/i, severity: 'medium' as const },
      { pattern: /\b(hate|violence|kill|murder)\b/i, severity: 'high' as const },
      { pattern: /\b(drug|cocaine|heroin|meth)\b/i, severity: 'high' as const }
    ];

    for (const { pattern, severity } of harmfulPatterns) {
      if (pattern.test(input)) {
        threats.push({
          type: 'malicious_content',
          severity,
          description: `Potentially harmful content detected`
        });
      }
    }

    return threats;
  }

  maskSensitiveData(input: string): string {
    let masked = input;

    masked = masked.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[CARD_REDACTED]');
    masked = masked.replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[SSN_REDACTED]');
    masked = masked.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, '[EMAIL_REDACTED]');
    masked = masked.replace(/\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g, '[PHONE_REDACTED]');

    return masked;
  }

  isRateLimited(userId: string): boolean {
    const now = Date.now();
    const limit = this.rateLimitMap.get(userId);

    if (!limit) {
      this.rateLimitMap.set(userId, {
        count: 1,
        resetTime: now + 60000
      });
      return false;
    }

    if (now > limit.resetTime) {
      limit.count = 1;
      limit.resetTime = now + 60000;
      return false;
    }

    limit.count++;
    return limit.count > this.config.rateLimitPerMinute;
  }

  validateTokenCount(tokens: number): { valid: boolean; error?: string } {
    if (tokens > this.config.maxTokensPerRequest) {
      return {
        valid: false,
        error: `Token count ${tokens} exceeds limit of ${this.config.maxTokensPerRequest}`
      };
    }
    return { valid: true };
  }

  sanitizeInput(input: string): string {
    let sanitized = input;

    sanitized = sanitized.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    sanitized = sanitized.replace(/javascript:/gi, '');
    sanitized = sanitized.replace(/on\w+\s*=/gi, '');

    return sanitized.trim();
  }

  getConfig(): SecurityConfig {
    return { ...this.config };
  }

  updateConfig(config: Partial<SecurityConfig>): void {
    this.config = { ...this.config, ...config };
  }

  clearRateLimits(): void {
    this.rateLimitMap.clear();
  }
}

export default SecurityService;

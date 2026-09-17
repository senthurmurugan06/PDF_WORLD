// ============================================================
// PDFWorld AI Platform - AI Gateway
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { 
  
  AIModelConfig, 
  GatewayRequest, 
  GatewayResponse,
  
  AIMetrics,
  SecurityConfig
} from '../types';

// ============================================================
// Model Registry
// ============================================================

const MODEL_REGISTRY: Record<string, AIModelConfig> = {
  'gpt-4': {
    provider: 'openai',
    model: 'gpt-4',
    maxTokens: 8192,
    temperature: 0.7,
    tier: 'large',
    capabilities: ['chat', 'completion', 'vision', 'code'],
    costPerInputToken: 0.00003,
    costPerOutputToken: 0.00006
  },
  'gpt-4-turbo': {
    provider: 'openai',
    model: 'gpt-4-turbo',
    maxTokens: 128000,
    temperature: 0.7,
    tier: 'xl',
    capabilities: ['chat', 'completion', 'vision', 'code'],
    costPerInputToken: 0.00001,
    costPerOutputToken: 0.00003
  },
  'gpt-3.5-turbo': {
    provider: 'openai',
    model: 'gpt-3.5-turbo',
    maxTokens: 16384,
    temperature: 0.7,
    tier: 'medium',
    capabilities: ['chat', 'completion'],
    costPerInputToken: 0.0000005,
    costPerOutputToken: 0.0000015
  },
  'gemini-pro': {
    provider: 'google',
    model: 'gemini-pro',
    maxTokens: 8192,
    temperature: 0.7,
    tier: 'large',
    capabilities: ['chat', 'completion', 'code'],
    costPerInputToken: 0.00000025,
    costPerOutputToken: 0.0000005
  },
  'claude-3-opus': {
    provider: 'anthropic',
    model: 'claude-3-opus-20240229',
    maxTokens: 200000,
    temperature: 0.7,
    tier: 'xl',
    capabilities: ['chat', 'completion', 'vision', 'code'],
    costPerInputToken: 0.000015,
    costPerOutputToken: 0.000075
  },
  'claude-3-sonnet': {
    provider: 'anthropic',
    model: 'claude-3-sonnet-20240229',
    maxTokens: 200000,
    temperature: 0.7,
    tier: 'large',
    capabilities: ['chat', 'completion', 'vision', 'code'],
    costPerInputToken: 0.000003,
    costPerOutputToken: 0.000015
  },
  'llama-3-8b': {
    provider: 'ollama',
    model: 'llama3:8b',
    maxTokens: 8192,
    temperature: 0.7,
    tier: 'small',
    capabilities: ['chat', 'completion'],
    costPerInputToken: 0,
    costPerOutputToken: 0
  },
  'llama-3-70b': {
    provider: 'ollama',
    model: 'llama3:70b',
    maxTokens: 8192,
    temperature: 0.7,
    tier: 'large',
    capabilities: ['chat', 'completion'],
    costPerInputToken: 0,
    costPerOutputToken: 0
  },
  'mistral-7b': {
    provider: 'ollama',
    model: 'mistral:7b',
    maxTokens: 8192,
    temperature: 0.7,
    tier: 'small',
    capabilities: ['chat', 'completion'],
    costPerInputToken: 0,
    costPerOutputToken: 0
  }
};

// ============================================================
// Intelligent Model Router
// ============================================================

export class ModelRouter {
  private models: Map<string, AIModelConfig>;

  constructor() {
    this.models = new Map(Object.entries(MODEL_REGISTRY));
  }

  selectModel(task: string, requirements: {
    maxTokens?: number;
    requireVision?: boolean;
    requireCode?: boolean;
    preferLocal?: boolean;
    complexity?: 'simple' | 'medium' | 'complex';
  } = {}): AIModelConfig {
    const candidates = Array.from(this.models.values()).filter(model => {
      if (requirements.maxTokens && model.maxTokens < requirements.maxTokens) return false;
      if (requirements.requireVision && !model.capabilities.includes('vision')) return false;
      if (requirements.requireCode && !model.capabilities.includes('code')) return false;
      if (requirements.preferLocal && model.provider !== 'ollama' && model.provider !== 'local') return false;
      return true;
    });

    if (candidates.length === 0) {
      return this.models.get('gpt-3.5-turbo')!;
    }

    const taskModelMap: Record<string, (typeof candidates)[0][]> = {
      'summarize': candidates.filter(m => m.tier === 'small' || m.tier === 'medium'),
      'translate': candidates.filter(m => m.capabilities.includes('translation') || m.tier === 'medium'),
      'chat': candidates.filter(m => m.capabilities.includes('chat')),
      'ocr': candidates.filter(m => m.provider === 'ollama' || m.provider === 'local'),
      'classify': candidates.filter(m => m.tier === 'small' || m.tier === 'medium'),
      'extract': candidates.filter(m => m.tier === 'medium' || m.tier === 'large'),
      'markdown': candidates.filter(m => m.capabilities.includes('chat')),
      'complex': candidates.filter(m => m.tier === 'large' || m.tier === 'xl')
    };

    const complexity = requirements.complexity || this.estimateComplexity(task);
    let filteredCandidates = candidates;

    if (complexity === 'simple') {
      filteredCandidates = taskModelMap[task] || candidates.filter(m => m.tier === 'small');
    } else if (complexity === 'complex') {
      filteredCandidates = taskModelMap['complex'] || candidates.filter(m => m.tier === 'large');
    }

    if (filteredCandidates.length === 0) {
      filteredCandidates = candidates;
    }

    return filteredCandidates.reduce((best, current) => {
      if (best.tier === 'small' && current.tier !== 'small') return current;
      if (best.tier === current.tier) {
        return current.costPerInputToken < best.costPerInputToken ? current : best;
      }
      return best;
    });
  }

  private estimateComplexity(task: string): 'simple' | 'medium' | 'complex' {
    const simpleTasks = ['classify', 'ocr', 'extract_metadata'];
    const complexTasks = ['reason', 'analyze', 'research', 'complex_chat'];
    
    if (simpleTasks.some(t => task.toLowerCase().includes(t))) return 'simple';
    if (complexTasks.some(t => task.toLowerCase().includes(t))) return 'complex';
    return 'medium';
  }

  getModel(modelId: string): AIModelConfig | undefined {
    return this.models.get(modelId);
  }

  registerModel(id: string, config: AIModelConfig): void {
    this.models.set(id, config);
  }

  listModels(): AIModelConfig[] {
    return Array.from(this.models.values());
  }
}

// ============================================================
// AI Gateway
// ============================================================

export class AIGateway {
  private modelRouter: ModelRouter;
  private metrics: AIMetrics;
  private securityConfig: SecurityConfig;
  private requestLog: Array<{
    requestId: string;
    timestamp: Date;
    latencyMs: number;
    success: boolean;
  }>;

  constructor(securityConfig?: Partial<SecurityConfig>) {
    this.modelRouter = new ModelRouter();
    this.metrics = {
      requestCount: 0,
      errorCount: 0,
      averageLatencyMs: 0,
      p95LatencyMs: 0,
      p99LatencyMs: 0,
      totalTokensUsed: 0,
      totalCost: 0,
      cacheHitRate: 0,
      hallucinationRate: 0
    };
    this.securityConfig = {
      enablePromptInjectionDetection: true,
      enableSensitiveDataMasking: true,
      enableContentFiltering: true,
      maxInputLength: 100000,
      maxTokensPerRequest: 8192,
      rateLimitPerMinute: 60,
      ...securityConfig
    };
    this.requestLog = [];
  }

  async processRequest<T>(
    request: GatewayRequest,
    handler: (model: AIModelConfig) => Promise<T>
  ): Promise<GatewayResponse<T>> {
    const requestId = uuidv4();
    const startTime = Date.now();

    try {
      const model = this.modelRouter.selectModel(request.endpoint);
      const result = await handler(model);
      const latencyMs = Date.now() - startTime;

      this.updateMetrics(latencyMs, true);

      return {
        success: true,
        data: result,
        metadata: {
          requestId,
          latencyMs,
          model: model.model,
          provider: model.provider,
          tokensUsed: 0
        }
      };
    } catch (error) {
      const latencyMs = Date.now() - startTime;
      this.updateMetrics(latencyMs, false);

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        metadata: {
          requestId,
          latencyMs,
          model: '',
          provider: 'openai',
          tokensUsed: 0
        }
      };
    }
  }

  selectModel(task: string, requirements?: {
    maxTokens?: number;
    requireVision?: boolean;
    requireCode?: boolean;
    preferLocal?: boolean;
    complexity?: 'simple' | 'medium' | 'complex';
  }): AIModelConfig {
    return this.modelRouter.selectModel(task, requirements);
  }

  getMetrics(): AIMetrics {
    return { ...this.metrics };
  }

  private updateMetrics(latencyMs: number, success: boolean): void {
    this.metrics.requestCount++;
    if (!success) this.metrics.errorCount++;
    
    const totalRequests = this.metrics.requestCount;
    this.metrics.averageLatencyMs = 
      (this.metrics.averageLatencyMs * (totalRequests - 1) + latencyMs) / totalRequests;

    this.requestLog.push({
      requestId: uuidv4(),
      timestamp: new Date(),
      latencyMs,
      success
    });

    if (this.requestLog.length > 1000) {
      this.requestLog = this.requestLog.slice(-1000);
    }

    const latencies = this.requestLog.map(r => r.latencyMs).sort((a, b) => a - b);
    const p95Index = Math.floor(latencies.length * 0.95);
    const p99Index = Math.floor(latencies.length * 0.99);
    
    this.metrics.p95LatencyMs = latencies[p95Index] || 0;
    this.metrics.p99LatencyMs = latencies[p99Index] || 0;
  }

  getModelRouter(): ModelRouter {
    return this.modelRouter;
  }

  getSecurityConfig(): SecurityConfig {
    return { ...this.securityConfig };
  }
}

export const aiGateway = new AIGateway();
export default aiGateway;

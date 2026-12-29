// ============================================================
// PDFWorld AI Platform - LLM Providers
// ============================================================

import { AIProvider, AIModelConfig, TokenUsage } from '../types';

// ============================================================
// LLM Response Interface
// ============================================================

export interface LLMResponse {
  content: string;
  tokensUsed: TokenUsage;
  finishReason: string;
}

export interface LLMStreamChunk {
  content: string;
  done: boolean;
}

// ============================================================
// Base LLM Provider
// ============================================================

export abstract class BaseLLMProvider {
  protected config: AIModelConfig;
  protected apiKey: string;

  constructor(config: AIModelConfig, apiKey: string) {
    this.config = config;
    this.apiKey = apiKey;
  }

  abstract generate(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
    stop?: string[];
  }): Promise<LLMResponse>;

  abstract generateStream(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
    stop?: string[];
  }): AsyncGenerator<LLMStreamChunk>;

  abstract embed(texts: string[]): Promise<number[][]>;

  calculateCost(usage: TokenUsage): number {
    return (
      usage.promptTokens * this.config.costPerInputToken +
      usage.completionTokens * this.config.costPerOutputToken
    );
  }
}

// ============================================================
// OpenAI Provider
// ============================================================

export class OpenAIProvider extends BaseLLMProvider {
  private baseUrl: string;

  constructor(config: AIModelConfig, apiKey: string) {
    super(config, apiKey);
    this.baseUrl = config.baseUrl || 'https://api.openai.com/v1';
  }

  async generate(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
    stop?: string[];
  }): Promise<LLMResponse> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: options?.temperature ?? this.config.temperature,
        max_tokens: options?.maxTokens ?? this.config.maxTokens,
        stop: options?.stop
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    if (data?.error) throw new Error(`OpenAI API error: ${data.error.message || 'request failed'}. Check the provider, model and API key in Settings.`);
    const choice = data?.choices?.[0];
    if (!choice?.message?.content?.trim()) throw new Error('OpenAI returned an empty response. Try again, or pick a different model in Settings.');

    return {
      content: choice.message.content,
      tokensUsed: {
        promptTokens: data.usage?.prompt_tokens ?? 0,
        completionTokens: data.usage?.completion_tokens ?? 0,
        totalTokens: data.usage?.total_tokens ?? 0,
        cost: 0,
        model: this.config.model,
        provider: 'openai'
      },
      finishReason: choice.finish_reason
    };
  }

  async *generateStream(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
    stop?: string[];
  }): AsyncGenerator<LLMStreamChunk> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: options?.temperature ?? this.config.temperature,
        max_tokens: options?.maxTokens ?? this.config.maxTokens,
        stop: options?.stop,
        stream: true
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') {
            yield { content: '', done: true };
            return;
          }
          try {
            const parsed = JSON.parse(data);
            const content = parsed.choices?.[0]?.delta?.content || '';
            yield { content, done: false };
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }
    }
  }

  async embed(texts: string[]): Promise<number[][]> {
    const response = await fetch(`${this.baseUrl}/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: 'text-embedding-ada-002',
        input: texts
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI Embedding error: ${response.status}`);
    }

    const data = await response.json();
    return data.data.map((item: { embedding: number[] }) => item.embedding);
  }
}


// ============================================================
// Grok (xAI) Provider - OpenAI-compatible chat completions
// Base URL https://api.x.ai/v1 ; models grok-4.3 (default), grok-4.7
// ============================================================

export class GrokProvider extends BaseLLMProvider {
  private baseUrl: string;

  constructor(config: AIModelConfig, apiKey: string) {
    super(config, apiKey);
    this.baseUrl = config.baseUrl || 'https://api.x.ai/v1';
  }

  private async request(body: Record<string, unknown>): Promise<Response> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify(body)
      });
    } catch {
      throw new Error('Could not reach Grok (xAI). Check your internet connection and try again.');
    }
    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      // xAI returns 400 (not 401) for an incorrect API key.
      if (response.status === 401 || (response.status === 400 && /incorrect api key|invalid api key/i.test(errBody))) throw new Error('Grok (xAI) rejected the API key. Check the xAI API key in Settings — create or copy it from console.x.ai.');
      if (response.status === 403) throw new Error('Grok (xAI) denied access (403). Your API key may not have permission for this model, or the account needs credits/billing enabled.');
      if (response.status === 429) throw new Error('Grok (xAI) rate limit or credits exhausted (429). Wait a moment and retry, or check your account credits/billing.');
      throw new Error(`Grok (xAI) API error: ${response.status}`);
    }
    return response;
  }

  async generate(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
    stop?: string[];
  }): Promise<LLMResponse> {
    const response = await this.request({
      model: this.config.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: options?.temperature ?? this.config.temperature,
      max_tokens: options?.maxTokens ?? this.config.maxTokens,
      stop: options?.stop
    });
    const data = await response.json();
    if (data?.error) throw new Error(`Grok (xAI) API error: ${data.error.message || 'request failed'}. Check the provider, model and API key in Settings.`);
    const choice = data?.choices?.[0];
    if (!choice?.message?.content?.trim()) throw new Error('Grok (xAI) returned an empty response. Try again, or pick a different model in Settings.');
    return {
      content: choice.message.content,
      tokensUsed: {
        promptTokens: data.usage?.prompt_tokens ?? 0,
        completionTokens: data.usage?.completion_tokens ?? 0,
        totalTokens: data.usage?.total_tokens ?? 0,
        cost: 0,
        model: this.config.model,
        provider: 'grok'
      },
      finishReason: choice.finish_reason
    };
  }

  async *generateStream(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
    stop?: string[];
  }): AsyncGenerator<LLMStreamChunk> {
    const response = await this.request({
      model: this.config.model,
      messages: [{ role: 'user', content: prompt }],
      temperature: options?.temperature ?? this.config.temperature,
      max_tokens: options?.maxTokens ?? this.config.maxTokens,
      stop: options?.stop,
      stream: true
    });
    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') {
            yield { content: '', done: true };
            return;
          }
          try {
            const parsed = JSON.parse(data);
            yield { content: parsed.choices?.[0]?.delta?.content || '', done: false };
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }
    }
  }

  async embed(_texts: string[]): Promise<number[][]> {
    throw new Error('Grok (xAI) does not provide an embeddings endpoint in this integration');
  }
}

// ============================================================
// Anthropic Provider
// ============================================================

export class AnthropicProvider extends BaseLLMProvider {
  private baseUrl: string;

  constructor(config: AIModelConfig, apiKey: string) {
    super(config, apiKey);
    this.baseUrl = config.baseUrl || 'https://api.anthropic.com';
  }

  async generate(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
    stop?: string[];
  }): Promise<LLMResponse> {
    const response = await fetch(`${this.baseUrl}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: this.config.model,
        max_tokens: options?.maxTokens ?? this.config.maxTokens,
        temperature: options?.temperature ?? this.config.temperature,
        messages: [{ role: 'user', content: prompt }],
        stop_sequences: options?.stop
      })
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.content[0]?.text || '';

    return {
      content,
      tokensUsed: {
        promptTokens: data.usage.input_tokens,
        completionTokens: data.usage.output_tokens,
        totalTokens: data.usage.input_tokens + data.usage.output_tokens,
        cost: 0,
        model: this.config.model,
        provider: 'anthropic'
      },
      finishReason: data.stop_reason
    };
  }

  async *generateStream(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
    stop?: string[];
  }): AsyncGenerator<LLMStreamChunk> {
    const response = await fetch(`${this.baseUrl}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: this.config.model,
        max_tokens: options?.maxTokens ?? this.config.maxTokens,
        temperature: options?.temperature ?? this.config.temperature,
        messages: [{ role: 'user', content: prompt }],
        stop_sequences: options?.stop,
        stream: true
      })
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.status}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.type === 'content_block_delta') {
              yield { content: data.delta?.text || '', done: false };
            } else if (data.type === 'message_stop') {
              yield { content: '', done: true };
              return;
            }
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }
    }
  }

  async embed(_texts: string[]): Promise<number[][]> {
    throw new Error('Anthropic does not support embeddings');
  }
}

// ============================================================
// Ollama Provider (Local)
// ============================================================

export class OllamaProvider extends BaseLLMProvider {
  private baseUrl: string;

  constructor(config: AIModelConfig, baseUrl?: string) {
    super(config, '');
    this.baseUrl = baseUrl || 'http://localhost:11434';
  }

  async generate(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
    stop?: string[];
  }): Promise<LLMResponse> {
    const response = await fetch(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.config.model,
        prompt,
        options: {
          temperature: options?.temperature ?? this.config.temperature,
          num_predict: options?.maxTokens ?? this.config.maxTokens
        },
        stream: false
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status}`);
    }

    const data = await response.json();

    return {
      content: data.response,
      tokensUsed: {
        promptTokens: data.prompt_eval_count || 0,
        completionTokens: data.eval_count || 0,
        totalTokens: (data.prompt_eval_count || 0) + (data.eval_count || 0),
        cost: 0,
        model: this.config.model,
        provider: 'ollama'
      },
      finishReason: 'stop'
    };
  }

  async *generateStream(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
    stop?: string[];
  }): AsyncGenerator<LLMStreamChunk> {
    const response = await fetch(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.config.model,
        prompt,
        options: {
          temperature: options?.temperature ?? this.config.temperature,
          num_predict: options?.maxTokens ?? this.config.maxTokens
        },
        stream: true
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.trim()) {
          try {
            const data = JSON.parse(line);
            yield { content: data.response || '', done: data.done || false };
            if (data.done) return;
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }
    }
  }

  async embed(texts: string[]): Promise<number[][]> {
    const embeddings: number[][] = [];
    for (const text of texts) {
      const response = await fetch(`${this.baseUrl}/api/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'nomic-embed-text',
          prompt: text
        })
      });

      if (!response.ok) {
        throw new Error(`Ollama Embedding error: ${response.status}`);
      }

      const data = await response.json();
      embeddings.push(data.embedding);
    }
    return embeddings;
  }
}

// ============================================================
// Provider Factory
// ============================================================

export class LLMProviderFactory {
  private static providers = new Map<AIProvider, { new(config: AIModelConfig, apiKey: string): BaseLLMProvider }>([
    ['openai', OpenAIProvider as unknown as { new(config: AIModelConfig, apiKey: string): BaseLLMProvider }],
    ['anthropic', AnthropicProvider as unknown as { new(config: AIModelConfig, apiKey: string): BaseLLMProvider }],
    ['ollama', OllamaProvider as unknown as { new(config: AIModelConfig, apiKey: string): BaseLLMProvider }],
    ['grok', GrokProvider as unknown as { new(config: AIModelConfig, apiKey: string): BaseLLMProvider }]
  ]);

  static create(config: AIModelConfig, apiKey?: string): BaseLLMProvider {
    const ProviderClass = this.providers.get(config.provider);
    if (!ProviderClass) {
      throw new Error(`Unsupported provider: ${config.provider}`);
    }
    return new (ProviderClass as any)(config, apiKey);
  }

  static registerProvider(provider: AIProvider, providerClass: { new(config: AIModelConfig, apiKey: string): BaseLLMProvider }): void {
    this.providers.set(provider, providerClass);
  }
}

export default LLMProviderFactory;

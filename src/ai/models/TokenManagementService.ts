// ============================================================
// PDFWorld AI Platform - Token Management Service
// ============================================================

import { TokenUsage, TokenBudget, AIProvider } from '../types';

// ============================================================
// Token Usage Record
// ============================================================

interface TokenUsageRecord {
  id: string;
  userId: string;
  usage: TokenUsage;
  timestamp: Date;
  endpoint: string;
}

// ============================================================
// Token Management Service
// ============================================================

export class TokenManagementService {
  private usageRecords: TokenUsageRecord[];
  private budgets: Map<string, TokenBudget>;
  private costRates: Map<AIProvider, { input: number; output: number }>;

  constructor() {
    this.usageRecords = [];
    this.budgets = new Map();
    this.costRates = new Map([
      ['openai', { input: 0.00003, output: 0.00006 }],
      ['anthropic', { input: 0.000015, output: 0.000075 }],
      ['google', { input: 0.00000025, output: 0.0000005 }],
      ['azure', { input: 0.00003, output: 0.00006 }],
      ['ollama', { input: 0, output: 0 }],
      // grok-4.3 list price $1.25/$2.50 per 1M tokens
      ['grok', { input: 0.00000125, output: 0.0000025 }],
      ['local', { input: 0, output: 0 }]
    ]);
  }

  async trackUsage(
    userId: string,
    usage: TokenUsage,
    endpoint: string
  ): Promise<void> {
    const record: TokenUsageRecord = {
      id: this.generateId(),
      userId,
      usage: {
        ...usage,
        cost: this.calculateCost(usage)
      },
      timestamp: new Date(),
      endpoint
    };

    this.usageRecords.push(record);

    await this.updateBudget(userId, record.usage);
  }

  async getUsage(
    userId: string,
    options: {
      startDate?: Date;
      endDate?: Date;
      provider?: AIProvider;
    } = {}
  ): Promise<{
    totalTokens: number;
    totalCost: number;
    byProvider: Record<AIProvider, { tokens: number; cost: number }>;
    byDay: Array<{ date: string; tokens: number; cost: number }>;
  }> {
    let records = this.usageRecords.filter(r => r.userId === userId);

    if (options.startDate) {
      records = records.filter(r => r.timestamp >= options.startDate!);
    }
    if (options.endDate) {
      records = records.filter(r => r.timestamp <= options.endDate!);
    }
    if (options.provider) {
      records = records.filter(r => r.usage.provider === options.provider);
    }

    const totalTokens = records.reduce((sum, r) => sum + r.usage.totalTokens, 0);
    const totalCost = records.reduce((sum, r) => sum + r.usage.cost, 0);

    const byProvider: Record<string, { tokens: number; cost: number }> = {};
    for (const record of records) {
      const provider = record.usage.provider;
      if (!byProvider[provider]) {
        byProvider[provider] = { tokens: 0, cost: 0 };
      }
      byProvider[provider].tokens += record.usage.totalTokens;
      byProvider[provider].cost += record.usage.cost;
    }

    const dayMap = new Map<string, { tokens: number; cost: number }>();
    for (const record of records) {
      const date = record.timestamp.toISOString().split('T')[0];
      if (!dayMap.has(date)) {
        dayMap.set(date, { tokens: 0, cost: 0 });
      }
      const dayStats = dayMap.get(date)!;
      dayStats.tokens += record.usage.totalTokens;
      dayStats.cost += record.usage.cost;
    }

    const byDay = Array.from(dayMap.entries())
      .map(([date, stats]) => ({ date, ...stats }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalTokens,
      totalCost,
      byProvider: byProvider as Record<AIProvider, { tokens: number; cost: number }>,
      byDay
    };
  }

  async setBudget(
    userId: string,
    budget: {
      dailyLimit?: number;
      monthlyLimit?: number;
      perRequestLimit?: number;
    }
  ): Promise<void> {
    const existing = this.budgets.get(userId) || {
      dailyLimit: 1000000,
      monthlyLimit: 30000000,
      perRequestLimit: 10000,
      currentUsage: {
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        cost: 0,
        model: '',
        provider: 'openai' as AIProvider
      }
    };

    this.budgets.set(userId, {
      ...existing,
      ...budget
    });
  }

  async checkBudget(
    userId: string,
    requestedTokens: number
  ): Promise<{
    allowed: boolean;
    reason?: string;
    remaining: {
      daily: number;
      monthly: number;
    };
  }> {
    const budget = this.budgets.get(userId);
    if (!budget) {
      return { allowed: true, remaining: { daily: Infinity, monthly: Infinity } };
    }

    if (requestedTokens > budget.perRequestLimit) {
      return {
        allowed: false,
        reason: `Requested ${requestedTokens} tokens exceeds per-request limit of ${budget.perRequestLimit}`,
        remaining: {
          daily: budget.dailyLimit - budget.currentUsage.totalTokens,
          monthly: budget.monthlyLimit - budget.currentUsage.totalTokens
        }
      };
    }

    const dailyUsage = await this.getDailyUsage(userId);
    if (dailyUsage + requestedTokens > budget.dailyLimit) {
      return {
        allowed: false,
        reason: `Would exceed daily limit of ${budget.dailyLimit} tokens`,
        remaining: {
          daily: budget.dailyLimit - dailyUsage,
          monthly: budget.monthlyLimit - budget.currentUsage.totalTokens
        }
      };
    }

    const monthlyUsage = await this.getMonthlyUsage(userId);
    if (monthlyUsage + requestedTokens > budget.monthlyLimit) {
      return {
        allowed: false,
        reason: `Would exceed monthly limit of ${budget.monthlyLimit} tokens`,
        remaining: {
          daily: budget.dailyLimit - dailyUsage,
          monthly: budget.monthlyLimit - monthlyUsage
        }
      };
    }

    return {
      allowed: true,
      remaining: {
        daily: budget.dailyLimit - dailyUsage - requestedTokens,
        monthly: budget.monthlyLimit - monthlyUsage - requestedTokens
      }
    };
  }

  async getBudgetStatus(userId: string): Promise<TokenBudget | null> {
    const budget = this.budgets.get(userId);
    if (!budget) return null;

    const dailyUsage = await this.getDailyUsage(userId);


    return {
      ...budget,
      currentUsage: {
        ...budget.currentUsage,
        totalTokens: dailyUsage,
        promptTokens: dailyUsage,
        completionTokens: 0
      }
    };
  }

  calculateCost(usage: TokenUsage): number {
    const rates = this.costRates.get(usage.provider) || { input: 0, output: 0 };
    return (
      usage.promptTokens * rates.input +
      usage.completionTokens * rates.output
    );
  }

  setCostRates(
    provider: AIProvider,
    rates: { input: number; output: number }
  ): void {
    this.costRates.set(provider, rates);
  }

  getCostRates(provider: AIProvider): { input: number; output: number } {
    return this.costRates.get(provider) || { input: 0, output: 0 };
  }

  async getDailyUsage(userId: string): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return this.usageRecords
      .filter(r => r.userId === userId && r.timestamp >= today)
      .reduce((sum, r) => sum + r.usage.totalTokens, 0);
  }

  async getMonthlyUsage(userId: string): Promise<number> {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    return this.usageRecords
      .filter(r => r.userId === userId && r.timestamp >= monthStart)
      .reduce((sum, r) => sum + r.usage.totalTokens, 0);
  }

  async getUsageByModel(
    userId: string
  ): Promise<Record<string, { tokens: number; cost: number; requests: number }>> {
    const records = this.usageRecords.filter(r => r.userId === userId);
    const byModel: Record<string, { tokens: number; cost: number; requests: number }> = {};

    for (const record of records) {
      const model = record.usage.model;
      if (!byModel[model]) {
        byModel[model] = { tokens: 0, cost: 0, requests: 0 };
      }
      byModel[model].tokens += record.usage.totalTokens;
      byModel[model].cost += record.usage.cost;
      byModel[model].requests++;
    }

    return byModel;
  }

  async getUsageByEndpoint(
    userId: string
  ): Promise<Record<string, { tokens: number; cost: number; requests: number }>> {
    const records = this.usageRecords.filter(r => r.userId === userId);
    const byEndpoint: Record<string, { tokens: number; cost: number; requests: number }> = {};

    for (const record of records) {
      const endpoint = record.endpoint;
      if (!byEndpoint[endpoint]) {
        byEndpoint[endpoint] = { tokens: 0, cost: 0, requests: 0 };
      }
      byEndpoint[endpoint].tokens += record.usage.totalTokens;
      byEndpoint[endpoint].cost += record.usage.cost;
      byEndpoint[endpoint].requests++;
    }

    return byEndpoint;
  }

  private async updateBudget(userId: string, usage: TokenUsage): Promise<void> {
    const budget = this.budgets.get(userId);
    if (budget) {
      budget.currentUsage.totalTokens += usage.totalTokens;
      budget.currentUsage.cost += usage.cost;
    }
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  clearHistory(): void {
    this.usageRecords = [];
  }
}

export const tokenManagementService = new TokenManagementService();
export default TokenManagementService;

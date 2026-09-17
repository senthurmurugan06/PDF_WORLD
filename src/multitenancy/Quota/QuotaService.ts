// ============================================================
// PDFWorld Multi-Tenant - Quota Management Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  TenantQuota,
  QuotaLimit,
  QuotaUsage,
  QuotaType,
  CheckQuotaRequest,
} from '../types';

const DEFAULT_QUOTAS: Record<string, QuotaLimit[]> = {
  free: [
    { type: 'storage', limit: 5 * 1024 * 1024 * 1024, period: 'total' },
    { type: 'conversions', limit: 100, period: 'monthly' },
    { type: 'ai_requests', limit: 10, period: 'monthly' },
    { type: 'api_requests', limit: 1000, period: 'monthly' },
    { type: 'users', limit: 5, period: 'total' },
    { type: 'workspaces', limit: 2, period: 'total' },
  ],
  pro: [
    { type: 'storage', limit: 50 * 1024 * 1024 * 1024, period: 'total' },
    { type: 'conversions', limit: 1000, period: 'monthly' },
    { type: 'ai_requests', limit: 100, period: 'monthly' },
    { type: 'api_requests', limit: 10000, period: 'monthly' },
    { type: 'users', limit: 25, period: 'total' },
    { type: 'workspaces', limit: 10, period: 'total' },
  ],
  business: [
    { type: 'storage', limit: 500 * 1024 * 1024 * 1024, period: 'total' },
    { type: 'conversions', limit: 10000, period: 'monthly' },
    { type: 'ai_requests', limit: 1000, period: 'monthly' },
    { type: 'api_requests', limit: 100000, period: 'monthly' },
    { type: 'users', limit: 100, period: 'total' },
    { type: 'workspaces', limit: 50, period: 'total' },
  ],
  enterprise: [
    { type: 'storage', limit: 5 * 1024 * 1024 * 1024 * 1024, period: 'total' },
    { type: 'conversions', limit: 100000, period: 'monthly' },
    { type: 'ai_requests', limit: 10000, period: 'monthly' },
    { type: 'api_requests', limit: 1000000, period: 'monthly' },
    { type: 'users', limit: 1000, period: 'total' },
    { type: 'workspaces', limit: 200, period: 'total' },
  ],
};

export class QuotaService {
  private quotas: Map<string, TenantQuota> = new Map();
  private usage: Map<string, QuotaUsage> = new Map();

  async initializeQuota(
    tenantId: string,
    tenantType: 'organization' | 'workspace' | 'user',
    plan: string = 'free'
  ): Promise<TenantQuota> {
    const id = uuidv4();
    const limits = DEFAULT_QUOTAS[plan] || DEFAULT_QUOTAS.free;

    const quota: TenantQuota = {
      id,
      tenantId,
      tenantType,
      limits,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.quotas.set(id, quota);
    return quota;
  }

  async getQuota(tenantId: string): Promise<TenantQuota | undefined> {
    return Array.from(this.quotas.values()).find(
      (q) => q.tenantId === tenantId
    );
  }

  async updateQuota(
    tenantId: string,
    limits: QuotaLimit[]
  ): Promise<TenantQuota | undefined> {
    const quota = await this.getQuota(tenantId);
    if (!quota) return undefined;

    quota.limits = limits;
    quota.updatedAt = new Date();
    return quota;
  }

  async checkQuota(request: CheckQuotaRequest): Promise<{
    allowed: boolean;
    current: number;
    limit: number;
    remaining: number;
    resetAt?: Date;
  }> {
    const quota = await this.getQuota(request.tenantId);
    if (!quota) {
      return { allowed: false, current: 0, limit: 0, remaining: 0 };
    }

    const limitConfig = quota.limits.find((l) => l.type === request.type);
    if (!limitConfig) {
      return { allowed: false, current: 0, limit: 0, remaining: 0 };
    }

    const usageKey = `${request.tenantId}:${request.type}:${limitConfig.period}`;
    const currentUsage = this.usage.get(usageKey);

    const amount = request.amount || 1;
    const current = currentUsage?.used || 0;
    const limit = limitConfig.limit;
    const remaining = Math.max(0, limit - current);

    const resetAt = this.getResetDate(limitConfig.period);

    return {
      allowed: current + amount <= limit,
      current,
      limit,
      remaining,
      resetAt,
    };
  }

  async recordUsage(
    tenantId: string,
    type: QuotaType,
    amount: number = 1
  ): Promise<void> {
    const quota = await this.getQuota(tenantId);
    if (!quota) return;

    const limitConfig = quota.limits.find((l) => l.type === type);
    if (!limitConfig) return;

    const usageKey = `${tenantId}:${type}:${limitConfig.period}`;
    const currentUsage = this.usage.get(usageKey);

    if (currentUsage) {
      currentUsage.used += amount;
    } else {
      this.usage.set(usageKey, {
        tenantId,
        type,
        used: amount,
        limit: limitConfig.limit,
        period: limitConfig.period,
        resetAt: this.getResetDate(limitConfig.period),
      });
    }
  }

  async getUsage(
    tenantId: string,
    type: QuotaType
  ): Promise<QuotaUsage | undefined> {
    const quota = await this.getQuota(tenantId);
    if (!quota) return undefined;

    const limitConfig = quota.limits.find((l) => l.type === type);
    if (!limitConfig) return undefined;

    const usageKey = `${tenantId}:${type}:${limitConfig.period}`;
    return this.usage.get(usageKey);
  }

  async getAllUsage(tenantId: string): Promise<QuotaUsage[]> {
    const quota = await this.getQuota(tenantId);
    if (!quota) return [];

    return quota.limits.map((limitConfig) => {
      const usageKey = `${tenantId}:${limitConfig.type}:${limitConfig.period}`;
      const currentUsage = this.usage.get(usageKey);

      return {
        tenantId,
        type: limitConfig.type,
        used: currentUsage?.used || 0,
        limit: limitConfig.limit,
        period: limitConfig.period,
        resetAt: this.getResetDate(limitConfig.period),
      };
    });
  }

  async resetUsage(
    tenantId: string,
    type: QuotaType,
    period: 'daily' | 'monthly' | 'total'
  ): Promise<void> {
    const usageKey = `${tenantId}:${type}:${period}`;
    this.usage.delete(usageKey);
  }

  async resetAllUsage(tenantId: string): Promise<void> {
    const keysToDelete = Array.from(this.usage.keys()).filter((key) =>
      key.startsWith(`${tenantId}:`)
    );

    keysToDelete.forEach((key) => this.usage.delete(key));
  }

  async upgradePlan(tenantId: string, newPlan: string): Promise<boolean> {
    const quota = await this.getQuota(tenantId);
    if (!quota) return false;

    const newLimits = DEFAULT_QUOTAS[newPlan];
    if (!newLimits) return false;

    quota.limits = newLimits;
    quota.updatedAt = new Date();
    return true;
  }

  async getQuotaSummary(tenantId: string): Promise<{
    plan: string;
    totalStorage: number;
    usedStorage: number;
    totalConversions: number;
    usedConversions: number;
    totalAiRequests: number;
    usedAiRequests: number;
  }> {
    const quota = await this.getQuota(tenantId);
    if (!quota) {
      return {
        plan: 'none',
        totalStorage: 0,
        usedStorage: 0,
        totalConversions: 0,
        usedConversions: 0,
        totalAiRequests: 0,
        usedAiRequests: 0,
      };
    }

    const storageLimit = quota.limits.find((l) => l.type === 'storage');
    const conversionLimit = quota.limits.find((l) => l.type === 'conversions');
    const aiLimit = quota.limits.find((l) => l.type === 'ai_requests');

    const storageUsage = await this.getUsage(tenantId, 'storage');
    const conversionUsage = await this.getUsage(tenantId, 'conversions');
    const aiUsage = await this.getUsage(tenantId, 'ai_requests');

    return {
      plan: 'current',
      totalStorage: storageLimit?.limit || 0,
      usedStorage: storageUsage?.used || 0,
      totalConversions: conversionLimit?.limit || 0,
      usedConversions: conversionUsage?.used || 0,
      totalAiRequests: aiLimit?.limit || 0,
      usedAiRequests: aiUsage?.used || 0,
    };
  }

  private getResetDate(period: 'daily' | 'monthly' | 'total'): Date {
    const now = new Date();
    
    if (period === 'daily') {
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    } else if (period === 'monthly') {
      return new Date(now.getFullYear(), now.getMonth() + 1, 1);
    }
    
    return new Date('2099-12-31');
  }
}

export const quotaService = new QuotaService();

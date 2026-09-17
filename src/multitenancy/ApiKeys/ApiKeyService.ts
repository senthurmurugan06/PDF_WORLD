// ============================================================
// PDFWorld Multi-Tenant - API Key Management Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { createHash, randomBytes } from 'crypto';
import { ApiKey, CreateApiKeyRequest } from '../types';

export class ApiKeyService {
  private apiKeys: Map<string, ApiKey> = new Map();

  async createApiKey(request: CreateApiKeyRequest): Promise<ApiKey> {
    const id = uuidv4();
    const rawKey = `pk_${randomBytes(32).toString('hex')}`;
    const keyHash = createHash('sha256').update(rawKey).digest('hex');

    const apiKey: ApiKey = {
      id,
      organizationId: request.organizationId,
      name: request.name,
      key: rawKey,
      keyHash,
      scopes: request.scopes,
      status: 'active',
      expiresAt: request.expiresAt,
      lastUsedAt: undefined,
      usageCount: 0,
      rateLimit: request.rateLimit || 1000,
      createdBy: request.organizationId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.apiKeys.set(id, apiKey);
    return { ...apiKey, key: rawKey };
  }

  async getApiKey(id: string): Promise<ApiKey | undefined> {
    return this.apiKeys.get(id);
  }

  async getApiKeyByHash(keyHash: string): Promise<ApiKey | undefined> {
    return Array.from(this.apiKeys.values()).find(
      (key) => key.keyHash === keyHash
    );
  }

  async validateApiKey(key: string): Promise<{
    valid: boolean;
    apiKey?: ApiKey;
    reason?: string;
  }> {
    const keyHash = createHash('sha256').update(key).digest('hex');
    const apiKey = await this.getApiKeyByHash(keyHash);

    if (!apiKey) {
      return { valid: false, reason: 'API key not found' };
    }

    if (apiKey.status !== 'active') {
      return { valid: false, reason: 'API key is disabled' };
    }

    if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
      return { valid: false, reason: 'API key has expired' };
    }

    apiKey.lastUsedAt = new Date();
    apiKey.usageCount += 1;

    return { valid: true, apiKey };
  }

  async rotateApiKey(id: string): Promise<ApiKey | null> {
    const existingKey = this.apiKeys.get(id);
    if (!existingKey) return null;

    const newRawKey = `pk_${randomBytes(32).toString('hex')}`;
    const newKeyHash = createHash('sha256').update(newRawKey).digest('hex');

    const rotatedKey: ApiKey = {
      ...existingKey,
      key: newRawKey,
      keyHash: newKeyHash,
      status: 'active',
      updatedAt: new Date(),
    };

    this.apiKeys.set(id, rotatedKey);
    return { ...rotatedKey, key: newRawKey };
  }

  async disableApiKey(id: string): Promise<boolean> {
    const apiKey = this.apiKeys.get(id);
    if (!apiKey) return false;

    apiKey.status = 'disabled';
    apiKey.updatedAt = new Date();
    return true;
  }

  async enableApiKey(id: string): Promise<boolean> {
    const apiKey = this.apiKeys.get(id);
    if (!apiKey) return false;

    apiKey.status = 'active';
    apiKey.updatedAt = new Date();
    return true;
  }

  async deleteApiKey(id: string): Promise<boolean> {
    return this.apiKeys.delete(id);
  }

  async getApiKeysByOrganization(organizationId: string): Promise<ApiKey[]> {
    return Array.from(this.apiKeys.values()).filter(
      (key) => key.organizationId === organizationId
    );
  }

  async getActiveApiKeys(organizationId: string): Promise<ApiKey[]> {
    return Array.from(this.apiKeys.values()).filter(
      (key) => key.organizationId === organizationId && key.status === 'active'
    );
  }

  async updateApiKey(
    id: string,
    updates: Partial<ApiKey>
  ): Promise<ApiKey | undefined> {
    const apiKey = this.apiKeys.get(id);
    if (!apiKey) return undefined;

    const updated: ApiKey = {
      ...apiKey,
      ...updates,
      updatedAt: new Date(),
    };

    this.apiKeys.set(id, updated);
    return updated;
  }

  async checkScope(apiKeyId: string, requiredScope: string): Promise<boolean> {
    const apiKey = this.apiKeys.get(apiKeyId);
    if (!apiKey) return false;

    return (
      apiKey.scopes.includes('*') || apiKey.scopes.includes(requiredScope)
    );
  }

  async getApiKeyStats(organizationId: string): Promise<{
    total: number;
    active: number;
    disabled: number;
    expired: number;
    totalUsage: number;
  }> {
    const keys = await this.getApiKeysByOrganization(organizationId);
    const now = new Date();

    return {
      total: keys.length,
      active: keys.filter((k) => k.status === 'active').length,
      disabled: keys.filter((k) => k.status === 'disabled').length,
      expired: keys.filter(
        (k) => k.expiresAt && k.expiresAt < now
      ).length,
      totalUsage: keys.reduce((sum, k) => sum + k.usageCount, 0),
    };
  }

  async getRecentApiKeys(
    organizationId: string,
    days: number = 30
  ): Promise<ApiKey[]> {
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return Array.from(this.apiKeys.values())
      .filter(
        (key) =>
          key.organizationId === organizationId &&
          key.createdAt >= cutoffDate
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}

export const apiKeyService = new ApiKeyService();

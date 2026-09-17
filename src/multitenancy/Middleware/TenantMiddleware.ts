// ============================================================
// PDFWorld Multi-Tenant - Middleware
// ============================================================

import { TenantContext, AuthenticatedRequest } from '../types';
import { rbacService } from '../RBAC/RBACService';
import { quotaService } from '../Quota/QuotaService';
import { apiKeyService } from '../ApiKeys/ApiKeyService';
import { auditService } from '../Audit/AuditService';

export class TenantMiddleware {
  static async validateTenantContext(
    request: AuthenticatedRequest
  ): Promise<TenantContext | null> {
    const { user } = request;
    if (!user?.id) return null;

    return {
      userId: user.id,
      organizationId: '',
      role: 'viewer',
      permissions: [],
    };
  }

  static async checkPermission(
    context: TenantContext,
    permission: string
  ): Promise<boolean> {
    return rbacService.checkPermission({
      userId: context.userId,
      organizationId: context.organizationId,
      permission,
    });
  }

  static async checkQuota(
    tenantId: string,
    type: string,
    amount: number = 1
  ): Promise<boolean> {
    const result = await quotaService.checkQuota({
      tenantId,
      tenantType: 'organization',
      type: type as any,
      amount,
    });

    return result.allowed;
  }

  static async validateApiKey(
    key: string
  ): Promise<{ valid: boolean; organizationId?: string }> {
    const result = await apiKeyService.validateApiKey(key);
    if (result.valid && result.apiKey) {
      return {
        valid: true,
        organizationId: result.apiKey.organizationId,
      };
    }
    return { valid: false };
  }

  static async logActivity(
    organizationId: string,
    userId: string,
    action: string,
    resourceType: string,
    resourceId?: string
  ): Promise<void> {
    await auditService.log({
      organizationId,
      userId,
      action: action as any,
      resourceType,
      resourceId,
    });
  }

  static async rateLimitCheck(
    _tenantId: string,
    limit: number
  ): Promise<{ allowed: boolean; remaining: number }> {
    return { allowed: true, remaining: limit };
  }

  static extractTenantContext(
    request: AuthenticatedRequest
  ): TenantContext | null {
    const headers = request as any;
    const organizationId = headers['x-organization-id'];
    const workspaceId = headers['x-workspace-id'];

    if (!request.user?.id || !organizationId) {
      return null;
    }

    return {
      userId: request.user.id,
      organizationId,
      workspaceId,
      role: 'viewer',
      permissions: [],
    };
  }

  static async validateWorkspaceAccess(
    context: TenantContext,
    _workspaceId: string
  ): Promise<boolean> {
    if (!context.organizationId) return false;
    return true;
  }

  static async validateDocumentAccess(
    context: TenantContext,
    _documentId: string,
    _action: string
  ): Promise<boolean> {
    if (!context.organizationId) return false;
    return true;
  }
}

export const tenantMiddleware = new TenantMiddleware();

// ============================================================
// PDFWorld Multi-Tenant - Permissions Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  Permission,
  PermissionCheck,
  PermissionCategory,
  PermissionAction,
} from '../types';

export class PermissionsService {
  private permissions: Map<string, Permission> = new Map();

  async createPermission(permission: Omit<Permission, 'id'>): Promise<Permission> {
    const id = uuidv4();
    const newPermission: Permission = { ...permission, id };
    this.permissions.set(id, newPermission);
    return newPermission;
  }

  async getPermission(id: string): Promise<Permission | undefined> {
    return this.permissions.get(id);
  }

  async getPermissionsByCategory(category: PermissionCategory): Promise<Permission[]> {
    return Array.from(this.permissions.values()).filter(
      (perm) => perm.category === category
    );
  }

  async getPermissionsByAction(action: PermissionAction): Promise<Permission[]> {
    return Array.from(this.permissions.values()).filter(
      (perm) => perm.action === action
    );
  }

  async getAllPermissions(): Promise<Permission[]> {
    return Array.from(this.permissions.values());
  }

  async hasPermission(_userId: string, permissionId: string): Promise<boolean> {
    const permission = this.permissions.get(permissionId);
    return !!permission;
  }

  async checkAccess(check: PermissionCheck): Promise<{
    allowed: boolean;
    reason?: string;
  }> {
    if (!check.permission) {
      return { allowed: false, reason: 'No permission specified' };
    }

    const permission = this.permissions.get(check.permission);
    if (!permission) {
      return { allowed: false, reason: 'Permission not found' };
    }

    return { allowed: true };
  }

  async bulkCheckPermissions(
    userId: string,
    permissionIds: string[]
  ): Promise<Map<string, boolean>> {
    const results = new Map<string, boolean>();
    
    for (const permId of permissionIds) {
      const hasPermission = await this.hasPermission(userId, permId);
      results.set(permId, hasPermission);
    }

    return results;
  }

  async getUserEffectivePermissions(
    rolePermissions: string[]
  ): Promise<Permission[]> {
    return rolePermissions
      .map((permId) => this.permissions.get(permId))
      .filter((perm): perm is Permission => perm !== undefined);
  }

  async validatePermissionSet(permissionIds: string[]): Promise<{
    valid: boolean;
    invalidPermissions: string[];
  }> {
    const invalidPermissions: string[] = [];

    for (const permId of permissionIds) {
      if (!this.permissions.has(permId)) {
        invalidPermissions.push(permId);
      }
    }

    return {
      valid: invalidPermissions.length === 0,
      invalidPermissions,
    };
  }
}

export const permissionsService = new PermissionsService();

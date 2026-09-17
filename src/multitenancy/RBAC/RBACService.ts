// ============================================================
// PDFWorld Multi-Tenant - RBAC Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  Role,
  CreateRoleRequest,
  Permission,
  PermissionCheck,
} from '../types';

const BUILT_IN_PERMISSIONS: Permission[] = [
  // Documents
  { id: 'doc.create', name: 'Create Documents', description: 'Upload and create documents', category: 'documents', action: 'create' },
  { id: 'doc.read', name: 'Read Documents', description: 'View documents', category: 'documents', action: 'read' },
  { id: 'doc.update', name: 'Update Documents', description: 'Modify documents', category: 'documents', action: 'update' },
  { id: 'doc.delete', name: 'Delete Documents', description: 'Delete documents', category: 'documents', action: 'delete' },
  { id: 'doc.share', name: 'Share Documents', description: 'Share documents with others', category: 'documents', action: 'share' },
  { id: 'doc.download', name: 'Download Documents', description: 'Download documents', category: 'documents', action: 'read' },

  // Conversions
  { id: 'conv.create', name: 'Convert Documents', description: 'Convert documents to other formats', category: 'conversions', action: 'create' },
  { id: 'conv.read', name: 'View Conversions', description: 'View conversion history', category: 'conversions', action: 'read' },
  { id: 'conv.manage', name: 'Manage Conversions', description: 'Manage conversion jobs', category: 'conversions', action: 'manage' },

  // AI
  { id: 'ai.use', name: 'Use AI', description: 'Use AI features', category: 'ai', action: 'create' },
  { id: 'ai.read', name: 'View AI History', description: 'View AI usage history', category: 'ai', action: 'read' },
  { id: 'ai.manage', name: 'Manage AI', description: 'Manage AI settings', category: 'ai', action: 'manage' },

  // Users
  { id: 'user.manage', name: 'Manage Users', description: 'Invite and manage users', category: 'users', action: 'manage' },
  { id: 'user.read', name: 'View Users', description: 'View user list', category: 'users', action: 'read' },
  { id: 'user.invite', name: 'Invite Users', description: 'Invite new users', category: 'users', action: 'create' },
  { id: 'user.remove', name: 'Remove Users', description: 'Remove users from organization', category: 'users', action: 'delete' },

  // Billing
  { id: 'billing.manage', name: 'Manage Billing', description: 'Manage billing and subscriptions', category: 'billing', action: 'manage' },
  { id: 'billing.read', name: 'View Billing', description: 'View billing information', category: 'billing', action: 'read' },

  // Storage
  { id: 'storage.manage', name: 'Manage Storage', description: 'Manage storage settings', category: 'storage', action: 'manage' },
  { id: 'storage.read', name: 'View Storage', description: 'View storage usage', category: 'storage', action: 'read' },

  // Reports
  { id: 'reports.read', name: 'View Reports', description: 'View analytics and reports', category: 'reports', action: 'read' },
  { id: 'reports.manage', name: 'Manage Reports', description: 'Manage report settings', category: 'reports', action: 'manage' },

  // API Keys
  { id: 'api_key.manage', name: 'Manage API Keys', description: 'Create and manage API keys', category: 'api_keys', action: 'manage' },
  { id: 'api_key.read', name: 'View API Keys', description: 'View API keys', category: 'api_keys', action: 'read' },

  // Audit
  { id: 'audit.read', name: 'View Audit Logs', description: 'View audit logs', category: 'audit', action: 'read' },
  { id: 'audit.manage', name: 'Manage Audit Logs', description: 'Manage audit log settings', category: 'audit', action: 'manage' },

  // Organization
  { id: 'org.manage', name: 'Manage Organization', description: 'Manage organization settings', category: 'organization', action: 'manage' },
  { id: 'org.read', name: 'View Organization', description: 'View organization details', category: 'organization', action: 'read' },

  // Workspaces
  { id: 'workspace.manage', name: 'Manage Workspaces', description: 'Create and manage workspaces', category: 'workspaces', action: 'manage' },
  { id: 'workspace.read', name: 'View Workspaces', description: 'View workspaces', category: 'workspaces', action: 'read' },

  // Teams
  { id: 'team.manage', name: 'Manage Teams', description: 'Create and manage teams', category: 'teams', action: 'manage' },
  { id: 'team.read', name: 'View Teams', description: 'View teams', category: 'teams', action: 'read' },
];

const BUILT_IN_ROLES: Role[] = [
  {
    id: 'role_platform_admin',
    organizationId: null,
    name: 'Platform Administrator',
    description: 'Full platform access',
    isBuiltIn: true,
    permissions: BUILT_IN_PERMISSIONS.map((p) => p.id),
    isSystemRole: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'role_org_owner',
    organizationId: null,
    name: 'Organization Owner',
    description: 'Full organization access',
    isBuiltIn: true,
    permissions: BUILT_IN_PERMISSIONS.filter((p) => p.id !== 'org.manage').map((p) => p.id),
    isSystemRole: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'role_org_admin',
    organizationId: null,
    name: 'Organization Administrator',
    description: 'Manage organization settings and users',
    isBuiltIn: true,
    permissions: [
      'doc.create', 'doc.read', 'doc.update', 'doc.delete', 'doc.share', 'doc.download',
      'conv.create', 'conv.read', 'conv.manage',
      'ai.use', 'ai.read', 'ai.manage',
      'user.manage', 'user.read', 'user.invite', 'user.remove',
      'storage.manage', 'storage.read',
      'reports.read', 'reports.manage',
      'api_key.manage', 'api_key.read',
      'audit.read',
      'org.read', 'org.manage',
      'workspace.manage', 'workspace.read',
      'team.manage', 'team.read',
    ],
    isSystemRole: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'role_billing_admin',
    organizationId: null,
    name: 'Billing Administrator',
    description: 'Manage billing and subscriptions',
    isBuiltIn: true,
    permissions: [
      'doc.read', 'conv.read', 'ai.read',
      'billing.manage', 'billing.read',
      'reports.read',
      'org.read',
    ],
    isSystemRole: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'role_security_admin',
    organizationId: null,
    name: 'Security Administrator',
    description: 'Manage security settings and audit logs',
    isBuiltIn: true,
    permissions: [
      'doc.read', 'conv.read', 'ai.read',
      'user.read', 'user.manage',
      'audit.read', 'audit.manage',
      'api_key.manage', 'api_key.read',
      'org.read',
    ],
    isSystemRole: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'role_manager',
    organizationId: null,
    name: 'Manager',
    description: 'Manage team and documents',
    isBuiltIn: true,
    permissions: [
      'doc.create', 'doc.read', 'doc.update', 'doc.delete', 'doc.share', 'doc.download',
      'conv.create', 'conv.read',
      'ai.use', 'ai.read',
      'user.read', 'user.invite',
      'storage.read',
      'reports.read',
      'team.manage', 'team.read',
      'workspace.read',
    ],
    isSystemRole: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'role_editor',
    organizationId: null,
    name: 'Editor',
    description: 'Create and edit documents',
    isBuiltIn: true,
    permissions: [
      'doc.create', 'doc.read', 'doc.update', 'doc.download',
      'conv.create', 'conv.read',
      'ai.use', 'ai.read',
      'workspace.read',
      'team.read',
    ],
    isSystemRole: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'role_reviewer',
    organizationId: null,
    name: 'Reviewer',
    description: 'Review and comment on documents',
    isBuiltIn: true,
    permissions: [
      'doc.read', 'doc.download',
      'conv.read',
      'ai.read',
      'workspace.read',
      'team.read',
    ],
    isSystemRole: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'role_viewer',
    organizationId: null,
    name: 'Viewer',
    description: 'View documents only',
    isBuiltIn: true,
    permissions: [
      'doc.read', 'doc.download',
      'conv.read',
      'workspace.read',
      'team.read',
    ],
    isSystemRole: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'role_guest',
    organizationId: null,
    name: 'Guest',
    description: 'Limited access to shared documents',
    isBuiltIn: true,
    permissions: [
      'doc.read',
      'conv.read',
    ],
    isSystemRole: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

export class RBACService {
  private roles: Map<string, Role> = new Map();
  private permissions: Map<string, Permission> = new Map();

  constructor() {
    this.initializeBuiltInRoles();
  }

  private initializeBuiltInRoles(): void {
    BUILT_IN_PERMISSIONS.forEach((perm) => {
      this.permissions.set(perm.id, perm);
    });

    BUILT_IN_ROLES.forEach((role) => {
      this.roles.set(role.id, role);
    });
  }

  async createRole(request: CreateRoleRequest): Promise<Role> {
    const existingRole = Array.from(this.roles.values()).find(
      (r) => r.name === request.name && r.organizationId === request.organizationId
    );

    if (existingRole) {
      throw new Error('Role with this name already exists');
    }

    const id = uuidv4();
    const role: Role = {
      id,
      organizationId: request.organizationId,
      name: request.name,
      description: request.description,
      isBuiltIn: false,
      permissions: request.permissions,
      isSystemRole: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.roles.set(id, role);
    return role;
  }

  async getRole(id: string): Promise<Role | undefined> {
    return this.roles.get(id);
  }

  async getRolesByOrganization(organizationId: string): Promise<Role[]> {
    return Array.from(this.roles.values()).filter(
      (role) => role.organizationId === organizationId || role.organizationId === null
    );
  }

  async updateRole(
    id: string,
    updates: Partial<Role>
  ): Promise<Role | undefined> {
    const role = this.roles.get(id);
    if (!role || role.isSystemRole) return undefined;

    const updated: Role = {
      ...role,
      ...updates,
      updatedAt: new Date(),
    };

    this.roles.set(id, updated);
    return updated;
  }

  async deleteRole(id: string): Promise<boolean> {
    const role = this.roles.get(id);
    if (!role || role.isSystemRole) return false;

    this.roles.delete(id);
    return true;
  }

  async checkPermission(check: PermissionCheck): Promise<boolean> {
    const role = await this.getRole(check.userId);
    if (!role) return false;

    return role.permissions.includes(check.permission);
  }

  async getPermission(id: string): Promise<Permission | undefined> {
    return this.permissions.get(id);
  }

  async getAllPermissions(): Promise<Permission[]> {
    return Array.from(this.permissions.values());
  }

  async getPermissionsByCategory(category: string): Promise<Permission[]> {
    return Array.from(this.permissions.values()).filter(
      (perm) => perm.category === category
    );
  }

  async getDefaultRole(): Promise<Role | undefined> {
    return this.roles.get('role_viewer');
  }

  async isPlatformAdmin(userId: string): Promise<boolean> {
    const role = await this.getRole(userId);
    return role?.id === 'role_platform_admin';
  }

  async isOrgOwner(userId: string, _organizationId: string): Promise<boolean> {
    const role = await this.getRole(userId);
    return role?.id === 'role_org_owner';
  }
}

export const rbacService = new RBACService();

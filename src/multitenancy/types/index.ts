// ============================================================
// PDFWorld Multi-Tenant - Core Types
// ============================================================

import { v4 as _uuidv4 } from 'uuid';

// ============================================================
// Organization Types
// ============================================================

export type OrganizationPlan = 'free' | 'pro' | 'business' | 'enterprise' | 'custom';
export type OrganizationStatus = 'active' | 'suspended' | 'pending' | 'cancelled';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description?: string;
  logo?: string;
  domain?: string;
  plan: OrganizationPlan;
  status: OrganizationStatus;
  ownerId: string;
  settings: OrganizationSettings;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganizationSettings {
  allowPublicSharing: boolean;
  requireEmailVerification: boolean;
  enable2FA: boolean;
  allowedDomains: string[];
  defaultUserRole: string;
  storageLimit: number;
  conversionLimit: number;
  aiRequestLimit: number;
  apiRequestLimit: number;
}

export interface CreateOrganizationRequest {
  name: string;
  description?: string;
  domain?: string;
  plan?: OrganizationPlan;
}

export interface UpdateOrganizationRequest {
  name?: string;
  description?: string;
  logo?: string;
  domain?: string;
  settings?: Partial<OrganizationSettings>;
}

// ============================================================
// Workspace Types
// ============================================================

export type WorkspaceType = 'personal' | 'team' | 'department' | 'project' | 'shared';
export type WorkspaceStatus = 'active' | 'archived' | 'deleted';

export interface Workspace {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  type: WorkspaceType;
  status: WorkspaceStatus;
  isDefault: boolean;
  settings: WorkspaceSettings;
  storageUsed: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkspaceSettings {
  visibility: 'private' | 'organization' | 'public';
  allowGuestAccess: boolean;
  defaultPermission: DocumentPermission;
  retentionDays: number;
}

export interface CreateWorkspaceRequest {
  organizationId: string;
  name: string;
  description?: string;
  type: WorkspaceType;
}

// ============================================================
// User Types
// ============================================================

export type UserStatus = 'active' | 'inactive' | 'suspended' | 'pending';

export interface TenantUser {
  id: string;
  organizationId: string;
  email: string;
  name: string;
  avatar?: string;
  status: UserStatus;
  role: string;
  teams: string[];
  departments: string[];
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface InviteUserRequest {
  organizationId: string;
  email: string;
  role: string;
  workspaceIds?: string[];
  teamIds?: string[];
  message?: string;
}

export interface UserInvitation {
  id: string;
  organizationId: string;
  email: string;
  role: string;
  invitedBy: string;
  status: 'pending' | 'accepted' | 'expired';
  token?: string;
  acceptedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
}

// ============================================================
// Team Types
// ============================================================

export interface Team {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  leaderId: string;
  memberIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTeamRequest {
  organizationId: string;
  name: string;
  description?: string;
  leaderId: string;
  memberIds?: string[];
}

// ============================================================
// Role Types
// ============================================================

export type BuiltInRole = 
  | 'platform_admin'
  | 'org_owner'
  | 'org_admin'
  | 'billing_admin'
  | 'security_admin'
  | 'manager'
  | 'editor'
  | 'reviewer'
  | 'viewer'
  | 'guest';

export interface Role {
  id: string;
  organizationId: string | null;
  name: string;
  description?: string;
  isBuiltIn: boolean;
  permissions: string[];
  isSystemRole: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateRoleRequest {
  organizationId: string;
  name: string;
  description?: string;
  permissions: string[];
}

// ============================================================
// Permission Types
// ============================================================

export type PermissionCategory = 
  | 'documents'
  | 'conversions'
  | 'ai'
  | 'users'
  | 'billing'
  | 'storage'
  | 'reports'
  | 'api_keys'
  | 'audit'
  | 'organization'
  | 'workspaces'
  | 'teams';

export type PermissionAction = 'create' | 'read' | 'update' | 'delete' | 'manage' | 'share';

export interface Permission {
  id: string;
  name: string;
  description: string;
  category: PermissionCategory;
  action: PermissionAction;
  resource?: string;
}

export interface PermissionCheck {
  userId: string;
  organizationId: string;
  permission: string;
  resourceId?: string;
  workspaceId?: string;
}

// ============================================================
// Document Sharing Types
// ============================================================

export type DocumentPermission = 'private' | 'workspace' | 'organization' | 'public' | 'view';
export type ShareAccessLevel = 'view' | 'comment' | 'edit' | 'admin';

export interface DocumentShare {
  id: string;
  documentId: string;
  organizationId: string;
  ownerId: string;
  permission: DocumentPermission;
  accessLevel: ShareAccessLevel;
  sharedWith: ShareTarget[];
  password?: string;
  expiresAt?: Date;
  allowDownload: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ShareTarget {
  type: 'user' | 'team' | 'workspace' | 'organization' | 'link';
  id: string;
  accessLevel: ShareAccessLevel;
}

export interface CreateShareRequest {
  documentId: string;
  permission: DocumentPermission;
  accessLevel: ShareAccessLevel;
  sharedWith?: ShareTarget[];
  password?: string;
  expiresAt?: Date;
  allowDownload?: boolean;
}

export interface PublicShareLink {
  id: string;
  documentId: string;
  token: string;
  password?: string;
  expiresAt?: Date;
  allowDownload: boolean;
  accessCount: number;
  createdAt: Date;
}

// ============================================================
// Quota Types
// ============================================================

export type QuotaType = 
  | 'storage'
  | 'conversions'
  | 'ai_requests'
  | 'ocr_requests'
  | 'api_requests'
  | 'concurrent_jobs'
  | 'users'
  | 'workspaces'
  | 'teams';

export interface QuotaLimit {
  type: QuotaType;
  limit: number;
  period: 'daily' | 'monthly' | 'total';
}

export interface TenantQuota {
  id: string;
  tenantId: string;
  tenantType: 'organization' | 'workspace' | 'user';
  limits: QuotaLimit[];
  createdAt: Date;
  updatedAt: Date;
}

export interface QuotaUsage {
  tenantId: string;
  type: QuotaType;
  used: number;
  limit: number;
  period: 'daily' | 'monthly' | 'total';
  resetAt: Date;
}

export interface CheckQuotaRequest {
  tenantId: string;
  tenantType: 'organization' | 'workspace' | 'user';
  type: QuotaType;
  amount?: number;
}

// ============================================================
// API Key Types
// ============================================================

export type ApiKeyStatus = 'active' | 'disabled' | 'expired';

export interface ApiKey {
  id: string;
  organizationId: string;
  name: string;
  key: string;
  keyHash: string;
  scopes: string[];
  status: ApiKeyStatus;
  expiresAt?: Date;
  lastUsedAt?: Date;
  usageCount: number;
  rateLimit: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateApiKeyRequest {
  organizationId: string;
  name: string;
  scopes: string[];
  expiresAt?: Date;
  rateLimit?: number;
}

// ============================================================
// Audit Types
// ============================================================

export type AuditAction = 
  | 'user.login'
  | 'user.logout'
  | 'user.create'
  | 'user.update'
  | 'user.delete'
  | 'user.invite'
  | 'document.upload'
  | 'document.download'
  | 'document.delete'
  | 'document.share'
  | 'document.convert'
  | 'ai.request'
  | 'ai.summarize'
  | 'ai.translate'
  | 'ai.chat'
  | 'role.create'
  | 'role.update'
  | 'role.delete'
  | 'role.assign'
  | 'permission.change'
  | 'organization.create'
  | 'organization.update'
  | 'organization.delete'
  | 'workspace.create'
  | 'workspace.update'
  | 'workspace.delete'
  | 'api_key.create'
  | 'api_key.rotate'
  | 'api_key.delete'
  | 'billing.update'
  | 'settings.update';

export interface AuditLog {
  id: string;
  organizationId: string;
  userId: string;
  action: AuditAction;
  resourceType: string;
  resourceId?: string;
  details: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
}

export interface AuditQuery {
  organizationId: string;
  userId?: string;
  action?: AuditAction;
  resourceType?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

// ============================================================
// Invitation Types
// ============================================================

export interface Invitation {
  id: string;
  organizationId: string;
  email: string;
  role: string;
  workspaceIds: string[];
  teamIds: string[];
  invitedBy: string;
  status: 'pending' | 'accepted' | 'expired' | 'cancelled';
  token: string;
  expiresAt: Date;
  acceptedAt?: Date;
  createdAt: Date;
}

// ============================================================
// Middleware Types
// ============================================================

export interface TenantContext {
  userId: string;
  organizationId: string;
  workspaceId?: string;
  role: string;
  permissions: string[];
}

export interface AuthenticatedRequest {
  user: {
    id: string;
    email: string;
  };
  tenant?: TenantContext;
}

// ============================================================
// Event Types
// ============================================================

export type TenantEventType = 
  | 'organization.created'
  | 'organization.updated'
  | 'organization.deleted'
  | 'organization.suspended'
  | 'workspace.created'
  | 'workspace.updated'
  | 'workspace.deleted'
  | 'user.invited'
  | 'user.joined'
  | 'user.removed'
  | 'user.role_changed'
  | 'document.shared'
  | 'document.accessed'
  | 'quota.exceeded'
  | 'api_key.created'
  | 'api_key.rotated'
  | 'api_key.deleted';

export interface TenantEvent {
  id: string;
  type: TenantEventType;
  organizationId: string;
  userId: string;
  data: Record<string, unknown>;
  timestamp: Date;
}

// ============================================================
// PDFWorld Multi-Tenant - Main Index
// ============================================================

export * from './types';

export { OrganizationService, organizationService } from './OrganizationService';
export { WorkspaceService, workspaceService } from './WorkspaceService';
export { UserManagementService, userManagementService } from './UserManagement';
export { TeamService, teamService } from './TeamService';

export { RBACService, rbacService } from './RBAC/RBACService';
export { PermissionsService, permissionsService } from './Permissions/PermissionsService';
export { QuotaService, quotaService } from './Quota/QuotaService';
export { SharingService, sharingService } from './Sharing/SharingService';
export { InvitationService, invitationService } from './Invitations/InvitationService';
export { AuditService, auditService } from './Audit/AuditService';
export { ApiKeyService, apiKeyService } from './ApiKeys/ApiKeyService';
export { EventService, eventService } from './Events/EventService';
export { TenantMiddleware, tenantMiddleware } from './Middleware/TenantMiddleware';
export { Validators } from './Validators/Validators';

import { organizationService } from './OrganizationService';
import { workspaceService } from './WorkspaceService';
import { userManagementService } from './UserManagement';
import { teamService } from './TeamService';
import { rbacService } from './RBAC/RBACService';
import { quotaService } from './Quota/QuotaService';
import { sharingService } from './Sharing/SharingService';
import { invitationService } from './Invitations/InvitationService';
import { auditService } from './Audit/AuditService';
import { apiKeyService } from './ApiKeys/ApiKeyService';
import { eventService } from './Events/EventService';

export interface MultiTenantPlatform {
  organizations: typeof organizationService;
  workspaces: typeof workspaceService;
  users: typeof userManagementService;
  teams: typeof teamService;
  rbac: typeof rbacService;
  quotas: typeof quotaService;
  sharing: typeof sharingService;
  invitations: typeof invitationService;
  audit: typeof auditService;
  apiKeys: typeof apiKeyService;
  events: typeof eventService;
}

export function createMultiTenantPlatform(): MultiTenantPlatform {
  return {
    organizations: organizationService,
    workspaces: workspaceService,
    users: userManagementService,
    teams: teamService,
    rbac: rbacService,
    quotas: quotaService,
    sharing: sharingService,
    invitations: invitationService,
    audit: auditService,
    apiKeys: apiKeyService,
    events: eventService,
  };
}

export const multiTenantPlatform = createMultiTenantPlatform();

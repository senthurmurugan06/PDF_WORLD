// ============================================================
// PDFWorld Multi-Tenant - Unit Tests
// ============================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { OrganizationService } from '../OrganizationService';
import { WorkspaceService } from '../WorkspaceService';
import { UserManagementService } from '../UserManagement';
import { TeamService } from '../TeamService';
import { RBACService } from '../RBAC/RBACService';
import { QuotaService } from '../Quota/QuotaService';
import { SharingService } from '../Sharing/SharingService';
import { InvitationService } from '../Invitations/InvitationService';
import { AuditService } from '../Audit/AuditService';
import { ApiKeyService } from '../ApiKeys/ApiKeyService';
import { EventService } from '../Events/EventService';
import { Validators } from '../Validators/Validators';

describe('Organization Service', () => {
  let service: OrganizationService;

  beforeEach(() => {
    service = new OrganizationService();
  });

  it('should create an organization', async () => {
    const org = await service.createOrganization(
      { name: 'Test Org', description: 'Test' },
      'user123'
    );

    expect(org).toBeDefined();
    expect(org.name).toBe('Test Org');
    expect(org.ownerId).toBe('user123');
    expect(org.status).toBe('active');
  });

  it('should get an organization', async () => {
    const org = await service.createOrganization(
      { name: 'Test Org' },
      'user123'
    );
    const retrieved = await service.getOrganization(org.id);

    expect(retrieved).toBeDefined();
    expect(retrieved?.id).toBe(org.id);
  });

  it('should update an organization', async () => {
    const org = await service.createOrganization(
      { name: 'Test Org' },
      'user123'
    );
    const updated = await service.updateOrganization(org.id, {
      name: 'Updated Org',
    });

    expect(updated?.name).toBe('Updated Org');
  });

  it('should delete an organization', async () => {
    const org = await service.createOrganization(
      { name: 'Test Org' },
      'user123'
    );
    const deleted = await service.deleteOrganization(org.id);

    expect(deleted).toBe(true);
  });
});

describe('Workspace Service', () => {
  let service: WorkspaceService;

  beforeEach(() => {
    service = new WorkspaceService();
  });

  it('should create a workspace', async () => {
    const workspace = await service.createWorkspace({
      organizationId: 'org123',
      name: 'Test Workspace',
      type: 'team',
    });

    expect(workspace).toBeDefined();
    expect(workspace.name).toBe('Test Workspace');
    expect(workspace.type).toBe('team');
  });

  it('should get a workspace', async () => {
    const workspace = await service.createWorkspace({
      organizationId: 'org123',
      name: 'Test Workspace',
      type: 'team',
    });
    const retrieved = await service.getWorkspace(workspace.id);

    expect(retrieved).toBeDefined();
    expect(retrieved?.id).toBe(workspace.id);
  });

  it('should get workspaces by organization', async () => {
    await service.createWorkspace({
      organizationId: 'org123',
      name: 'Workspace 1',
      type: 'team',
    });
    await service.createWorkspace({
      organizationId: 'org123',
      name: 'Workspace 2',
      type: 'department',
    });

    const workspaces = await service.getWorkspacesByOrganization('org123');
    expect(workspaces.length).toBe(2);
  });
});

describe('User Management Service', () => {
  let service: UserManagementService;

  beforeEach(() => {
    service = new UserManagementService();
  });

  it('should invite a user', async () => {
    const invitation = await service.inviteUser({
      organizationId: 'org123',
      email: 'test@example.com',
      role: 'editor',
    });

    expect(invitation).toBeDefined();
    expect(invitation.email).toBe('test@example.com');
    expect(invitation.status).toBe('pending');
  });

  it('should accept an invitation', async () => {
    const invitation = await service.inviteUser({
      organizationId: 'org123',
      email: 'test@example.com',
      role: 'editor',
    });

    const user = await service.acceptInvitation(invitation.token!, 'user123');
    expect(user).toBeDefined();
    expect(user?.email).toBe('test@example.com');
  });

  it('should get users by organization', async () => {
    const invitation = await service.inviteUser({
      organizationId: 'org123',
      email: 'test@example.com',
      role: 'editor',
    });
    await service.acceptInvitation(invitation.token!, 'user123');

    const users = await service.getUsersByOrganization('org123');
    expect(users.length).toBe(1);
  });
});

describe('Team Service', () => {
  let service: TeamService;

  beforeEach(() => {
    service = new TeamService();
  });

  it('should create a team', async () => {
    const team = await service.createTeam({
      organizationId: 'org123',
      name: 'Engineering',
      leaderId: 'user123',
    });

    expect(team).toBeDefined();
    expect(team.name).toBe('Engineering');
  });

  it('should add a member to a team', async () => {
    const team = await service.createTeam({
      organizationId: 'org123',
      name: 'Engineering',
      leaderId: 'user123',
    });

    const added = await service.addMember(team.id, 'user456');
    expect(added).toBe(true);

    const isMember = await service.isMember(team.id, 'user456');
    expect(isMember).toBe(true);
  });

  it('should remove a member from a team', async () => {
    const team = await service.createTeam({
      organizationId: 'org123',
      name: 'Engineering',
      leaderId: 'user123',
      memberIds: ['user456'],
    });

    const removed = await service.removeMember(team.id, 'user456');
    expect(removed).toBe(true);

    const isMember = await service.isMember(team.id, 'user456');
    expect(isMember).toBe(false);
  });
});

describe('RBAC Service', () => {
  let service: RBACService;

  beforeEach(() => {
    service = new RBACService();
  });

  it('should have built-in roles', async () => {
    const role = await service.getRole('role_org_owner');
    expect(role).toBeDefined();
    expect(role?.name).toBe('Organization Owner');
  });

  it('should create a custom role', async () => {
    const role = await service.createRole({
      organizationId: 'org123',
      name: 'Custom Role',
      permissions: ['doc.read', 'doc.download'],
    });

    expect(role).toBeDefined();
    expect(role.name).toBe('Custom Role');
  });

  it('should check permissions', async () => {
    const hasPermission = await service.checkPermission({
      userId: 'user123',
      organizationId: 'org123',
      permission: 'doc.read',
    });

    expect(typeof hasPermission).toBe('boolean');
  });
});

describe('Quota Service', () => {
  let service: QuotaService;

  beforeEach(() => {
    service = new QuotaService();
  });

  it('should initialize quota', async () => {
    const quota = await service.initializeQuota('org123', 'organization', 'free');
    expect(quota).toBeDefined();
    expect(quota.limits.length).toBeGreaterThan(0);
  });

  it('should check quota', async () => {
    await service.initializeQuota('org123', 'organization', 'free');
    const result = await service.checkQuota({
      tenantId: 'org123',
      tenantType: 'organization',
      type: 'conversions',
    });

    expect(result).toBeDefined();
    expect(result.allowed).toBe(true);
  });

  it('should record usage', async () => {
    await service.initializeQuota('org123', 'organization', 'free');
    await service.recordUsage('org123', 'conversions', 5);

    const usage = await service.getUsage('org123', 'conversions');
    expect(usage?.used).toBe(5);
  });
});

describe('Sharing Service', () => {
  let service: SharingService;

  beforeEach(() => {
    service = new SharingService();
  });

  it('should create a share', async () => {
    const share = await service.createShare({
      documentId: 'doc123',
      permission: 'workspace',
      accessLevel: 'view',
    });

    expect(share).toBeDefined();
    expect(share.documentId).toBe('doc123');
  });

  it('should create a public link', async () => {
    const link = await service.createPublicLink('doc123', {
      allowDownload: true,
    });

    expect(link).toBeDefined();
    expect(link.token).toBeDefined();
  });

  it('should get public link by token', async () => {
    const link = await service.createPublicLink('doc123', {});
    const retrieved = await service.getPublicLink(link.token);

    expect(retrieved).toBeDefined();
    expect(retrieved?.id).toBe(link.id);
  });
});

describe('Invitation Service', () => {
  let service: InvitationService;

  beforeEach(() => {
    service = new InvitationService();
  });

  it('should create an invitation', async () => {
    const invitation = await service.createInvitation({
      organizationId: 'org123',
      email: 'test@example.com',
      role: 'editor',
      invitedBy: 'user123',
    });

    expect(invitation).toBeDefined();
    expect(invitation.email).toBe('test@example.com');
  });

  it('should accept an invitation', async () => {
    const invitation = await service.createInvitation({
      organizationId: 'org123',
      email: 'test@example.com',
      role: 'editor',
      invitedBy: 'user123',
    });

    const accepted = await service.acceptInvitation(invitation.token);
    expect(accepted?.status).toBe('accepted');
  });

  it('should cancel an invitation', async () => {
    const invitation = await service.createInvitation({
      organizationId: 'org123',
      email: 'test@example.com',
      role: 'editor',
      invitedBy: 'user123',
    });

    const cancelled = await service.cancelInvitation(invitation.id);
    expect(cancelled).toBe(true);
  });
});

describe('Audit Service', () => {
  let service: AuditService;

  beforeEach(() => {
    service = new AuditService();
  });

  it('should log an audit event', async () => {
    const log = await service.log({
      organizationId: 'org123',
      userId: 'user123',
      action: 'user.login',
      resourceType: 'user',
    });

    expect(log).toBeDefined();
    expect(log.action).toBe('user.login');
  });

  it('should query audit logs', async () => {
    await service.log({
      organizationId: 'org123',
      userId: 'user123',
      action: 'user.login',
      resourceType: 'user',
    });

    const logs = await service.queryLogs({
      organizationId: 'org123',
    });

    expect(logs.length).toBeGreaterThan(0);
  });

  it('should get audit stats', async () => {
    await service.log({
      organizationId: 'org123',
      userId: 'user123',
      action: 'user.login',
      resourceType: 'user',
    });

    const stats = await service.getAuditStats('org123');
    expect(stats.totalLogs).toBeGreaterThan(0);
  });
});

describe('API Key Service', () => {
  let service: ApiKeyService;

  beforeEach(() => {
    service = new ApiKeyService();
  });

  it('should create an API key', async () => {
    const key = await service.createApiKey({
      organizationId: 'org123',
      name: 'Test Key',
      scopes: ['documents.read'],
    });

    expect(key).toBeDefined();
    expect(key.name).toBe('Test Key');
    expect(key.key).toMatch(/^pk_/);
  });

  it('should validate an API key', async () => {
    const key = await service.createApiKey({
      organizationId: 'org123',
      name: 'Test Key',
      scopes: ['documents.read'],
    });

    const result = await service.validateApiKey(key.key);
    expect(result.valid).toBe(true);
  });

  it('should rotate an API key', async () => {
    const key = await service.createApiKey({
      organizationId: 'org123',
      name: 'Test Key',
      scopes: ['documents.read'],
    });

    const rotated = await service.rotateApiKey(key.id);
    expect(rotated).toBeDefined();
    expect(rotated?.key).not.toBe(key.key);
  });
});

describe('Event Service', () => {
  let service: EventService;

  beforeEach(() => {
    service = new EventService();
  });

  it('should emit an event', async () => {
    const event = await service.emit(
      'organization.created',
      'org123',
      'user123',
      { name: 'Test Org' }
    );

    expect(event).toBeDefined();
    expect(event.type).toBe('organization.created');
  });

  it('should get events by organization', async () => {
    await service.emit('organization.created', 'org123', 'user123');
    await service.emit('workspace.created', 'org123', 'user123');

    const events = await service.getEventsByOrganization('org123');
    expect(events.length).toBe(2);
  });

  it('should register event handlers', async () => {
    let handlerCalled = false;
    service.on('organization.created', () => {
      handlerCalled = true;
    });

    await service.emit('organization.created', 'org123', 'user123');
    expect(handlerCalled).toBe(true);
  });
});

describe('Validators', () => {
  it('should validate organization name', () => {
    expect(Validators.validateOrganizationName('Test Org').valid).toBe(true);
    expect(Validators.validateOrganizationName('A').valid).toBe(false);
    expect(Validators.validateOrganizationName('').valid).toBe(false);
  });

  it('should validate email', () => {
    expect(Validators.validateEmail('test@example.com').valid).toBe(true);
    expect(Validators.validateEmail('invalid').valid).toBe(false);
    expect(Validators.validateEmail('').valid).toBe(false);
  });

  it('should validate workspace name', () => {
    expect(Validators.validateWorkspaceName('Test Workspace').valid).toBe(true);
    expect(Validators.validateWorkspaceName('A').valid).toBe(false);
  });

  it('should validate password', () => {
    expect(Validators.validatePassword('Password123').valid).toBe(true);
    expect(Validators.validatePassword('weak').valid).toBe(false);
    expect(Validators.validatePassword('lowercase1').valid).toBe(false);
  });

  it('should validate API key scopes', () => {
    expect(Validators.validateApiKeyScopes(['documents.read']).valid).toBe(true);
    expect(Validators.validateApiKeyScopes(['invalid.scope']).valid).toBe(false);
  });

  it('should validate organization slug', () => {
    expect(Validators.validateOrganizationSlug('my-org').valid).toBe(true);
    expect(Validators.validateOrganizationSlug('ab').valid).toBe(false);
    expect(Validators.validateOrganizationSlug('My Org').valid).toBe(false);
  });
});

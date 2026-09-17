// ============================================================
// PDFWorld Multi-Tenant - Integration Tests
// ============================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { createMultiTenantPlatform } from '../index';

describe('Multi-Tenant Platform Integration', () => {
  let platform: ReturnType<typeof createMultiTenantPlatform>;

  beforeEach(() => {
    platform = createMultiTenantPlatform();
  });

  describe('Organization Lifecycle', () => {
    it('should create and manage an organization', async () => {
      const org = await platform.organizations.createOrganization(
        { name: 'Acme Corp', description: 'A great company' },
        'owner123'
      );

      expect(org).toBeDefined();
      expect(org.name).toBe('Acme Corp');
      expect(org.ownerId).toBe('owner123');

      const retrieved = await platform.organizations.getOrganization(org.id);
      expect(retrieved?.id).toBe(org.id);

      const updated = await platform.organizations.updateOrganization(org.id, {
        name: 'Acme Inc',
      });
      expect(updated?.name).toBe('Acme Inc');
    });

    it('should suspend and reactivate an organization', async () => {
      const org = await platform.organizations.createOrganization(
        { name: 'Test Org' },
        'owner123'
      );

      await platform.organizations.suspendOrganization(org.id);
      const suspended = await platform.organizations.getOrganization(org.id);
      expect(suspended?.status).toBe('suspended');

      await platform.organizations.reactivateOrganization(org.id);
      const active = await platform.organizations.getOrganization(org.id);
      expect(active?.status).toBe('active');
    });
  });

  describe('Workspace Management', () => {
    it('should create workspaces within an organization', async () => {
      const org = await platform.organizations.createOrganization(
        { name: 'Test Org' },
        'owner123'
      );

      const teamWorkspace = await platform.workspaces.createWorkspace({
        organizationId: org.id,
        name: 'Engineering',
        type: 'team',
      });

      const projectWorkspace = await platform.workspaces.createWorkspace({
        organizationId: org.id,
        name: 'Project Alpha',
        type: 'project',
      });

      expect(teamWorkspace).toBeDefined();
      expect(projectWorkspace).toBeDefined();

      const workspaces = await platform.workspaces.getWorkspacesByOrganization(
        org.id
      );
      expect(workspaces.length).toBe(2);
    });
  });

  describe('User Invitation Flow', () => {
    it('should invite and onboard a user', async () => {
      const org = await platform.organizations.createOrganization(
        { name: 'Test Org' },
        'owner123'
      );

      const invitation = await platform.invitations.createInvitation({
        organizationId: org.id,
        email: 'newuser@example.com',
        role: 'editor',
        invitedBy: 'owner123',
      });

      expect(invitation.status).toBe('pending');

      const accepted = await platform.invitations.acceptInvitation(
        invitation.token
      );
      expect(accepted?.status).toBe('accepted');
    });
  });

  describe('Team Collaboration', () => {
    it('should create and manage teams', async () => {
      const org = await platform.organizations.createOrganization(
        { name: 'Test Org' },
        'owner123'
      );

      const team = await platform.teams.createTeam({
        organizationId: org.id,
        name: 'Engineering',
        leaderId: 'user123',
        memberIds: ['user456', 'user789'],
      });

      expect(team).toBeDefined();
      expect(team.memberIds.length).toBe(2);

      await platform.teams.addMember(team.id, 'user101');
      const isMember = await platform.teams.isMember(team.id, 'user101');
      expect(isMember).toBe(true);

      const stats = await platform.teams.getTeamStats(org.id);
      expect(stats.totalTeams).toBe(1);
      expect(stats.totalMembers).toBe(3);
    });
  });

  describe('Document Sharing', () => {
    it('should share documents with different permissions', async () => {
      const share = await platform.sharing.createShare({
        documentId: 'doc123',
        permission: 'workspace',
        accessLevel: 'edit',
        sharedWith: [
          { type: 'user', id: 'user456', accessLevel: 'edit' },
          { type: 'team', id: 'team789', accessLevel: 'view' },
        ],
      });

      expect(share).toBeDefined();
      expect(share.sharedWith.length).toBe(2);

      const publicLink = await platform.sharing.createPublicLink('doc123', {
        password: 'secret123',
        allowDownload: false,
      });

      expect(publicLink.token).toBeDefined();
    });
  });

  describe('Quota Management', () => {
    it('should track and enforce quotas', async () => {
      const org = await platform.organizations.createOrganization(
        { name: 'Test Org' },
        'owner123'
      );

      await platform.quotas.initializeQuota(org.id, 'organization', 'free');

      const quotaCheck = await platform.quotas.checkQuota({
        tenantId: org.id,
        tenantType: 'organization',
        type: 'conversions',
      });

      expect(quotaCheck.allowed).toBe(true);

      await platform.quotas.recordUsage(org.id, 'conversions', 10);

      const usage = await platform.quotas.getUsage(org.id, 'conversions');
      expect(usage?.used).toBe(10);
    });
  });

  describe('API Key Management', () => {
    it('should create and validate API keys', async () => {
      const apiKey = await platform.apiKeys.createApiKey({
        organizationId: 'org123',
        name: 'Production Key',
        scopes: ['documents.read', 'documents.write'],
      });

      expect(apiKey.key).toMatch(/^pk_/);

      const validation = await platform.apiKeys.validateApiKey(apiKey.key);
      expect(validation.valid).toBe(true);

      const rotated = await platform.apiKeys.rotateApiKey(apiKey.id);
      expect(rotated?.key).not.toBe(apiKey.key);
    });
  });

  describe('Audit Logging', () => {
    it('should log and query audit events', async () => {
      await platform.audit.log({
        organizationId: 'org123',
        userId: 'user123',
        action: 'user.login',
        resourceType: 'user',
      });

      await platform.audit.log({
        organizationId: 'org123',
        userId: 'user123',
        action: 'document.upload',
        resourceType: 'document',
        resourceId: 'doc456',
      });

      const logs = await platform.audit.getLogsByOrganization('org123');
      expect(logs.length).toBe(2);

      const stats = await platform.audit.getAuditStats('org123');
      expect(stats.totalLogs).toBe(2);
    });
  });

  describe('Event System', () => {
    it('should emit and handle events', async () => {
      let eventReceived = false;
      let eventData: any = null;

      platform.events.on('organization.created', (event) => {
        eventReceived = true;
        eventData = event.data;
      });

      await platform.events.emit(
        'organization.created',
        'org123',
        'user123',
        { name: 'New Org' }
      );

      expect(eventReceived).toBe(true);
      expect(eventData.name).toBe('New Org');
    });
  });

  describe('Cross-Service Integration', () => {
    it('should handle complete tenant onboarding', async () => {
      // 1. Create organization
      const org = await platform.organizations.createOrganization(
        { name: 'New Company', plan: 'pro' },
        'admin123'
      );

      // 2. Initialize quotas
      await platform.quotas.initializeQuota(org.id, 'organization', 'pro');

      // 3. Create workspace
      const workspace = await platform.workspaces.createWorkspace({
        organizationId: org.id,
        name: 'Main Workspace',
        type: 'team',
      });

      // 4. Create team
      const team = await platform.teams.createTeam({
        organizationId: org.id,
        name: 'Engineering',
        leaderId: 'admin123',
      });

      // 5. Invite user
      const invitation = await platform.invitations.createInvitation({
        organizationId: org.id,
        email: 'developer@company.com',
        role: 'editor',
        teamIds: [team.id],
        invitedBy: 'admin123',
      });

      // 6. Create API key
      const apiKey = await platform.apiKeys.createApiKey({
        organizationId: org.id,
        name: 'CI/CD Key',
        scopes: ['documents.write', 'conversions.write'],
      });

      // 7. Log activity
      await platform.audit.log({
        organizationId: org.id,
        userId: 'admin123',
        action: 'organization.create',
        resourceType: 'organization',
        resourceId: org.id,
      });

      // Verify everything was created
      expect(org).toBeDefined();
      expect(workspace).toBeDefined();
      expect(team).toBeDefined();
      expect(invitation).toBeDefined();
      expect(apiKey).toBeDefined();

      // Verify stats
      const orgStats = await platform.organizations.getOrganizationStats(
        org.id
      );
      expect(orgStats.userCount).toBe(0);

      const teamStats = await platform.teams.getTeamStats(org.id);
      expect(teamStats.totalTeams).toBe(1);

      const auditLogs = await platform.audit.getLogsByOrganization(org.id);
      expect(auditLogs.length).toBe(1);
    });
  });
});

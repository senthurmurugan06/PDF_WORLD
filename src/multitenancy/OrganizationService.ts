// ============================================================
// PDFWorld Multi-Tenant - Organization Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  Organization,
  OrganizationSettings,
  CreateOrganizationRequest,
  UpdateOrganizationRequest,
  TenantUser,
} from './types';

export class OrganizationService {
  private organizations: Map<string, Organization> = new Map();
  private organizationUsers: Map<string, TenantUser[]> = new Map();

  async createOrganization(
    request: CreateOrganizationRequest,
    ownerId: string
  ): Promise<Organization> {
    const id = uuidv4();
    const slug = this.generateSlug(request.name);
    
    const settings: OrganizationSettings = {
      allowPublicSharing: false,
      requireEmailVerification: true,
      enable2FA: false,
      allowedDomains: [],
      defaultUserRole: 'viewer',
      storageLimit: 5 * 1024 * 1024 * 1024, // 5GB
      conversionLimit: 1000,
      aiRequestLimit: 100,
      apiRequestLimit: 1000,
    };

    const organization: Organization = {
      id,
      name: request.name,
      slug,
      description: request.description,
      domain: request.domain,
      plan: request.plan || 'free',
      status: 'active',
      ownerId,
      settings,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.organizations.set(id, organization);
    this.organizationUsers.set(id, []);

    return organization;
  }

  async getOrganization(id: string): Promise<Organization | undefined> {
    return this.organizations.get(id);
  }

  async getOrganizationBySlug(slug: string): Promise<Organization | undefined> {
    return Array.from(this.organizations.values()).find(
      (org) => org.slug === slug
    );
  }

  async getOrganizationByDomain(domain: string): Promise<Organization | undefined> {
    return Array.from(this.organizations.values()).find(
      (org) => org.domain === domain
    );
  }

  async updateOrganization(
    id: string,
    request: UpdateOrganizationRequest
  ): Promise<Organization | undefined> {
    const organization = this.organizations.get(id);
    if (!organization) return undefined;

    const updated: Organization = {
      ...organization,
      ...request,
      settings: request.settings
        ? { ...organization.settings, ...request.settings }
        : organization.settings,
      updatedAt: new Date(),
    };

    this.organizations.set(id, updated);
    return updated;
  }

  async deleteOrganization(id: string): Promise<boolean> {
    this.organizations.delete(id);
    this.organizationUsers.delete(id);
    return true;
  }

  async suspendOrganization(id: string): Promise<boolean> {
    const organization = this.organizations.get(id);
    if (!organization) return false;

    organization.status = 'suspended';
    organization.updatedAt = new Date();
    this.organizations.set(id, organization);
    return true;
  }

  async reactivateOrganization(id: string): Promise<boolean> {
    const organization = this.organizations.get(id);
    if (!organization) return false;

    organization.status = 'active';
    organization.updatedAt = new Date();
    this.organizations.set(id, organization);
    return true;
  }

  async transferOwnership(
    id: string,
    currentOwnerId: string,
    newOwnerId: string
  ): Promise<boolean> {
    const organization = this.organizations.get(id);
    if (!organization || organization.ownerId !== currentOwnerId) return false;

    organization.ownerId = newOwnerId;
    organization.updatedAt = new Date();
    this.organizations.set(id, organization);
    return true;
  }

  async listOrganizations(
    limit?: number,
    offset?: number
  ): Promise<Organization[]> {
    const orgs = Array.from(this.organizations.values());
    if (offset !== undefined) {
      return orgs.slice(offset, offset + (limit || 10));
    }
    return orgs.slice(0, limit || 10);
  }

  async getOrganizationStats(id: string): Promise<{
    userCount: number;
    documentCount: number;
    storageUsed: number;
  }> {
    const users = this.organizationUsers.get(id) || [];
    return {
      userCount: users.length,
      documentCount: 0,
      storageUsed: 0,
    };
  }

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + '-' + uuidv4().slice(0, 8);
  }
}

export const organizationService = new OrganizationService();

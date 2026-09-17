// ============================================================
// PDFWorld Compliance - Policy Management Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { Policy, PolicyType } from '../types';

export class PolicyService {
  private policies: Map<string, Policy> = new Map();

  async createPolicy(params: {
    organizationId: string;
    type: PolicyType;
    name: string;
    description: string;
    content: string;
    effectiveDate: Date;
    reviewDate: Date;
    owner: string;
  }): Promise<Policy> {
    const id = uuidv4();

    const policy: Policy = {
      id,
      organizationId: params.organizationId,
      type: params.type,
      name: params.name,
      description: params.description,
      content: params.content,
      version: 1,
      effectiveDate: params.effectiveDate,
      reviewDate: params.reviewDate,
      owner: params.owner,
      enabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.policies.set(id, policy);
    return policy;
  }

  async getPolicy(id: string): Promise<Policy | undefined> {
    return this.policies.get(id);
  }

  async getPoliciesByOrganization(organizationId: string): Promise<Policy[]> {
    return Array.from(this.policies.values()).filter(
      (p) => p.organizationId === organizationId
    );
  }

  async getPoliciesByType(
    organizationId: string,
    type: PolicyType
  ): Promise<Policy[]> {
    return Array.from(this.policies.values()).filter(
      (p) => p.organizationId === organizationId && p.type === type
    );
  }

  async updatePolicy(
    id: string,
    updates: Partial<Policy>
  ): Promise<Policy | undefined> {
    const policy = this.policies.get(id);
    if (!policy) return undefined;

    const updated: Policy = {
      ...policy,
      ...updates,
      version: policy.version + 1,
      updatedAt: new Date(),
    };

    this.policies.set(id, updated);
    return updated;
  }

  async approvePolicy(
    id: string,
    approvedBy: string
  ): Promise<Policy | undefined> {
    const policy = this.policies.get(id);
    if (!policy) return undefined;

    policy.approvedBy = approvedBy;
    policy.approvedAt = new Date();
    policy.updatedAt = new Date();

    return policy;
  }

  async enablePolicy(id: string): Promise<boolean> {
    const policy = this.policies.get(id);
    if (!policy) return false;

    policy.enabled = true;
    policy.updatedAt = new Date();
    return true;
  }

  async disablePolicy(id: string): Promise<boolean> {
    const policy = this.policies.get(id);
    if (!policy) return false;

    policy.enabled = false;
    policy.updatedAt = new Date();
    return true;
  }

  async deletePolicy(id: string): Promise<boolean> {
    return this.policies.delete(id);
  }

  async getPoliciesNeedingReview(): Promise<Policy[]> {
    const now = new Date();
    return Array.from(this.policies.values()).filter(
      (p) => p.enabled && p.reviewDate <= now
    );
  }

  async getDefaultPolicies(organizationId: string): Promise<Policy[]> {
    const defaults = [
      {
        type: 'security' as PolicyType,
        name: 'Security Policy',
        description: 'Enterprise security policy covering access controls, encryption, and data protection',
        content: 'This policy establishes security requirements for all PDFWorld enterprise users.',
      },
      {
        type: 'retention' as PolicyType,
        name: 'Data Retention Policy',
        description: 'Policy governing data retention periods and deletion procedures',
        content: 'All data shall be retained in accordance with legal and regulatory requirements.',
      },
      {
        type: 'privacy' as PolicyType,
        name: 'Privacy Policy',
        description: 'Policy governing the collection, use, and protection of personal data',
        content: 'PDFWorld is committed to protecting the privacy of its users.',
      },
      {
        type: 'access' as PolicyType,
        name: 'Access Control Policy',
        description: 'Policy governing user access and permissions',
        content: 'Access to PDFWorld resources shall be granted on a need-to-know basis.',
      },
      {
        type: 'password' as PolicyType,
        name: 'Password Policy',
        description: 'Policy governing password requirements and management',
        content: 'All users must use strong passwords that meet minimum complexity requirements.',
      },
      {
        type: 'session' as PolicyType,
        name: 'Session Management Policy',
        description: 'Policy governing user session management',
        content: 'Sessions must be securely managed and terminated after periods of inactivity.',
      },
    ];

    return defaults.map((d) => ({
      id: uuidv4(),
      organizationId,
      type: d.type,
      name: d.name,
      description: d.description,
      content: d.content,
      version: 1,
      effectiveDate: new Date(),
      reviewDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      owner: 'system',
      enabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
  }

  async getStats(organizationId: string): Promise<{
    totalPolicies: number;
    enabledPolicies: number;
    byType: Record<PolicyType, number>;
    approvedPolicies: number;
    pendingReview: number;
    averageAge: number;
  }> {
    const policies = await this.getPoliciesByOrganization(organizationId);
    const now = new Date();

    const byType: Record<PolicyType, number> = {
      security: 0,
      retention: 0,
      privacy: 0,
      access: 0,
      password: 0,
      session: 0,
      acceptable_use: 0,
      incident_response: 0,
      business_continuity: 0,
    };

    let totalAge = 0;
    let pendingReview = 0;

    for (const policy of policies) {
      byType[policy.type]++;
      totalAge += now.getTime() - policy.createdAt.getTime();

      if (policy.reviewDate <= now) {
        pendingReview++;
      }
    }

    return {
      totalPolicies: policies.length,
      enabledPolicies: policies.filter((p) => p.enabled).length,
      byType,
      approvedPolicies: policies.filter((p) => p.approvedBy).length,
      pendingReview,
      averageAge: policies.length > 0 ? totalAge / policies.length : 0,
    };
  }
}

export const createPolicyService = (): PolicyService => {
  return new PolicyService();
};

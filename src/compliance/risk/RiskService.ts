// ============================================================
// PDFWorld Compliance - Risk Management Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { Risk, RiskLevel, RiskStatus } from '../types';

export class RiskService {
  private risks: Map<string, Risk> = new Map();

  async createRisk(params: {
    organizationId: string;
    title: string;
    description: string;
    category: string;
    level: RiskLevel;
    owner: string;
    mitigation?: string;
    reviewDate: Date;
  }): Promise<Risk> {
    const id = uuidv4();

    const risk: Risk = {
      id,
      organizationId: params.organizationId,
      title: params.title,
      description: params.description,
      category: params.category,
      level: params.level,
      status: 'identified',
      owner: params.owner,
      mitigation: params.mitigation,
      identifiedAt: new Date(),
      reviewDate: params.reviewDate,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.risks.set(id, risk);
    return risk;
  }

  async getRisk(id: string): Promise<Risk | undefined> {
    return this.risks.get(id);
  }

  async getRisksByOrganization(organizationId: string): Promise<Risk[]> {
    return Array.from(this.risks.values()).filter(
      (r) => r.organizationId === organizationId
    );
  }

  async getRisksByLevel(
    organizationId: string,
    level: RiskLevel
  ): Promise<Risk[]> {
    return Array.from(this.risks.values()).filter(
      (r) => r.organizationId === organizationId && r.level === level
    );
  }

  async getRisksByStatus(
    organizationId: string,
    status: RiskStatus
  ): Promise<Risk[]> {
    return Array.from(this.risks.values()).filter(
      (r) => r.organizationId === organizationId && r.status === status
    );
  }

  async updateRisk(
    id: string,
    updates: Partial<Risk>
  ): Promise<Risk | undefined> {
    const risk = this.risks.get(id);
    if (!risk) return undefined;

    const updated: Risk = {
      ...risk,
      ...updates,
      updatedAt: new Date(),
    };

    this.risks.set(id, updated);
    return updated;
  }

  async updateRiskStatus(
    id: string,
    status: RiskStatus,
    _performedBy: string
  ): Promise<Risk | undefined> {
    const risk = this.risks.get(id);
    if (!risk) return undefined;

    risk.status = status;
    risk.updatedAt = new Date();

    return risk;
  }

  async setMitigation(
    id: string,
    mitigation: string,
    _performedBy: string
  ): Promise<Risk | undefined> {
    const risk = this.risks.get(id);
    if (!risk) return undefined;

    risk.mitigation = mitigation;
    risk.status = 'mitigating';
    risk.updatedAt = new Date();

    return risk;
  }

  async reviewRisk(
    id: string,
    _performedBy: string
  ): Promise<Risk | undefined> {
    const risk = this.risks.get(id);
    if (!risk) return undefined;

    risk.lastReviewedAt = new Date();
    risk.reviewDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000); // 90 days
    risk.updatedAt = new Date();

    return risk;
  }

  async getRisksNeedingReview(): Promise<Risk[]> {
    const now = new Date();
    return Array.from(this.risks.values()).filter(
      (r) => r.status !== 'closed' && r.reviewDate <= now
    );
  }

  async deleteRisk(id: string): Promise<boolean> {
    return this.risks.delete(id);
  }

  async getStats(organizationId: string): Promise<{
    totalRisks: number;
    byLevel: Record<RiskLevel, number>;
    byStatus: Record<RiskStatus, number>;
    highPriorityRisks: number;
    overdueReviews: number;
    averageAge: number;
  }> {
    const risks = await this.getRisksByOrganization(organizationId);
    const now = new Date();

    const byLevel: Record<RiskLevel, number> = {
      low: 0,
      medium: 0,
      high: 0,
      critical: 0,
    };

    const byStatus: Record<RiskStatus, number> = {
      identified: 0,
      assessed: 0,
      mitigating: 0,
      mitigated: 0,
      accepted: 0,
      closed: 0,
    };

    let totalAge = 0;
    let overdueReviews = 0;

    for (const risk of risks) {
      byLevel[risk.level]++;
      byStatus[risk.status]++;

      totalAge += now.getTime() - risk.identifiedAt.getTime();

      if (risk.reviewDate < now && risk.status !== 'closed') {
        overdueReviews++;
      }
    }

    return {
      totalRisks: risks.length,
      byLevel,
      byStatus,
      highPriorityRisks: risks.filter((r) => ['high', 'critical'].includes(r.level) && r.status !== 'closed').length,
      overdueReviews,
      averageAge: risks.length > 0 ? totalAge / risks.length : 0,
    };
  }

  async getRiskRegister(organizationId: string): Promise<{
    id: string;
    title: string;
    level: RiskLevel;
    status: RiskStatus;
    owner: string;
    mitigation?: string;
    reviewDate: Date;
  }[]> {
    const risks = await this.getRisksByOrganization(organizationId);
    return risks
      .filter((r) => r.status !== 'closed')
      .map((r) => ({
        id: r.id,
        title: r.title,
        level: r.level,
        status: r.status,
        owner: r.owner,
        mitigation: r.mitigation,
        reviewDate: r.reviewDate,
      }))
      .sort((a, b) => {
        const levelOrder = { critical: 0, high: 1, medium: 2, low: 3 };
        return levelOrder[a.level] - levelOrder[b.level];
      });
  }
}

export const createRiskService = (): RiskService => {
  return new RiskService();
};

// ============================================================
// PDFWorld Compliance - Legal Hold Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { LegalHold, LegalHoldAction } from '../types';

export class LegalHoldService {
  private holds: Map<string, LegalHold> = new Map();
  private actions: Map<string, LegalHoldAction[]> = new Map();

  async placeHold(params: {
    organizationId: string;
    name: string;
    description?: string;
    caseNumber?: string;
    createdBy: string;
    resourceIds: string[];
    resourceType: string;
    expiresAt?: Date;
  }): Promise<LegalHold> {
    const id = uuidv4();

    const hold: LegalHold = {
      id,
      organizationId: params.organizationId,
      name: params.name,
      description: params.description,
      caseNumber: params.caseNumber,
      status: 'active',
      createdBy: params.createdBy,
      expiresAt: params.expiresAt,
      resourceIds: params.resourceIds,
      resourceType: params.resourceType,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.holds.set(id, hold);

    await this.recordAction({
      legalHoldId: id,
      action: 'placed',
      performedBy: params.createdBy,
      details: {
        resourceIds: params.resourceIds,
        resourceType: params.resourceType,
      },
    });

    return hold;
  }

  async getHold(id: string): Promise<LegalHold | undefined> {
    return this.holds.get(id);
  }

  async getHoldsByOrganization(organizationId: string): Promise<LegalHold[]> {
    return Array.from(this.holds.values()).filter(
      (h) => h.organizationId === organizationId
    );
  }

  async getActiveHolds(organizationId: string): Promise<LegalHold[]> {
    return Array.from(this.holds.values()).filter(
      (h) => h.organizationId === organizationId && h.status === 'active'
    );
  }

  async releaseHold(params: {
    id: string;
    releasedBy: string;
    reason?: string;
  }): Promise<LegalHold | undefined> {
    const hold = this.holds.get(params.id);
    if (!hold) return undefined;

    hold.status = 'released';
    hold.releasedBy = params.releasedBy;
    hold.releasedAt = new Date();
    hold.updatedAt = new Date();

    await this.recordAction({
      legalHoldId: params.id,
      action: 'released',
      performedBy: params.releasedBy,
      details: { reason: params.reason },
    });

    return hold;
  }

  async extendHold(params: {
    id: string;
    extendedBy: string;
    expiresAt: Date;
    reason?: string;
  }): Promise<LegalHold | undefined> {
    const hold = this.holds.get(params.id);
    if (!hold) return undefined;

    hold.expiresAt = params.expiresAt;
    hold.updatedAt = new Date();

    await this.recordAction({
      legalHoldId: params.id,
      action: 'extended',
      performedBy: params.extendedBy,
      details: { expiresAt: params.expiresAt, reason: params.reason },
    });

    return hold;
  }

  async modifyHold(params: {
    id: string;
    modifiedBy: string;
    resourceIds?: string[];
    description?: string;
  }): Promise<LegalHold | undefined> {
    const hold = this.holds.get(params.id);
    if (!hold) return undefined;

    if (params.resourceIds) {
      hold.resourceIds = params.resourceIds;
    }
    if (params.description) {
      hold.description = params.description;
    }
    hold.updatedAt = new Date();

    await this.recordAction({
      legalHoldId: params.id,
      action: 'modified',
      performedBy: params.modifiedBy,
      details: {
        resourceIds: params.resourceIds,
        description: params.description,
      },
    });

    return hold;
  }

  async isResourceOnHold(resourceId: string, organizationId: string): Promise<boolean> {
    const holds = await this.getActiveHolds(organizationId);
    return holds.some((h) => h.resourceIds.includes(resourceId));
  }

  async getHoldsForResource(resourceId: string): Promise<LegalHold[]> {
    return Array.from(this.holds.values()).filter(
      (h) => h.resourceIds.includes(resourceId)
    );
  }

  async getActions(holdId: string): Promise<LegalHoldAction[]> {
    return this.actions.get(holdId) || [];
  }

  async getStats(organizationId: string): Promise<{
    totalHolds: number;
    activeHolds: number;
    releasedHolds: number;
    expiredHolds: number;
    totalResourcesOnHold: number;
    holdsByResourceType: Record<string, number>;
  }> {
    const holds = await this.getHoldsByOrganization(organizationId);
    const now = new Date();

    const active = holds.filter((h) => h.status === 'active');
    const released = holds.filter((h) => h.status === 'released');
    const expired = holds.filter(
      (h) => h.status === 'active' && h.expiresAt && h.expiresAt < now
    );

    const holdsByResourceType: Record<string, number> = {};
    for (const hold of holds) {
      holdsByResourceType[hold.resourceType] = (holdsByResourceType[hold.resourceType] || 0) + 1;
    }

    return {
      totalHolds: holds.length,
      activeHolds: active.length,
      releasedHolds: released.length,
      expiredHolds: expired.length,
      totalResourcesOnHold: holds.reduce((sum, h) => sum + h.resourceIds.length, 0),
      holdsByResourceType,
    };
  }

  async getTimeline(organizationId: string): Promise<{
    date: Date;
    holdsPlaced: number;
    holdsReleased: number;
  }[]> {
    const holds = await this.getHoldsByOrganization(organizationId);
    const actions = holds.flatMap((h) => this.actions.get(h.id) || []);

    const timelineMap = new Map<string, { holdsPlaced: number; holdsReleased: number }>();

    for (const action of actions) {
      const dateKey = action.timestamp.toISOString().slice(0, 10);
      const existing = timelineMap.get(dateKey) || { holdsPlaced: 0, holdsReleased: 0 };

      if (action.action === 'placed') {
        existing.holdsPlaced++;
      } else if (action.action === 'released') {
        existing.holdsReleased++;
      }

      timelineMap.set(dateKey, existing);
    }

    return Array.from(timelineMap.entries())
      .map(([date, data]) => ({
        date: new Date(date),
        ...data,
      }))
      .sort((a, b) => b.date.getTime() - a.date.getTime());
  }

  private async recordAction(params: {
    legalHoldId: string;
    action: LegalHoldAction['action'];
    performedBy: string;
    details?: Record<string, unknown>;
  }): Promise<void> {
    const id = uuidv4();
    const action: LegalHoldAction = {
      id,
      legalHoldId: params.legalHoldId,
      action: params.action,
      performedBy: params.performedBy,
      details: params.details,
      timestamp: new Date(),
    };

    const existingActions = this.actions.get(params.legalHoldId) || [];
    existingActions.push(action);
    this.actions.set(params.legalHoldId, existingActions);
  }
}

export const createLegalHoldService = (): LegalHoldService => {
  return new LegalHoldService();
};

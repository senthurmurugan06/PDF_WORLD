// ============================================================
// PDFWorld Multi-Tenant - Invitation Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { Invitation } from '../types';

export class InvitationService {
  private invitations: Map<string, Invitation> = new Map();

  async createInvitation(params: {
    organizationId: string;
    email: string;
    role: string;
    workspaceIds?: string[];
    teamIds?: string[];
    invitedBy: string;
  }): Promise<Invitation> {
    const id = uuidv4();
    const token = uuidv4().replace(/-/g, '');

    const invitation: Invitation = {
      id,
      organizationId: params.organizationId,
      email: params.email,
      role: params.role,
      workspaceIds: params.workspaceIds || [],
      teamIds: params.teamIds || [],
      invitedBy: params.invitedBy,
      status: 'pending',
      token,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    };

    this.invitations.set(id, invitation);
    return invitation;
  }

  async getInvitation(id: string): Promise<Invitation | undefined> {
    return this.invitations.get(id);
  }

  async getInvitationByToken(token: string): Promise<Invitation | undefined> {
    return Array.from(this.invitations.values()).find(
      (inv) => inv.token === token
    );
  }

  async getInvitationsByOrganization(organizationId: string): Promise<Invitation[]> {
    return Array.from(this.invitations.values()).filter(
      (inv) => inv.organizationId === organizationId
    );
  }

  async getPendingInvitations(organizationId: string): Promise<Invitation[]> {
    return Array.from(this.invitations.values()).filter(
      (inv) =>
        inv.organizationId === organizationId && inv.status === 'pending'
    );
  }

  async acceptInvitation(token: string): Promise<Invitation | null> {
    const invitation = await this.getInvitationByToken(token);
    if (!invitation || invitation.status !== 'pending') return null;

    if (invitation.expiresAt < new Date()) {
      invitation.status = 'expired';
      return null;
    }

    invitation.status = 'accepted';
    invitation.acceptedAt = new Date();
    return invitation;
  }

  async cancelInvitation(id: string): Promise<boolean> {
    const invitation = this.invitations.get(id);
    if (!invitation) return false;

    invitation.status = 'cancelled';
    return true;
  }

  async resendInvitation(id: string): Promise<Invitation | null> {
    const invitation = this.invitations.get(id);
    if (!invitation || invitation.status !== 'expired') return null;

    invitation.status = 'pending';
    invitation.token = uuidv4().replace(/-/g, '');
    invitation.expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return invitation;
  }

  async deleteInvitation(id: string): Promise<boolean> {
    return this.invitations.delete(id);
  }

  async getExpiredInvitations(organizationId: string): Promise<Invitation[]> {
    const now = new Date();
    return Array.from(this.invitations.values()).filter(
      (inv) =>
        inv.organizationId === organizationId &&
        inv.status === 'pending' &&
        inv.expiresAt < now
    );
  }

  async cleanupExpiredInvitations(): Promise<number> {
    const now = new Date();
    let count = 0;

    for (const [_id, invitation] of this.invitations.entries()) {
      if (invitation.status === 'pending' && invitation.expiresAt < now) {
        invitation.status = 'expired';
        count++;
      }
    }

    return count;
  }

  async getInvitationStats(organizationId: string): Promise<{
    total: number;
    pending: number;
    accepted: number;
    expired: number;
    cancelled: number;
  }> {
    const invitations = await this.getInvitationsByOrganization(organizationId);
    return {
      total: invitations.length,
      pending: invitations.filter((i) => i.status === 'pending').length,
      accepted: invitations.filter((i) => i.status === 'accepted').length,
      expired: invitations.filter((i) => i.status === 'expired').length,
      cancelled: invitations.filter((i) => i.status === 'cancelled').length,
    };
  }
}

export const invitationService = new InvitationService();

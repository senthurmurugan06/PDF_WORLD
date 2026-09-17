// ============================================================
// PDFWorld Multi-Tenant - User Management Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  TenantUser,
  UserInvitation,
  InviteUserRequest,
} from './types';

export class UserManagementService {
  private users: Map<string, TenantUser> = new Map();
  private invitations: Map<string, UserInvitation> = new Map();

  async inviteUser(request: InviteUserRequest): Promise<UserInvitation> {
    const id = uuidv4();
    const _token = uuidv4().replace(/-/g, '');
    
    const invitation: UserInvitation = {
      id,
      organizationId: request.organizationId,
      email: request.email,
      role: request.role,
      invitedBy: request.organizationId,
      status: 'pending',
      token: _token,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      createdAt: new Date(),
    };

    this.invitations.set(id, invitation);
    return invitation;
  }

  async acceptInvitation(token: string, userId: string): Promise<TenantUser | null> {
    const invitation = Array.from(this.invitations.values()).find(
      (inv) => inv.token === token && inv.status === 'pending'
    );

    if (!invitation || invitation.expiresAt < new Date()) {
      return null;
    }

    invitation.status = 'accepted';
    invitation.acceptedAt = new Date();

    const user: TenantUser = {
      id: userId,
      organizationId: invitation.organizationId,
      email: invitation.email,
      name: invitation.email.split('@')[0],
      status: 'active',
      role: invitation.role,
      teams: [],
      departments: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.users.set(userId, user);
    return user;
  }

  async getUser(id: string): Promise<TenantUser | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string, organizationId: string): Promise<TenantUser | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email === email && user.organizationId === organizationId
    );
  }

  async getUsersByOrganization(organizationId: string): Promise<TenantUser[]> {
    return Array.from(this.users.values()).filter(
      (user) => user.organizationId === organizationId
    );
  }

  async updateUser(
    id: string,
    updates: Partial<TenantUser>
  ): Promise<TenantUser | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;

    const updated: TenantUser = {
      ...user,
      ...updates,
      updatedAt: new Date(),
    };

    this.users.set(id, updated);
    return updated;
  }

  async deactivateUser(id: string): Promise<boolean> {
    const user = this.users.get(id);
    if (!user) return false;

    user.status = 'inactive';
    user.updatedAt = new Date();
    return true;
  }

  async reactivateUser(id: string): Promise<boolean> {
    const user = this.users.get(id);
    if (!user) return false;

    user.status = 'active';
    user.updatedAt = new Date();
    return true;
  }

  async suspendUser(id: string): Promise<boolean> {
    const user = this.users.get(id);
    if (!user) return false;

    user.status = 'suspended';
    user.updatedAt = new Date();
    return true;
  }

  async removeUser(id: string, organizationId: string): Promise<boolean> {
    const user = this.users.get(id);
    if (!user || user.organizationId !== organizationId) return false;

    this.users.delete(id);
    return true;
  }

  async updateUserRole(id: string, role: string): Promise<boolean> {
    const user = this.users.get(id);
    if (!user) return false;

    user.role = role;
    user.updatedAt = new Date();
    return true;
  }

  async addToTeam(userId: string, teamId: string): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user) return false;

    if (!user.teams.includes(teamId)) {
      user.teams.push(teamId);
      user.updatedAt = new Date();
    }
    return true;
  }

  async removeFromTeam(userId: string, teamId: string): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user) return false;

    user.teams = user.teams.filter((t) => t !== teamId);
    user.updatedAt = new Date();
    return true;
  }

  async getPendingInvitations(organizationId: string): Promise<UserInvitation[]> {
    return Array.from(this.invitations.values()).filter(
      (inv) => inv.organizationId === organizationId && inv.status === 'pending'
    );
  }

  async cancelInvitation(id: string): Promise<boolean> {
    const invitation = this.invitations.get(id);
    if (!invitation) return false;

    invitation.status = 'expired';
    return true;
  }

  async getUserStats(organizationId: string): Promise<{
    total: number;
    active: number;
    inactive: number;
    pending: number;
  }> {
    const users = await this.getUsersByOrganization(organizationId);
    return {
      total: users.length,
      active: users.filter((u) => u.status === 'active').length,
      inactive: users.filter((u) => u.status === 'inactive').length,
      pending: users.filter((u) => u.status === 'pending').length,
    };
  }
}

export const userManagementService = new UserManagementService();

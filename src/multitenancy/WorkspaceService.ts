// ============================================================
// PDFWorld Multi-Tenant - Workspace Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  Workspace,
  WorkspaceSettings,
  CreateWorkspaceRequest,
  WorkspaceType,
} from './types';

export class WorkspaceService {
  private workspaces: Map<string, Workspace> = new Map();

  async createWorkspace(request: CreateWorkspaceRequest): Promise<Workspace> {
    const id = uuidv4();
    
    const settings: WorkspaceSettings = {
      visibility: request.type === 'personal' ? 'private' : 'organization',
      allowGuestAccess: false,
      defaultPermission: 'view',
      retentionDays: 90,
    };

    const workspace: Workspace = {
      id,
      organizationId: request.organizationId,
      name: request.name,
      description: request.description,
      type: request.type,
      status: 'active',
      isDefault: request.type === 'personal',
      settings,
      storageUsed: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.workspaces.set(id, workspace);
    return workspace;
  }

  async getWorkspace(id: string): Promise<Workspace | undefined> {
    return this.workspaces.get(id);
  }

  async getWorkspacesByOrganization(organizationId: string): Promise<Workspace[]> {
    return Array.from(this.workspaces.values()).filter(
      (ws) => ws.organizationId === organizationId
    );
  }

  async getPersonalWorkspace(organizationId: string, _userId: string): Promise<Workspace | undefined> {
    return Array.from(this.workspaces.values()).find(
      (ws) => ws.organizationId === organizationId && ws.type === 'personal' && ws.isDefault
    );
  }

  async updateWorkspace(
    id: string,
    updates: Partial<Workspace>
  ): Promise<Workspace | undefined> {
    const workspace = this.workspaces.get(id);
    if (!workspace) return undefined;

    const updated: Workspace = {
      ...workspace,
      ...updates,
      updatedAt: new Date(),
    };

    this.workspaces.set(id, updated);
    return updated;
  }

  async deleteWorkspace(id: string): Promise<boolean> {
    const workspace = this.workspaces.get(id);
    if (!workspace || workspace.isDefault) return false;

    workspace.status = 'deleted';
    workspace.updatedAt = new Date();
    return true;
  }

  async archiveWorkspace(id: string): Promise<boolean> {
    const workspace = this.workspaces.get(id);
    if (!workspace) return false;

    workspace.status = 'archived';
    workspace.updatedAt = new Date();
    return true;
  }

  async getWorkspaceStorageUsage(id: string): Promise<number> {
    const workspace = this.workspaces.get(id);
    return workspace?.storageUsed || 0;
  }

  async updateStorageUsage(id: string, additionalBytes: number): Promise<boolean> {
    const workspace = this.workspaces.get(id);
    if (!workspace) return false;

    workspace.storageUsed += additionalBytes;
    workspace.updatedAt = new Date();
    return true;
  }

  async listWorkspaces(
    organizationId: string,
    type?: WorkspaceType,
    limit?: number,
    offset?: number
  ): Promise<Workspace[]> {
    let workspaces = Array.from(this.workspaces.values()).filter(
      (ws) => ws.organizationId === organizationId
    );

    if (type) {
      workspaces = workspaces.filter((ws) => ws.type === type);
    }

    if (offset !== undefined) {
      return workspaces.slice(offset, offset + (limit || 10));
    }

    return workspaces.slice(0, limit || 10);
  }

  async getWorkspaceStats(id: string): Promise<{
    memberCount: number;
    documentCount: number;
    storageUsed: number;
  }> {
    const workspace = this.workspaces.get(id);
    return {
      memberCount: 0,
      documentCount: 0,
      storageUsed: workspace?.storageUsed || 0,
    };
  }
}

export const workspaceService = new WorkspaceService();

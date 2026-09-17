// ============================================================
// PDFWorld Multi-Tenant - Document Sharing Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  DocumentShare,
  PublicShareLink,
  CreateShareRequest,
  ShareTarget,
  ShareAccessLevel,
} from '../types';

export class SharingService {
  private shares: Map<string, DocumentShare> = new Map();
  private publicLinks: Map<string, PublicShareLink> = new Map();

  async createShare(request: CreateShareRequest): Promise<DocumentShare> {
    const id = uuidv4();
    
    const share: DocumentShare = {
      id,
      documentId: request.documentId,
      organizationId: '',
      ownerId: '',
      permission: request.permission,
      accessLevel: request.accessLevel,
      sharedWith: request.sharedWith || [],
      password: request.password,
      expiresAt: request.expiresAt,
      allowDownload: request.allowDownload ?? true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.shares.set(id, share);
    return share;
  }

  async getShare(id: string): Promise<DocumentShare | undefined> {
    return this.shares.get(id);
  }

  async getSharesByDocument(documentId: string): Promise<DocumentShare[]> {
    return Array.from(this.shares.values()).filter(
      (share) => share.documentId === documentId
    );
  }

  async getSharesByOrganization(organizationId: string): Promise<DocumentShare[]> {
    return Array.from(this.shares.values()).filter(
      (share) => share.organizationId === organizationId
    );
  }

  async updateShare(
    id: string,
    updates: Partial<DocumentShare>
  ): Promise<DocumentShare | undefined> {
    const share = this.shares.get(id);
    if (!share) return undefined;

    const updated: DocumentShare = {
      ...share,
      ...updates,
      updatedAt: new Date(),
    };

    this.shares.set(id, updated);
    return updated;
  }

  async deleteShare(id: string): Promise<boolean> {
    return this.shares.delete(id);
  }

  async addShareTarget(
    shareId: string,
    target: ShareTarget
  ): Promise<boolean> {
    const share = this.shares.get(shareId);
    if (!share) return false;

    const existingTarget = share.sharedWith.find(
      (t) => t.type === target.type && t.id === target.id
    );

    if (!existingTarget) {
      share.sharedWith.push(target);
      share.updatedAt = new Date();
    }

    return true;
  }

  async removeShareTarget(
    shareId: string,
    targetType: string,
    targetId: string
  ): Promise<boolean> {
    const share = this.shares.get(shareId);
    if (!share) return false;

    share.sharedWith = share.sharedWith.filter(
      (t) => !(t.type === targetType && t.id === targetId)
    );
    share.updatedAt = new Date();
    return true;
  }

  async createPublicLink(
    documentId: string,
    options: {
      password?: string;
      expiresAt?: Date;
      allowDownload?: boolean;
    }
  ): Promise<PublicShareLink> {
    const id = uuidv4();
    const token = uuidv4().replace(/-/g, '');

    const link: PublicShareLink = {
      id,
      documentId,
      token,
      password: options.password,
      expiresAt: options.expiresAt,
      allowDownload: options.allowDownload ?? true,
      accessCount: 0,
      createdAt: new Date(),
    };

    this.publicLinks.set(id, link);
    return link;
  }

  async getPublicLink(token: string): Promise<PublicShareLink | undefined> {
    const link = Array.from(this.publicLinks.values()).find(
      (l) => l.token === token
    );

    if (!link) return undefined;

    if (link.expiresAt && link.expiresAt < new Date()) {
      return undefined;
    }

    link.accessCount += 1;
    return link;
  }

  async verifyPublicLinkPassword(
    token: string,
    password: string
  ): Promise<boolean> {
    const link = await this.getPublicLink(token);
    if (!link) return false;

    if (!link.password) return true;

    return link.password === password;
  }

  async deletePublicLink(id: string): Promise<boolean> {
    return this.publicLinks.delete(id);
  }

  async canAccessDocument(
    documentId: string,
    userId: string,
    organizationId: string
  ): Promise<{
    allowed: boolean;
    accessLevel?: ShareAccessLevel;
    reason?: string;
  }> {
    const shares = await this.getSharesByDocument(documentId);
    
    for (const share of shares) {
      if (share.organizationId !== organizationId) continue;

      const target = share.sharedWith.find(
        (t) => t.type === 'user' && t.id === userId
      );

      if (target) {
        return {
          allowed: true,
          accessLevel: target.accessLevel,
        };
      }

      const orgTarget = share.sharedWith.find(
        (t) => t.type === 'organization' && t.id === organizationId
      );

      if (orgTarget) {
        return {
          allowed: true,
          accessLevel: orgTarget.accessLevel,
        };
      }
    }

    return {
      allowed: false,
      reason: 'No share found for this document',
    };
  }

  async getDocumentPermissions(
    documentId: string,
    organizationId: string
  ): Promise<{
    isPublic: boolean;
    sharedWith: ShareTarget[];
    accessLevel: ShareAccessLevel;
  }> {
    const shares = await this.getSharesByDocument(documentId);
    const orgShares = shares.filter((s) => s.organizationId === organizationId);

    let isPublic = false;
    let accessLevel: ShareAccessLevel = 'view';
    const sharedWith: ShareTarget[] = [];

    for (const share of orgShares) {
      if (share.permission === 'public') {
        isPublic = true;
      }

      sharedWith.push(...share.sharedWith);

      if (share.accessLevel === 'admin') {
        accessLevel = 'admin';
      } else if (share.accessLevel === 'edit' && accessLevel !== 'admin') {
        accessLevel = 'edit';
      } else if (share.accessLevel === 'comment' && accessLevel === 'view') {
        accessLevel = 'comment';
      }
    }

    return {
      isPublic,
      sharedWith,
      accessLevel,
    };
  }

  async getShareStats(organizationId: string): Promise<{
    totalShares: number;
    publicShares: number;
    privateShares: number;
    expiringShares: number;
  }> {
    const shares = await this.getSharesByOrganization(organizationId);
    const now = new Date();

    return {
      totalShares: shares.length,
      publicShares: shares.filter((s) => s.permission === 'public').length,
      privateShares: shares.filter((s) => s.permission === 'private').length,
      expiringShares: shares.filter(
        (s) => s.expiresAt && s.expiresAt < new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
      ).length,
    };
  }
}

export const sharingService = new SharingService();

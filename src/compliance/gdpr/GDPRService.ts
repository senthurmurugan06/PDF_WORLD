// ============================================================
// PDFWorld Compliance - GDPR Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  GDPRRequest,
  GDPRRequestType,
  GDPRRequestStatus,
  GDPRDataExport,
  GDPRDataDeletion,
  ConsentRecord,
  DataProcessingRecord,
} from '../types';

export class GDPRService {
  private requests: Map<string, GDPRRequest> = new Map();
  private exports: Map<string, GDPRDataExport> = new Map();
  private deletions: Map<string, GDPRDataDeletion> = new Map();
  private consents: Map<string, ConsentRecord> = new Map();
  private processingRecords: Map<string, DataProcessingRecord> = new Map();

  async createRequest(params: {
    organizationId: string;
    userId: string;
    type: GDPRRequestType;
    description?: string;
  }): Promise<GDPRRequest> {
    const id = uuidv4();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    const request: GDPRRequest = {
      id,
      organizationId: params.organizationId,
      userId: params.userId,
      type: params.type,
      status: 'pending',
      description: params.description,
      expiresAt,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.requests.set(id, request);
    return request;
  }

  async getRequest(id: string): Promise<GDPRRequest | undefined> {
    return this.requests.get(id);
  }

  async getRequestsByOrganization(organizationId: string): Promise<GDPRRequest[]> {
    return Array.from(this.requests.values()).filter(
      (r) => r.organizationId === organizationId
    );
  }

  async getRequestsByUser(userId: string): Promise<GDPRRequest[]> {
    return Array.from(this.requests.values()).filter(
      (r) => r.userId === userId
    );
  }

  async processRequest(
    id: string,
    params: {
      status: GDPRRequestStatus;
      response?: string;
      processedBy: string;
      data?: Record<string, unknown>;
    }
  ): Promise<GDPRRequest | undefined> {
    const request = this.requests.get(id);
    if (!request) return undefined;

    request.status = params.status;
    request.response = params.response;
    request.processedBy = params.processedBy;
    request.processedAt = new Date();
    request.data = params.data;
    request.updatedAt = new Date();

    return request;
  }

  async requestDataAccess(userId: string, organizationId: string): Promise<GDPRRequest> {
    return this.createRequest({
      organizationId,
      userId,
      type: 'access',
      description: 'User requested access to their personal data',
    });
  }

  async requestDataDeletion(userId: string, organizationId: string): Promise<GDPRRequest> {
    return this.createRequest({
      organizationId,
      userId,
      type: 'erasure',
      description: 'User requested deletion of their personal data',
    });
  }

  async requestDataPortability(userId: string, organizationId: string): Promise<GDPRRequest> {
    return this.createRequest({
      organizationId,
      userId,
      type: 'portability',
      description: 'User requested export of their personal data',
    });
  }

  async restrictProcessing(userId: string, organizationId: string): Promise<GDPRRequest> {
    return this.createRequest({
      organizationId,
      userId,
      type: 'restriction',
      description: 'User requested restriction of data processing',
    });
  }

  async objectToProcessing(userId: string, organizationId: string): Promise<GDPRRequest> {
    return this.createRequest({
      organizationId,
      userId,
      type: 'objection',
      description: 'User objected to data processing',
    });
  }

  async createDataExport(params: {
    requestId: string;
    userId: string;
    format: 'json' | 'csv' | 'zip' | 'pdf';
    data: Record<string, unknown>;
  }): Promise<GDPRDataExport> {
    const id = uuidv4();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const exportData: GDPRDataExport = {
      id,
      requestId: params.requestId,
      userId: params.userId,
      format: params.format,
      data: params.data,
      expiresAt,
      createdAt: new Date(),
    };

    this.exports.set(id, exportData);
    return exportData;
  }

  async getDataExport(id: string): Promise<GDPRDataExport | undefined> {
    return this.exports.get(id);
  }

  async createDataDeletion(params: {
    requestId: string;
    userId: string;
    deletionType: 'soft' | 'permanent' | 'scheduled';
    scheduledAt?: Date;
    verificationRequired?: boolean;
  }): Promise<GDPRDataDeletion> {
    const id = uuidv4();

    const deletion: GDPRDataDeletion = {
      id,
      requestId: params.requestId,
      userId: params.userId,
      deletionType: params.deletionType,
      scheduledAt: params.scheduledAt,
      verificationRequired: params.verificationRequired ?? true,
      verified: false,
      createdAt: new Date(),
    };

    this.deletions.set(id, deletion);
    return deletion;
  }

  async getDataDeletion(id: string): Promise<GDPRDataDeletion | undefined> {
    return this.deletions.get(id);
  }

  async completeDeletion(id: string): Promise<boolean> {
    const deletion = this.deletions.get(id);
    if (!deletion) return false;

    deletion.completedAt = new Date();
    deletion.verified = true;
    return true;
  }

  async recordConsent(params: {
    userId: string;
    organizationId: string;
    consentType: string;
    granted: boolean;
    purpose: string;
    expiresAt?: Date;
  }): Promise<ConsentRecord> {
    const id = uuidv4();

    const consent: ConsentRecord = {
      id,
      userId: params.userId,
      organizationId: params.organizationId,
      consentType: params.consentType,
      granted: params.granted,
      purpose: params.purpose,
      timestamp: new Date(),
      expiresAt: params.expiresAt,
    };

    this.consents.set(id, consent);
    return consent;
  }

  async revokeConsent(id: string): Promise<boolean> {
    const consent = this.consents.get(id);
    if (!consent) return false;

    consent.granted = false;
    consent.revokedAt = new Date();
    return true;
  }

  async getConsents(userId: string): Promise<ConsentRecord[]> {
    return Array.from(this.consents.values()).filter(
      (c) => c.userId === userId && c.granted
    );
  }

  async createProcessingRecord(params: {
    organizationId: string;
    processingActivity: string;
    purpose: string;
    dataCategories: string[];
    dataSubjects: string[];
    recipients: string[];
    retentionPeriod: number;
    securityMeasures: string[];
  }): Promise<DataProcessingRecord> {
    const id = uuidv4();

    const record: DataProcessingRecord = {
      id,
      organizationId: params.organizationId,
      processingActivity: params.processingActivity,
      purpose: params.purpose,
      dataCategories: params.dataCategories,
      dataSubjects: params.dataSubjects,
      recipients: params.recipients,
      retentionPeriod: params.retentionPeriod,
      securityMeasures: params.securityMeasures,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.processingRecords.set(id, record);
    return record;
  }

  async getProcessingRecords(organizationId: string): Promise<DataProcessingRecord[]> {
    return Array.from(this.processingRecords.values()).filter(
      (r) => r.organizationId === organizationId
    );
  }

  async getStats(organizationId: string): Promise<{
    totalRequests: number;
    pendingRequests: number;
    completedRequests: number;
    byType: Record<GDPRRequestType, number>;
    averageProcessingTime: number;
  }> {
    const requests = await this.getRequestsByOrganization(organizationId);
    const byType: Record<GDPRRequestType, number> = {
      access: 0,
      rectification: 0,
      erasure: 0,
      portability: 0,
      restriction: 0,
      objection: 0,
    };

    let totalProcessingTime = 0;
    let processedCount = 0;

    for (const request of requests) {
      byType[request.type]++;

      if (request.processedAt) {
        totalProcessingTime += request.processedAt.getTime() - request.createdAt.getTime();
        processedCount++;
      }
    }

    return {
      totalRequests: requests.length,
      pendingRequests: requests.filter((r) => r.status === 'pending').length,
      completedRequests: requests.filter((r) => r.status === 'completed').length,
      byType,
      averageProcessingTime: processedCount > 0 ? totalProcessingTime / processedCount : 0,
    };
  }
}

export const createGDPRService = (): GDPRService => {
  return new GDPRService();
};

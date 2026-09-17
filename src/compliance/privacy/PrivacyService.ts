// ============================================================
// PDFWorld Compliance - Privacy Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  PrivacySettings,
  DataClassification,
  SensitiveDataDetection,
  CookieConsent,
} from '../types';

export class PrivacyService {
  private settings: Map<string, PrivacySettings> = new Map();
  private detections: Map<string, SensitiveDataDetection> = new Map();
  private cookieConsents: Map<string, CookieConsent> = new Map();

  async getPrivacySettings(organizationId: string): Promise<PrivacySettings | undefined> {
    return this.settings.get(organizationId);
  }

  async updatePrivacySettings(
    organizationId: string,
    updates: Partial<PrivacySettings>
  ): Promise<PrivacySettings> {
    const existing = this.settings.get(organizationId) || {
      organizationId,
      dataClassification: 'internal' as DataClassification,
      encryptionRequired: false,
      accessLogging: true,
      retentionDays: 365,
      allowExport: true,
      allowSharing: true,
      requireConsent: true,
      updatedAt: new Date(),
    };

    const updated: PrivacySettings = {
      ...existing,
      ...updates,
      updatedAt: new Date(),
    };

    this.settings.set(organizationId, updated);
    return updated;
  }

  async detectSensitiveData(params: {
    documentId: string;
    content: string;
    organizationId: string;
  }): Promise<SensitiveDataDetection[]> {
    const detections: SensitiveDataDetection[] = [];
    const content = params.content.toLowerCase();

    const patterns: { type: string; classification: DataClassification; regex: RegExp }[] = [
      { type: 'email', classification: 'confidential', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g },
      { type: 'phone', classification: 'confidential', regex: /(\+?1?[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g },
      { type: 'ssn', classification: 'restricted', regex: /\b\d{3}-\d{2}-\d{4}\b/g },
      { type: 'credit_card', classification: 'restricted', regex: /\b(?:\d[ -]*?){13,16}\b/g },
      { type: 'ip_address', classification: 'internal', regex: /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g },
    ];

    for (const pattern of patterns) {
      const matches = content.match(pattern.regex);
      if (matches) {
        for (const match of matches) {
          const id = uuidv4();
          const detection: SensitiveDataDetection = {
            id,
            documentId: params.documentId,
            dataType: pattern.type,
            classification: pattern.classification,
            location: match,
            confidence: 0.9,
            action: pattern.classification === 'restricted' ? 'encrypt' : 'flag',
            detectedAt: new Date(),
          };
          detections.push(detection);
          this.detections.set(id, detection);
        }
      }
    }

    return detections;
  }

  async getDetections(documentId: string): Promise<SensitiveDataDetection[]> {
    return Array.from(this.detections.values()).filter(
      (d) => d.documentId === documentId
    );
  }

  async getDetectionsByOrganization(_organizationId: string): Promise<SensitiveDataDetection[]> {
    return Array.from(this.detections.values());
  }

  async recordCookieConsent(params: {
    userId: string;
    essential: boolean;
    analytics: boolean;
    marketing: boolean;
    preferences: boolean;
  }): Promise<CookieConsent> {
    const id = uuidv4();
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000); // 1 year

    const consent: CookieConsent = {
      id,
      userId: params.userId,
      essential: params.essential,
      analytics: params.analytics,
      marketing: params.marketing,
      preferences: params.preferences,
      timestamp: new Date(),
      expiresAt,
    };

    this.cookieConsents.set(id, consent);
    return consent;
  }

  async getCookieConsent(userId: string): Promise<CookieConsent | undefined> {
    return Array.from(this.cookieConsents.values())
      .filter((c) => c.userId === userId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())[0];
  }

  async updateCookieConsent(
    id: string,
    updates: Partial<CookieConsent>
  ): Promise<CookieConsent | undefined> {
    const consent = this.cookieConsents.get(id);
    if (!consent) return undefined;

    const updated: CookieConsent = {
      ...consent,
      ...updates,
      timestamp: new Date(),
    };

    this.cookieConsents.set(id, updated);
    return updated;
  }

  async classifyData(data: string): Promise<{
    classification: DataClassification;
    confidence: number;
    reasons: string[];
  }> {
    const reasons: string[] = [];
    let classification: DataClassification = 'public';
    let confidence = 0.5;

    const lowerData = data.toLowerCase();

    if (/\b(ssn|social security)\b/.test(lowerData)) {
      classification = 'restricted';
      confidence = 0.95;
      reasons.push('Contains SSN reference');
    } else if (/\b(credit card|card number)\b/.test(lowerData)) {
      classification = 'restricted';
      confidence = 0.9;
      reasons.push('Contains credit card reference');
    } else if (/\b(password|secret|api.?key)\b/.test(lowerData)) {
      classification = 'confidential';
      confidence = 0.85;
      reasons.push('Contains sensitive credentials');
    } else if (/@/.test(data)) {
      classification = 'confidential';
      confidence = 0.8;
      reasons.push('Contains email address');
    } else if (/\b(internal|confidential)\b/.test(lowerData)) {
      classification = 'internal';
      confidence = 0.7;
      reasons.push('Contains internal classification markers');
    }

    return { classification, confidence, reasons };
  }

  async getDataProcessingActivities(organizationId: string): Promise<{
    totalActivities: number;
    withConsent: number;
    withoutConsent: number;
    dataCategories: string[];
  }> {
    const detections = await this.getDetectionsByOrganization(organizationId);
    const dataCategories = [...new Set(detections.map((d) => d.dataType))];

    return {
      totalActivities: detections.length,
      withConsent: detections.filter((d) => d.action !== 'block').length,
      withoutConsent: detections.filter((d) => d.action === 'block').length,
      dataCategories,
    };
  }

  async generatePrivacyReport(organizationId: string): Promise<{
    settings: PrivacySettings | undefined;
    totalDetections: number;
    detectionsByType: Record<string, number>;
    classifications: Record<DataClassification, number>;
    cookieConsents: number;
  }> {
    const settings = await this.getPrivacySettings(organizationId);
    const detections = await this.getDetectionsByOrganization(organizationId);

    const detectionsByType: Record<string, number> = {};
    const classifications: Record<DataClassification, number> = {
      public: 0,
      internal: 0,
      confidential: 0,
      restricted: 0,
      top_secret: 0,
    };

    for (const detection of detections) {
      detectionsByType[detection.dataType] = (detectionsByType[detection.dataType] || 0) + 1;
      classifications[detection.classification]++;
    }

    return {
      settings,
      totalDetections: detections.length,
      detectionsByType,
      classifications,
      cookieConsents: this.cookieConsents.size,
    };
  }
}

export const createPrivacyService = (): PrivacyService => {
  return new PrivacyService();
};

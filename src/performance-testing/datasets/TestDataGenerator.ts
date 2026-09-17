// ============================================================
// PDFWorld Performance Testing - Test Data Generator
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { SyntheticUser, SyntheticDocument, SyntheticOrganization } from '../types';

export class TestDataGenerator {
  private users: SyntheticUser[] = [];
  private documents: SyntheticDocument[] = [];
  private organizations: SyntheticOrganization[] = [];

  async generateUsers(count: number, organizationId?: string): Promise<SyntheticUser[]> {
    const users: SyntheticUser[] = [];

    for (let i = 0; i < count; i++) {
      const user: SyntheticUser = {
        id: uuidv4(),
        name: `User ${i + 1}`,
        email: `user${i + 1}@test.example.com`,
        organizationId: organizationId || uuidv4(),
        role: this.getRandomRole(),
        preferences: {
          theme: Math.random() > 0.5 ? 'light' : 'dark',
          language: 'en',
        },
      };
      users.push(user);
    }

    this.users.push(...users);
    return users;
  }

  async generateOrganizations(count: number): Promise<SyntheticOrganization[]> {
    const organizations: SyntheticOrganization[] = [];

    for (let i = 0; i < count; i++) {
      const org: SyntheticOrganization = {
        id: uuidv4(),
        name: `Organization ${i + 1}`,
        plan: this.getRandomPlan(),
        settings: {
          allowPublicSharing: Math.random() > 0.5,
          enable2FA: Math.random() > 0.7,
        },
      };
      organizations.push(org);
    }

    this.organizations.push(...organizations);
    return organizations;
  }

  async generateDocuments(count: number, type?: string): Promise<SyntheticDocument[]> {
    const documents: SyntheticDocument[] = [];
    const docTypes = ['pdf', 'docx', 'xlsx', 'pptx'] as const;

    for (let i = 0; i < count; i++) {
      const docType = type || docTypes[Math.floor(Math.random() * docTypes.length)];
      const doc: SyntheticDocument = {
        id: uuidv4(),
        name: `Document ${i + 1}.${docType}`,
        type: docType as 'pdf' | 'docx' | 'xlsx' | 'pptx',
        size: Math.floor(Math.random() * 10 * 1024 * 1024) + 1024,
        content: Buffer.from(`Test content for document ${i + 1}`),
        metadata: {
          author: `User ${Math.floor(Math.random() * 100)}`,
          createdAt: new Date().toISOString(),
          pages: Math.floor(Math.random() * 100) + 1,
        },
      };
      documents.push(doc);
    }

    this.documents.push(...documents);
    return documents;
  }

  async generateConversionJobs(count: number): Promise<{
    id: string;
    documentId: string;
    sourceFormat: string;
    targetFormat: string;
    priority: 'low' | 'medium' | 'high';
  }[]> {
    const jobs = [];
    const formats = ['pdf', 'docx', 'xlsx', 'pptx', 'html', 'txt'];

    for (let i = 0; i < count; i++) {
      const sourceFormat = formats[Math.floor(Math.random() * formats.length)];
      let targetFormat = formats[Math.floor(Math.random() * formats.length)];
      while (targetFormat === sourceFormat) {
        targetFormat = formats[Math.floor(Math.random() * formats.length)];
      }

      jobs.push({
        id: uuidv4(),
        documentId: uuidv4(),
        sourceFormat,
        targetFormat,
        priority: this.getRandomPriority(),
      });
    }

    return jobs;
  }

  async generateAIRequests(count: number): Promise<{
    id: string;
    type: 'summarize' | 'translate' | 'chat' | 'markdown';
    documentId: string;
    parameters: Record<string, unknown>;
  }[]> {
    const requests = [];
    const types = ['summarize', 'translate', 'chat', 'markdown'] as const;

    for (let i = 0; i < count; i++) {
      const type = types[Math.floor(Math.random() * types.length)];
      requests.push({
        id: uuidv4(),
        type,
        documentId: uuidv4(),
        parameters: this.getAIParameters(type),
      });
    }

    return requests;
  }

  async generateOCRJobs(count: number): Promise<{
    id: string;
    documentId: string;
    language: string;
    quality: 'low' | 'medium' | 'high';
  }[]> {
    const jobs = [];
    const languages = ['en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'zh', 'ja', 'ko'];

    for (let i = 0; i < count; i++) {
      jobs.push({
        id: uuidv4(),
        documentId: uuidv4(),
        language: languages[Math.floor(Math.random() * languages.length)],
        quality: this.getRandomQuality(),
      });
    }

    return jobs;
  }

  async generateMixedWorkload(config: {
    users: number;
    documents: number;
    conversions: number;
    aiRequests: number;
    ocrJobs: number;
  }): Promise<{
    users: SyntheticUser[];
    documents: SyntheticDocument[];
    conversions: any[];
    aiRequests: any[];
    ocrJobs: any[];
  }> {
    const org = (await this.generateOrganizations(1))[0];
    const users = await this.generateUsers(config.users, org.id);
    const documents = await this.generateDocuments(config.documents);
    const conversions = await this.generateConversionJobs(config.conversions);
    const aiRequests = await this.generateAIRequests(config.aiRequests);
    const ocrJobs = await this.generateOCRJobs(config.ocrJobs);

    return {
      users,
      documents,
      conversions,
      aiRequests,
      ocrJobs,
    };
  }

  async generateBenchmarkDataset(): Promise<{
    smallPDFs: SyntheticDocument[];
    largePDFs: SyntheticDocument[];
    complexPDFs: SyntheticDocument[];
    docxFiles: SyntheticDocument[];
    xlsxFiles: SyntheticDocument[];
    pptxFiles: SyntheticDocument[];
  }> {
    const smallPDFs = await this.generateDocuments(50, 'pdf');
    const largePDFs = await this.generateDocuments(10, 'pdf');
    const complexPDFs = await this.generateDocuments(5, 'pdf');
    const docxFiles = await this.generateDocuments(20, 'docx');
    const xlsxFiles = await this.generateDocuments(20, 'xlsx');
    const pptxFiles = await this.generateDocuments(20, 'pptx');

    return {
      smallPDFs,
      largePDFs,
      complexPDFs,
      docxFiles,
      xlsxFiles,
      pptxFiles,
    };
  }

  private getRandomRole(): string {
    const roles = ['viewer', 'editor', 'admin', 'owner'];
    return roles[Math.floor(Math.random() * roles.length)];
  }

  private getRandomPlan(): string {
    const plans = ['free', 'pro', 'business', 'enterprise'];
    return plans[Math.floor(Math.random() * plans.length)];
  }

  private getRandomPriority(): 'low' | 'medium' | 'high' {
    const priorities: ('low' | 'medium' | 'high')[] = ['low', 'medium', 'high'];
    return priorities[Math.floor(Math.random() * priorities.length)];
  }

  private getRandomQuality(): 'low' | 'medium' | 'high' {
    const qualities: ('low' | 'medium' | 'high')[] = ['low', 'medium', 'high'];
    return qualities[Math.floor(Math.random() * qualities.length)];
  }

  private getAIParameters(type: string): Record<string, unknown> {
    switch (type) {
      case 'summarize':
        return { maxLength: 500, style: 'concise' };
      case 'translate':
        return { targetLanguage: 'es', sourceLanguage: 'en' };
      case 'chat':
        return { message: 'Summarize this document', context: {} };
      case 'markdown':
        return { format: 'markdown', includeImages: true };
      default:
        return {};
    }
  }

  getStats(): {
    users: number;
    documents: number;
    organizations: number;
  } {
    return {
      users: this.users.length,
      documents: this.documents.length,
      organizations: this.organizations.length,
    };
  }

  clear(): void {
    this.users = [];
    this.documents = [];
    this.organizations = [];
  }
}

export const createTestDataGenerator = (): TestDataGenerator => {
  return new TestDataGenerator();
};

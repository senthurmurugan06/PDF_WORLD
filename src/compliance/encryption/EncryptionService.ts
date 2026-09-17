// ============================================================
// PDFWorld Compliance - Encryption Service
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import { createHash, randomBytes, createCipheriv, createDecipheriv } from 'crypto';
import {
  EncryptionKey,
  EncryptionAlgorithm,
  KeyType,
  KeyRotationPolicy,
  EncryptionOperation,
} from '../types';

export class EncryptionService {
  private keys: Map<string, EncryptionKey> = new Map();
  private rotationPolicies: Map<string, KeyRotationPolicy> = new Map();
  private operations: Map<string, EncryptionOperation> = new Map();

  async createKey(params: {
    organizationId: string;
    type: KeyType;
    algorithm?: EncryptionAlgorithm;
  }): Promise<EncryptionKey> {
    const id = uuidv4();
    const algorithm = params.algorithm || 'AES-256-GCM';
    const keyMaterial = randomBytes(32).toString('hex');

    const key: EncryptionKey = {
      id,
      organizationId: params.organizationId,
      type: params.type,
      algorithm,
      keyMaterial,
      keyVersion: 1,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      enabled: true,
    };

    this.keys.set(id, key);
    return key;
  }

  async getKey(id: string): Promise<EncryptionKey | undefined> {
    return this.keys.get(id);
  }

  async getKeysByOrganization(organizationId: string): Promise<EncryptionKey[]> {
    return Array.from(this.keys.values()).filter(
      (k) => k.organizationId === organizationId
    );
  }

  async getKeysByType(organizationId: string, type: KeyType): Promise<EncryptionKey[]> {
    return Array.from(this.keys.values()).filter(
      (k) => k.organizationId === organizationId && k.type === type
    );
  }

  async rotateKey(id: string): Promise<EncryptionKey | undefined> {
    const key = this.keys.get(id);
    if (!key) return undefined;

    const newKey: EncryptionKey = {
      ...key,
      keyVersion: key.keyVersion + 1,
      keyMaterial: randomBytes(32).toString('hex'),
      rotatedAt: new Date(),
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    };

    this.keys.set(id, newKey);
    return newKey;
  }

  async disableKey(id: string): Promise<boolean> {
    const key = this.keys.get(id);
    if (!key) return false;

    key.enabled = false;
    return true;
  }

  async deleteKey(id: string): Promise<boolean> {
    return this.keys.delete(id);
  }

  async encrypt(params: {
    keyId: string;
    data: Buffer;
  }): Promise<{ ciphertext: Buffer; iv: Buffer; tag?: Buffer }> {
    const startTime = Date.now();
    const key = this.keys.get(params.keyId);
    if (!key) throw new Error('Key not found');

    const iv = randomBytes(16);
    const cipher = createCipheriv('aes-256-gcm', Buffer.from(key.keyMaterial, 'hex'), iv);

    const encrypted = Buffer.concat([cipher.update(params.data), cipher.final()]);
    const tag = cipher.getAuthTag();

    const operation: EncryptionOperation = {
      id: uuidv4(),
      keyId: params.keyId,
      algorithm: key.algorithm,
      operation: 'encrypt',
      inputSize: params.data.length,
      outputSize: encrypted.length,
      duration: Date.now() - startTime,
      timestamp: new Date(),
    };

    this.operations.set(operation.id, operation);

    return { ciphertext: encrypted, iv, tag };
  }

  async decrypt(params: {
    keyId: string;
    ciphertext: Buffer;
    iv: Buffer;
    tag?: Buffer;
  }): Promise<Buffer> {
    const startTime = Date.now();
    const key = this.keys.get(params.keyId);
    if (!key) throw new Error('Key not found');

    const decipher = createDecipheriv('aes-256-gcm', Buffer.from(key.keyMaterial, 'hex'), params.iv);
    if (params.tag) {
      decipher.setAuthTag(params.tag);
    }

    const decrypted = Buffer.concat([decipher.update(params.ciphertext), decipher.final()]);

    const operation: EncryptionOperation = {
      id: uuidv4(),
      keyId: params.keyId,
      algorithm: key.algorithm,
      operation: 'decrypt',
      inputSize: params.ciphertext.length,
      outputSize: decrypted.length,
      duration: Date.now() - startTime,
      timestamp: new Date(),
    };

    this.operations.set(operation.id, operation);

    return decrypted;
  }

  async encryptString(params: {
    keyId: string;
    data: string;
  }): Promise<{ ciphertext: string; iv: string; tag?: string }> {
    const buffer = Buffer.from(params.data, 'utf-8');
    const result = await this.encrypt({ keyId: params.keyId, data: buffer });

    return {
      ciphertext: result.ciphertext.toString('hex'),
      iv: result.iv.toString('hex'),
      tag: result.tag?.toString('hex'),
    };
  }

  async decryptString(params: {
    keyId: string;
    ciphertext: string;
    iv: string;
    tag?: string;
  }): Promise<string> {
    const result = await this.decrypt({
      keyId: params.keyId,
      ciphertext: Buffer.from(params.ciphertext, 'hex'),
      iv: Buffer.from(params.iv, 'hex'),
      tag: params.tag ? Buffer.from(params.tag, 'hex') : undefined,
    });

    return result.toString('utf-8');
  }

  async createRotationPolicy(params: {
    organizationId: string;
    keyType: KeyType;
    rotationDays: number;
    notifyBeforeDays: number;
    autoRotate: boolean;
  }): Promise<KeyRotationPolicy> {
    const id = uuidv4();

    const policy: KeyRotationPolicy = {
      id,
      organizationId: params.organizationId,
      keyType: params.keyType,
      rotationDays: params.rotationDays,
      notifyBeforeDays: params.notifyBeforeDays,
      autoRotate: params.autoRotate,
      enabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.rotationPolicies.set(id, policy);
    return policy;
  }

  async getRotationPolicy(id: string): Promise<KeyRotationPolicy | undefined> {
    return this.rotationPolicies.get(id);
  }

  async getRotationPoliciesByOrganization(organizationId: string): Promise<KeyRotationPolicy[]> {
    return Array.from(this.rotationPolicies.values()).filter(
      (p) => p.organizationId === organizationId
    );
  }

  async getKeysNeedingRotation(): Promise<EncryptionKey[]> {
    const now = new Date();
    return Array.from(this.keys.values()).filter((key) => {
      const policy = Array.from(this.rotationPolicies.values()).find(
        (p) => p.organizationId === key.organizationId && p.keyType === key.type
      );

      if (!policy || !policy.autoRotate) return false;

      const daysSinceCreation = (now.getTime() - key.createdAt.getTime()) / (24 * 60 * 60 * 1000);
      return daysSinceCreation >= policy.rotationDays - policy.notifyBeforeDays;
    });
  }

  async getOperationStats(organizationId: string): Promise<{
    totalOperations: number;
    encryptOperations: number;
    decryptOperations: number;
    averageDuration: number;
    totalDataProcessed: number;
  }> {
    const keyIds = Array.from(this.keys.values())
      .filter((k) => k.organizationId === organizationId)
      .map((k) => k.id);

    const operations = Array.from(this.operations.values()).filter(
      (op) => keyIds.includes(op.keyId)
    );

    const encryptOps = operations.filter((op) => op.operation === 'encrypt');
    const decryptOps = operations.filter((op) => op.operation === 'decrypt');

    return {
      totalOperations: operations.length,
      encryptOperations: encryptOps.length,
      decryptOperations: decryptOps.length,
      averageDuration: operations.length > 0
        ? operations.reduce((sum, op) => sum + op.duration, 0) / operations.length
        : 0,
      totalDataProcessed: operations.reduce((sum, op) => sum + op.inputSize, 0),
    };
  }

  async hashData(data: Buffer): Promise<string> {
    return createHash('sha256').update(data).digest('hex');
  }

  async verifyIntegrity(data: Buffer, expectedHash: string): Promise<boolean> {
    const hash = await this.hashData(data);
    return hash === expectedHash;
  }
}

export const createEncryptionService = (): EncryptionService => {
  return new EncryptionService();
};

/**
 * Storage Provider
 *
 * Provider abstraction for storage backends.
 * All provider-specific logic must stay within provider implementations.
 */

import type { StorageProviderType, StorageUsage } from './StorageTypes';

// ── Provider Interface ──────────────────────────────────────────

/**
 * Storage provider interface
 * All providers must implement this interface
 */
export interface StorageProvider {
  /**
   * Provider type
   */
  readonly type: StorageProviderType;

  /**
   * Provider name
   */
  readonly name: string;

  /**
   * Check if provider is available
   */
  isAvailable(): Promise<boolean>;

  /**
   * Store file
   */
  store(path: string, data: Uint8Array, metadata?: Record<string, unknown>): Promise<StoreResult>;

  /**
   * Retrieve file
   */
  retrieve(path: string): Promise<RetrieveResult>;

  /**
   * Delete file
   */
  delete(path: string): Promise<boolean>;

  /**
   * Copy file
   */
  copy(sourcePath: string, destinationPath: string): Promise<boolean>;

  /**
   * Move file
   */
  move(sourcePath: string, destinationPath: string): Promise<boolean>;

  /**
   * Check if file exists
   */
  exists(path: string): Promise<boolean>;

  /**
   * Get file size
   */
  getSize(path: string): Promise<number>;

  /**
   * Get storage usage
   */
  getUsage(): Promise<StorageUsage>;

  /**
   * List files
   */
  list(prefix: string): Promise<ReadonlyArray<string>>;

  /**
   * Create directory
   */
  mkdir(path: string): Promise<boolean>;

  /**
   * Check if directory exists
   */
  dirExists(path: string): Promise<boolean>;
}

// ── Provider Results ────────────────────────────────────────────

/**
 * Store result
 */
export interface StoreResult {
  readonly success: boolean;
  readonly path: string;
  readonly size: number;
  readonly hash: string;
  readonly error?: string;
}

/**
 * Retrieve result
 */
export interface RetrieveResult {
  readonly success: boolean;
  readonly data: Uint8Array | null;
  readonly size: number;
  readonly hash: string;
  readonly error?: string;
}

// ── Provider Configuration ──────────────────────────────────────

/**
 * Base provider configuration
 */
export interface BaseProviderConfig {
  readonly name: string;
  readonly enabled: boolean;
  readonly priority: number;
}

/**
 * Local provider configuration
 */
export interface LocalProviderConfig extends BaseProviderConfig {
  readonly type: 'local';
  readonly rootPath: string;
  readonly maxFileSize: number;
  readonly allowedExtensions: ReadonlyArray<string>;
}

/**
 * Memory provider configuration
 */
export interface MemoryProviderConfig extends BaseProviderConfig {
  readonly type: 'memory';
  readonly maxSize: number;
  readonly maxFiles: number;
}

/**
 * S3 provider configuration (future)
 */
export interface S3ProviderConfig extends BaseProviderConfig {
  readonly type: 's3';
  readonly bucket: string;
  readonly region: string;
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  readonly endpoint?: string;
}

// ── Provider Factory ────────────────────────────────────────────

/**
 * Provider factory
 */
export class StorageProviderFactory {
  private providers: Map<string, StorageProvider> = new Map();

  /**
   * Register provider
   */
  register(provider: StorageProvider): void {
    this.providers.set(provider.name, provider);
  }

  /**
   * Get provider
   */
  get(name: string): StorageProvider | undefined {
    return this.providers.get(name);
  }

  /**
   * Get provider by type
   */
  getByType(type: StorageProviderType): StorageProvider | undefined {
    for (const provider of this.providers.values()) {
      if (provider.type === type) {
        return provider;
      }
    }
    return undefined;
  }

  /**
   * Get all providers
   */
  getAll(): ReadonlyArray<StorageProvider> {
    return Array.from(this.providers.values());
  }

  /**
   * Get available providers
   */
  async getAvailable(): Promise<ReadonlyArray<StorageProvider>> {
    const available: StorageProvider[] = [];
    for (const provider of this.providers.values()) {
      if (await provider.isAvailable()) {
        available.push(provider);
      }
    }
    return available;
  }

  /**
   * Remove provider
   */
  remove(name: string): boolean {
    return this.providers.delete(name);
  }

  /**
   * Clear all providers
   */
  clear(): void {
    this.providers.clear();
  }
}

// ── Provider Utilities ──────────────────────────────────────────

/**
 * Calculate SHA-256 hash
 */
export async function calculateHash(data: Uint8Array): Promise<string> {
  // Use Node.js crypto if available, otherwise use Web Crypto API
  try {
    const { createHash } = await import('node:crypto');
    const hash = createHash('sha256');
    hash.update(data);
    return hash.digest('hex');
  } catch {
    // Fallback to Web Crypto API
    const hasher = globalThis.crypto.subtle;
    const hashBuffer = await hasher.digest('SHA-256', new Uint8Array(data));
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
}

/**
 * Validate provider name
 */
export function isValidProviderName(name: string): boolean {
  return /^[a-zA-Z0-9_-]+$/.test(name);
}

/**
 * Get provider priority
 */
export function getProviderPriority(provider: StorageProvider): number {
  return (provider as unknown as { priority: number }).priority ?? 0;
}

/**
 * Sort providers by priority
 */
export function sortByPriority(providers: ReadonlyArray<StorageProvider>): StorageProvider[] {
  return [...providers].sort((a, b) => getProviderPriority(b) - getProviderPriority(a));
}

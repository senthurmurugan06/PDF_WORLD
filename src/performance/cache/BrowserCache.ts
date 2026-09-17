// ============================================================
// PDFWorld Performance - Browser Cache
// ============================================================

import { CacheOptions, CacheStats } from '../types';

export interface BrowserCacheConfig {
  storageType: 'localstorage' | 'sessionstorage' | 'indexeddb';
  maxSize: number;
  defaultTTL: number;
  enableCompression: boolean;
  prefix: string;
}

export class BrowserCache {
  private config: BrowserCacheConfig;
  private stats: CacheStats;
  private db: IDBDatabase | null = null;

  constructor(config: Partial<BrowserCacheConfig> = {}) {
    this.config = {
      storageType: config.storageType || 'localstorage',
      maxSize: config.maxSize || 50 * 1024 * 1024, // 50MB
      defaultTTL: config.defaultTTL || 30 * 60 * 1000, // 30 minutes
      enableCompression: config.enableCompression ?? false,
      prefix: config.prefix || 'pdfworld:',
    };

    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      evictions: 0,
      memoryUsed: 0,
      memoryTotal: this.config.maxSize,
      hitRate: 0,
      averageGetTime: 0,
      averageSetTime: 0,
    };

    if (typeof window !== 'undefined' && this.config.storageType === 'indexeddb') {
      this.initIndexedDB();
    }
  }

  private async initIndexedDB(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('PDFWorldCache', 1);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains('cache')) {
          db.createObjectStore('cache', { keyPath: 'key' });
        }
      };
    });
  }

  async get<T>(key: string): Promise<T | null> {
    const startTime = Date.now();
    const fullKey = this.getFullKey(key);

    try {
      let data: string | null = null;

      switch (this.config.storageType) {
        case 'localstorage':
          data = localStorage.getItem(fullKey);
          break;
        case 'sessionstorage':
          data = sessionStorage.getItem(fullKey);
          break;
        case 'indexeddb':
          data = await this.getFromIndexedDB(fullKey);
          break;
      }

      if (!data) {
        this.stats.misses++;
        this.updateHitRate();
        return null;
      }

      const entry = JSON.parse(data);

      if (this.isExpired(entry)) {
        await this.delete(key);
        this.stats.misses++;
        this.updateHitRate();
        return null;
      }

      entry.metadata.accessedAt = Date.now();
      entry.metadata.accessCount++;

      switch (this.config.storageType) {
        case 'localstorage':
          localStorage.setItem(fullKey, JSON.stringify(entry));
          break;
        case 'sessionstorage':
          sessionStorage.setItem(fullKey, JSON.stringify(entry));
          break;
        case 'indexeddb':
          await this.setToIndexedDB(fullKey, entry);
          break;
      }

      this.stats.hits++;
      this.updateHitRate();

      const duration = Date.now() - startTime;
      this.stats.averageGetTime = (this.stats.averageGetTime + duration) / 2;

      return entry.value as T;
    } catch (error) {
      console.error('Browser cache GET error:', error);
      this.stats.misses++;
      this.updateHitRate();
      return null;
    }
  }

  async set<T>(key: string, value: T, options: CacheOptions = {}): Promise<void> {
    const startTime = Date.now();
    const fullKey = this.getFullKey(key);
    const ttl = options.ttl || this.config.defaultTTL;

    const metadata = {
      createdAt: Date.now(),
      accessedAt: Date.now(),
      expiresAt: Date.now() + ttl,
      accessCount: 0,
      size: this.estimateSize(value),
      tags: options.tags || [],
      version: 1,
    };

    const entry = {
      key,
      value,
      metadata,
    };

    try {
      const data = JSON.stringify(entry);

      if (data.length > this.config.maxSize) {
        console.warn('Cache entry exceeds max size');
        return;
      }

      switch (this.config.storageType) {
        case 'localstorage':
          localStorage.setItem(fullKey, data);
          break;
        case 'sessionstorage':
          sessionStorage.setItem(fullKey, data);
          break;
        case 'indexeddb':
          await this.setToIndexedDB(fullKey, entry);
          break;
      }

      this.stats.sets++;
      const duration = Date.now() - startTime;
      this.stats.averageSetTime = (this.stats.averageSetTime + duration) / 2;
    } catch (error) {
      console.error('Browser cache SET error:', error);
    }
  }

  async delete(key: string): Promise<boolean> {
    const fullKey = this.getFullKey(key);

    try {
      switch (this.config.storageType) {
        case 'localstorage':
          localStorage.removeItem(fullKey);
          break;
        case 'sessionstorage':
          sessionStorage.removeItem(fullKey);
          break;
        case 'indexeddb':
          await this.deleteFromIndexedDB(fullKey);
          break;
      }

      this.stats.deletes++;
      return true;
    } catch (error) {
      console.error('Browser cache DELETE error:', error);
      return false;
    }
  }

  async has(key: string): Promise<boolean> {
    const fullKey = this.getFullKey(key);

    try {
      switch (this.config.storageType) {
        case 'localstorage':
          return localStorage.getItem(fullKey) !== null;
        case 'sessionstorage':
          return sessionStorage.getItem(fullKey) !== null;
        case 'indexeddb':
          return await this.existsInIndexedDB(fullKey);
        default:
          return false;
      }
    } catch (error) {
      return false;
    }
  }

  async clear(): Promise<void> {
    try {
      switch (this.config.storageType) {
        case 'localstorage':
          this.clearStorage(localStorage);
          break;
        case 'sessionstorage':
          this.clearStorage(sessionStorage);
          break;
        case 'indexeddb':
          await this.clearIndexedDB();
          break;
      }
    } catch (error) {
      console.error('Browser cache CLEAR error:', error);
    }
  }

  async getStats(): Promise<CacheStats> {
    return { ...this.stats };
  }

  async keys(pattern?: string): Promise<string[]> {
    const keys: string[] = [];

    try {
      switch (this.config.storageType) {
        case 'localstorage':
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith(this.config.prefix)) {
              keys.push(key.replace(this.config.prefix, ''));
            }
          }
          break;
        case 'sessionstorage':
          for (let i = 0; i < sessionStorage.length; i++) {
            const key = sessionStorage.key(i);
            if (key && key.startsWith(this.config.prefix)) {
              keys.push(key.replace(this.config.prefix, ''));
            }
          }
          break;
        case 'indexeddb':
          return await this.getKeysFromIndexedDB();
      }
    } catch (error) {
      console.error('Browser cache KEYS error:', error);
    }

    if (pattern) {
      const regex = new RegExp(pattern.replace(/\*/g, '.*'));
      return keys.filter((key) => regex.test(key));
    }

    return keys;
  }

  async size(): Promise<number> {
    let totalSize = 0;

    try {
      switch (this.config.storageType) {
        case 'localstorage':
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith(this.config.prefix)) {
              const value = localStorage.getItem(key);
              if (value) {
                totalSize += key.length + value.length;
              }
            }
          }
          break;
        case 'sessionstorage':
          for (let i = 0; i < sessionStorage.length; i++) {
            const key = sessionStorage.key(i);
            if (key && key.startsWith(this.config.prefix)) {
              const value = sessionStorage.getItem(key);
              if (value) {
                totalSize += key.length + value.length;
              }
            }
          }
          break;
      }
    } catch (error) {
      console.error('Browser cache SIZE error:', error);
    }

    return totalSize * 2; // Approximate bytes (UTF-16)
  }

  async getOrSet<T>(
    key: string,
    factory: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const value = await factory();
    await this.set(key, value, options);
    return value;
  }

  async wrap<T>(
    key: string,
    fn: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    return this.getOrSet(key, fn, options);
  }

  async preload<T>(key: string, value: T, options: CacheOptions = {}): Promise<void> {
    await this.set(key, value, { ...options, priority: 'high' });
  }

  private getFullKey(key: string): string {
    return `${this.config.prefix}${key}`;
  }

  private isExpired(entry: any): boolean {
    return Date.now() > entry.metadata.expiresAt;
  }

  private estimateSize(value: unknown): number {
    try {
      const str = JSON.stringify(value);
      return str.length * 2;
    } catch {
      return 1024;
    }
  }

  private updateHitRate(): void {
    const total = this.stats.hits + this.stats.misses;
    this.stats.hitRate = total > 0 ? this.stats.hits / total : 0;
  }

  private clearStorage(storage: Storage): void {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && key.startsWith(this.config.prefix)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => storage.removeItem(key));
  }

  private async getFromIndexedDB(key: string): Promise<string | null> {
    if (!this.db) return null;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cache'], 'readonly');
      const store = transaction.objectStore('cache');
      const request = store.get(key);

      request.onsuccess = () => {
        const result = request.result;
        resolve(result ? JSON.stringify(result) : null);
      };

      request.onerror = () => reject(request.error);
    });
  }

  private async setToIndexedDB(key: string, entry: any): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');
      const request = store.put({ key, ...entry });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  private async deleteFromIndexedDB(key: string): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');
      const request = store.delete(key);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  private async existsInIndexedDB(key: string): Promise<boolean> {
    if (!this.db) return false;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cache'], 'readonly');
      const store = transaction.objectStore('cache');
      const request = store.count(key);

      request.onsuccess = () => resolve(request.result > 0);
      request.onerror = () => reject(request.error);
    });
  }

  private async getKeysFromIndexedDB(): Promise<string[]> {
    if (!this.db) return [];

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cache'], 'readonly');
      const store = transaction.objectStore('cache');
      const request = store.getAllKeys();

      request.onsuccess = () => {
        const keys = request.result.map((key: IDBValidKey) =>
          (key as string).replace(this.config.prefix, '')
        );
        resolve(keys);
      };

      request.onerror = () => reject(request.error);
    });
  }

  private async clearIndexedDB(): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cache'], 'readwrite');
      const store = transaction.objectStore('cache');
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

export const createBrowserCache = (config?: Partial<BrowserCacheConfig>): BrowserCache => {
  return new BrowserCache(config);
};

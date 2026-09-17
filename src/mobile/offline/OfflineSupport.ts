// ============================================================
// PDFWorld Mobile - Offline Support Service
// ============================================================

import {
  OfflineConfig,
  CachedDocument,
  OfflineAction,
  SyncStatus,
} from '../types';

const DB_NAME = 'pdfworld-offline';
const DB_VERSION = 1;
const DOCS_STORE = 'documents';
const ACTIONS_STORE = 'actions';

export class OfflineSupport {
  private config: OfflineConfig;
  private db: IDBDatabase | null = null;
  private syncInProgress: boolean = false;
  private listeners: Map<string, () => void> = new Map();

  constructor(config?: Partial<OfflineConfig>) {
    this.config = {
      enabled: true,
      maxStorageSize: 100 * 1024 * 1024, // 100MB
      syncInterval: 30000, // 30 seconds
      backgroundSync: true,
      ...config,
    };

    this.initialize();
  }

  private async initialize(): Promise<void> {
    if (typeof window === 'undefined' || !this.config.enabled) return;

    try {
      this.db = await this.openDatabase();
      this.setupConnectivityListeners();
      this.startSyncInterval();
    } catch (error) {
      console.error('Offline support initialization failed:', error);
    }
  }

  private openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (!db.objectStoreNames.contains(DOCS_STORE)) {
          const docsStore = db.createObjectStore(DOCS_STORE, { keyPath: 'id' });
          docsStore.createIndex('name', 'name', { unique: false });
          docsStore.createIndex('type', 'type', { unique: false });
          docsStore.createIndex('cachedAt', 'cachedAt', { unique: false });
          docsStore.createIndex('expiresAt', 'expiresAt', { unique: false });
        }

        if (!db.objectStoreNames.contains(ACTIONS_STORE)) {
          const actionsStore = db.createObjectStore(ACTIONS_STORE, { keyPath: 'id' });
          actionsStore.createIndex('status', 'status', { unique: false });
          actionsStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
      };
    });
  }

  private setupConnectivityListeners(): void {
    window.addEventListener('online', this.handleOnline.bind(this));
    window.addEventListener('offline', this.handleOffline.bind(this));
  }

  private handleOnline(): void {
    this.notifyListeners('online');
    this.syncPendingActions();
  }

  private handleOffline(): void {
    this.notifyListeners('offline');
  }

  private startSyncInterval(): void {
    if (!this.config.backgroundSync) return;

    setInterval(() => {
      if (navigator.onLine && !this.syncInProgress) {
        this.syncPendingActions();
      }
    }, this.config.syncInterval);
  }

  async cacheDocument(document: CachedDocument): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const totalSize = await this.getTotalStorageSize();
    if (totalSize + document.size > this.config.maxStorageSize) {
      await this.evictOldDocuments();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(DOCS_STORE, 'readwrite');
      const store = transaction.objectStore(DOCS_STORE);
      const request = store.put(document);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getCachedDocument(id: string): Promise<CachedDocument | null> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(DOCS_STORE, 'readonly');
      const store = transaction.objectStore(DOCS_STORE);
      const request = store.get(id);

      request.onsuccess = () => {
        const doc = request.result as CachedDocument | undefined;
        if (doc && new Date(doc.expiresAt) > new Date()) {
          resolve(doc);
        } else {
          resolve(null);
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  async removeCachedDocument(id: string): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(DOCS_STORE, 'readwrite');
      const store = transaction.objectStore(DOCS_STORE);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getAllCachedDocuments(): Promise<CachedDocument[]> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(DOCS_STORE, 'readonly');
      const store = transaction.objectStore(DOCS_STORE);
      const request = store.getAll();

      request.onsuccess = () => {
        const docs = request.result as CachedDocument[];
        const now = new Date();
        resolve(docs.filter(doc => new Date(doc.expiresAt) > now));
      };
      request.onerror = () => reject(request.error);
    });
  }

  async cacheAction(action: OfflineAction): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(ACTIONS_STORE, 'readwrite');
      const store = transaction.objectStore(ACTIONS_STORE);
      const request = store.put(action);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getPendingActions(): Promise<OfflineAction[]> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(ACTIONS_STORE, 'readonly');
      const store = transaction.objectStore(ACTIONS_STORE);
      const index = store.index('status');
      const request = index.getAll('pending');

      request.onsuccess = () => resolve(request.result as OfflineAction[]);
      request.onerror = () => reject(request.error);
    });
  }

  async removeAction(id: string): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(ACTIONS_STORE, 'readwrite');
      const store = transaction.objectStore(ACTIONS_STORE);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async syncPendingActions(): Promise<void> {
    if (this.syncInProgress || !navigator.onLine) return;

    this.syncInProgress = true;
    this.notifyListeners('sync-start');

    try {
      const actions = await this.getPendingActions();

      for (const action of actions) {
        try {
          await this.executeAction(action);
          await this.removeAction(action.id);
        } catch (error) {
          console.error(`Action ${action.id} failed:`, error);

          if (action.retryCount < action.maxRetries) {
            action.retryCount++;
            action.status = 'pending';
            await this.cacheAction(action);
          } else {
            action.status = 'failed';
            await this.cacheAction(action);
          }
        }
      }

      this.notifyListeners('sync-complete');
      this.updateLastSyncTime();
    } catch (error) {
      console.error('Sync failed:', error);
      this.notifyListeners('sync-error');
    } finally {
      this.syncInProgress = false;
    }
  }

  private async executeAction(action: OfflineAction): Promise<void> {
    const response = await fetch(action.payload.url, {
      method: action.payload.method || 'POST',
      headers: action.payload.headers || {},
      body: action.payload.body ? JSON.stringify(action.payload.body) : undefined,
    });

    if (!response.ok) {
      throw new Error(`Action failed: ${response.statusText}`);
    }

    return response.json();
  }

  async getSyncStatus(): Promise<SyncStatus> {
    const pendingActions = await this.getPendingActions();

    return {
      isOnline: navigator.onLine,
      pendingActions: pendingActions.length,
      lastSyncAt: this.getLastSyncTime() ?? undefined,
      syncInProgress: this.syncInProgress,
    };
  }

  private getLastSyncTime(): Date | null {
    const lastSync = localStorage.getItem('pdfworld-last-sync');
    return lastSync ? new Date(lastSync) : null;
  }

  private updateLastSyncTime(): void {
    localStorage.setItem('pdfworld-last-sync', new Date().toISOString());
  }

  async getTotalStorageSize(): Promise<number> {
    const docs = await this.getAllCachedDocuments();
    return docs.reduce((total, doc) => total + doc.size, 0);
  }

  private async evictOldDocuments(): Promise<void> {
    const docs = await this.getAllCachedDocuments();
    const sortedDocs = docs.sort((a, b) =>
      new Date(a.cachedAt).getTime() - new Date(b.cachedAt).getTime()
    );

    const targetSize = this.config.maxStorageSize * 0.8;
    let currentSize = await this.getTotalStorageSize();

    for (const doc of sortedDocs) {
      if (currentSize <= targetSize) break;

      await this.removeCachedDocument(doc.id);
      currentSize -= doc.size;
    }
  }

  async clearAllCache(): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([DOCS_STORE, ACTIONS_STORE], 'readwrite');
      transaction.objectStore(DOCS_STORE).clear();
      transaction.objectStore(ACTIONS_STORE).clear();

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  isOnline(): boolean {
    return navigator.onLine;
  }

  subscribe(event: string, callback: () => void): () => void {
    this.listeners.set(event, callback);
    return () => {
      this.listeners.delete(event);
    };
  }

  private notifyListeners(event: string): void {
    const listener = this.listeners.get(event);
    if (listener) {
      listener();
    }
  }

  destroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline.bind(this));
      window.removeEventListener('offline', this.handleOffline.bind(this));
    }

    if (this.db) {
      this.db.close();
    }

    this.listeners.clear();
  }
}

export const createOfflineSupport = (config?: Partial<OfflineConfig>): OfflineSupport => {
  return new OfflineSupport(config);
};

export const offlineSupport = createOfflineSupport();

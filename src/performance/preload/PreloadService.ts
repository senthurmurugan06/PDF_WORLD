// ============================================================
// PDFWorld Performance - Preload Service
// ============================================================

import { PreloadConfig, PreloadItem } from '../types';

export class PreloadService {
  private config: PreloadConfig;
  private items: Map<string, PreloadItem> = new Map();

  constructor(config: Partial<PreloadConfig> = {}) {
    this.config = {
      enabled: config.enabled ?? true,
      strategy: config.strategy || 'lazy',
      maxItems: config.maxItems || 100,
      refreshInterval: config.refreshInterval || 300000, // 5 minutes
    };
  }

  async preload<T>(
    id: string,
    type: PreloadItem['type'],
    factory: () => Promise<T>,
    priority: PreloadItem['priority'] = 'medium'
  ): Promise<T> {
    const existing = this.items.get(id);
    if (existing && !this.isExpired(existing)) {
      return existing.data as T;
    }

    const data = await factory();
    const item: PreloadItem = {
      id,
      type,
      priority,
      data,
      loadedAt: Date.now(),
      expiresAt: Date.now() + this.config.refreshInterval,
    };

    if (this.items.size >= this.config.maxItems) {
      this.evict();
    }

    this.items.set(id, item);
    return data;
  }

  async get<T>(id: string): Promise<T | null> {
    const item = this.items.get(id);
    if (!item) return null;

    if (this.isExpired(item)) {
      this.items.delete(id);
      return null;
    }

    return item.data as T;
  }

  async has(id: string): Promise<boolean> {
    const item = this.items.get(id);
    if (!item) return false;

    if (this.isExpired(item)) {
      this.items.delete(id);
      return false;
    }

    return true;
  }

  async invalidate(id: string): Promise<void> {
    this.items.delete(id);
  }

  async invalidateByType(type: PreloadItem['type']): Promise<void> {
    for (const [id, item] of this.items.entries()) {
      if (item.type === type) {
        this.items.delete(id);
      }
    }
  }

  async clear(): Promise<void> {
    this.items.clear();
  }

  async getStats(): Promise<{
    total: number;
    byType: Record<string, number>;
    byPriority: Record<string, number>;
  }> {
    const items = Array.from(this.items.values());
    const byType: Record<string, number> = {};
    const byPriority: Record<string, number> = {};

    for (const item of items) {
      byType[item.type] = (byType[item.type] || 0) + 1;
      byPriority[item.priority] = (byPriority[item.priority] || 0) + 1;
    }

    return {
      total: items.length,
      byType,
      byPriority,
    };
  }

  async preloadFonts(fonts: string[]): Promise<void> {
    for (const font of fonts) {
      await this.preload(`font:${font}`, 'font', async () => font, 'high');
    }
  }

  async preloadTemplates(templates: string[]): Promise<void> {
    for (const template of templates) {
      await this.preload(`template:${template}`, 'template', async () => template, 'medium');
    }
  }

  async preloadSettings(userId: string, factory: () => Promise<unknown>): Promise<void> {
    await this.preload(`settings:${userId}`, 'settings', factory, 'high');
  }

  async preloadMetrics(factory: () => Promise<unknown>): Promise<void> {
    await this.preload('dashboard:metrics', 'metrics', factory, 'low');
  }

  private isExpired(item: PreloadItem): boolean {
    return Date.now() > item.expiresAt;
  }

  private evict(): void {
    const items = Array.from(this.items.entries());
    items.sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a[1].priority] - priorityOrder[b[1].priority];
    });

    const toEvict = Math.ceil(this.config.maxItems * 0.1);
    for (let i = 0; i < toEvict && i < items.length; i++) {
      this.items.delete(items[i][0]);
    }
  }
}

export const createPreloadService = (config?: Partial<PreloadConfig>): PreloadService => {
  return new PreloadService(config);
};

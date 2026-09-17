// ============================================================
// PDFWorld Mobile - Notification Manager
// ============================================================

import {
  NotificationConfig,
  NotificationType,
  AppNotification,
  NotificationAction,
} from '../types';

const STORAGE_KEY = 'pdfworld-notifications';

export class NotificationManager {
  private config: NotificationConfig;
  private notifications: AppNotification[] = [];
  private listeners: Map<string, () => void> = new Map();

  constructor(config?: Partial<NotificationConfig>) {
    this.config = {
      enabled: true,
      permission: 'default',
      types: [
        { type: 'conversion_complete', enabled: true, sound: true, vibrate: true, persistent: false },
        { type: 'ocr_complete', enabled: true, sound: true, vibrate: true, persistent: false },
        { type: 'ai_complete', enabled: true, sound: true, vibrate: true, persistent: false },
        { type: 'benchmark_complete', enabled: true, sound: false, vibrate: false, persistent: false },
        { type: 'system_maintenance', enabled: true, sound: true, vibrate: true, persistent: true },
        { type: 'update_available', enabled: true, sound: false, vibrate: false, persistent: false },
        { type: 'share_received', enabled: true, sound: true, vibrate: true, persistent: false },
        { type: 'sync_complete', enabled: true, sound: false, vibrate: false, persistent: false },
        { type: 'error', enabled: true, sound: true, vibrate: true, persistent: true },
        { type: 'reminder', enabled: true, sound: true, vibrate: true, persistent: false },
      ],
      ...config,
    };

    this.initialize();
  }

  private async initialize(): Promise<void> {
    if (typeof window === 'undefined') return;

    this.loadSavedConfig();
    await this.checkPermission();
    this.setupNotificationClickHandler();
  }

  private loadSavedConfig(): void {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        this.config = { ...this.config, ...data.config };
        this.notifications = data.notifications || [];
      } catch {
        // Ignore parse errors
      }
    }
  }

  private saveConfig(): void {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        config: this.config,
        notifications: this.notifications.slice(0, 100), // Keep last 100
      })
    );
  }

  private async checkPermission(): Promise<void> {
    if (!('Notification' in window)) {
      this.config.permission = 'denied';
      return;
    }

    this.config.permission = Notification.permission;
  }

  private setupNotificationClickHandler(): void {
    if (!('Notification' in window)) return;

    // Note: notificationclick events are handled by the service worker (sw.ts)
  }

  async requestPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      return 'denied';
    }

    if (Notification.permission === 'granted') {
      return 'granted';
    }

    if (Notification.permission === 'denied') {
      return 'denied';
    }

    const permission = await Notification.requestPermission();
    this.config.permission = permission;
    this.saveConfig();
    this.notifyListeners('permission-change');

    return permission;
  }

  getPermission(): NotificationPermission {
    return this.config.permission;
  }

  isEnabled(): boolean {
    return this.config.enabled && this.config.permission === 'granted';
  }

  isTypeEnabled(type: NotificationType): boolean {
    const typeConfig = this.config.types.find((t) => t.type === type);
    return typeConfig?.enabled ?? false;
  }

  async sendNotification(
    title: string,
    options?: {
      type?: NotificationType;
      body?: string;
      icon?: string;
      badge?: string;
      image?: string;
      tag?: string;
      data?: unknown;
      actions?: NotificationAction[];
      silent?: boolean;
    }
  ): Promise<void> {
    if (!this.isEnabled()) return;

    const type = options?.type || 'conversion_complete';
    if (!this.isTypeEnabled(type)) return;

    const typeConfig = this.config.types.find((t) => t.type === type);

    const notificationOptions = {
      body: options?.body,
      icon: options?.icon || '/icons/icon-192x192.png',
      badge: options?.badge || '/icons/badge-72x72.png',
      image: options?.image,
      tag: options?.tag || type,
      data: { ...(options?.data as Record<string, unknown>), type },
      silent: options?.silent || !typeConfig?.sound,
    } as NotificationOptions;

    if (typeConfig?.vibrate && 'vibrate' in navigator) {
      navigator.vibrate(200);
    }

    if (typeConfig?.persistent) {
      notificationOptions.requireInteraction = true;
    }

    try {
      const registration = (self as any).registration;
      await registration?.showNotification(title, notificationOptions);

      const appNotification: AppNotification = {
        id: crypto.randomUUID(),
        type,
        title,
        body: options?.body || '',
        icon: options?.icon,
        badge: options?.badge,
        image: options?.image,
        tag: options?.tag,
        data: options?.data,
        actions: options?.actions,
        timestamp: new Date(),
        read: false,
      };

      this.notifications.unshift(appNotification);
      this.saveConfig();
      this.notifyListeners('notification-sent');
    } catch (error) {
      console.error('Failed to send notification:', error);
    }
  }

  async sendConversionComplete(fileName: string, format: string): Promise<void> {
    await this.sendNotification('Conversion Complete', {
      type: 'conversion_complete',
      body: `${fileName} has been converted to ${format}`,
      data: { fileName, format },
    });
  }

  async sendOCRComplete(fileName: string, pageCount: number): Promise<void> {
    await this.sendNotification('OCR Complete', {
      type: 'ocr_complete',
      body: `Text extracted from ${fileName} (${pageCount} pages)`,
      data: { fileName, pageCount },
    });
  }

  async sendAIComplete(query: string): Promise<void> {
    await this.sendNotification('AI Analysis Complete', {
      type: 'ai_complete',
      body: `Your AI analysis is ready`,
      data: { query },
    });
  }

  async sendError(message: string): Promise<void> {
    await this.sendNotification('Error', {
      type: 'error',
      body: message,
    });
  }

  async sendSystemMaintenance(message: string): Promise<void> {
    await this.sendNotification('System Maintenance', {
      type: 'system_maintenance',
      body: message,
    });
  }

  getNotifications(): AppNotification[] {
    return [...this.notifications];
  }

  getUnreadNotifications(): AppNotification[] {
    return this.notifications.filter((n) => !n.read);
  }

  getUnreadCount(): number {
    return this.getUnreadNotifications().length;
  }

  markAsRead(id: string): void {
    const notification = this.notifications.find((n) => n.id === id);
    if (notification) {
      notification.read = true;
      this.saveConfig();
      this.notifyListeners('notification-read');
    }
  }

  markAllAsRead(): void {
    this.notifications.forEach((n) => {
      n.read = true;
    });
    this.saveConfig();
    this.notifyListeners('notifications-read');
  }

  clearNotification(id: string): void {
    this.notifications = this.notifications.filter((n) => n.id !== id);
    this.saveConfig();
    this.notifyListeners('notification-cleared');
  }

  clearAll(): void {
    this.notifications = [];
    this.saveConfig();
    this.notifyListeners('notifications-cleared');
  }

  setEnabled(enabled: boolean): void {
    this.config.enabled = enabled;
    this.saveConfig();
    this.notifyListeners('config-change');
  }

  setTypeEnabled(type: NotificationType, enabled: boolean): void {
    const typeConfig = this.config.types.find((t) => t.type === type);
    if (typeConfig) {
      typeConfig.enabled = enabled;
      this.saveConfig();
      this.notifyListeners('config-change');
    }
  }

  getConfig(): NotificationConfig {
    return { ...this.config };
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
    this.listeners.clear();
  }
}

export const createNotificationManager = (
  config?: Partial<NotificationConfig>
): NotificationManager => {
  return new NotificationManager(config);
};

export const notificationManager = createNotificationManager();

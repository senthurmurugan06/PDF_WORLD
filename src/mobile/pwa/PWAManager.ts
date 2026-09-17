// ============================================================
// PDFWorld Mobile - PWA Service Worker Manager
// ============================================================

import { PWAConfig, PWAIcon, PWAShortcut, InstallPrompt } from '../types';

export class PWAManager {
  private config: PWAConfig;
  private registration: ServiceWorkerRegistration | null = null;
  private installPrompt: BeforeInstallPromptEvent | null = null;
  private updateAvailable: boolean = false;

  constructor(config?: Partial<PWAConfig>) {
    this.config = {
      name: 'PDFWorld',
      shortName: 'PDFWorld',
      description: 'Enterprise PDF Management Platform',
      startUrl: '/',
      display: 'standalone',
      orientation: 'any',
      themeColor: '#1a1a2e',
      backgroundColor: '#ffffff',
      icons: [
        { src: '/icons/icon-72x72.png', sizes: '72x72', type: 'image/png' },
        { src: '/icons/icon-96x96.png', sizes: '96x96', type: 'image/png' },
        { src: '/icons/icon-128x128.png', sizes: '128x128', type: 'image/png' },
        { src: '/icons/icon-144x144.png', sizes: '144x144', type: 'image/png' },
        { src: '/icons/icon-152x152.png', sizes: '152x152', type: 'image/png' },
        { src: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
        { src: '/icons/icon-384x384.png', sizes: '384x384', type: 'image/png' },
        { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
      shortcuts: [
        {
          name: 'Convert Document',
          shortName: 'Convert',
          url: '/convert',
          description: 'Convert documents to different formats',
        },
        {
          name: 'AI Assistant',
          shortName: 'AI',
          url: '/ai',
          description: 'Chat with your documents using AI',
        },
        {
          name: 'OCR Scanner',
          shortName: 'OCR',
          url: '/ocr',
          description: 'Extract text from images and scanned PDFs',
        },
      ],
      categories: ['productivity', 'utilities'],
      ...config,
    };

    this.initialize();
  }

  private async initialize(): Promise<void> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    try {
      this.registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      });

      this.registration.addEventListener('updatefound', this.handleUpdateFound.bind(this));

      if (this.registration.waiting) {
        this.updateAvailable = true;
      }

      (window as any).addEventListener('beforeinstallprompt', this.handleInstallPrompt.bind(this));
      window.addEventListener('appinstalled', this.handleAppInstalled.bind(this));
    } catch (error) {
      console.error('Service Worker registration failed:', error);
    }
  }

  private handleUpdateFound(): void {
    if (!this.registration) return;

    const newWorker = this.registration.installing;
    if (!newWorker) return;

    newWorker.addEventListener('statechange', (event) => {
      if ((event.target as ServiceWorker).state === 'installed') {
        if (navigator.serviceWorker.controller) {
          this.updateAvailable = true;
          this.notifyUpdateAvailable();
        }
      }
    });
  }

  private handleInstallPrompt(event: BeforeInstallPromptEvent): void {
    event.preventDefault();
    this.installPrompt = event;
  }

  private handleAppInstalled(): void {
    console.log('PDFWorld was installed');
    this.installPrompt = null;
  }

  private notifyUpdateAvailable(): void {
    window.dispatchEvent(new CustomEvent('pwa-update-available'));
  }

  async install(): Promise<boolean> {
    if (!this.installPrompt) {
      return false;
    }

    try {
      await this.installPrompt.prompt();
      const result = await this.installPrompt.userChoice;
      this.installPrompt = null;
      return result.outcome === 'accepted';
    } catch (error) {
      console.error('Install prompt failed:', error);
      return false;
    }
  }

  async update(): Promise<void> {
    if (!this.registration) return;

    try {
      await this.registration.update();
    } catch (error) {
      console.error('Update failed:', error);
    }
  }

  async skipWaiting(): Promise<void> {
    if (!this.registration?.waiting) return;

    this.registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  }

  canInstall(): boolean {
    return this.installPrompt !== null;
  }

  isInstalled(): boolean {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as any).standalone === true;
  }

  isUpdateAvailable(): boolean {
    return this.updateAvailable;
  }

  getRegistration(): ServiceWorkerRegistration | null {
    return this.registration;
  }

  async getManifest(): Promise<ManifestObject> {
    return {
      name: this.config.name,
      short_name: this.config.shortName,
      description: this.config.description,
      start_url: this.config.startUrl,
      display: this.config.display,
      orientation: this.config.orientation,
      theme_color: this.config.themeColor,
      background_color: this.config.backgroundColor,
      icons: this.config.icons,
      shortcuts: this.config.shortcuts,
      categories: this.config.categories,
    };
  }

  async generateManifest(): Promise<string> {
    const manifest = await this.getManifest();
    return JSON.stringify(manifest, null, 2);
  }

  async registerBackgroundSync(tag: string): Promise<void> {
    if (!this.registration || !('SyncManager' in window)) return;

    try {
      await (this.registration as any).sync.register(tag);
    } catch (error) {
      console.error('Background sync registration failed:', error);
    }
  }

  async getNotifications(): Promise<Notification[]> {
    if (!this.registration) return [];

    try {
      const notifications = await this.registration.getNotifications();
      return notifications;
    } catch (error) {
      console.error('Get notifications failed:', error);
      return [];
    }
  }

  async showNotification(title: string, options?: NotificationOptions): Promise<void> {
    if (!this.registration) return;

    try {
      await this.registration.showNotification(title, {
        icon: '/icons/icon-192x192.png',
        badge: '/icons/badge-72x72.png',
        ...options,
      });
    } catch (error) {
      console.error('Show notification failed:', error);
    }
  }

  async requestNotificationPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) return 'denied';

    if (Notification.permission === 'granted') {
      return 'granted';
    }

    if (Notification.permission === 'denied') {
      return 'denied';
    }

    const permission = await Notification.requestPermission();
    return permission;
  }

  getInstallPrompt(): InstallPrompt | null {
    if (!this.installPrompt) return null;

    return {
      platform: this.getPlatform(),
      canInstall: this.canInstall(),
      isInstalled: this.isInstalled(),
      install: () => this.install(),
      dismiss: () => {
        this.installPrompt = null;
      },
    };
  }

  private getPlatform(): 'ios' | 'android' | 'windows' | 'macos' | 'linux' | 'unknown' {
    if (typeof navigator === 'undefined') return 'unknown';

    const userAgent = navigator.userAgent.toLowerCase();

    if (/iphone|ipad|ipod/.test(userAgent)) return 'ios';
    if (/android/.test(userAgent)) return 'android';
    if (/windows/.test(userAgent)) return 'windows';
    if (/macintosh|mac os x/.test(userAgent)) return 'macos';
    if (/linux/.test(userAgent)) return 'linux';

    return 'unknown';
  }

  destroy(): void {
    if (typeof window !== 'undefined') {
      (window as any).removeEventListener('beforeinstallprompt', this.handleInstallPrompt.bind(this));
      window.removeEventListener('appinstalled', this.handleAppInstalled.bind(this));
    }
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ManifestObject {
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  display: string;
  orientation: string;
  theme_color: string;
  background_color: string;
  icons: PWAIcon[];
  shortcuts: PWAShortcut[];
  categories: string[];
}

export const createPWAManager = (config?: Partial<PWAConfig>): PWAManager => {
  return new PWAManager(config);
};

export const pwaManager = createPWAManager();

// ============================================================
// PDFWorld Mobile - Responsive Design System
// ============================================================

import {
  Breakpoint,
  DeviceType,
  Orientation,
  Platform,
  DeviceInfo,
  ScreenInfo,
  ResponsiveConfig,
  SafeAreaInsets,
} from '../types';

export class ResponsiveManager {
  private config: ResponsiveConfig;
  private deviceInfo: DeviceInfo;
  private listeners: Map<string, () => void> = new Map();

  constructor(config?: Partial<ResponsiveConfig>) {
    this.config = {
      breakpoints: {
        xs: 0,
        sm: 640,
        md: 768,
        lg: 1024,
        xl: 1280,
        '2xl': 1536,
      },
      touchTargetSize: 44,
      safeAreaInsets: { top: 0, bottom: 0, left: 0, right: 0 },
      containerMaxWidths: {
        xs: '100%',
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1536px',
      },
      ...config,
    };

    this.deviceInfo = this.detectDevice();
    this.initialize();
  }

  private initialize(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.handleResize.bind(this));
      window.addEventListener('orientationchange', this.handleOrientationChange.bind(this));
      this.updateSafeAreaInsets();
    }
  }

  private detectDevice(): DeviceInfo {
    if (typeof window === 'undefined') {
      return this.getDefaultDeviceInfo();
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;

    return {
      type: this.getDeviceType(width),
      platform: this.detectPlatform(),
      orientation: width > height ? 'landscape' : 'portrait',
      screen: this.getScreenInfo(),
      isTouchDevice,
      isStandalone,
      hasNotificationSupport: 'Notification' in window,
      hasCameraSupport: 'mediaDevices' in navigator && 'getUserMedia' in navigator.mediaDevices,
      hasShareSupport: 'share' in navigator,
      hasClipboardSupport: 'clipboard' in navigator,
    };
  }

  private getDefaultDeviceInfo(): DeviceInfo {
    return {
      type: 'desktop',
      platform: 'unknown',
      orientation: 'landscape',
      screen: {
        width: 1920,
        height: 1080,
        availWidth: 1920,
        availHeight: 1040,
        pixelRatio: 1,
        breakpoint: 'lg',
      },
      isTouchDevice: false,
      isStandalone: false,
      hasNotificationSupport: false,
      hasCameraSupport: false,
      hasShareSupport: false,
      hasClipboardSupport: false,
    };
  }

  private getDeviceType(width: number): DeviceType {
    if (width < this.config.breakpoints.sm) return 'mobile';
    if (width < this.config.breakpoints.lg) return 'tablet';
    if (width < this.config.breakpoints['2xl']) return 'desktop';
    return 'ultrawide';
  }

  private detectPlatform(): Platform {
    if (typeof navigator === 'undefined') return 'unknown';

    const userAgent = navigator.userAgent.toLowerCase();

    if (/iphone|ipad|ipod/.test(userAgent)) return 'ios';
    if (/android/.test(userAgent)) return 'android';
    if (/windows/.test(userAgent)) return 'windows';
    if (/macintosh|mac os x/.test(userAgent)) return 'macos';
    if (/linux/.test(userAgent)) return 'linux';

    return 'unknown';
  }

  private getScreenInfo(): ScreenInfo {
    if (typeof window === 'undefined') {
      return {
        width: 1920,
        height: 1080,
        availWidth: 1920,
        availHeight: 1040,
        pixelRatio: 1,
        breakpoint: 'lg',
      };
    }

    return {
      width: window.screen.width,
      height: window.screen.height,
      availWidth: window.screen.availWidth,
      availHeight: window.screen.availHeight,
      pixelRatio: window.devicePixelRatio || 1,
      breakpoint: this.calculateBreakpoint(),
    };
  }

  private calculateBreakpoint(): Breakpoint {
    if (typeof window === 'undefined') return 'lg';

    const width = window.innerWidth;

    if (width >= this.config.breakpoints['2xl']) return '2xl';
    if (width >= this.config.breakpoints.xl) return 'xl';
    if (width >= this.config.breakpoints.lg) return 'lg';
    if (width >= this.config.breakpoints.md) return 'md';
    if (width >= this.config.breakpoints.sm) return 'sm';
    return 'xs';
  }

  private handleResize(): void {
    this.deviceInfo = this.detectDevice();
    this.notifyListeners('resize');
  }

  private handleOrientationChange(): void {
    setTimeout(() => {
      this.deviceInfo = this.detectDevice();
      this.notifyListeners('orientation');
    }, 100);
  }

  private updateSafeAreaInsets(): void {
    if (typeof window === 'undefined') return;

    const style = getComputedStyle(document.documentElement);
    this.config.safeAreaInsets = {
      top: parseInt(style.getPropertyValue('env(safe-area-inset-top)') || '0', 10),
      bottom: parseInt(style.getPropertyValue('env(safe-area-inset-bottom)') || '0', 10),
      left: parseInt(style.getPropertyValue('env(safe-area-inset-left)') || '0', 10),
      right: parseInt(style.getPropertyValue('env(safe-area-inset-right)') || '0', 10),
    };
  }

  getDeviceInfo(): DeviceInfo {
    return { ...this.deviceInfo };
  }

  getConfig(): ResponsiveConfig {
    return { ...this.config };
  }

  getCurrentBreakpoint(): Breakpoint {
    return this.calculateBreakpoint();
  }

  getBreakpointWidth(breakpoint: Breakpoint): number {
    return this.config.breakpoints[breakpoint];
  }

  isBreakpoint(breakpoint: Breakpoint): boolean {
    const current = this.getCurrentBreakpoint();
    const breakpoints = Object.keys(this.config.breakpoints) as Breakpoint[];
    const currentIndex = breakpoints.indexOf(current);
    const targetIndex = breakpoints.indexOf(breakpoint);
    return currentIndex >= targetIndex;
  }

  isMobile(): boolean {
    return this.deviceInfo.type === 'mobile';
  }

  isTablet(): boolean {
    return this.deviceInfo.type === 'tablet';
  }

  isDesktop(): boolean {
    return this.deviceInfo.type === 'desktop' || this.deviceInfo.type === 'ultrawide';
  }

  isTouchDevice(): boolean {
    return this.deviceInfo.isTouchDevice;
  }

  isStandalone(): boolean {
    return this.deviceInfo.isStandalone;
  }

  isPortrait(): boolean {
    return this.deviceInfo.orientation === 'portrait';
  }

  isLandscape(): boolean {
    return this.deviceInfo.orientation === 'landscape';
  }

  getOrientation(): Orientation {
    return this.deviceInfo.orientation;
  }

  getPlatform(): Platform {
    return this.deviceInfo.platform;
  }

  isIOS(): boolean {
    return this.deviceInfo.platform === 'ios';
  }

  isAndroid(): boolean {
    return this.deviceInfo.platform === 'android';
  }

  getScreen(): ScreenInfo {
    return { ...this.deviceInfo.screen };
  }

  getWidth(): number {
    return typeof window !== 'undefined' ? window.innerWidth : 1920;
  }

  getHeight(): number {
    return typeof window !== 'undefined' ? window.innerHeight : 1080;
  }

  getPixelRatio(): number {
    return typeof window !== 'undefined' ? window.devicePixelRatio : 1;
  }

  getSafeAreaInsets(): SafeAreaInsets {
    return { ...this.config.safeAreaInsets };
  }

  getTouchTargetSize(): number {
    return this.config.touchTargetSize;
  }

  getContainerMaxWidth(breakpoint?: Breakpoint): string {
    const bp = breakpoint || this.getCurrentBreakpoint();
    return this.config.containerMaxWidths[bp];
  }

  getResponsiveValue<T>(values: Partial<Record<Breakpoint, T>>): T | undefined {
    const current = this.getCurrentBreakpoint();
    const breakpoints = Object.keys(this.config.breakpoints) as Breakpoint[];
    const currentIndex = breakpoints.indexOf(current);

    for (let i = currentIndex; i >= 0; i--) {
      const bp = breakpoints[i];
      if (values[bp] !== undefined) {
        return values[bp];
      }
    }

    return undefined;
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
      window.removeEventListener('resize', this.handleResize.bind(this));
      window.removeEventListener('orientationchange', this.handleOrientationChange.bind(this));
    }
    this.listeners.clear();
  }
}

export const createResponsiveManager = (config?: Partial<ResponsiveConfig>): ResponsiveManager => {
  return new ResponsiveManager(config);
};

export const responsiveManager = createResponsiveManager();

// ============================================================
// PDFWorld Mobile - Core Types
// ============================================================

// ============================================================
// Responsive Design Types
// ============================================================

export type Breakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
export type DeviceType = 'mobile' | 'tablet' | 'desktop' | 'ultrawide';
export type Orientation = 'portrait' | 'landscape';
export type Platform = 'ios' | 'android' | 'windows' | 'macos' | 'linux' | 'unknown';

export interface DeviceInfo {
  type: DeviceType;
  platform: Platform;
  orientation: Orientation;
  screen: ScreenInfo;
  isTouchDevice: boolean;
  isStandalone: boolean;
  hasNotificationSupport: boolean;
  hasCameraSupport: boolean;
  hasShareSupport: boolean;
  hasClipboardSupport: boolean;
}

export interface ScreenInfo {
  width: number;
  height: number;
  availWidth: number;
  availHeight: number;
  pixelRatio: number;
  breakpoint: Breakpoint;
}

export interface ResponsiveConfig {
  breakpoints: Record<Breakpoint, number>;
  touchTargetSize: number;
  safeAreaInsets: SafeAreaInsets;
  containerMaxWidths: Record<Breakpoint, string>;
}

export interface SafeAreaInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

// ============================================================
// PWA Types
// ============================================================

export interface PWAConfig {
  name: string;
  shortName: string;
  description: string;
  startUrl: string;
  display: 'standalone' | 'fullscreen' | 'minimal-ui' | 'browser';
  orientation: 'any' | 'natural' | 'landscape' | 'portrait';
  themeColor: string;
  backgroundColor: string;
  icons: PWAIcon[];
  shortcuts: PWAShortcut[];
  categories: string[];
}

export interface PWAIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: 'any' | 'maskable' | 'monochrome' | 'any maskable';
}

export interface PWAShortcut {
  name: string;
  shortName?: string;
  url: string;
  icons?: PWAIcon[];
  description?: string;
}

export interface InstallPrompt {
  platform: Platform;
  canInstall: boolean;
  isInstalled: boolean;
  install: () => Promise<boolean>;
  dismiss: () => void;
}

// ============================================================
// Service Worker Types
// ============================================================

export type CacheStrategy = 'cache-first' | 'network-first' | 'stale-while-revalidate' | 'network-only' | 'cache-only';

export interface ServiceWorkerConfig {
  scope: string;
  updateViaCache: 'imports' | 'all' | 'none';
  cacheStrategies: CacheStrategyConfig[];
}

export interface CacheStrategyConfig {
  pattern: string;
  strategy: CacheStrategy;
  cacheName: string;
  maxAge?: number;
  maxEntries?: number;
  expiration?: CacheExpirationConfig;
}

export interface CacheExpirationConfig {
  maxAgeSeconds: number;
  maxEntries: number;
}

export interface OfflineEvent {
  type: 'online' | 'offline';
  timestamp: Date;
  pendingActions: number;
}

// ============================================================
// Offline Types
// ============================================================

export interface OfflineConfig {
  enabled: boolean;
  maxStorageSize: number;
  syncInterval: number;
  backgroundSync: boolean;
}

export interface CachedDocument {
  id: string;
  name: string;
  type: string;
  size: number;
  lastModified: Date;
  cachedAt: Date;
  expiresAt: Date;
  data: Blob;
}

export interface OfflineActionPayload {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
}

export interface OfflineAction {
  id: string;
  type: string;
  payload: OfflineActionPayload;
  timestamp: Date;
  retryCount: number;
  maxRetries: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
}

export interface SyncStatus {
  isOnline: boolean;
  pendingActions: number;
  lastSyncAt?: Date;
  syncInProgress: boolean;
}

// ============================================================
// Accessibility Types
// ============================================================

export type AccessibilityLevel = 'A' | 'AA' | 'AAA';

export interface AccessibilityConfig {
  level: AccessibilityLevel;
  enableKeyboardNavigation: boolean;
  enableScreenReader: boolean;
  enableHighContrast: boolean;
  enableReducedMotion: boolean;
  enableFocusVisible: boolean;
  ariaLiveRegion: 'polite' | 'assertive' | 'off';
}

export interface ARIAConfig {
  role?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  ariaHidden?: boolean;
  ariaExpanded?: boolean;
  ariaSelected?: boolean;
  ariaChecked?: boolean;
  ariaDisabled?: boolean;
  ariaRequired?: boolean;
  ariaInvalid?: boolean;
  ariaLive?: 'polite' | 'assertive' | 'off';
  ariaAtomic?: boolean;
  ariaBusy?: boolean;
  ariaControls?: string;
  ariaOwns?: string;
  ariaFlowTo?: string;
  ariaPosInSet?: number;
  ariaSetSize?: number;
  ariaValueNow?: number;
  ariaValueMin?: number;
  ariaValueMax?: number;
  ariaValueText?: string;
  ariaOrientation?: 'horizontal' | 'vertical' | 'undefined';
  ariaMultiselectable?: boolean;
  ariaMultiline?: boolean;
  ariaPlaceholder?: string;
  ariaRelevant?: 'additions' | 'removals' | 'text' | 'all' | 'additions text';
  tabIndex?: number;
}

export interface FocusTrap {
  container: HTMLElement;
  firstFocusable: HTMLElement;
  lastFocusable: HTMLElement;
  restoreFocus?: HTMLElement;
}

export interface SkipLink {
  id: string;
  label: string;
  target: string;
}

// ============================================================
// Gesture Types
// ============================================================

export type GestureType = 'tap' | 'double-tap' | 'long-press' | 'swipe' | 'pinch' | 'rotate' | 'pan';

export interface GestureConfig {
  enableSwipe: boolean;
  enablePinch: boolean;
  enableRotate: boolean;
  enableLongPress: boolean;
  swipeThreshold: number;
  longPressDelay: number;
}

export interface GestureEvent {
  type: GestureType;
  target: HTMLElement;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  deltaX: number;
  deltaY: number;
  duration: number;
  velocity: number;
  scale?: number;
  rotation?: number;
}

export interface SwipeDirection {
  direction: 'left' | 'right' | 'up' | 'down';
  distance: number;
  velocity: number;
}

// ============================================================
// Theme Types
// ============================================================

export type ThemeMode = 'light' | 'dark' | 'system';
export type ColorScheme = 'light' | 'dark' | 'no-preference';

export interface ThemeConfig {
  mode: ThemeMode;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  errorColor: string;
  warningColor: string;
  successColor: string;
  infoColor: string;
  textPrimary: string;
  textSecondary: string;
  borderColor: string;
  borderRadius: string;
  fontFamily: string;
}

export interface ThemeContext {
  mode: ThemeMode;
  resolvedMode: 'light' | 'dark';
  config: ThemeConfig;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  systemPreference: ColorScheme;
}

// ============================================================
// Notification Types
// ============================================================

export type NotificationType = 
  | 'conversion_complete'
  | 'ocr_complete'
  | 'ai_complete'
  | 'benchmark_complete'
  | 'system_maintenance'
  | 'update_available'
  | 'share_received'
  | 'sync_complete'
  | 'error'
  | 'reminder';

export interface NotificationConfig {
  enabled: boolean;
  permission: NotificationPermission;
  types: NotificationTypeConfig[];
}

export interface NotificationTypeConfig {
  type: NotificationType;
  enabled: boolean;
  sound: boolean;
  vibrate: boolean;
  persistent: boolean;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  image?: string;
  tag?: string;
  data?: unknown;
  actions?: NotificationAction[];
  timestamp: Date;
  read: boolean;
}

export interface NotificationAction {
  action: string;
  title: string;
  icon?: string;
}

// ============================================================
// File System Types
// ============================================================

export interface FileSystemConfig {
  enableNativePicker: boolean;
  enableDirectoryUpload: boolean;
  enableDragDrop: boolean;
  enableClipboard: boolean;
  enableShareAPI: boolean;
  maxFileSize: number;
  allowedTypes: string[];
}

export interface FilePickerOptions {
  multiple?: boolean;
  accept?: string[];
  directory?: boolean;
}

export interface ShareData {
  title?: string;
  text?: string;
  url?: string;
  files?: File[];
}

export interface ClipboardData {
  types: string[];
  files: File[];
  text: string;
  html: string;
}

// ============================================================
// Shortcut Types
// ============================================================

export interface KeyboardShortcut {
  id: string;
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  meta?: boolean;
  description: string;
  action: () => void;
  context?: string;
}

export interface QuickAction {
  id: string;
  name: string;
  icon: string;
  action: () => void;
  shortcut?: string;
  category: string;
}

// ============================================================
// Performance Types
// ============================================================

export interface PerformanceMetrics {
  lcp: number;
  fid: number;
  cls: number;
  fcp: number;
  ttfb: number;
  tti: number;
}

export interface LighthouseScore {
  performance: number;
  accessibility: number;
  bestPractices: number;
  seo: number;
  pwa: number;
}

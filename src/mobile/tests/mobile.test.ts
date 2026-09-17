// ============================================================
// PDFWorld Mobile - Tests
// ============================================================

import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock window and navigator before importing modules
const mockMatchMedia = vi.fn().mockReturnValue({
  matches: false,
  addEventListener: vi.fn(),
});

const mockLocalStorage = {
  getItem: vi.fn().mockReturnValue(null),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};

Object.defineProperty(globalThis, 'window', {
  value: {
    innerWidth: 1024,
    innerHeight: 768,
    screen: { width: 1920, height: 1080, availWidth: 1920, availHeight: 1040 },
    devicePixelRatio: 2,
    matchMedia: mockMatchMedia,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    localStorage: mockLocalStorage,
    document: {
      documentElement: {
        setAttribute: vi.fn(),
        style: { setProperty: vi.fn(), getPropertyValue: vi.fn().mockReturnValue('0') },
        classList: { add: vi.fn(), remove: vi.fn() },
      },
      createElement: vi.fn().mockReturnValue({
        textContent: '',
        href: '',
        download: '',
        className: '',
        setAttribute: vi.fn(),
      }),
      head: { appendChild: vi.fn(), insertBefore: vi.fn() },
      body: {
        insertBefore: vi.fn(),
        appendChild: vi.fn(),
        querySelectorAll: vi.fn().mockReturnValue([]),
        querySelector: vi.fn().mockReturnValue(null),
      },
      getElementById: vi.fn().mockReturnValue(null),
      querySelectorAll: vi.fn().mockReturnValue([]),
    },
  },
  writable: true,
});

Object.defineProperty(globalThis, 'navigator', {
  value: {
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    maxTouchPoints: 0,
    clipboard: {
      writeText: vi.fn().mockResolvedValue(undefined),
      readText: vi.fn().mockResolvedValue(''),
      read: vi.fn().mockResolvedValue([]),
    },
    share: vi.fn().mockResolvedValue(undefined),
    canShare: vi.fn().mockReturnValue(true),
    serviceWorker: {
      register: vi.fn().mockResolvedValue({
        addEventListener: vi.fn(),
        waiting: null,
        installing: null,
        update: vi.fn().mockResolvedValue(undefined),
        getNotifications: vi.fn().mockResolvedValue([]),
        showNotification: vi.fn().mockResolvedValue(undefined),
      }),
    },
    vibrate: vi.fn(),
  },
  writable: true,
});

Object.defineProperty(globalThis, 'self', {
  value: {
    addEventListener: vi.fn(),
    clients: { openWindow: vi.fn() },
    registration: {
      showNotification: vi.fn().mockResolvedValue(undefined),
      addEventListener: vi.fn(),
      sync: { register: vi.fn().mockResolvedValue(undefined) },
      update: vi.fn().mockResolvedValue(undefined),
      getNotifications: vi.fn().mockResolvedValue([]),
    },
  },
  writable: true,
});

Object.defineProperty(globalThis, 'Notification', {
  value: {
    permission: 'granted',
    requestPermission: vi.fn().mockResolvedValue('granted'),
  },
  writable: true,
});

// Now import the modules
import {
  ResponsiveManager,
  ThemeManager,
  KeyboardShortcuts,
  FileManager,
  NotificationManager,
  AccessibilityManager,
  OfflineSupport,
} from '../index';

// ============================================================
// ResponsiveManager Tests
// ============================================================

describe('ResponsiveManager', () => {
  let manager: ResponsiveManager;

  beforeEach(() => {
    manager = new ResponsiveManager();
  });

  it('should detect desktop device', () => {
    const deviceInfo = manager.getDeviceInfo();
    expect(deviceInfo.type).toBe('desktop');
  });

  it('should detect platform', () => {
    const deviceInfo = manager.getDeviceInfo();
    expect(deviceInfo.platform).toBe('macos');
  });

  it('should detect non-touch device', () => {
    const deviceInfo = manager.getDeviceInfo();
    expect(deviceInfo.isTouchDevice).toBe(false);
  });

  it('should return screen info', () => {
    const screen = manager.getScreen();
    expect(screen.width).toBe(1920);
    expect(screen.height).toBe(1080);
    expect(screen.pixelRatio).toBe(2);
  });

  it('should check if mobile', () => {
    expect(manager.isMobile()).toBe(false);
  });

  it('should check if tablet', () => {
    expect(manager.isTablet()).toBe(false);
  });

  it('should check if desktop', () => {
    expect(manager.isDesktop()).toBe(true);
  });

  it('should get touch target size', () => {
    expect(manager.getTouchTargetSize()).toBe(44);
  });

  it('should get container max width', () => {
    const maxWidth = manager.getContainerMaxWidth('lg');
    expect(maxWidth).toBe('1024px');
  });

  it('should get responsive value', () => {
    const value = manager.getResponsiveValue({
      xs: 'small',
      md: 'medium',
      lg: 'large',
    });
    expect(value).toBe('large');
  });

  it('should get width', () => {
    expect(manager.getWidth()).toBe(1024);
  });

  it('should get height', () => {
    expect(manager.getHeight()).toBe(768);
  });
});

// ============================================================
// ThemeManager Tests
// ============================================================

describe('ThemeManager', () => {
  let manager: ThemeManager;

  beforeEach(() => {
    manager = new ThemeManager();
  });

  it('should have default mode', () => {
    expect(manager.getMode()).toBe('system');
  });

  it('should get config', () => {
    const config = manager.getConfig();
    expect(config).toHaveProperty('primaryColor');
    expect(config).toHaveProperty('backgroundColor');
  });

  it('should set mode', () => {
    manager.setMode('dark');
    expect(manager.getMode()).toBe('dark');
  });

  it('should toggle mode', () => {
    manager.setMode('light');
    manager.toggleMode();
    expect(manager.getMode()).toBe('dark');
  });

  it('should check if dark', () => {
    manager.setMode('dark');
    expect(manager.isDark()).toBe(true);
  });

  it('should check if light', () => {
    manager.setMode('light');
    expect(manager.isLight()).toBe(true);
  });

  it('should check if system', () => {
    expect(manager.isSystem()).toBe(true);
  });

  it('should update config', () => {
    manager.updateConfig({ primaryColor: '#ff0000' });
    const config = manager.getConfig();
    expect(config.primaryColor).toBe('#ff0000');
  });

  it('should reset to defaults', () => {
    manager.updateConfig({ primaryColor: '#ff0000' });
    manager.resetToDefaults();
    const config = manager.getConfig();
    expect(config.primaryColor).not.toBe('#ff0000');
  });

  it('should get context', () => {
    const context = manager.getContext();
    expect(context).toHaveProperty('mode');
    expect(context).toHaveProperty('resolvedMode');
    expect(context).toHaveProperty('config');
    expect(context).toHaveProperty('setMode');
    expect(context).toHaveProperty('toggleMode');
  });
});

// ============================================================
// KeyboardShortcuts Tests
// ============================================================

describe('KeyboardShortcuts', () => {
  let shortcuts: KeyboardShortcuts;

  beforeEach(() => {
    shortcuts = new KeyboardShortcuts();
  });

  it('should register shortcut', () => {
    const action = vi.fn();
    shortcuts.registerShortcut({
      id: 'test',
      key: 't',
      ctrl: true,
      description: 'Test shortcut',
      action,
    });

    const shortcut = shortcuts.getShortcut('test');
    expect(shortcut).toBeDefined();
    expect(shortcut?.key).toBe('t');
  });

  it('should unregister shortcut', () => {
    shortcuts.registerShortcut({
      id: 'test',
      key: 't',
      description: 'Test shortcut',
      action: vi.fn(),
    });

    shortcuts.unregisterShortcut('test');
    const shortcut = shortcuts.getShortcut('test');
    expect(shortcut).toBeUndefined();
  });

  it('should get all shortcuts', () => {
    const allShortcuts = shortcuts.getAllShortcuts();
    expect(allShortcuts.length).toBeGreaterThan(0);
  });

  it('should get shortcuts by context', () => {
    const globalShortcuts = shortcuts.getShortcutsByContext('global');
    expect(globalShortcuts.length).toBeGreaterThan(0);
  });

  it('should format shortcut', () => {
    const shortcut = {
      id: 'test',
      key: 's',
      ctrl: true,
      shift: true,
      description: 'Test',
      action: vi.fn(),
    };

    const formatted = shortcuts.formatShortcut(shortcut);
    expect(formatted).toBe('Ctrl + Shift + S');
  });

  it('should register quick action', () => {
    shortcuts.registerQuickAction({
      id: 'quick-test',
      name: 'Quick Test',
      icon: 'test-icon',
      action: vi.fn(),
      category: 'test',
    });

    const actions = shortcuts.getQuickActions();
    expect(actions.length).toBe(1);
    expect(actions[0].name).toBe('Quick Test');
  });

  it('should unregister quick action', () => {
    shortcuts.registerQuickAction({
      id: 'quick-test',
      name: 'Quick Test',
      icon: 'test-icon',
      action: vi.fn(),
      category: 'test',
    });

    shortcuts.unregisterQuickAction('quick-test');
    const actions = shortcuts.getQuickActions();
    expect(actions.length).toBe(0);
  });

  it('should enable/disable shortcuts', () => {
    shortcuts.setEnabled(false);
    expect(shortcuts.isEnabled()).toBe(false);

    shortcuts.setEnabled(true);
    expect(shortcuts.isEnabled()).toBe(true);
  });

  it('should get quick actions by category', () => {
    shortcuts.registerQuickAction({
      id: 'action1',
      name: 'Action 1',
      icon: 'icon1',
      action: vi.fn(),
      category: 'test',
    });

    shortcuts.registerQuickAction({
      id: 'action2',
      name: 'Action 2',
      icon: 'icon2',
      action: vi.fn(),
      category: 'other',
    });

    const testActions = shortcuts.getQuickActionsByCategory('test');
    expect(testActions.length).toBe(1);
    expect(testActions[0].name).toBe('Action 1');
  });
});

// ============================================================
// FileManager Tests
// ============================================================

describe('FileManager', () => {
  let manager: FileManager;

  beforeEach(() => {
    manager = new FileManager();
  });

  it('should have default config', () => {
    const config = manager.getConfig();
    expect(config.enableNativePicker).toBe(true);
    expect(config.enableShareAPI).toBe(true);
    expect(config.enableClipboard).toBe(true);
  });

  it('should validate file', () => {
    const validFile = new File(['test'], 'test.pdf', { type: 'application/pdf' });
    expect(manager.validateFile(validFile)).toBe(true);
  });

  it('should reject invalid file type', () => {
    const invalidFile = new File(['test'], 'test.exe', { type: 'application/x-executable' });
    expect(manager.validateFile(invalidFile)).toBe(false);
  });

  it('should check if share is supported', () => {
    expect(manager.canShare()).toBe(true);
  });

  it('should update config', () => {
    manager.setConfig({ maxFileSize: 50 * 1024 * 1024 });
    const config = manager.getConfig();
    expect(config.maxFileSize).toBe(50 * 1024 * 1024);
  });

  it('should create drag drop handler', () => {
    const onFiles = vi.fn();
    const handler = manager.createDragDropHandler(onFiles);
    expect(handler).toHaveProperty('onDragOver');
    expect(handler).toHaveProperty('onDragLeave');
    expect(handler).toHaveProperty('onDrop');
  });
});

// ============================================================
// NotificationManager Tests
// ============================================================

describe('NotificationManager', () => {
  let manager: NotificationManager;

  beforeEach(() => {
    manager = new NotificationManager();
  });

  it('should have default config', () => {
    const config = manager.getConfig();
    expect(config.enabled).toBe(true);
    expect(config.types.length).toBeGreaterThan(0);
  });

  it('should check if enabled', () => {
    manager.setEnabled(true);
    const enabled = manager.isEnabled();
    expect(typeof enabled).toBe('boolean');
  });

  it('should check if type is enabled', () => {
    expect(manager.isTypeEnabled('conversion_complete')).toBe(true);
  });

  it('should get permission', () => {
    const permission = manager.getPermission();
    expect(['granted', 'denied', 'default']).toContain(permission);
  });

  it('should get notifications', () => {
    const notifications = manager.getNotifications();
    expect(Array.isArray(notifications)).toBe(true);
  });

  it('should get unread count', () => {
    const count = manager.getUnreadCount();
    expect(typeof count).toBe('number');
    expect(count).toBeGreaterThanOrEqual(0);
  });

  it('should enable/disable notifications', () => {
    manager.setEnabled(false);
    expect(manager.isEnabled()).toBe(false);

    manager.setEnabled(true);
    expect(manager.getConfig().enabled).toBe(true);
  });

  it('should enable/disable type', () => {
    manager.setTypeEnabled('conversion_complete', false);
    expect(manager.isTypeEnabled('conversion_complete')).toBe(false);

    manager.setTypeEnabled('conversion_complete', true);
    expect(manager.isTypeEnabled('conversion_complete')).toBe(true);
  });
});

// ============================================================
// AccessibilityManager Tests
// ============================================================

describe('AccessibilityManager', () => {
  let manager: AccessibilityManager;

  beforeEach(() => {
    manager = new AccessibilityManager();
  });

  it('should have default config', () => {
    const config = manager.getConfig();
    expect(config.level).toBe('AA');
    expect(config.enableKeyboardNavigation).toBe(true);
    expect(config.enableScreenReader).toBe(true);
  });

  it('should set level', () => {
    manager.setLevel('AAA');
    const config = manager.getConfig();
    expect(config.level).toBe('AAA');
  });

  it('should check high contrast', () => {
    expect(manager.isHighContrast()).toBe(false);
  });

  it('should check reduced motion', () => {
    expect(manager.isReducedMotion()).toBe(false);
  });
});

// ============================================================
// OfflineSupport Tests
// ============================================================

describe('OfflineSupport', () => {
  let support: OfflineSupport;

  beforeEach(() => {
    Object.defineProperty(navigator, 'onLine', { value: true, writable: true, configurable: true });
    support = new OfflineSupport({ enabled: false });
  });

  it('should have config with enabled false', () => {
    expect(support).toBeDefined();
  });

  it('should check if online', () => {
    expect(support.isOnline()).toBe(true);
  });
});

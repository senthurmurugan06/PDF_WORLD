// ============================================================
// PDFWorld Mobile - Test Setup
// ============================================================

import { vi } from 'vitest';

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn().mockReturnValue(null),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
  length: 0,
  key: vi.fn().mockReturnValue(null),
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// Mock navigator.share
Object.defineProperty(navigator, 'share', {
  writable: true,
  value: vi.fn().mockResolvedValue(undefined),
});

// Mock navigator.canShare
Object.defineProperty(navigator, 'canShare', {
  writable: true,
  value: vi.fn().mockReturnValue(true),
});

// Mock navigator.clipboard
Object.defineProperty(navigator, 'clipboard', {
  value: {
    writeText: vi.fn().mockResolvedValue(undefined),
    readText: vi.fn().mockResolvedValue(''),
    read: vi.fn().mockResolvedValue([]),
  },
});

// Mock navigator.serviceWorker
Object.defineProperty(navigator, 'serviceWorker', {
  value: {
    register: vi.fn().mockResolvedValue({
      addEventListener: vi.fn(),
      waiting: null,
      installing: null,
      update: vi.fn().mockResolvedValue(undefined),
      getNotifications: vi.fn().mockResolvedValue([]),
      showNotification: vi.fn().mockResolvedValue(undefined),
      sync: { register: vi.fn().mockResolvedValue(undefined) },
    }),
    ready: Promise.resolve({
      showNotification: vi.fn().mockResolvedValue(undefined),
    }),
  },
});

// Mock Notification
Object.defineProperty(window, 'Notification', {
  writable: true,
  configurable: true,
  value: {
    permission: 'granted',
    requestPermission: vi.fn().mockResolvedValue('granted'),
  },
});

// Also ensure the global Notification is the same
Object.defineProperty(globalThis, 'Notification', {
  writable: true,
  configurable: true,
  value: {
    permission: 'granted',
    requestPermission: vi.fn().mockResolvedValue('granted'),
  },
});

// Mock indexedDB
Object.defineProperty(window, 'indexedDB', {
  value: {
    open: vi.fn().mockReturnValue({
      onerror: null,
      onsuccess: null,
      onupgradeneeded: null,
      result: {
        transaction: vi.fn().mockReturnValue({
          objectStore: vi.fn().mockReturnValue({
            put: vi.fn().mockReturnValue({ onsuccess: null, onerror: null }),
            get: vi.fn().mockReturnValue({ onsuccess: null, onerror: null }),
            delete: vi.fn().mockReturnValue({ onsuccess: null, onerror: null }),
            getAll: vi.fn().mockReturnValue({ onsuccess: null, onerror: null }),
            clear: vi.fn().mockReturnValue({ onsuccess: null, onerror: null }),
            createIndex: vi.fn(),
          }),
          objectStoreNames: { contains: vi.fn().mockReturnValue(false) },
          oncomplete: null,
          onerror: null,
        }),
        objectStoreNames: { contains: vi.fn().mockReturnValue(false) },
        createObjectStore: vi.fn().mockReturnValue({ createIndex: vi.fn() }),
        close: vi.fn(),
      },
    }),
  },
});

// Mock crypto.randomUUID
Object.defineProperty(crypto, 'randomUUID', {
  writable: true,
  value: vi.fn().mockReturnValue('test-uuid-123'),
});

// Mock self (for service worker context)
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

// Mock showSaveFilePicker
Object.defineProperty(window, 'showSaveFilePicker', {
  writable: true,
  value: vi.fn(),
});

// Mock showDirectoryPicker
Object.defineProperty(window, 'showDirectoryPicker', {
  writable: true,
  value: vi.fn(),
});

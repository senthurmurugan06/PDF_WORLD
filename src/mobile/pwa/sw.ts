// ============================================================
// PDFWorld Mobile - Service Worker
// ============================================================

// Service Worker context type declarations (webworker lib unavailable with DOM)
interface SWExtendableEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

interface SWFetchEvent extends Event {
  readonly request: Request;
  respondWith(response: Response | Promise<Response>): void;
}

interface SWMessageEvent extends MessageEvent {
  waitUntil(promise: Promise<unknown>): void;
}

interface SWPushEvent extends Event {
  readonly data: { json(): any } | null;
  waitUntil(promise: Promise<unknown>): void;
}

interface SWNotificationEvent extends Event {
  readonly notification: { close(): void; readonly data: any };
  readonly action: string;
  waitUntil(promise: Promise<unknown>): void;
}

interface SWSyncEvent extends Event {
  readonly tag: string;
  waitUntil(promise: Promise<unknown>): void;
}

// Extend Window interface for service worker globals
interface ServiceWorkerWindow {
  skipWaiting(): Promise<void>;
  readonly clients: {
    openWindow(url: string): Promise<unknown>;
    claim(): Promise<void>;
  };
  readonly registration: {
    showNotification(title: string, options?: NotificationOptions): Promise<void>;
  };
}

declare global {
  interface Window extends ServiceWorkerWindow {}
  interface WindowEventMap {
    install: SWExtendableEvent;
    activate: SWExtendableEvent;
    fetch: SWFetchEvent;
    push: SWPushEvent;
    notificationclick: SWNotificationEvent;
    sync: SWSyncEvent;
  }
  var clients: {
    openWindow(url: string): Promise<unknown>;
  };
}

const STATIC_CACHE = 'pdfworld-static-v1';
const DYNAMIC_CACHE = 'pdfworld-dynamic-v1';
const OFFLINE_CACHE = 'pdfworld-offline-v1';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-72x72.png',
  '/icons/icon-96x96.png',
  '/icons/icon-128x128.png',
  '/icons/icon-144x144.png',
  '/icons/icon-152x152.png',
  '/icons/icon-192x192.png',
  '/icons/icon-384x384.png',
  '/icons/icon-512x512.png',
  '/offline.html',
];

const API_CACHE_PATTERNS = [
  /^https:\/\/api\.pdfworld\.com\/v1\/health/,
  /^https:\/\/api\.pdfworld\.com\/v1\/document\/info/,
];

self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      console.log('[SW] Caching static assets');
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== STATIC_CACHE && name !== DYNAMIC_CACHE && name !== OFFLINE_CACHE)
          .map((name) => {
            console.log('[SW] Deleting old cache:', name);
            return caches.delete(name);
          })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;

  if (url.origin === self.location.origin) {
    event.respondWith(handleStaticRequest(request));
  } else if (API_CACHE_PATTERNS.some((pattern) => pattern.test(request.url))) {
    event.respondWith(handleAPIRequest(request));
  } else if (request.destination === 'image') {
    event.respondWith(handleImageRequest(request));
  } else if (request.destination === 'font') {
    event.respondWith(handleFontRequest(request));
  } else {
    event.respondWith(handleDynamicRequest(request));
  }
});

async function handleStaticRequest(request: Request): Promise<Response> {
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(STATIC_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    return (await caches.match('/offline.html')) || new Response('Offline', { status: 503 });
  }
}

async function handleAPIRequest(request: Request): Promise<Response> {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    return new Response(JSON.stringify({ error: 'Offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

async function handleImageRequest(request: Request): Promise<Response> {
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    return new Response('', { status: 404 });
  }
}

async function handleFontRequest(request: Request): Promise<Response> {
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    return new Response('', { status: 404 });
  }
}

async function handleDynamicRequest(request: Request): Promise<Response> {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    return (await caches.match('/offline.html')) || new Response('Offline', { status: 503 });
  }
}

self.addEventListener('message', ((event: SWMessageEvent) => {
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data.type === 'CACHE_URLS') {
    event.waitUntil(
      caches.open(DYNAMIC_CACHE).then((cache) => {
        return cache.addAll(event.data.urls);
      })
    );
  }

  if (event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((name) => caches.delete(name))
        );
      })
    );
  }

  if (event.data.type === 'GET_CACHE_STATUS') {
    event.waitUntil(
      caches.keys().then(async (cacheNames) => {
        const status = {
          caches: cacheNames,
          staticCache: await caches.match(STATIC_CACHE) !== undefined,
          dynamicCache: await caches.match(DYNAMIC_CACHE) !== undefined,
        };
        event.source?.postMessage({ type: 'CACHE_STATUS', status });
      })
    );
  }
}) as EventListener);

self.addEventListener('push', (event) => {
  if (!event.data) return;

  const data = event.data.json();

  const options = {
    body: data.body || 'New notification from PDFWorld',
    icon: data.icon || '/icons/icon-192x192.png',
    badge: data.badge || '/icons/badge-72x72.png',
    vibrate: data.vibrate || [200],
    data: data.data || {},
    actions: data.actions || [],
    tag: data.tag || 'pdfworld-notification',
    renotify: true,
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'PDFWorld', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const action = event.action;
  const data = event.notification.data;

  if (action === 'open') {
    event.waitUntil(clients.openWindow(data.url || '/'));
  } else if (action === 'dismiss') {
    // Just close the notification
  } else {
    event.waitUntil(clients.openWindow(data.url || '/'));
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync') {
    event.waitUntil(doBackgroundSync());
  }
});

async function doBackgroundSync(): Promise<void> {
  try {
    const cache = await caches.open(DYNAMIC_CACHE);
    const requests = await cache.keys();

    for (const request of requests) {
      try {
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(request, response);
        }
      } catch (error) {
        console.error('[SW] Background sync failed for:', request.url);
      }
    }
  } catch (error) {
    console.error('[SW] Background sync error:', error);
  }
}

/* Ace2Examz PWA + push notification service worker. */
const BUILD_VERSION = '__BUILD_VERSION__';
const CACHE_PREFIX = 'ace2examz';
const PRECACHE = `${CACHE_PREFIX}-precache-${BUILD_VERSION}`;
const RUNTIME = `${CACHE_PREFIX}-runtime-${BUILD_VERSION}`;
const FONT_CACHE = `${CACHE_PREFIX}-fonts-v1`;
const APP_SHELL = '/index.html';
const PRECACHE_ASSETS = __PRECACHE_ASSETS__;

const cacheResponse = (response) =>
  response && (response.ok || response.type === 'opaque');

const trimCache = async (cacheName, maximumEntries) => {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - maximumEntries)).map((key) => cache.delete(key)));
};

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(PRECACHE);
    await Promise.allSettled(
      PRECACHE_ASSETS.map(async (url) => {
        const response = await fetch(url, { cache: 'reload' });
        if (cacheResponse(response)) await cache.put(url, response);
      })
    );
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const versionedCachePrefix = `${CACHE_PREFIX}-`;
    const currentVersion = BUILD_VERSION;
    const previousVersions = [...new Set(
      names
        .filter((name) => name.startsWith(`${CACHE_PREFIX}-precache-`) || name.startsWith(`${CACHE_PREFIX}-runtime-`))
        .map((name) => name.slice(name.lastIndexOf('-') + 1))
        .filter((version) => version !== currentVersion)
    )].slice(-2);
    const retainedCaches = new Set([
      PRECACHE,
      RUNTIME,
      FONT_CACHE,
      ...previousVersions.flatMap((version) => [
        `${CACHE_PREFIX}-precache-${version}`,
        `${CACHE_PREFIX}-runtime-${version}`,
      ]),
    ]);

    await Promise.all(
      names
        .filter((name) => name.startsWith(versionedCachePrefix) && !retainedCaches.has(name))
        .map((name) => caches.delete(name))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

const networkFirstNavigation = async (request) => {
  try {
    const response = await fetch(request);
    if (cacheResponse(response)) {
      const cache = await caches.open(RUNTIME);
      await cache.put(APP_SHELL, response.clone());
    }
    return response;
  } catch {
    return (
      await caches.match(APP_SHELL) ||
      await caches.match('/') ||
      await caches.match('/offline.html') ||
      Response.error()
    );
  }
};

const cacheFirst = async (request) => {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (cacheResponse(response)) {
    const cache = await caches.open(RUNTIME);
    await cache.put(request, response.clone());
    await trimCache(RUNTIME, 120);
  }
  return response;
};

const staleWhileRevalidate = async (request) => {
  const cache = await caches.open(FONT_CACHE);
  const cached = await cache.match(request);
  const fresh = fetch(request)
    .then(async (response) => {
      if (cacheResponse(response)) {
        await cache.put(request, response.clone());
        await trimCache(FONT_CACHE, 20);
      }
      return response;
    })
    .catch(() => null);

  return cached || (await fresh) || Response.error();
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (url.origin === self.location.origin) {
    if (
      url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/socket.io/') ||
      url.pathname.startsWith('/uploads/')
    ) return;

    if (request.mode === 'navigate') {
      event.respondWith(networkFirstNavigation(request));
      return;
    }

    if (['script', 'style', 'font', 'image'].includes(request.destination)) {
      event.respondWith(cacheFirst(request));
    }
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(request));
  }
});

const safeNotificationUrl = (candidate) => {
  try {
    const url = new URL(candidate || '/', self.location.origin);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : self.location.origin;
  } catch {
    return self.location.origin;
  }
};

self.addEventListener('push', (event) => {
  if (!event.data) return;

  event.waitUntil((async () => {
    let payload = {};
    try { payload = event.data.json(); } catch { payload = { data: { body: event.data.text() } }; }

    const notification = payload.notification || {};
    const data = payload.data || {};
    const title = notification.title || data.title || 'Ace2Examz';
    const image = notification.image || data.image || data.imageUrl;
    const target = payload.fcmOptions?.link || data.link || data.click_action || '/';
    const options = {
      body: notification.body || data.body || '',
      icon: notification.icon || data.icon || '/Glossy A2 Science Achievement Emblem.png',
      badge: '/icons/badge-72x72.png',
      image,
      tag: data.tag || undefined,
      data: { ...data, url: safeNotificationUrl(target) },
    };

    const silent = notification.silent === true || notification.silent === 'true' || data.silent === 'true';
    options.silent = silent;
    if (!silent) {
      const vibration = notification.vibrate || data.vibrate;
      if (Array.isArray(vibration)) options.vibrate = vibration.map(Number).filter(Number.isFinite);
    }

    if (!options.image) delete options.image;
    if (!options.tag) delete options.tag;
    await self.registration.showNotification(title, options);
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = safeNotificationUrl(event.notification.data?.url);

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const targetIsSameOrigin = new URL(target).origin === self.location.origin;
    const sameOriginWindow = targetIsSameOrigin
      ? windows.find((client) => new URL(client.url).origin === self.location.origin)
      : null;
    if (sameOriginWindow) {
      await sameOriginWindow.navigate(target);
      return sameOriginWindow.focus();
    }
    return self.clients.openWindow(target);
  })());
});

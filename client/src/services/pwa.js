let registrationPromise = null;
let reloadAfterUpdate = false;

const canUseServiceWorker = () =>
  import.meta.env.PROD &&
  'serviceWorker' in navigator &&
  (window.isSecureContext || ['localhost', '127.0.0.1'].includes(window.location.hostname));

const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));

/**
 * Register the single service worker used by both the PWA and Firebase Cloud
 * Messaging. Keeping one root-scoped worker prevents the two features from
 * replacing each other's registrations.
 */
export const registerPWA = () => {
  if (!canUseServiceWorker()) return Promise.resolve(null);
  if (registrationPromise) return registrationPromise;

  registrationPromise = navigator.serviceWorker
    .register('/pwa-sw.js', { scope: '/', updateViaCache: 'none' })
    .then((registration) => {
      if (registration.waiting && navigator.serviceWorker.controller) {
        emit('pwa:update-available', { registration });
      }

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;

        installing.addEventListener('statechange', () => {
          if (installing.state !== 'installed') return;

          if (navigator.serviceWorker.controller) {
            emit('pwa:update-available', { registration });
          } else {
            emit('pwa:offline-ready');
          }
        });
      });

      return registration;
    })
    .catch((error) => {
      registrationPromise = null;
      console.warn('PWA service worker registration failed:', error);
      return null;
    });

  return registrationPromise;
};

export const getPWARegistration = () => registerPWA();

export const activatePWAUpdate = async (registration) => {
  const target = registration || (await registerPWA());
  if (!target?.waiting) {
    await target?.update();
    return false;
  }

  reloadAfterUpdate = true;
  target.waiting.postMessage({ type: 'SKIP_WAITING' });
  return true;
};

if (canUseServiceWorker()) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!reloadAfterUpdate) return;
    reloadAfterUpdate = false;
    window.location.reload();
  });

  // Check for a fresh deployment when the installed app returns to foreground.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      registrationPromise?.then((registration) => registration?.update()).catch(() => {});
    }
  });
}

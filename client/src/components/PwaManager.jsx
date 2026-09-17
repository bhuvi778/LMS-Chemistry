import { useEffect, useState } from 'react';
import { Download, RefreshCw, Share2, WifiOff, X } from 'lucide-react';
import { activatePWAUpdate, getPWARegistration } from '../services/pwa.js';

const DISMISS_KEY = 'ace2examz:pwa-install-dismissed-at';
const DISMISS_FOR_MS = 7 * 24 * 60 * 60 * 1000;

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

const wasRecentlyDismissed = () => {
  try {
    return Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < DISMISS_FOR_MS;
  } catch {
    return false;
  }
};

export default function PwaManager() {
  const [online, setOnline] = useState(navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [updateRegistration, setUpdateRegistration] = useState(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const onInstallPrompt = (event) => {
      event.preventDefault();
      if (!isStandalone() && !wasRecentlyDismissed()) setInstallPrompt(event);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setShowIosHelp(false);
    };
    const onUpdate = (event) => setUpdateRegistration(event.detail?.registration || null);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('pwa:update-available', onUpdate);

    getPWARegistration().then((registration) => {
      if (registration?.waiting && navigator.serviceWorker.controller) {
        setUpdateRegistration(registration);
      }
    });

    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIos && !isStandalone() && !wasRecentlyDismissed()) setShowIosHelp(true);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('pwa:update-available', onUpdate);
    };
  }, []);

  const dismissInstall = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* storage may be blocked */ }
    setInstallPrompt(null);
    setShowIosHelp(false);
  };

  const install = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const update = async () => {
    setUpdating(true);
    const willReload = await activatePWAUpdate(updateRegistration);
    if (!willReload) setUpdating(false);
  };

  return (
    <div className="pwa-status-layer" aria-live="polite">
      {!online && (
        <div className="pwa-offline-banner" role="status">
          <WifiOff size={16} /> You are offline. Saved app screens are still available.
        </div>
      )}

      {updateRegistration && (
        <div className="pwa-action-card" role="status">
          <div className="pwa-action-icon"><RefreshCw size={20} /></div>
          <div className="min-w-0 flex-1">
            <div className="pwa-action-title">New version available</div>
            <div className="pwa-action-copy">Refresh to get the latest Ace2Examz updates.</div>
          </div>
          <button className="pwa-primary-action" type="button" onClick={update} disabled={updating}>
            {updating ? 'Updating…' : 'Update'}
          </button>
          <button className="pwa-dismiss" type="button" onClick={() => setUpdateRegistration(null)} aria-label="Dismiss update">
            <X size={17} />
          </button>
        </div>
      )}

      {!updateRegistration && installPrompt && (
        <div className="pwa-action-card" role="status">
          <div className="pwa-action-icon"><Download size={20} /></div>
          <div className="min-w-0 flex-1">
            <div className="pwa-action-title">Install Ace2Examz</div>
            <div className="pwa-action-copy">Faster access, full-screen learning and offline app shell.</div>
          </div>
          <button className="pwa-primary-action" type="button" onClick={install}>Install</button>
          <button className="pwa-dismiss" type="button" onClick={dismissInstall} aria-label="Dismiss install prompt">
            <X size={17} />
          </button>
        </div>
      )}

      {!updateRegistration && !installPrompt && showIosHelp && (
        <div className="pwa-action-card" role="status">
          <div className="pwa-action-icon"><Share2 size={20} /></div>
          <div className="min-w-0 flex-1">
            <div className="pwa-action-title">Install Ace2Examz</div>
            <div className="pwa-action-copy">Tap Share, then “Add to Home Screen”.</div>
          </div>
          <button className="pwa-dismiss" type="button" onClick={dismissInstall} aria-label="Dismiss install instructions">
            <X size={17} />
          </button>
        </div>
      )}
    </div>
  );
}

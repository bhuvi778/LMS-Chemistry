import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import PwaManager from './components/PwaManager.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { registerPWA } from './services/pwa.js';
import './index.css';

const CHUNK_RECOVERY_KEY = 'ace2examz:chunk-recovery-at';
const CHUNK_FAILURE_PATTERN = /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module/i;

const recoverFromStaleChunk = () => {
  try {
    const now = Date.now();
    const lastRecovery = Number(sessionStorage.getItem(CHUNK_RECOVERY_KEY) || 0);
    if (now - lastRecovery < 15_000) return;
    sessionStorage.setItem(CHUNK_RECOVERY_KEY, String(now));
  } catch {
    // Storage may be unavailable in privacy mode; reloading is still safe.
  }
  window.location.reload();
};

// Vite emits this when an HTML document and its lazy chunks belong to
// different deployments. Reloading obtains the current no-cache app shell.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  recoverFromStaleChunk();
});

window.addEventListener('unhandledrejection', (event) => {
  const message = event.reason?.message || String(event.reason || '');
  if (CHUNK_FAILURE_PATTERN.test(message)) recoverFromStaleChunk();
});

window.setTimeout(() => {
  try { sessionStorage.removeItem(CHUNK_RECOVERY_KEY); } catch { /* noop */ }
}, 15_000);

// Start registration early so Firebase Messaging and the install UI share the
// same root-scoped worker. Registration is disabled automatically in dev.
registerPWA();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <App />
          <PwaManager />
          <Toaster position="top-right" toastOptions={{ duration: 2500 }} />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);

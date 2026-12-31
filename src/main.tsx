import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

// Mount React immediately so Service Worker checks or restricted browsers/iframes
// can never block or delay opening the app.
const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>,
  );
}

// Safely manage Service Worker after initial load (never blocks app startup)
window.addEventListener('load', () => {
  try {
    if (!('serviceWorker' in navigator)) return;

    if (import.meta.env.DEV) {
      // Remove any stale SWs in dev preview so the latest code always opens cleanly
      void navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {
          // Ignore restricted iframe errors
        });
      return;
    }

    const RELOAD_GUARD_KEY = 'zs_sw_reloaded_v3';
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        try {
          if (window.sessionStorage.getItem(RELOAD_GUARD_KEY)) return;
          window.sessionStorage.setItem(RELOAD_GUARD_KEY, '1');
        } catch {
          // Ignore sessionStorage restrictions
        }
        void updateSW(true).catch(() => {
          // Ignore update error
        });
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        const checkForUpdates = () => {
          void registration.update().catch(() => {
            // Ignore transient offline update check errors
          });
        };
        window.setInterval(checkForUpdates, 5 * 60 * 1000);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkForUpdates();
          }
        });
      },
    });
  } catch {
    // Ignore Service Worker errors in restricted WebViews or iframes
  }
});

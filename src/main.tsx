import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

const RELOAD_GUARD_KEY = 'zs_sw_reloaded_v4';
const PRELOAD_GUARD_KEY = 'zs_preload_reloaded_v4';

async function recoverFromStaleAssetsOnce(): Promise<void> {
  try {
    if (window.sessionStorage.getItem(PRELOAD_GUARD_KEY)) return;
    window.sessionStorage.setItem(PRELOAD_GUARD_KEY, '1');
  } catch {
    // Proceed without guard only if storage throws; avoid blind loops
    return;
  }

  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // Ignore cleanup errors and reload fresh
  }

  try {
    const url = new URL(window.location.href);
    url.searchParams.set('_v', String(Date.now()));
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  void recoverFromStaleAssetsOnce();
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  const msg = reason instanceof Error ? reason.message : String(reason ?? '');
  if (
    /failed to fetch dynamically imported module|importing a module script failed|chunkloaderror|loading chunk/i.test(
      msg,
    )
  ) {
    event.preventDefault();
    void recoverFromStaleAssetsOnce();
  }
});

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

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        try {
          if (window.sessionStorage.getItem(RELOAD_GUARD_KEY)) return;
          window.sessionStorage.setItem(RELOAD_GUARD_KEY, '1');
        } catch {
          return;
        }
        void updateSW(true).catch(() => {
          // Ignore update error
        });
      },
      onRegisterError() {
        // Ignore SW registration failures on restricted mobile Chrome / WebViews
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

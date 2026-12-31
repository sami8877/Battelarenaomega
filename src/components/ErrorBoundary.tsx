import React from 'react';
import {AlertTriangle, RotateCcw} from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function formatFriendlyErrorMessage(raw: string): string {
  const text = (raw || '').trim();
  if (!text) return 'Website reload karein — ek temporary error aaya hai.';
  if (
    /failed to fetch dynamically imported module|importing a module script failed|chunkloaderror|loading chunk/i.test(
      text,
    )
  ) {
    return 'Nayi update aayi hai. Neeche "Clear Cache & Open" button dabayein.';
  }
  if (/network|offline|failed to fetch/i.test(text)) {
    return 'Internet connection check karein aur dobara reload karein.';
  }
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as {error?: unknown};
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        if (/permission/i.test(parsed.error)) {
          return 'Account verification refresh karne ke liye neeche Reload dabayein.';
        }
        return 'Temporary connection issue aaya hai. Reload karke dobara open karein.';
      }
    } catch {
      return 'Temporary error aaya hai. Neeche "Clear Cache & Open" button dabayein.';
    }
  }
  return 'Temporary error aaya hai. Neeche "Clear Cache & Open" button dabayein.';
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: formatFriendlyErrorMessage(error.message),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('App ErrorBoundary caught:', error.message, info.componentStack);
  }

  private handleResetCacheAndReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      window.sessionStorage.removeItem('zs_sw_reloaded_v4');
      window.sessionStorage.removeItem('zs_preload_reloaded_v4');
    } catch {
      // Ignore cleanup errors and reload anyway
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('_v', String(Date.now()));
      window.location.replace(url.toString());
    } catch {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0A0B0F] p-6 text-[#F4F4F6]">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#13151D] p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="font-display mt-4 text-2xl font-bold text-white">
              Something went wrong
            </h1>
            <p className="mt-2 break-words text-xs leading-relaxed text-zinc-400">
              {this.state.message}
            </p>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-bold text-white"
              >
                <RotateCcw className="h-4 w-4" />
                Reload Website
              </button>
              <button
                type="button"
                onClick={() => void this.handleResetCacheAndReload()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-5 py-2.5 text-xs font-bold text-zinc-200 hover:text-white"
              >
                Clear Cache &amp; Open
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

import React, {useState} from 'react';
import {Download, Share2, X} from 'lucide-react';
import {OMEGA_LOGO_URL} from '../data/initialData';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          variant === 'full'
            ? 'arena-edge-glow inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#FF6B00]/60 bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-4 py-2.5 text-sm font-black uppercase tracking-wide text-white shadow-lg shadow-[#FF6B00]/25 transition-transform hover:brightness-110 active:scale-[0.99]'
            : 'inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-4 py-2 text-xs font-black uppercase tracking-wide text-emerald-300 transition-colors hover:border-emerald-300 hover:bg-emerald-500/30'
        }
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>
          {variant === 'full' ? 'Download Zero E-Sports App' : 'Download App'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-sm rounded-t-3xl border border-[#FF6B00]/40 bg-[#0D0F15] p-6 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={OMEGA_LOGO_URL}
                  alt="Zero E-Sports Official App Icon"
                  className="h-14 w-14 rounded-xl border-2 border-[#FF6B00]/80 bg-[#0A0B0F] object-cover ring-1 ring-amber-400/40 shadow-lg shadow-[#FF6B00]/30"
                />
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display text-xl font-extrabold text-white"
                  >
                    Zero E-Sports Official
                  </h3>
                  <p className="text-xs font-bold text-amber-300">Mobile Home Screen App</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/10 bg-[#191C26] text-zinc-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-4 space-y-2.5 rounded-xl border border-white/10 bg-[#191C26] p-4 text-xs font-semibold leading-relaxed text-zinc-200">
                <p className="flex items-center gap-2 font-extrabold text-white">
                  <Share2 className="h-4 w-4 text-[#FF7A1A]" />
                  iPhone / iPad (Safari):
                </p>
                <p>1. Niche Safari toolbar mein Share button par tap karein.</p>
                <p>2. Scroll karke &ldquo;Add to Home Screen&rdquo; select karein.</p>
                <p>3. Top-right par &ldquo;Add&rdquo; dabaein — Zero E-Sports Official app icon ban jayega.</p>
                <p className="text-emerald-300">
                  4. Har naya update automatically app mein aa jayega!
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 rounded-xl border border-white/10 bg-[#191C26] p-4 text-xs font-semibold leading-relaxed text-zinc-200">
                <p className="font-extrabold text-white">Android / Chrome:</p>
                <p>1. Is link ko Google Chrome browser mein kholein.</p>
                <p>
                  2. Top-right menu (⋮) par tap karein aur{' '}
                  <strong className="text-white">Install app</strong> ya{' '}
                  <strong className="text-white">Add to Home screen</strong> select karein.
                </p>
                <p className="text-emerald-300">
                  3. App install hone ke baad har naya logo, feature aur update automatically change ho jayega!
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[44px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white"
            >
              Samajh Aa Gaya
            </button>
          </div>
        </div>
      )}
    </>
  );
};

import React, {useState} from 'react';
import {Download, Share2, Smartphone, X} from 'lucide-react';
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
            ? 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#FF6B00]/60 bg-[#FF6B00]/15 px-4 py-2.5 text-xs font-bold text-[#FF8A3D] transition-colors hover:bg-[#FF6B00]/25'
            : 'inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#FF6B00]/50 bg-[#FF6B00]/15 px-3 py-1.5 text-xs font-bold text-[#FF8A3D] transition-colors hover:bg-[#FF6B00]/25 md:min-h-[40px]'
        }
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-sm rounded-t-3xl border border-white/10 bg-[#13151D] p-6 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B00]/15 text-[#FF7A1A]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display text-xl font-bold text-white"
                  >
                    Install Battle Arena PK
                  </h3>
                  <p className="text-xs text-zinc-400">Home Screen App Setup</p>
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
              <div className="mt-4 space-y-2.5 rounded-xl border border-white/10 bg-[#191C26] p-4 text-xs leading-relaxed text-zinc-300">
                <p className="flex items-center gap-2 font-semibold text-white">
                  <Share2 className="h-4 w-4 text-[#FF7A1A]" />
                  iPhone / iPad (Safari):
                </p>
                <p>1. Niche Safari toolbar mein Share button par tap karein.</p>
                <p>2. Scroll karke &ldquo;Add to Home Screen&rdquo; select karein.</p>
                <p>3. Top-right par &ldquo;Add&rdquo; dabaein.</p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 rounded-xl border border-white/10 bg-[#191C26] p-4 text-xs leading-relaxed text-zinc-300">
                <p className="font-semibold text-white">Android / Chrome / Desktop:</p>
                <p>
                  1. Shared link ko Chrome browser mein seedha kholein (agar iframe mein
                  khula ho).
                </p>
                <p>
                  2. Browser ke top-right menu (⋮) par tap karein aur{' '}
                  <strong className="text-white">Install app</strong> ya{' '}
                  <strong className="text-white">Add to Home screen</strong> select karein.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[44px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-bold text-white"
            >
              Samajh Aa Gaya
            </button>
          </div>
        </div>
      )}
    </>
  );
};

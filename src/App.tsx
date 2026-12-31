import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  Flame,
  Info,
  ShieldAlert,
  User,
  X,
  XCircle,
} from 'lucide-react';
import {HomeView} from './components/HomeView';
import {OwnerPanelView} from './components/OwnerPanelView';
import {ProfileView} from './components/ProfileView';
import {RoomModal} from './components/RoomModal';
import {SecondAdminView} from './components/SecondAdminView';
import {BRAND_LOGO_URL} from './data/initialData';
import {useScrimsStore} from './hooks/useScrimsStore';
import type {AppPage, PanelMode, ScrimJoin} from './types';

function detectPanelMode(): PanelMode {
  if (typeof window === 'undefined') return 'player';
  const params = new URLSearchParams(window.location.search);
  const queryPanel = (params.get('panel') || '').toLowerCase();
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();

  if (queryPanel === 'owner' || path === '/owner' || path.startsWith('/owner/') || hash === '#/owner') {
    return 'owner';
  }
  if (
    queryPanel === 'admin2' ||
    queryPanel === 'admin' ||
    path === '/admin' ||
    path === '/admin2' ||
    path.startsWith('/admin/') ||
    hash === '#/admin' ||
    hash === '#/admin2'
  ) {
    return 'admin2';
  }
  return 'player';
}

function buildPanelUrl(mode: PanelMode): string {
  if (mode === 'owner') return '/?panel=owner';
  if (mode === 'admin2') return '/?panel=admin2';
  return '/';
}

export function App() {
  const store = useScrimsStore();
  const [panelMode, setPanelMode] = useState<PanelMode>(detectPanelMode);
  const [activePage, setActivePage] = useState<AppPage>('scrims');
  const [selectedRoom, setSelectedRoom] = useState<ScrimJoin | null>(null);

  useEffect(() => {
    const syncMode = () => setPanelMode(detectPanelMode());
    window.addEventListener('popstate', syncMode);
    window.addEventListener('hashchange', syncMode);
    return () => {
      window.removeEventListener('popstate', syncMode);
      window.removeEventListener('hashchange', syncMode);
    };
  }, []);

  const navigatePanel = useCallback((mode: PanelMode, page: AppPage = 'scrims') => {
    setPanelMode(mode);
    setActivePage(page);
    if (typeof window !== 'undefined') {
      const nextUrl = buildPanelUrl(mode);
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.pushState({}, '', nextUrl);
      }
      window.scrollTo({top: 0, behavior: 'smooth'});
    }
  }, []);

  const handleCopy = useCallback(
    async (value: string, label: string) => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(value);
          store.notify(`${label} copied!`, 'success');
          return;
        }
      } catch {
        // Fallback below for Safari / in-app browsers
      }
      try {
        const el = document.createElement('textarea');
        el.value = value;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.focus();
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        store.notify(`${label} copied!`, 'success');
      } catch {
        store.notify(`${label} copy nahi ho saka. Manual copy karein.`, 'warning');
      }
    },
    [store],
  );

  const liveSelectedScrim = useMemo(() => {
    if (!selectedRoom) return null;
    return store.scrims.find((s) => s.id === selectedRoom.tourId) || null;
  }, [selectedRoom, store.scrims]);

  const activePlayerLabel = useMemo(() => {
    if (store.player?.name) return store.player.name.split(' ')[0];
    if (store.firebaseUser?.displayName) {
      return store.firebaseUser.displayName.split(' ')[0];
    }
    return 'Profile';
  }, [store.player?.name, store.firebaseUser?.displayName]);

  const toastIcon = useMemo(() => {
    if (!store.toast) return null;
    if (store.toast.tone === 'success') {
      return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />;
    }
    if (store.toast.tone === 'error') {
      return <XCircle className="h-4 w-4 shrink-0 text-rose-400" />;
    }
    if (store.toast.tone === 'warning') {
      return <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />;
    }
    return <Info className="h-4 w-4 shrink-0 text-sky-400" />;
  }, [store.toast]);

  const toastBorder =
    store.toast?.tone === 'success'
      ? 'border-emerald-500/40'
      : store.toast?.tone === 'error'
        ? 'border-rose-500/40'
        : store.toast?.tone === 'warning'
          ? 'border-amber-500/40'
          : 'border-sky-500/40';

  return (
    <div className="min-h-screen bg-[#07080D] text-zinc-100 flex flex-col">
      {/* Single-line 3-zone header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0D13]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 md:gap-8">
          {/* Left: Brand */}
          <button
            type="button"
            onClick={() => navigatePanel('player', 'scrims')}
            className="flex shrink-0 items-center gap-2.5 text-left"
          >
            <img
              src={BRAND_LOGO_URL}
              alt="Zero E-Sports Official"
              className="h-9 w-9 shrink-0 rounded-lg border border-[#FF6B00]/60 bg-[#0A0B0F] object-cover"
            />
            <span className="font-display whitespace-nowrap text-lg font-black tracking-wide text-white sm:text-xl">
              Zero E-Sports
            </span>
          </button>

          {/* Middle: Desktop nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            <button
              type="button"
              onClick={() => navigatePanel('player', 'scrims')}
              className={`whitespace-nowrap border-b-2 py-5 text-sm font-bold transition-colors ${
                panelMode === 'player' && activePage === 'scrims'
                  ? 'border-[#FF6B00] text-white'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              Scrims
            </button>
            <button
              type="button"
              onClick={() => navigatePanel('player', 'profile')}
              className={`whitespace-nowrap border-b-2 py-5 text-sm font-bold transition-colors ${
                panelMode === 'player' && activePage === 'profile'
                  ? 'border-[#FF6B00] text-white'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              Profile
            </button>
            <button
              type="button"
              onClick={() => navigatePanel('admin2')}
              className={`whitespace-nowrap border-b-2 py-5 text-sm font-bold transition-colors ${
                panelMode === 'admin2'
                  ? 'border-[#FF6B00] text-white'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              Admin 2
            </button>
            <button
              type="button"
              onClick={() => navigatePanel('owner')}
              className={`whitespace-nowrap border-b-2 py-5 text-sm font-bold transition-colors ${
                panelMode === 'owner'
                  ? 'border-[#FF6B00] text-white'
                  : 'border-transparent text-zinc-400 hover:text-white'
              }`}
            >
              Owner
            </button>
          </nav>

          {/* Right: Single primary action */}
          <div className="flex shrink-0 items-center">
            {store.firebaseUser ? (
              <button
                type="button"
                onClick={() => navigatePanel('player', 'profile')}
                className="inline-flex min-h-[40px] max-w-[140px] items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-[#151822] px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:border-[#FF6B00]"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-[#FF8A3D]" />
                <span className="truncate">{activePlayerLabel}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void store.signInWithGoogle()}
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-4 py-2 text-xs font-extrabold text-white shadow-sm shadow-[#FF6B00]/25 transition-transform hover:brightness-110 active:scale-[0.99]"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content — zero login wall for public Daily Scrims */}
      <main
        className={`mx-auto w-full max-w-6xl flex-1 px-4 pt-6 sm:px-6 sm:pt-8 ${
          panelMode === 'player' ? 'pb-28 md:pb-12' : 'pb-12'
        }`}
      >
        {panelMode === 'owner' ? (
          <OwnerPanelView
            firebaseUser={store.firebaseUser}
            isOwnerAccount={store.isOwnerAccount}
            isOwnerSessionActive={store.isOwnerSessionActive}
            secondAdminBlocked={store.secondAdminBlocked}
            ownerPasscode={store.ownerPasscode}
            admin2Passcode={store.admin2Passcode}
            siteSettings={store.siteSettings}
            scrims={store.scrims}
            joins={store.joins}
            allPlayers={store.allPlayers}
            adminsList={store.adminsList}
            onGoogleSignIn={store.signInWithGoogle}
            onUnlockOwner={store.unlockOwnerPanel}
            onLogout={store.logout}
            onToggleAdmin2Blocked={store.ownerSetSecondAdminBlocked}
            onUpdateOwnerPasscode={store.ownerUpdateOwnerPasscode}
            onUpdateAdmin2Passcode={store.ownerUpdateAdmin2Passcode}
            onUpdateSiteSettings={store.ownerUpdateSiteSettings}
            onRevokeAdmin={store.ownerRevokeAdmin}
            onCreateScrim={store.createScrim}
            onSeedStarter={store.seedStarterScrims}
            onUpdateRoom={store.updateScrimRoom}
            onSetStatus={store.setScrimStatus}
            onDeleteScrim={store.deleteScrim}
            onRemoveSlot={store.removeGroupBooking}
            onPublishResults={store.publishScrimResults}
            onCopy={handleCopy}
          />
        ) : panelMode === 'admin2' ? (
          <SecondAdminView
            firebaseUser={store.firebaseUser}
            isOwnerAccount={store.isOwnerAccount}
            secondAdminBlocked={store.secondAdminBlocked}
            isAdmin2SessionActive={store.isAdmin2SessionActive}
            scrims={store.scrims}
            joins={store.joins}
            onGoogleSignIn={store.signInWithGoogle}
            onUnlockAdmin2={store.unlockAdmin2Panel}
            onLogout={store.logout}
            onCreateScrim={store.createScrim}
            onUpdateRoom={store.updateScrimRoom}
            onSetStatus={store.setScrimStatus}
            onDeleteScrim={store.deleteScrim}
            onRemoveSlot={store.removeGroupBooking}
            onPublishResults={store.publishScrimResults}
            onCopy={handleCopy}
          />
        ) : activePage === 'profile' ? (
          <ProfileView
            player={store.player}
            isSignedIn={Boolean(store.firebaseUser)}
            scrims={store.scrims}
            joins={store.joins}
            onGoogleSignIn={store.signInWithGoogle}
            onSaveProfile={store.saveProfile}
            onLogout={store.logout}
            onOpenRoom={(joined) => setSelectedRoom(joined)}
            onCopy={handleCopy}
          />
        ) : (
          <HomeView
            scrims={store.scrims}
            scrimsLoaded={store.scrimsLoaded}
            joins={store.joins}
            player={store.player}
            siteSettings={store.siteSettings}
            isSignedIn={Boolean(store.firebaseUser)}
            isAdmin={store.isAdmin}
            onGoogleSignIn={store.signInWithGoogle}
            onBookGroup={store.bookGroup}
            onRemoveSlot={store.isAdmin ? store.removeGroupBooking : undefined}
            onOpenRoom={(joined) => setSelectedRoom(joined)}
            onCopy={handleCopy}
          />
        )}
      </main>

      {/* Quiet Footer with easy Admin 2 & Owner access on mobile */}
      <footer
        className={`border-t border-white/10 bg-[#0A0C12] ${
          panelMode === 'player' ? 'pb-20 md:pb-0' : ''
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-zinc-400 sm:flex-row sm:px-6">
          <p className="font-semibold text-zinc-400">
            Zero E-Sports Official · Daily Scrims (12 Groups)
          </p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => navigatePanel('player', 'scrims')}
              className="font-bold text-zinc-300 transition-colors hover:text-[#FF8A3D]"
            >
              Daily Scrims
            </button>
            <button
              type="button"
              onClick={() => navigatePanel('admin2')}
              className="font-bold text-zinc-300 transition-colors hover:text-[#FF8A3D]"
            >
              Admin 2 Panel
            </button>
            <button
              type="button"
              onClick={() => navigatePanel('owner')}
              className="font-bold text-zinc-300 transition-colors hover:text-[#FF8A3D]"
            >
              Owner Panel
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation (2 focused tabs: Scrims + Profile) */}
      {panelMode === 'player' && (
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0B0D13]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        >
          <div className="grid grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setActivePage('scrims');
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
              className={`flex min-h-[60px] flex-col items-center justify-center gap-1 text-xs font-extrabold transition-colors ${
                activePage === 'scrims' ? 'text-[#FF8A3D]' : 'text-zinc-400'
              }`}
            >
              <Flame className="h-5 w-5" />
              <span>Daily Scrims</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePage('profile');
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
              className={`flex min-h-[60px] flex-col items-center justify-center gap-1 text-xs font-extrabold transition-colors ${
                activePage === 'profile' ? 'text-[#FF8A3D]' : 'text-zinc-400'
              }`}
            >
              <User className="h-5 w-5" />
              <span>Profile</span>
            </button>
          </div>
        </nav>
      )}

      {/* Live Room Credentials Modal */}
      <RoomModal
        joined={selectedRoom}
        roomId={liveSelectedScrim?.roomId || selectedRoom?.roomId || ''}
        roomPass={liveSelectedScrim?.roomPass || selectedRoom?.roomPass || ''}
        scrimStatus={liveSelectedScrim?.status || 'open'}
        onClose={() => setSelectedRoom(null)}
        onCopy={handleCopy}
      />

      {/* Toast Notification */}
      {store.toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border bg-[#141722] px-4 py-3 text-xs font-bold text-white shadow-xl shadow-black/50 sm:right-6 ${
            panelMode === 'player' ? 'bottom-20 md:bottom-6' : 'bottom-6'
          } ${toastBorder}`}
        >
          {toastIcon}
          <span className="leading-snug">{store.toast.text}</span>
          <button
            type="button"
            onClick={store.dismissToast}
            aria-label="Dismiss notification"
            className="ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;

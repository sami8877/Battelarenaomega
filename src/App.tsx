import {useCallback, useEffect, useState} from 'react';
import {Home, ShieldCheck, Target, User, Wallet, X} from 'lucide-react';
import {AIAssistantModal} from './components/AIAssistantModal';
import {HomeView} from './components/HomeView';
import {LoginView} from './components/LoginView';
import {MatchResultModal} from './components/MatchResultModal';
import {OwnerPanelView} from './components/OwnerPanelView';
import {ProfileView} from './components/ProfileView';
import {RoomModal} from './components/RoomModal';
import {SecondAdminView} from './components/SecondAdminView';
import {TasksView} from './components/TasksView';
import {WalletView} from './components/WalletView';
import {useArenaStore} from './hooks/useArenaStore';
import type {AppPage, JoinedTournament, PanelMode, Tournament} from './types';

function detectPanelMode(): PanelMode {
  if (typeof window === 'undefined') return 'player';
  const params = new URLSearchParams(window.location.search);
  const panelParam = params.get('panel')?.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();

  if (
    panelParam === 'owner' ||
    path === '/owner' ||
    path.startsWith('/owner/') ||
    hash === '#/owner' ||
    hash === '#owner'
  ) {
    return 'owner';
  }

  if (
    panelParam === 'admin2' ||
    panelParam === 'admin' ||
    path === '/admin' ||
    path.startsWith('/admin/') ||
    path === '/admin2' ||
    hash === '#/admin' ||
    hash === '#/admin2' ||
    hash === '#admin2'
  ) {
    return 'admin2';
  }

  return 'player';
}

export default function App() {
  const store = useArenaStore();
  const [panelMode, setPanelMode] = useState<PanelMode>(() => detectPanelMode());
  const [activePage, setActivePage] = useState<AppPage>('home');
  const [selectedRoom, setSelectedRoom] = useState<JoinedTournament | null>(null);
  const [selectedResultTour, setSelectedResultTour] = useState<Tournament | null>(null);
  const [aiHelpOpen, setAiHelpOpen] = useState(false);

  useEffect(() => {
    const syncPanel = () => setPanelMode(detectPanelMode());
    window.addEventListener('popstate', syncPanel);
    window.addEventListener('hashchange', syncPanel);
    return () => {
      window.removeEventListener('popstate', syncPanel);
      window.removeEventListener('hashchange', syncPanel);
    };
  }, []);

  useEffect(() => {
    const canonicalUrl = `${window.location.origin}/`;
    const canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalLink) {
      canonicalLink.href = canonicalUrl;
    }
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) {
      ogUrl.content = canonicalUrl;
    }
  }, []);

  const switchPanel = useCallback((mode: PanelMode) => {
    const nextUrl =
      mode === 'owner'
        ? '/?panel=owner'
        : mode === 'admin2'
          ? '/?panel=admin2'
          : '/';
    try {
      window.history.pushState({}, '', nextUrl);
    } catch {
      window.location.search =
        mode === 'owner'
          ? '?panel=owner'
          : mode === 'admin2'
            ? '?panel=admin2'
            : '';
    }
    setPanelMode(mode);
  }, []);

  const isFullySignedIn = Boolean(store.firebaseUser && store.user);

  const currentPage: AppPage = isFullySignedIn
    ? activePage === 'login'
      ? 'home'
      : activePage
    : 'login';

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      store.notify(`${label} copied: ${value}`, 'success');
    } catch {
      store.notify(`${label}: ${value}`, 'info');
    }
  };

  const handleShareReferral = async (code: string) => {
    const shareText = `Join Battle Arena PK - Omega with my referral code ${code} and get 15 free Coins!`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Battle Arena PK - Omega',
          text: shareText,
        });
        return;
      } catch {
        // Fallback to clipboard copy if share sheet dismissed
      }
    }
    await handleCopy(code, 'Referral code');
  };

  const navItems: {id: Exclude<AppPage, 'login'>; label: string; icon: typeof Home}[] = [
    {id: 'home', label: 'Home', icon: Home},
    {id: 'tasks', label: 'Tasks', icon: Target},
    {id: 'wallet', label: 'Wallet', icon: Wallet},
    {id: 'profile', label: 'Profile', icon: User},
  ];

  const baseSelectedRoom = selectedRoom
    ? store.joins.find((j) => j.id === selectedRoom.id) || selectedRoom
    : null;
  const matchedLiveTour = baseSelectedRoom
    ? store.tours.find((t) => t.id === baseSelectedRoom.tourId)
    : undefined;
  const liveSelectedRoom = baseSelectedRoom
    ? {
        ...baseSelectedRoom,
        roomId: matchedLiveTour?.roomId || baseSelectedRoom.roomId,
        roomPass: matchedLiveTour?.roomPass || baseSelectedRoom.roomPass,
      }
    : null;
  const liveSelectedTourStatus = matchedLiveTour?.status || 'open';
  const liveSelectedResultTour = selectedResultTour
    ? store.tours.find((t) => t.id === selectedResultTour.id) || selectedResultTour
    : null;

  const isLoading = !store.authReady || (Boolean(store.firebaseUser) && !store.profileLoaded);

  return (
    <div
      className={`min-h-screen bg-[#0A0B0F] text-[#F4F4F6] ${
        panelMode === 'player' && isFullySignedIn ? 'pb-20 md:pb-10' : 'pb-10'
      }`}
    >
      {/* Non-blocking Toast Banner */}
      {store.toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-4 z-50 flex w-[92%] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-[#191C26] px-4 py-3 text-xs font-semibold text-white shadow-2xl"
        >
          <span>{store.toast.text}</span>
          <button
            type="button"
            onClick={store.dismissToast}
            aria-label="Dismiss notification"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0E1016]/90 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-8 px-4 md:h-16 md:px-6">
          <button
            type="button"
            onClick={() => {
              if (panelMode === 'player' && isFullySignedIn) setActivePage('home');
            }}
            className="font-display shrink-0 whitespace-nowrap text-lg font-bold tracking-wide text-[#FF7A1A] md:text-2xl"
          >
            {panelMode === 'owner'
              ? 'Battle Arena · Owner'
              : panelMode === 'admin2'
                ? 'Battle Arena · Admin 2'
                : 'Battle Arena PK'}
          </button>

          {panelMode === 'player' && isFullySignedIn ? (
            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-7 md:flex"
            >
              {navItems.map((item) => {
                const isActive = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActivePage(item.id)}
                    className={`shrink-0 whitespace-nowrap border-b-2 py-1 text-sm font-medium transition-colors ${
                      isActive
                        ? 'border-[#FF6B00] text-white'
                        : 'border-transparent text-zinc-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          ) : (
            <div className="hidden md:block" />
          )}

          <div className="shrink-0">
            {panelMode === 'player' ? (
              store.user ? (
                <button
                  type="button"
                  onClick={() => setActivePage('wallet')}
                  className="font-mono-num min-h-[36px] shrink-0 whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:border-[#FF6B00] md:min-h-[40px] md:px-4"
                >
                  Rs {store.user.pkr} · {store.user.coins + store.user.bonusCoins} Tokens
                </button>
              ) : !store.firebaseUser ? (
                <button
                  type="button"
                  onClick={() => void store.signInWithGoogle()}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-md shadow-[#FF6B00]/20 md:min-h-[40px] md:px-4"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Sign In with Google
                </button>
              ) : (
                <span className="whitespace-nowrap text-xs font-bold text-amber-300">
                  Setup Profile
                </span>
              )
            ) : (
              <span className="whitespace-nowrap text-xs font-semibold text-zinc-400">
                {panelMode === 'owner' ? 'Owner Console' : 'Second Admin'}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main id="arena-capture-root" className="mx-auto max-w-6xl px-4 py-6 md:px-6 md:py-8">
        {isLoading ? (
          <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-[#13151D] p-8 text-center">
            <p className="font-display text-xl font-bold text-white">
              Syncing Cloud Arena...
            </p>
            <p className="mt-2 text-xs text-zinc-400">
              Loading your permanent wallet and tournament records.
            </p>
          </div>
        ) : panelMode === 'owner' ? (
          <OwnerPanelView
            firebaseUser={store.firebaseUser}
            isOwner={store.isOwner}
            secondAdminBlocked={store.secondAdminBlocked}
            allPlayers={store.allPlayers}
            tours={store.tours}
            deps={store.deps}
            wds={store.wds}
            transfers={store.transfers}
            joins={store.joins}
            onGoogleSignIn={store.signInWithGoogle}
            onLogout={store.logout}
            onCopy={handleCopy}
            onOpenPlayerApp={() => switchPanel('player')}
            onToggleSecondAdminBlocked={store.ownerSetSecondAdminBlocked}
            onAdjustPlayerCoins={store.ownerAdjustPlayerCoins}
            onSeedStarterTournaments={store.adminSeedStarterTournaments}
            onAddTournament={store.adminAddTournament}
            onUpdateTournamentRoom={store.adminUpdateTournamentRoom}
            onSetTournamentStatus={store.adminSetTournamentStatus}
            onDeleteTournament={store.adminDeleteTournament}
            onApproveDeposit={store.adminApproveDeposit}
            onRejectDeposit={store.adminRejectDeposit}
            onApproveWithdraw={store.adminApproveWithdraw}
            onRejectWithdraw={store.adminRejectWithdraw}
            onSettleJoinWin={store.adminSettleJoinWin}
            onPublishMatchResults={store.adminPublishMatchResults}
            onProcessTransfer={store.adminProcessTransfer}
          />
        ) : panelMode === 'admin2' ? (
          <SecondAdminView
            firebaseUser={store.firebaseUser}
            isOwner={store.isOwner}
            secondAdminBlocked={store.secondAdminBlocked}
            isSecondAdminSessionActive={store.isSecondAdminSessionActive}
            tours={store.tours}
            joins={store.joins}
            onGoogleSignIn={store.signInWithGoogle}
            onVerifyPasscode={store.verifySecondAdminPasscode}
            onLogout={store.logout}
            onAddTournament={store.adminAddTournament}
            onUpdateTournamentRoom={store.adminUpdateTournamentRoom}
            onSetTournamentStatus={store.adminSetTournamentStatus}
            onDeleteTournament={store.adminDeleteTournament}
            onSettleJoinWin={store.adminSettleJoinWin}
            onPublishMatchResults={store.adminPublishMatchResults}
          />
        ) : (
          <>
            {currentPage === 'login' && (
              <LoginView
                firebaseUser={store.firebaseUser}
                onGoogleSignIn={store.signInWithGoogle}
                onCompleteOnboarding={async (params) => {
                  const ok = await store.completeOnboarding(params);
                  if (ok) setActivePage('home');
                  return ok;
                }}
                onLogout={store.logout}
                onOpenAiHelp={() => setAiHelpOpen(true)}
              />
            )}

            {store.user && currentPage === 'home' && (
              <HomeView
                tours={store.tours}
                joins={store.joins}
                userUid={store.user.uid}
                defaultPlayerName={store.user.name}
                defaultPlayerUid={store.user.inGameUid}
                onNavigate={(page) => setActivePage(page)}
                onJoinTournament={store.joinTournament}
                onOpenRoom={(joined) => setSelectedRoom(joined)}
                onOpenResult={(tour) => setSelectedResultTour(tour)}
                onCopy={handleCopy}
                onOpenAiHelp={() => setAiHelpOpen(true)}
              />
            )}

            {store.user && currentPage === 'tasks' && (
              <TasksView
                user={store.user}
                joins={store.joins}
                onClaimAd={store.claimAdReward}
                onSpinResult={store.applyWheelResult}
                onClaimStreak={store.claimDailyStreak}
                onClaimWeeklyTask={store.claimWeeklyTask}
                onShareReferral={handleShareReferral}
                onOpenAiHelp={() => setAiHelpOpen(true)}
              />
            )}

            {store.user && currentPage === 'wallet' && (
              <WalletView
                user={store.user}
                deps={store.deps}
                wds={store.wds}
                transfers={store.transfers}
                joins={store.joins}
                onCopy={handleCopy}
                onSubmitDeposit={store.submitDeposit}
                onSubmitWithdraw={store.submitWithdraw}
                onSendCoins={store.sendCoins}
                onOpenAiHelp={() => setAiHelpOpen(true)}
              />
            )}

            {store.user && currentPage === 'profile' && (
              <ProfileView
                user={store.user}
                tours={store.tours}
                joins={store.joins}
                onSaveProfile={store.saveProfile}
                onUpdateAvatar={store.updateAvatar}
                onLogout={async () => {
                  await store.logout();
                  setActivePage('login');
                }}
                onOpenRoom={(joined) => setSelectedRoom(joined)}
                onOpenResult={(tour) => setSelectedResultTour(tour)}
                onOpenAiHelp={() => setAiHelpOpen(true)}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation (Player App Only - 4 Tabs, Zero Admin) */}
      {panelMode === 'player' && isFullySignedIn && (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/10 bg-[#0E1016]/95 backdrop-blur-md md:hidden"
        >
          <div className="grid h-14 grid-cols-4 items-center">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                    isActive ? 'text-[#FF7A1A]' : 'text-zinc-400'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Room Details Sheet/Modal */}
      <RoomModal
        joined={liveSelectedRoom}
        tourStatus={liveSelectedTourStatus}
        onClose={() => setSelectedRoom(null)}
        onCopy={handleCopy}
      />

      {/* Player Match Result Modal */}
      <MatchResultModal
        tournament={liveSelectedResultTour}
        onClose={() => setSelectedResultTour(null)}
      />

      {/* AI Help & Screenshot Guide Modal */}
      <AIAssistantModal
        open={aiHelpOpen}
        onClose={() => setAiHelpOpen(false)}
        currentScreen={currentPage}
        user={store.user}
        joinsCount={store.joins.filter((j) => j.playerUid === store.user?.uid).length}
        onCopy={handleCopy}
      />
    </div>
  );
}

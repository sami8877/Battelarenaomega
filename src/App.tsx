import {useCallback, useEffect, useState} from 'react';
import {Home, ShieldCheck, Target, Trophy, User, Wallet, X} from 'lucide-react';
import {HomeView} from './components/HomeView';
import {LeaderboardView} from './components/LeaderboardView';
import {LoginView} from './components/LoginView';
import {MatchResultModal} from './components/MatchResultModal';
import {OwnerPanelView} from './components/OwnerPanelView';
import {ProfileView} from './components/ProfileView';
import {RoomModal} from './components/RoomModal';
import {SecondAdminView} from './components/SecondAdminView';
import {TasksView} from './components/TasksView';
import {WalletView} from './components/WalletView';
import {OMEGA_LOGO_URL} from './data/initialData';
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

  useEffect(() => {
    const syncPanel = () => {
      setPanelMode(detectPanelMode());
    };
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
    ? activePage === 'login' || activePage === 'squad'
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
    const shareText = `Join Zero E-Sports Official with my referral code ${code} and get 15 free Coins!`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Zero E-Sports Official',
          text: shareText,
        });
        return;
      } catch {
        // Fallback to clipboard copy if share sheet dismissed
      }
    }
    await handleCopy(code, 'Referral code');
  };

  const navItems: {
    id: Exclude<AppPage, 'login'>;
    label: string;
    icon: typeof Home;
  }[] = [
    {id: 'home', label: 'Matches', icon: Home},
    {id: 'leaderboard', label: 'Ranks', icon: Trophy},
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
      className={`min-h-screen bg-transparent text-[#F4F4F6] ${
        panelMode === 'player' && isFullySignedIn ? 'pb-20 md:pb-10' : 'pb-10'
      }`}
    >
      {/* Non-blocking Toast Banner */}
      {store.toast && (
        <div
          role="status"
          aria-live="polite"
          className="arena-edge-glow fixed left-1/2 top-4 z-50 flex w-[92%] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#13151D] px-4 py-3 text-xs font-semibold text-white"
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
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#06070A]/90 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-8 px-4 md:h-16 md:px-6">
          <button
            type="button"
            onClick={() => {
              if (panelMode === 'player' && isFullySignedIn) setActivePage('home');
            }}
            className="font-display flex shrink-0 items-center gap-2.5 whitespace-nowrap text-lg font-extrabold tracking-wide md:text-2xl"
          >
            <img
              src={OMEGA_LOGO_URL}
              alt="Zero E-Sports Official"
              className="arena-logo-motion h-9 w-9 rounded-xl border-2 border-[#FF6B00]/80 bg-[#0A0B0F] object-cover ring-1 ring-amber-400/40 shadow-lg shadow-[#FF6B00]/30 md:h-10 md:w-10"
            />
            {panelMode === 'owner' ? (
              <span className="text-white">
                Zero E-Sports <span className="hidden sm:inline">Official </span>
                <span className="text-amber-300">· Owner</span>
              </span>
            ) : panelMode === 'admin2' ? (
              <span className="text-white">
                Zero E-Sports <span className="hidden sm:inline">Official </span>
                <span className="text-amber-300">· Admin 2</span>
              </span>
            ) : (
              <span className="text-white">
                Zero <span className="text-amber-400">E-Sports</span>
                <span className="ml-1 hidden text-zinc-200 sm:inline">Official</span>
              </span>
            )}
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
                    className={`shrink-0 whitespace-nowrap border-b-2 py-1 text-sm font-extrabold transition-colors ${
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
                  className="font-mono-num min-h-[36px] shrink-0 whitespace-nowrap rounded-xl border border-white/15 bg-[#13151D] px-3 py-1.5 text-xs font-extrabold transition-colors hover:border-[#FF6B00] md:min-h-[40px] md:px-4"
                >
                  <span className="text-emerald-400">Rs {store.user.pkr}</span>
                  <span className="mx-1.5 text-zinc-500">·</span>
                  <span className="text-amber-300">
                    {store.user.coins + store.user.bonusCoins} Tokens
                  </span>
                </button>
              ) : !store.firebaseUser ? (
                <button
                  type="button"
                  onClick={() => void store.signInWithGoogle()}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-3.5 py-1.5 text-xs font-extrabold text-white md:min-h-[40px] md:px-4"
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
              <span className="whitespace-nowrap text-xs font-semibold text-zinc-300">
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
            leaderboard={store.leaderboard}
            siteSettings={store.siteSettings}
            onUpdateSiteSettings={store.ownerUpdateSiteSettings}
            onGoogleSignIn={store.signInWithGoogle}
            onLogout={store.logout}
            onCopy={handleCopy}
            onOpenPlayerApp={() => switchPanel('player')}
            onToggleSecondAdminBlocked={store.ownerSetSecondAdminBlocked}
            onAdjustPlayerCoins={store.ownerAdjustPlayerCoins}
            onZeroPlayerTokens={store.ownerZeroPlayerTokens}
            onZeroAllPlayersTokens={store.ownerZeroAllPlayersTokens}
            onResetPlayerStats={store.ownerResetPlayerStats}
            onRemoveLeaderboardEntry={store.ownerRemoveFromLeaderboard}
            onClearEntireLeaderboard={store.ownerClearEntireLeaderboard}
            onSeedStarterTournaments={store.adminSeedStarterTournaments}
            onAddTournament={store.adminAddTournament}
            onUpdateTournamentRoom={store.adminUpdateTournamentRoom}
            onSetTournamentStatus={store.adminSetTournamentStatus}
            onDeleteTournament={store.adminDeleteTournament}
            onCancelTournament={store.adminCancelTournament}
            onApproveDeposit={store.adminApproveDeposit}
            onRejectDeposit={store.adminRejectDeposit}
            onApproveWithdraw={store.adminApproveWithdraw}
            onRejectWithdraw={store.adminRejectWithdraw}
            onSettleJoinWin={store.adminSettleJoinWin}
            onSettleMatchBatch={store.adminSettleMatchBatch}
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
            onCancelTournament={store.adminCancelTournament}
            onSettleJoinWin={store.adminSettleJoinWin}
            onSettleMatchBatch={store.adminSettleMatchBatch}
            onPublishMatchResults={store.adminPublishMatchResults}
          />
        ) : (
          <>
            {currentPage === 'login' && (
              <LoginView
                firebaseUser={store.firebaseUser}
                siteSettings={store.siteSettings}
                onGoogleSignIn={store.signInWithGoogle}
                onCompleteOnboarding={async (params) => {
                  const ok = await store.completeOnboarding(params);
                  if (ok) setActivePage('home');
                  return ok;
                }}
                onLogout={store.logout}
              />
            )}

            {store.user && currentPage === 'home' && (
              <HomeView
                tours={store.tours}
                joins={store.joins}
                userUid={store.user.uid}
                siteSettings={store.siteSettings}
                defaultPlayerName={store.user.name}
                defaultPlayerUid={store.user.inGameUid}
                defaultTeamName={store.user.team}
                onJoinTournament={store.joinTournament}
                onOpenRoom={(joined) => setSelectedRoom(joined)}
                onCopy={handleCopy}
              />
            )}

            {store.user && currentPage === 'leaderboard' && (
              <LeaderboardView
                entries={store.leaderboard}
                currentUserUid={store.user.uid}
              />
            )}

            {store.user && currentPage === 'tasks' && (
              <TasksView
                user={store.user}
                joins={store.joins}
                onSpinResult={store.applyWheelResult}
                onClaimStreak={store.claimDailyStreak}
                onClaimWeeklyTask={store.claimWeeklyTask}
                onShareReferral={handleShareReferral}
              />
            )}

            {store.user && currentPage === 'wallet' && (
              <WalletView
                user={store.user}
                deps={store.deps}
                wds={store.wds}
                transfers={store.transfers}
                joins={store.joins}
                siteSettings={store.siteSettings}
                onCopy={handleCopy}
                onSubmitDeposit={store.submitDeposit}
                onSubmitWithdraw={store.submitWithdraw}
                onSendCoins={store.sendCoins}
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
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation (Player App Only - 6 Tabs, Zero Admin) */}
      {panelMode === 'player' && isFullySignedIn && (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/[0.1] bg-[#06070A]/95 backdrop-blur-md md:hidden"
        >
          <div className="grid h-14 grid-cols-5 items-center">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-extrabold transition-colors ${
                    isActive ? 'text-[#FF7A1A]' : 'text-zinc-400'
                  }`}
                >
                  <Icon className="h-4 w-4 stroke-[2.4]" />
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
    </div>
  );
}

import React, {useEffect, useMemo, useState} from 'react';
import type {User as FirebaseUser} from 'firebase/auth';
import {
  Ban,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Link2,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  Save,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
  Users,
  Wallet,
} from 'lucide-react';
import {
  DEFAULT_SITE_SETTINGS,
  OMEGA_LOGO_URL,
  formatPhoneDisplay,
} from '../data/initialData';
import type {
  CoinTransfer,
  DepositRequest,
  JoinedTournament,
  LeaderboardEntry,
  SiteSettings,
  Tournament,
  TournamentStatus,
  UserAccount,
  WithdrawRequest,
} from '../types';
import {AdminOperationsSections} from './AdminOperationsSections';

type OwnerTab = 'matches' | 'create' | 'payments' | 'players' | 'settings';

interface OwnerPanelViewProps {
  firebaseUser: FirebaseUser | null;
  isOwner: boolean;
  secondAdminBlocked: boolean;
  allPlayers: UserAccount[];
  tours: Tournament[];
  deps: DepositRequest[];
  wds: WithdrawRequest[];
  transfers: CoinTransfer[];
  joins: JoinedTournament[];
  leaderboard: LeaderboardEntry[];
  siteSettings?: SiteSettings;
  onUpdateSiteSettings?: (next: SiteSettings) => Promise<boolean>;
  onGoogleSignIn: () => Promise<boolean>;
  onLogout: () => Promise<void>;
  onCopy: (value: string, label: string) => Promise<void>;
  onOpenPlayerApp: () => void;
  onToggleSecondAdminBlocked: (blocked: boolean) => Promise<boolean | undefined>;
  onAdjustPlayerCoins: (
    playerUid: string,
    deltaCoins: number,
  ) => Promise<boolean | undefined>;
  onZeroPlayerTokens: (playerUid: string) => Promise<boolean>;
  onZeroAllPlayersTokens: () => Promise<boolean>;
  onResetPlayerStats: (playerUid: string) => Promise<boolean>;
  onRemoveLeaderboardEntry: (playerUid: string) => Promise<boolean>;
  onClearEntireLeaderboard: () => Promise<boolean>;
  onSeedStarterTournaments: () => Promise<void>;
  onAddTournament: (params: {
    name: string;
    type: Tournament['type'];
    entry: number;
    prize: number;
    time: string;
    startAtMs?: number;
    roomId?: string;
    roomPass?: string;
    perKill?: number;
    positionPrizes?: number[];
  }) => Promise<void>;
  onUpdateTournamentRoom: (
    tourId: string,
    roomId: string,
    roomPass: string,
  ) => Promise<boolean | undefined>;
  onSetTournamentStatus: (
    tourId: string,
    status: TournamentStatus,
  ) => Promise<boolean | undefined>;
  onDeleteTournament: (
    tourId: string,
    options?: {force?: boolean},
  ) => Promise<boolean | void>;
  onCancelTournament: (tourId: string) => Promise<boolean | void>;
  onApproveDeposit: (depositId: string) => Promise<void>;
  onRejectDeposit: (depositId: string) => Promise<void>;
  onApproveWithdraw: (withdrawId: string) => Promise<void>;
  onRejectWithdraw: (withdrawId: string) => Promise<void>;
  onSettleJoinWin: (
    joinId: string,
    customPkr?: number,
    customTokens?: number,
    rank?: number,
  ) => Promise<void>;
  onSettleMatchBatch?: (
    tourId: string,
    rows: Array<{joinId: string; pkrWon: number; tokensSent: number; rank?: number}>,
  ) => Promise<boolean | undefined>;
  onPublishMatchResults: (tourId: string) => Promise<boolean | undefined>;
  onProcessTransfer: (
    transferId: string,
    action: 'Completed' | 'Rejected',
  ) => Promise<void>;
}

export const OwnerPanelView: React.FC<OwnerPanelViewProps> = ({
  firebaseUser,
  isOwner,
  secondAdminBlocked,
  allPlayers,
  tours,
  deps,
  wds,
  transfers,
  joins,
  leaderboard,
  siteSettings = DEFAULT_SITE_SETTINGS,
  onUpdateSiteSettings,
  onGoogleSignIn,
  onLogout,
  onCopy,
  onOpenPlayerApp,
  onToggleSecondAdminBlocked,
  onAdjustPlayerCoins,
  onZeroPlayerTokens,
  onZeroAllPlayersTokens,
  onResetPlayerStats,
  onRemoveLeaderboardEntry,
  onClearEntireLeaderboard,
  onSeedStarterTournaments,
  onAddTournament,
  onUpdateTournamentRoom,
  onSetTournamentStatus,
  onDeleteTournament,
  onCancelTournament,
  onApproveDeposit,
  onRejectDeposit,
  onApproveWithdraw,
  onRejectWithdraw,
  onSettleJoinWin,
  onSettleMatchBatch,
  onPublishMatchResults,
  onProcessTransfer,
}) => {
  const [activeTab, setActiveTab] = useState<OwnerTab>('matches');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyWithTokens, setOnlyWithTokens] = useState(false);
  const [coinInputs, setCoinInputs] = useState<Record<string, string>>({});
  const [togglingBlock, setTogglingBlock] = useState(false);
  const [adjustingUid, setAdjustingUid] = useState<string | null>(null);
  const [removingLbUid, setRemovingLbUid] = useState<string | null>(null);
  const [confirmZeroAll, setConfirmZeroAll] = useState(false);
  const [zeroingAll, setZeroingAll] = useState(false);
  const [confirmClearLb, setConfirmClearLb] = useState(false);
  const [clearingLb, setClearingLb] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(siteSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsDraft(siteSettings);
  }, [siteSettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSiteSettings || savingSettings) return;
    setSavingSettings(true);
    try {
      await onUpdateSiteSettings(settingsDraft);
    } finally {
      setSavingSettings(false);
    }
  };

  const playersWithTokensCount = useMemo(
    () => allPlayers.filter((p) => p.coins + p.bonusCoins > 0).length,
    [allPlayers],
  );

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allPlayers.filter((p) => {
      if (onlyWithTokens && p.coins + p.bonusCoins <= 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.num.toLowerCase().includes(q) ||
        p.gmail.toLowerCase().includes(q) ||
        p.inGameUid.toLowerCase().includes(q) ||
        p.uid.toLowerCase().includes(q)
      );
    });
    return [...list].sort(
      (a, b) => b.coins + b.bonusCoins - (a.coins + a.bonusCoins),
    );
  }, [allPlayers, onlyWithTokens, searchQuery]);

  const baseOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const playerAppUrl = `${baseOrigin}/`;
  const ownerPanelUrl = `${baseOrigin}/?panel=owner`;
  const secondAdminUrl = `${baseOrigin}/?panel=admin2`;

  const handleToggleBlock = async () => {
    if (togglingBlock) return;
    setTogglingBlock(true);
    try {
      await onToggleSecondAdminBlocked(!secondAdminBlocked);
    } finally {
      setTogglingBlock(false);
    }
  };

  const handleAdjustCoins = async (playerUid: string, sign: 1 | -1) => {
    if (adjustingUid) return;
    const raw = coinInputs[playerUid] ?? '50';
    const amount = Math.abs(Math.trunc(Number(raw)));
    if (!amount) return;
    setAdjustingUid(playerUid);
    try {
      const ok = await onAdjustPlayerCoins(playerUid, sign * amount);
      if (ok) {
        setCoinInputs((prev) => ({...prev, [playerUid]: ''}));
      }
    } finally {
      setAdjustingUid(null);
    }
  };

  const handleZeroTokens = async (playerUid: string) => {
    if (adjustingUid) return;
    setAdjustingUid(playerUid);
    try {
      await onZeroPlayerTokens(playerUid);
    } finally {
      setAdjustingUid(null);
    }
  };

  const handleResetPlayerStats = async (playerUid: string) => {
    if (adjustingUid) return;
    setAdjustingUid(playerUid);
    try {
      await onResetPlayerStats(playerUid);
    } finally {
      setAdjustingUid(null);
    }
  };

  const handleRemoveLbEntry = async (playerUid: string) => {
    if (removingLbUid) return;
    setRemovingLbUid(playerUid);
    try {
      await onRemoveLeaderboardEntry(playerUid);
    } finally {
      setRemovingLbUid(null);
    }
  };

  const handleConfirmZeroAll = async () => {
    if (zeroingAll) return;
    setZeroingAll(true);
    try {
      await onZeroAllPlayersTokens();
      setConfirmZeroAll(false);
    } finally {
      setZeroingAll(false);
    }
  };

  const handleConfirmClearLb = async () => {
    if (clearingLb) return;
    setClearingLb(true);
    try {
      await onClearEntireLeaderboard();
      setConfirmClearLb(false);
    } finally {
      setClearingLb(false);
    }
  };

  // Step 1: Owner signs in with Gmail ONLY
  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-md py-8 md:py-14">
        <div className="rounded-2xl border border-[#FF6B00]/45 bg-[#0D0F16] p-7 shadow-2xl shadow-black/60 md:p-8">
          <div className="flex items-center gap-3.5">
            <img
              src={OMEGA_LOGO_URL}
              alt="Zero E-Sports Official"
              className="h-14 w-14 rounded-xl border-2 border-[#FF6B00]/80 bg-[#0A0B0F] object-cover ring-1 ring-amber-400/35 shadow-lg shadow-[#FF6B00]/25"
            />
            <div>
              <p className="text-xs font-bold text-[#FF8A3D]">Zero E-Sports Official</p>
              <h1 className="font-display text-2xl font-black text-white">
                Owner Panel Login
              </h1>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-zinc-300">
            Apne Owner Gmail account se sign in karein. Seedha poora Zero E-Sports Official
            Owner Console khul jayega.
          </p>

          <button
            type="button"
            onClick={() => void onGoogleSignIn()}
            className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-[#FF6B00]/25 hover:brightness-110"
          >
            <ShieldCheck className="h-4 w-4" />
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  // Step 2: Signed in with a different Gmail
  if (!isOwner) {
    return (
      <div className="mx-auto max-w-md py-8 md:py-14">
        <div className="rounded-2xl border border-amber-500/40 bg-[#0D0F16] p-7 text-center md:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-black text-white">
            Owner Gmail Required
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-300">
            Abhi aap <span className="text-white">{firebaseUser.email}</span> se sign in
            hain. Owner Panel sirf Owner Gmail se khulta hai.
          </p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white"
            >
              <LogOut className="h-4 w-4" />
              Switch Google Account
            </button>
            <button
              type="button"
              onClick={onOpenPlayerApp}
              className="min-h-[42px] w-full whitespace-nowrap rounded-xl border border-white/15 bg-[#151822] px-5 py-2 text-xs font-bold text-zinc-200"
            >
              Player App Kholen
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pendingDepsCount = deps.filter((d) => d.status === 'Pending').length;
  const pendingWdsCount = wds.filter((w) => w.status === 'Pending').length;
  const pendingTxCount = transfers.filter((t) => t.status === 'Pending').length;
  const totalPendingPayments = pendingDepsCount + pendingWdsCount + pendingTxCount;
  const activeToursCount = tours.filter((t) => (t.status || 'open') !== 'ended').length;
  const uniqueJoinedPlayersCount = new Set(joins.map((j) => j.playerUid)).size;

  const tabs: {id: OwnerTab; label: string; count?: number; icon: typeof Trophy}[] = [
    {id: 'matches', label: 'Matches', count: tours.length, icon: Trophy},
    {id: 'create', label: 'Create Match', icon: Plus},
    {id: 'payments', label: 'Payments', count: totalPendingPayments, icon: Wallet},
    {id: 'players', label: 'Players', count: allPlayers.length, icon: Users},
    {id: 'settings', label: 'Settings & Numbers', icon: Settings},
  ];

  return (
    <div className="space-y-5 arena-enter">
      {/* Premium Obsidian Command Header */}
      <section className="rounded-2xl border border-[#FF6B00]/50 bg-gradient-to-br from-[#141722] via-[#0D0F16] to-[#0A0B0F] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <img
              src={OMEGA_LOGO_URL}
              alt="Zero E-Sports Official"
              className="h-14 w-14 shrink-0 rounded-xl border-2 border-[#FF6B00]/80 bg-[#0A0B0F] object-cover ring-1 ring-amber-400/35 shadow-lg shadow-[#FF6B00]/25"
            />
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF8A3D]">
                <Crown className="h-3.5 w-3.5" />
                Zero E-Sports Official · Owner Console
              </p>
              <h1 className="font-display text-2xl font-black tracking-wide text-white sm:text-3xl">
                Owner Admin Panel
              </h1>
              <p className="truncate text-xs text-zinc-400">{firebaseUser.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tours.length === 0 && (
              <button
                type="button"
                onClick={() => void onSeedStarterTournaments()}
                className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-400/45 bg-amber-500/15 px-4 py-2 text-xs font-extrabold text-amber-300 hover:bg-amber-500/25"
              >
                <Sparkles className="h-4 w-4" />
                Starter Matches
              </button>
            )}
            <button
              type="button"
              onClick={onOpenPlayerApp}
              className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#151822] px-4 py-2 text-xs font-bold text-zinc-200 hover:border-[#FF6B00]/60"
            >
              View Player App
            </button>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>

        {/* 4 Clean KPI Cards */}
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-[#12151F] p-3.5">
            <p className="text-[11px] font-semibold text-zinc-400">Active Matches</p>
            <p className="font-mono-num mt-1 text-2xl font-black text-white">
              {activeToursCount}
            </p>
            <p className="font-mono-num text-[11px] text-zinc-500">
              {tours.length} total created
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#12151F] p-3.5">
            <p className="text-[11px] font-semibold text-zinc-400">Joined Entries</p>
            <p className="font-mono-num mt-1 text-2xl font-black text-sky-300">
              {joins.length}
            </p>
            <p className="font-mono-num text-[11px] text-zinc-500">
              {uniqueJoinedPlayersCount} unique players
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#12151F] p-3.5">
            <p className="text-[11px] font-semibold text-zinc-400">Pending Payments</p>
            <p
              className={`font-mono-num mt-1 text-2xl font-black ${
                totalPendingPayments > 0 ? 'text-amber-300' : 'text-emerald-400'
              }`}
            >
              {totalPendingPayments}
            </p>
            <p className="font-mono-num text-[11px] text-zinc-500">
              {pendingDepsCount} Dep · {pendingWdsCount} WD · {pendingTxCount} TX
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#12151F] p-3.5">
            <p className="text-[11px] font-semibold text-zinc-400">Registered Players</p>
            <p className="font-mono-num mt-1 text-2xl font-black text-emerald-400">
              {allPlayers.length}
            </p>
            <p className="font-mono-num text-[11px] text-zinc-500">
              {leaderboard.length} on leaderboard
            </p>
          </div>
        </div>
      </section>

      {/* Clean Horizontal Tab Bar */}
      <nav
        aria-label="Owner panel sections"
        className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-white/10 bg-[#0D0F16] p-2"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
                active
                  ? 'bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] text-white shadow-lg shadow-[#FF6B00]/20'
                  : 'text-zinc-300 hover:bg-[#171A24] hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={`font-mono-num text-[11px] ${
                    active ? 'text-white/90' : 'text-amber-300'
                  }`}
                >
                  ({tab.count})
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Tab Content */}
      {(activeTab === 'matches' || activeTab === 'create' || activeTab === 'payments') && (
        <AdminOperationsSections
          tours={tours}
          deps={deps}
          wds={wds}
          joins={joins}
          transfers={transfers}
          currentAdminUid={firebaseUser.uid}
          isOwnerAdmin={isOwner}
          showTransfers
          visibleSection={
            activeTab === 'payments'
              ? 'finance'
              : activeTab === 'create'
                ? 'create'
                : 'matches'
          }
          onRequestCreateTab={() => setActiveTab('create')}
          onAddTournament={async (params) => {
            await onAddTournament(params);
            setActiveTab('matches');
          }}
          onUpdateTournamentRoom={onUpdateTournamentRoom}
          onSetTournamentStatus={onSetTournamentStatus}
          onDeleteTournament={onDeleteTournament}
          onCancelTournament={onCancelTournament}
          onApproveDeposit={onApproveDeposit}
          onRejectDeposit={onRejectDeposit}
          onApproveWithdraw={onApproveWithdraw}
          onRejectWithdraw={onRejectWithdraw}
          onSettleJoinWin={onSettleJoinWin}
          onSettleMatchBatch={onSettleMatchBatch}
          onPublishMatchResults={onPublishMatchResults}
          onProcessTransfer={onProcessTransfer}
        />
      )}

      {activeTab === 'players' && (
        <div className="space-y-5">
          {/* All Players & Token Manager */}
          <section className="rounded-2xl border border-white/15 bg-[#0E1017] p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <h2 className="font-display text-2xl font-black text-white">
                  Players &amp; Tokens ({allPlayers.length})
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Kisi bhi player ke tokens add, deduct ya zero karein
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyWithTokens((prev) => !prev)}
                  className={`min-h-[42px] whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors ${
                    onlyWithTokens
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-white/15 bg-[#151822] text-zinc-200 hover:border-amber-400/60'
                  }`}
                >
                  Tokens Wale ({playersWithTokensCount})
                </button>

                {!confirmZeroAll ? (
                  <button
                    type="button"
                    disabled={playersWithTokensCount === 0}
                    onClick={() => setConfirmZeroAll(true)}
                    className="min-h-[42px] whitespace-nowrap rounded-xl border border-red-500/45 bg-red-500/15 px-3.5 py-2 text-xs font-extrabold text-red-300 hover:bg-red-500/25 disabled:opacity-40"
                  >
                    Zero All Tokens
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-xl border border-red-500/50 bg-[#1D1215] p-1">
                    <button
                      type="button"
                      disabled={zeroingAll}
                      onClick={() => void handleConfirmZeroAll()}
                      className="min-h-[34px] whitespace-nowrap rounded-lg bg-red-600 px-3 py-1 text-xs font-extrabold text-white disabled:opacity-50"
                    >
                      {zeroingAll ? 'Zeroing...' : 'Confirm Zero'}
                    </button>
                    <button
                      type="button"
                      disabled={zeroingAll}
                      onClick={() => setConfirmZeroAll(false)}
                      className="min-h-[34px] whitespace-nowrap rounded-lg bg-[#151822] px-2.5 py-1 text-xs font-bold text-zinc-200"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Name, Number, UID..."
                    className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#151822] pl-9 pr-3.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {filteredPlayers.length === 0 ? (
              <p className="mt-4 text-xs text-zinc-400">
                {allPlayers.length === 0
                  ? 'Abhi koi player register nahi hua.'
                  : 'Search se koi player nahi mila.'}
              </p>
            ) : (
              <div className="mt-4 divide-y divide-white/10">
                {filteredPlayers.map((p) => {
                  const playerJoinCount = joins.filter((j) => j.playerUid === p.uid).length;
                  const amountVal = coinInputs[p.uid] ?? '50';
                  return (
                    <div
                      key={p.uid}
                      className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 lg:flex-row lg:items-center"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white">
                          {p.name}{' '}
                          <span className="font-mono-num text-xs font-normal text-zinc-400">
                            · {p.num || 'No number'}
                          </span>
                        </p>
                        <p className="mt-0.5 truncate text-xs text-zinc-400">
                          {p.gmail} · UID:{' '}
                          <span className="font-mono-num text-zinc-200">
                            {p.inGameUid || 'N/A'}
                          </span>{' '}
                          · Joins: <span className="font-mono-num">{playerJoinCount}</span>
                        </p>
                        <p className="font-mono-num mt-1 text-xs font-semibold text-amber-300">
                          Top-Up: {p.coins} · Bonus: {p.bonusCoins} · Rs {p.pkr} · {p.wins} Wins
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-24">
                          <Coins className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amber-400" />
                          <input
                            type="number"
                            min={1}
                            value={amountVal}
                            onChange={(e) =>
                              setCoinInputs((prev) => ({
                                ...prev,
                                [p.uid]: e.target.value,
                              }))
                            }
                            aria-label={`Coins for ${p.name}`}
                            className="font-mono-num min-h-[38px] w-full rounded-lg border border-white/15 bg-[#151822] pl-8 pr-2 text-xs text-white focus:border-[#FF6B00] focus:outline-none"
                          />
                        </div>

                        <button
                          type="button"
                          disabled={adjustingUid === p.uid}
                          onClick={() => void handleAdjustCoins(p.uid, 1)}
                          className="min-h-[38px] whitespace-nowrap rounded-lg bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                        >
                          + Add
                        </button>
                        <button
                          type="button"
                          disabled={adjustingUid === p.uid}
                          onClick={() => void handleAdjustCoins(p.uid, -1)}
                          className="min-h-[38px] whitespace-nowrap rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/25 disabled:opacity-50"
                        >
                          - Deduct
                        </button>
                        <button
                          type="button"
                          disabled={adjustingUid === p.uid}
                          onClick={() => void handleZeroTokens(p.uid)}
                          className="min-h-[38px] whitespace-nowrap rounded-lg border border-white/15 bg-[#151822] px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-amber-400 disabled:opacity-50"
                        >
                          0 Tokens
                        </button>
                        <button
                          type="button"
                          disabled={adjustingUid === p.uid}
                          onClick={() => void handleResetPlayerStats(p.uid)}
                          className="min-h-[38px] whitespace-nowrap rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
                        >
                          Reset LB
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Leaderboard Cleanup */}
          <section className="rounded-2xl border border-amber-500/35 bg-[#0E1017] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-black text-white">
                  Leaderboard Winners ({leaderboard.length})
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Leaderboard ko fresh start karne ke liye yahan se winners clear karein
                </p>
              </div>

              {!confirmClearLb ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearLb(true)}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-red-500/50 bg-red-500/15 px-4 py-2 text-xs font-extrabold text-red-300 hover:bg-red-500/25"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear Leaderboard
                </button>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-red-500/50 bg-[#1D1215] p-1.5">
                  <button
                    type="button"
                    disabled={clearingLb}
                    onClick={() => void handleConfirmClearLb()}
                    className="min-h-[36px] whitespace-nowrap rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-extrabold text-white disabled:opacity-50"
                  >
                    {clearingLb ? 'Clearing...' : 'Confirm Clear'}
                  </button>
                  <button
                    type="button"
                    disabled={clearingLb}
                    onClick={() => setConfirmClearLb(false)}
                    className="min-h-[36px] whitespace-nowrap rounded-lg bg-[#151822] px-3 py-1.5 text-xs font-bold text-zinc-200"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {leaderboard.length === 0 ? (
              <p className="mt-4 text-xs text-zinc-400">
                Abhi leaderboard par koi winner nahi hai.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-white/10">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.uid}
                    className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-white">
                        <span className="font-mono-num mr-2 text-amber-300">
                          #{idx + 1}
                        </span>
                        {entry.name}
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs text-zinc-400">
                        {entry.wins} Wins · Rs {entry.pkrWon.toLocaleString()} · {entry.xp} XP
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={removingLbUid === entry.uid}
                      onClick={() => void handleRemoveLbEntry(entry.uid)}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-500/45 bg-red-500/15 px-3.5 py-1.5 text-xs font-extrabold text-red-300 hover:bg-red-500/25 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {removingLbUid === entry.uid ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="space-y-5">
          {/* Owner-Only Live Payment & Contact Numbers Editor */}
          <section className="rounded-2xl border-2 border-[#FF6B00]/55 bg-gradient-to-br from-[#141621] via-[#0E1017] to-[#0A0C11] p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FF8A3D]">
                  <Phone className="h-3.5 w-3.5" />
                  Owner Only · Live Instant Update
                </p>
                <h2 className="font-display mt-0.5 text-2xl font-black text-white sm:text-3xl">
                  JazzCash, Easypaisa &amp; WhatsApp Numbers
                </h2>
                <p className="mt-1 text-xs font-semibold text-zinc-300">
                  Yahan save karte hi tamam players ko naye numbers Login, Matches aur Wallet mein foran show honge.
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF7A00] to-[#FF3D00] text-white shadow-lg shadow-[#FF6B00]/25">
                <MessageCircle className="h-5 w-5" />
              </div>
            </div>

            <form onSubmit={handleSaveSettings} className="mt-5 space-y-5">
              {/* Payment Numbers */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-emerald-500/35 bg-[#121917] p-4">
                  <label
                    htmlFor="owner-jazzcash"
                    className="block text-xs font-extrabold text-emerald-300"
                  >
                    JazzCash Number *
                  </label>
                  <input
                    id="owner-jazzcash"
                    type="tel"
                    required
                    value={settingsDraft.jazzcashNumber}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        jazzcashNumber: e.target.value,
                      }))
                    }
                    placeholder="03462172149"
                    className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0A0D12] px-3.5 py-2 text-sm font-bold text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div className="rounded-xl border border-white/15 bg-[#131620] p-4">
                  <label
                    htmlFor="owner-jc-label"
                    className="block text-xs font-extrabold text-zinc-200"
                  >
                    Payment Account Label
                  </label>
                  <input
                    id="owner-jc-label"
                    type="text"
                    value={settingsDraft.jazzcashLabel}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        jazzcashLabel: e.target.value,
                      }))
                    }
                    placeholder="JazzCash / Easypaisa"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0A0D12] px-3.5 py-2 text-sm font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div className="rounded-xl border border-sky-400/35 bg-[#101720] p-4">
                  <label
                    htmlFor="owner-easypaisa"
                    className="block text-xs font-extrabold text-sky-300"
                  >
                    Easypaisa Number (Alag · Optional)
                  </label>
                  <input
                    id="owner-easypaisa"
                    type="tel"
                    value={settingsDraft.easypaisaNumber}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        easypaisaNumber: e.target.value,
                      }))
                    }
                    placeholder="Khali = ek hi number"
                    className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0A0D12] px-3.5 py-2 text-sm font-bold text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Dual WhatsApp Contact Numbers */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-[#FF6B00]/35 bg-[#15151E] p-4">
                  <p className="text-xs font-extrabold text-[#FF8A3D]">
                    WhatsApp Contact #1 (Owner Support)
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="owner-wa1"
                        className="block text-[11px] font-bold text-zinc-300"
                      >
                        Number *
                      </label>
                      <input
                        id="owner-wa1"
                        type="tel"
                        required
                        value={settingsDraft.whatsappPrimary}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            whatsappPrimary: e.target.value,
                          }))
                        }
                        placeholder="03046667932"
                        className="font-mono-num mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#0A0D12] px-3 py-2 text-sm font-bold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="owner-wa1-label"
                        className="block text-[11px] font-bold text-zinc-300"
                      >
                        Naam / Label
                      </label>
                      <input
                        id="owner-wa1-label"
                        type="text"
                        value={settingsDraft.whatsappPrimaryLabel}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            whatsappPrimaryLabel: e.target.value,
                          }))
                        }
                        placeholder="Owner Support"
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#0A0D12] px-3 py-2 text-sm font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-emerald-500/35 bg-[#111917] p-4">
                  <p className="text-xs font-extrabold text-emerald-300">
                    WhatsApp Contact #2 (Admin 2 Support · Optional)
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="owner-wa2"
                        className="block text-[11px] font-bold text-zinc-300"
                      >
                        Number #2
                      </label>
                      <input
                        id="owner-wa2"
                        type="tel"
                        value={settingsDraft.whatsappSecondary}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            whatsappSecondary: e.target.value,
                          }))
                        }
                        placeholder="03XX XXXXXXX"
                        className="font-mono-num mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#0A0D12] px-3 py-2 text-sm font-bold text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="owner-wa2-label"
                        className="block text-[11px] font-bold text-zinc-300"
                      >
                        Naam / Label
                      </label>
                      <input
                        id="owner-wa2-label"
                        type="text"
                        value={settingsDraft.whatsappSecondaryLabel}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            whatsappSecondaryLabel: e.target.value,
                          }))
                        }
                        placeholder="Admin 2 Support"
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#0A0D12] px-3 py-2 text-sm font-semibold text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Preview Strip */}
              <div className="rounded-xl border border-white/10 bg-[#0A0C12] p-3.5 text-xs">
                <p className="font-bold text-zinc-400">Live Player Preview:</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono-num font-extrabold">
                  <span className="text-emerald-300">
                    JC: {settingsDraft.jazzcashNumber || '—'}
                  </span>
                  {(settingsDraft?.easypaisaNumber || '').trim() && (
                    <span className="text-sky-300">
                      EP: {settingsDraft.easypaisaNumber}
                    </span>
                  )}
                  <span className="text-amber-300">
                    WA #1: {formatPhoneDisplay(settingsDraft.whatsappPrimary) || '—'}
                  </span>
                  {(settingsDraft?.whatsappSecondary || '').trim() && (
                    <span className="text-emerald-400">
                      WA #2: {formatPhoneDisplay(settingsDraft.whatsappSecondary)}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSettings || !onUpdateSiteSettings}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-3 text-sm font-black uppercase tracking-wide text-white shadow-lg shadow-[#FF6B00]/25 hover:brightness-110 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingSettings ? 'Saving Live...' : 'Save Numbers Live'}
              </button>
            </form>
          </section>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Separate Panel Links */}
            <section className="rounded-2xl border border-white/15 bg-[#0E1017] p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-black text-white">
                    App &amp; Admin Panel Links
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Har panel ka alag link — ek click mein copy karein
                  </p>
                </div>
                <Link2 className="h-5 w-5 text-[#FF7A1A]" />
              </div>

              <div className="mt-4 space-y-3">
                <div className="flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-[#151822] p-3.5 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">Player App Link</p>
                    <p className="font-mono-num mt-0.5 truncate text-xs text-zinc-400">
                      {playerAppUrl}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onCopy(playerAppUrl, 'Player Link')}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#0D0F16] px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-[#FF6B00]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Link
                  </button>
                </div>

                <div className="flex flex-col justify-between gap-2 rounded-xl border border-[#FF6B00]/30 bg-[#151822] p-3.5 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#FF8A3D]">Owner Panel Link</p>
                    <p className="font-mono-num mt-0.5 truncate text-xs text-zinc-400">
                      {ownerPanelUrl}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onCopy(ownerPanelUrl, 'Owner Panel Link')}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#FF6B00]/40 bg-[#FF6B00]/15 px-3 py-1.5 text-xs font-bold text-[#FF8A3D] hover:bg-[#FF6B00]/25"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Owner Link
                  </button>
                </div>

                <div className="flex flex-col justify-between gap-2 rounded-xl border border-emerald-500/30 bg-[#151822] p-3.5 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-emerald-300">
                      Second Admin Panel Link (Password: 123456)
                    </p>
                    <p className="font-mono-num mt-0.5 truncate text-xs text-zinc-400">
                      {secondAdminUrl}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onCopy(secondAdminUrl, 'Second Admin Link')}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Admin-2 Link
                  </button>
                </div>
              </div>
            </section>

            {/* Second Admin Block / Unblock */}
            <section className="flex flex-col justify-between rounded-2xl border border-white/15 bg-[#0E1017] p-6 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-black text-white">
                    Second Admin Access
                  </h2>
                  {secondAdminBlocked ? (
                    <Ban className="h-5 w-5 text-red-400" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                  )}
                </div>

                <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                  Second Admin password <span className="font-mono-num font-bold text-white">123456</span>{' '}
                  hai. Ek click se access band ya chalu kar sakte hain.
                </p>

                <div className="mt-4 rounded-xl border border-white/10 bg-[#151822] p-4">
                  <p className="text-xs text-zinc-400">Current Status</p>
                  <p
                    className={`mt-1 text-sm font-extrabold ${
                      secondAdminBlocked ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {secondAdminBlocked ? 'Blocked — Access Band Hai' : 'Active — Access Khula Hai'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={togglingBlock}
                onClick={() => void handleToggleBlock()}
                className={`mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-xs font-extrabold transition-colors disabled:opacity-60 ${
                  secondAdminBlocked
                    ? 'border border-emerald-500/50 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                    : 'border border-red-500/50 bg-red-500/20 text-red-300 hover:bg-red-500/30'
                }`}
              >
                {secondAdminBlocked ? (
                  <>
                    <Unlock className="h-4 w-4" />
                    {togglingBlock ? 'Updating...' : 'Unblock Second Admin'}
                  </>
                ) : (
                  <>
                    <Ban className="h-4 w-4" />
                    {togglingBlock ? 'Updating...' : 'Block Second Admin'}
                  </>
                )}
              </button>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

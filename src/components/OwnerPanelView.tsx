import React, {useMemo, useState} from 'react';
import type {User as FirebaseUser} from 'firebase/auth';
import {
  Ban,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Link2,
  LogOut,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlock,
  Users,
} from 'lucide-react';
import type {
  CoinTransfer,
  DepositRequest,
  JoinedTournament,
  Tournament,
  TournamentStatus,
  UserAccount,
  WithdrawRequest,
} from '../types';
import {AdminOperationsSections} from './AdminOperationsSections';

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
  onGoogleSignIn: () => Promise<boolean>;
  onLogout: () => Promise<void>;
  onCopy: (value: string, label: string) => Promise<void>;
  onOpenPlayerApp: () => void;
  onToggleSecondAdminBlocked: (blocked: boolean) => Promise<boolean | undefined>;
  onAdjustPlayerCoins: (
    playerUid: string,
    deltaCoins: number,
  ) => Promise<boolean | undefined>;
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
  onDeleteTournament: (tourId: string) => Promise<void>;
  onApproveDeposit: (depositId: string) => Promise<void>;
  onRejectDeposit: (depositId: string) => Promise<void>;
  onApproveWithdraw: (withdrawId: string) => Promise<void>;
  onRejectWithdraw: (withdrawId: string) => Promise<void>;
  onSettleJoinWin: (
    joinId: string,
    customPkr?: number,
    customTokens?: number,
  ) => Promise<void>;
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
  onGoogleSignIn,
  onLogout,
  onCopy,
  onOpenPlayerApp,
  onToggleSecondAdminBlocked,
  onAdjustPlayerCoins,
  onSeedStarterTournaments,
  onAddTournament,
  onUpdateTournamentRoom,
  onSetTournamentStatus,
  onDeleteTournament,
  onApproveDeposit,
  onRejectDeposit,
  onApproveWithdraw,
  onRejectWithdraw,
  onSettleJoinWin,
  onPublishMatchResults,
  onProcessTransfer,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [coinInputs, setCoinInputs] = useState<Record<string, string>>({});
  const [togglingBlock, setTogglingBlock] = useState(false);
  const [adjustingUid, setAdjustingUid] = useState<string | null>(null);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allPlayers;
    return allPlayers.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.num.toLowerCase().includes(q) ||
        p.gmail.toLowerCase().includes(q) ||
        p.inGameUid.toLowerCase().includes(q) ||
        p.uid.toLowerCase().includes(q),
    );
  }, [allPlayers, searchQuery]);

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

  // Step 1: Owner signs in with Gmail ONLY (No password field)
  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-md py-8 md:py-12">
        <div className="rounded-2xl border border-white/10 bg-[#13151D] p-6 md:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF6B00]/15 text-[#FF7A1A]">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                Owner Panel Login
              </h1>
              <p className="text-xs text-zinc-400">
                Direct Gmail Sign-In (No Password Needed)
              </p>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-zinc-300">
            Apne Owner Gmail account se Continue with Google par tap karein. Koi password
            nahi mangega — seedha Owner Console khul jayega.
          </p>

          <button
            type="button"
            onClick={() => void onGoogleSignIn()}
            className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#FF6B00]/20"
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
      <div className="mx-auto max-w-md py-8 md:py-12">
        <div className="rounded-2xl border border-white/10 bg-[#13151D] p-6 text-center md:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-white">
            Owner Gmail Required
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Abhi aap <span className="text-zinc-200">{firebaseUser.email}</span> se sign in
            hain. Owner Panel sirf Owner ke Gmail account se khulta hai.
          </p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-bold text-white"
            >
              <LogOut className="h-4 w-4" />
              Switch Google Account
            </button>
            <button
              type="button"
              onClick={onOpenPlayerApp}
              className="min-h-[42px] w-full whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-5 py-2 text-xs font-semibold text-zinc-200"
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
  const uniqueJoinedPlayersCount = new Set(joins.map((j) => j.playerUid)).size;

  return (
    <div className="space-y-6">
      {/* Header Strip */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#13151D] p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-[#FF7A1A]">
            Owner Master Console · {firebaseUser.email}
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-white">
            Owner Admin Panel
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            <span className="font-mono-num text-zinc-200">{allPlayers.length}</span>{' '}
            Registered Players ·{' '}
            <span className="font-mono-num text-zinc-200">{joins.length}</span> Total
            Joins ({uniqueJoinedPlayersCount} Unique) ·{' '}
            <span className="font-mono-num text-zinc-200">{pendingDepsCount}</span>{' '}
            Deposits ·{' '}
            <span className="font-mono-num text-zinc-200">{pendingWdsCount}</span>{' '}
            Withdrawals ·{' '}
            <span className="font-mono-num text-zinc-200">{pendingTxCount}</span>{' '}
            Transfers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tours.length === 0 && (
            <button
              type="button"
              onClick={() => void onSeedStarterTournaments()}
              className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
            >
              <Sparkles className="h-4 w-4" />
              Seed 4 Starter Tournaments
            </button>
          )}
          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-red-500/60"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </section>

      {/* Owner Controls: Separate Panel Links + Second Admin Block/Unblock */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Separate Panel Links */}
        <section className="rounded-2xl border border-white/10 bg-[#13151D] p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Separate Panel Links
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Players ke liye alag link aur dono Admins ke liye bilkul alag links
              </p>
            </div>
            <Link2 className="h-5 w-5 text-[#FF7A1A]" />
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-[#191C26] p-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">
                  Player Website Link (No Admin Inside)
                </p>
                <p className="font-mono-num mt-0.5 truncate text-xs text-zinc-400">
                  {playerAppUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onCopy(playerAppUrl, 'Player Link')}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#13151D] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#FF6B00]"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Player Link
              </button>
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-[#191C26] p-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#FF8A3D]">
                  Owner Panel Link (Gmail Login Only)
                </p>
                <p className="font-mono-num mt-0.5 truncate text-xs text-zinc-400">
                  {ownerPanelUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onCopy(ownerPanelUrl, 'Owner Panel Link')}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#FF6B00]/40 bg-[#FF6B00]/15 px-3 py-1.5 text-xs font-semibold text-[#FF8A3D] hover:bg-[#FF6B00]/25"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Owner Link
              </button>
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-[#191C26] p-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-emerald-300">
                  Second Admin Panel Link (Password: 82600)
                </p>
                <p className="font-mono-num mt-0.5 truncate text-xs text-zinc-400">
                  {secondAdminUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onCopy(secondAdminUrl, 'Second Admin Link')}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Admin-2 Link
              </button>
            </div>
          </div>
        </section>

        {/* Second Admin Block / Unblock Card */}
        <section className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#13151D] p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-white">
                Second Admin Control
              </h2>
              {secondAdminBlocked ? (
                <Ban className="h-5 w-5 text-red-400" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              )}
            </div>

            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Second Admin Panel password <span className="font-mono-num text-white">82600</span>{' '}
              par chalta hai. Aap jab chahein ek click se Second Admin ko block ya unblock
              kar sakte hain.
            </p>

            <div className="mt-4 rounded-xl border border-white/10 bg-[#191C26] p-4">
              <p className="text-xs text-zinc-400">Current Status</p>
              <p
                className={`mt-1 text-sm font-bold ${
                  secondAdminBlocked ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {secondAdminBlocked
                  ? 'Blocked — Second Admin Panel Band Hai'
                  : 'Active — Second Admin Access Khula Hai'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={togglingBlock}
            onClick={() => void handleToggleBlock()}
            className={`mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-xs font-bold transition-colors disabled:opacity-60 ${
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

      {/* Owner Player Directory & Direct Token / Coin Top-Up */}
      <section className="rounded-2xl border border-white/10 bg-[#13151D] p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#FF7A1A]" />
              <h2 className="font-display text-2xl font-bold text-white">
                All Players &amp; Token Manager ({allPlayers.length})
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Total registered players: {allPlayers.length} · Joined match entries:{' '}
              {joins.length} · Kisi bhi player ki ID mein direct Coins (Tokens) daalein
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Name, Number, Gmail, UID..."
              className="min-h-[42px] w-full rounded-xl border border-white/10 bg-[#191C26] pl-9 pr-3.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
            />
          </div>
        </div>

        {filteredPlayers.length === 0 ? (
          <p className="mt-4 text-xs text-zinc-400">
            {allPlayers.length === 0
              ? 'Abhi koi player register nahi hua.'
              : 'Search query se koi player match nahi hua.'}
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
                      {p.gmail} · In-Game UID:{' '}
                      <span className="font-mono-num text-zinc-200">
                        {p.inGameUid || 'N/A'}
                      </span>{' '}
                      · Joins: <span className="font-mono-num">{playerJoinCount}</span>
                    </p>
                    <p className="font-mono-num mt-1 text-xs font-semibold text-amber-300">
                      Top-Up: {p.coins} · Bonus: {p.bonusCoins} · Rs {p.pkr} PKR · {p.wins} Wins
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-28">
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
                        className="font-mono-num min-h-[38px] w-full rounded-lg border border-white/10 bg-[#191C26] pl-8 pr-2 text-xs text-white focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={adjustingUid === p.uid}
                      onClick={() => void handleAdjustCoins(p.uid, 1)}
                      className="min-h-[38px] whitespace-nowrap rounded-lg bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                    >
                      + Token Daalein
                    </button>

                    <button
                      type="button"
                      disabled={adjustingUid === p.uid}
                      onClick={() => void handleAdjustCoins(p.uid, -1)}
                      className="min-h-[38px] whitespace-nowrap rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/25 disabled:opacity-50"
                    >
                      - Deduct
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Shared Tournament, Deposit, Withdraw, and Transfer Operations */}
      <AdminOperationsSections
        tours={tours}
        deps={deps}
        wds={wds}
        joins={joins}
        transfers={transfers}
        currentAdminUid={firebaseUser.uid}
        isOwnerAdmin={isOwner}
        showTransfers
        onAddTournament={onAddTournament}
        onUpdateTournamentRoom={onUpdateTournamentRoom}
        onSetTournamentStatus={onSetTournamentStatus}
        onDeleteTournament={onDeleteTournament}
        onApproveDeposit={onApproveDeposit}
        onRejectDeposit={onRejectDeposit}
        onApproveWithdraw={onApproveWithdraw}
        onRejectWithdraw={onRejectWithdraw}
        onSettleJoinWin={onSettleJoinWin}
        onPublishMatchResults={onPublishMatchResults}
        onProcessTransfer={onProcessTransfer}
      />
    </div>
  );
};

import React, {useState} from 'react';
import type {User as FirebaseUser} from 'firebase/auth';
import {Ban, KeyRound, LogOut, Plus, ShieldCheck, Trophy} from 'lucide-react';
import {OMEGA_LOGO_URL} from '../data/initialData';
import type {JoinedTournament, Tournament, TournamentStatus} from '../types';
import {AdminOperationsSections} from './AdminOperationsSections';

type Admin2Tab = 'matches' | 'create';

interface SecondAdminViewProps {
  firebaseUser: FirebaseUser | null;
  isOwner: boolean;
  secondAdminBlocked: boolean;
  isSecondAdminSessionActive: boolean;
  tours: Tournament[];
  joins: JoinedTournament[];
  onGoogleSignIn: () => Promise<boolean>;
  onVerifyPasscode: (passcode: string) => Promise<boolean | undefined>;
  onLogout: () => Promise<void>;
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
}

export const SecondAdminView: React.FC<SecondAdminViewProps> = ({
  firebaseUser,
  isOwner,
  secondAdminBlocked,
  isSecondAdminSessionActive,
  tours,
  joins,
  onGoogleSignIn,
  onVerifyPasscode,
  onLogout,
  onAddTournament,
  onUpdateTournamentRoom,
  onSetTournamentStatus,
  onDeleteTournament,
  onCancelTournament,
  onSettleJoinWin,
  onSettleMatchBatch,
  onPublishMatchResults,
}) => {
  const [activeTab, setActiveTab] = useState<Admin2Tab>('matches');
  const [passcode, setPasscode] = useState('');
  const [verifying, setVerifying] = useState(false);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying) return;
    setVerifying(true);
    try {
      const ok = await onVerifyPasscode(passcode);
      if (ok) setPasscode('');
    } finally {
      setVerifying(false);
    }
  };

  // Step 1: Google Verification
  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-md py-8 md:py-14">
        <div className="rounded-2xl border border-emerald-500/40 bg-[#0D0F16] p-7 shadow-2xl shadow-black/60 md:p-8">
          <div className="flex items-center gap-3.5">
            <img
              src={OMEGA_LOGO_URL}
              alt="Zero E-Sports Official"
              className="h-14 w-14 rounded-xl border-2 border-[#FF6B00]/80 bg-[#0A0B0F] object-cover ring-1 ring-amber-400/35 shadow-lg shadow-[#FF6B00]/25"
            />
            <div>
              <p className="text-xs font-bold text-emerald-400">Zero E-Sports Official</p>
              <h1 className="font-display text-2xl font-black text-white">
                Second Admin Panel
              </h1>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-zinc-300">
            Step 1: Google account se sign in karein. Phir Second Admin password dal kar
            panel kholein.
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

  // Step 2: Live Block Gate enforced by Owner
  if (secondAdminBlocked && !isOwner) {
    return (
      <div className="mx-auto max-w-md py-8 md:py-14">
        <div className="rounded-2xl border border-red-500/35 bg-[#0D0F16] p-7 text-center md:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
            <Ban className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-black text-white">
            Access Blocked by Owner
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-300">
            Owner ne Second Admin Panel ko block kar diya hai. Unblock hone par yeh panel
            dobara khul jayega.
          </p>
          <p className="mt-2 text-xs text-zinc-500">{firebaseUser.email}</p>

          <button
            type="button"
            onClick={() => void onLogout()}
            className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-[#151822] px-5 py-2.5 text-xs font-bold text-zinc-200 hover:border-red-500/50"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </div>
    );
  }

  // Step 3: Password Gate
  if (!isSecondAdminSessionActive) {
    return (
      <div className="mx-auto max-w-md py-8 md:py-14">
        <div className="rounded-2xl border border-[#FF6B00]/40 bg-[#0D0F16] p-7 shadow-2xl shadow-black/60 md:p-8">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={OMEGA_LOGO_URL}
                alt="Zero E-Sports Official"
                className="h-12 w-12 rounded-xl border-2 border-[#FF6B00]/80 bg-[#0A0B0F] object-cover ring-1 ring-amber-400/35"
              />
              <div>
                <h1 className="font-display text-2xl font-black text-white">
                  Enter Password
                </h1>
                <p className="truncate text-xs text-zinc-400">{firebaseUser.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-[#151822] px-3 py-1.5 text-xs font-bold text-zinc-300 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Switch
            </button>
          </div>

          <form onSubmit={handleUnlock} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="second-admin-passcode"
                className="flex items-center gap-1.5 text-xs font-bold text-zinc-200"
              >
                <KeyRound className="h-3.5 w-3.5 text-amber-300" />
                Second Admin Password
              </label>
              <input
                id="second-admin-passcode"
                type="password"
                inputMode="numeric"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Password dalein"
                className="font-mono-num mt-1.5 min-h-[46px] w-full rounded-xl border border-white/15 bg-[#151822] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={verifying}
              className="min-h-[48px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-[#FF6B00]/20 disabled:opacity-60"
            >
              {verifying ? 'Verifying...' : 'Unlock Second Admin Panel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const openOrLiveCount = tours.filter((t) => {
    const st = t.status || 'open';
    return st === 'open' || st === 'live';
  }).length;
  const totalPrizePool = tours.reduce((sum, t) => sum + (Number(t.prize) || 0), 0);

  return (
    <div className="space-y-5 arena-enter">
      {/* Sleek Obsidian Command Header */}
      <section className="rounded-2xl border border-emerald-500/45 bg-gradient-to-br from-[#0F1B18] via-[#0D0F16] to-[#0A0B0F] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <img
              src={OMEGA_LOGO_URL}
              alt="Zero E-Sports Official"
              className="h-14 w-14 shrink-0 rounded-xl border-2 border-[#FF6B00]/80 bg-[#0A0B0F] object-cover ring-1 ring-amber-400/35 shadow-lg shadow-[#FF6B00]/25"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-emerald-400">
                Zero E-Sports Official · Match Operations
              </p>
              <h1 className="font-display text-2xl font-black tracking-wide text-white sm:text-3xl">
                Second Admin Panel
              </h1>
              <p className="truncate text-xs text-zinc-400">{firebaseUser.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>

        {/* 3 Clean KPI Cards */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-white/10 bg-[#12161E] p-3.5">
            <p className="text-[11px] font-semibold text-zinc-400">Open / Live</p>
            <p className="font-mono-num mt-1 text-2xl font-black text-emerald-400">
              {openOrLiveCount}
            </p>
            <p className="font-mono-num text-[11px] text-zinc-500">
              of {tours.length} matches
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#12161E] p-3.5">
            <p className="text-[11px] font-semibold text-zinc-400">Joined Teams</p>
            <p className="font-mono-num mt-1 text-2xl font-black text-sky-300">
              {joins.length}
            </p>
            <p className="text-[11px] text-zinc-500">total entries</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#12161E] p-3.5">
            <p className="text-[11px] font-semibold text-zinc-400">Prize Pool</p>
            <p className="font-mono-num mt-1 text-2xl font-black text-amber-300">
              Rs {totalPrizePool.toLocaleString('en-PK')}
            </p>
            <p className="text-[11px] text-zinc-500">all matches</p>
          </div>
        </div>
      </section>

      {/* Clean Tab Navigation */}
      <nav
        aria-label="Second admin sections"
        className="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0D0F16] p-2"
      >
        <button
          type="button"
          onClick={() => setActiveTab('matches')}
          className={`inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
            activeTab === 'matches'
              ? 'bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] text-white shadow-lg shadow-[#FF6B00]/20'
              : 'text-zinc-300 hover:bg-[#171A24] hover:text-white'
          }`}
        >
          <Trophy className="h-4 w-4 shrink-0" />
          Manage Matches ({tours.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('create')}
          className={`inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
            activeTab === 'create'
              ? 'bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] text-white shadow-lg shadow-[#FF6B00]/20'
              : 'text-zinc-300 hover:bg-[#171A24] hover:text-white'
          }`}
        >
          <Plus className="h-4 w-4 shrink-0" />
          Create Match
        </button>
      </nav>

      <AdminOperationsSections
        tours={tours}
        joins={joins}
        currentAdminUid={firebaseUser.uid}
        isOwnerAdmin={isOwner}
        showDeposits={false}
        showWithdrawals={false}
        visibleSection={activeTab === 'create' ? 'create' : 'matches'}
        onRequestCreateTab={() => setActiveTab('create')}
        onAddTournament={async (params) => {
          await onAddTournament(params);
          setActiveTab('matches');
        }}
        onUpdateTournamentRoom={onUpdateTournamentRoom}
        onSetTournamentStatus={onSetTournamentStatus}
        onDeleteTournament={onDeleteTournament}
        onCancelTournament={onCancelTournament}
        onSettleJoinWin={onSettleJoinWin}
        onSettleMatchBatch={onSettleMatchBatch}
        onPublishMatchResults={onPublishMatchResults}
      />
    </div>
  );
};

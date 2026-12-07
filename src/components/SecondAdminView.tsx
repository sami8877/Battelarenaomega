import React, {useState} from 'react';
import type {User as FirebaseUser} from 'firebase/auth';
import {Ban, KeyRound, LogOut, ShieldCheck} from 'lucide-react';
import type {JoinedTournament, Tournament, TournamentStatus} from '../types';
import {AdminOperationsSections} from './AdminOperationsSections';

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
  onDeleteTournament: (tourId: string) => Promise<void>;
  onSettleJoinWin: (
    joinId: string,
    customPkr?: number,
    customTokens?: number,
  ) => Promise<void>;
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
  onSettleJoinWin,
  onPublishMatchResults,
}) => {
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
      <div className="mx-auto max-w-md py-8 md:py-12">
        <div className="rounded-2xl border border-white/15 bg-[#13151D] p-6 md:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF6B00]/15 text-[#FF7A1A]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-white">
                Second Admin Panel
              </h1>
              <p className="text-xs font-medium text-zinc-400">
                Battle Arena PK · Match Operations Only
              </p>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-zinc-300">
            Step 1: Apne Google account se verify karein. Us ke baad Second Admin
            password darj karke panel unlock karein.
          </p>

          <button
            type="button"
            onClick={() => void onGoogleSignIn()}
            className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-[#FF6B00]/20"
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
      <div className="mx-auto max-w-md py-8 md:py-12">
        <div className="rounded-2xl border border-red-500/30 bg-[#13151D] p-6 text-center md:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
            <Ban className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-extrabold text-white">
            Access Blocked by Owner
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-300">
            Owner ne Second Admin Panel ko block kar diya hai. Jab Owner unblock karein ge
            tab yeh panel dobara open hoga.
          </p>
          <p className="mt-2 text-xs text-zinc-500">{firebaseUser.email}</p>

          <button
            type="button"
            onClick={() => void onLogout()}
            className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-5 py-2.5 text-xs font-bold text-zinc-200 hover:border-red-500/50"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </div>
    );
  }

  // Step 3: Password Prompt (82600 verified server-side via Firestore rules)
  if (!isSecondAdminSessionActive) {
    return (
      <div className="mx-auto max-w-md py-8 md:py-12">
        <div className="rounded-2xl border border-white/15 bg-[#13151D] p-6 md:p-8">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF6B00]/15 text-[#FF7A1A]">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-extrabold text-white">
                  Enter Admin Password
                </h1>
                <p className="text-xs text-zinc-400">{firebaseUser.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-[#191C26] px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Switch
            </button>
          </div>

          <form onSubmit={handleUnlock} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="second-admin-passcode"
                className="block text-xs font-bold text-zinc-300"
              >
                Second Admin Password
              </label>
              <input
                id="second-admin-passcode"
                type="password"
                inputMode="numeric"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Password darj karein"
                className="font-mono-num mt-1.5 min-h-[46px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={verifying}
              className="min-h-[46px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-sm font-extrabold text-white disabled:opacity-60"
            >
              {verifying ? 'Verifying...' : 'Unlock Second Admin Panel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-white/15 bg-[#13151D] p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-extrabold text-emerald-400">
            Second Admin Active · {firebaseUser.email}
          </p>
          <h1 className="font-display mt-1 text-3xl font-extrabold text-white">
            Second Admin Panel
          </h1>
          <p className="mt-1 text-xs font-medium text-zinc-400">
            <span className="font-mono-num text-zinc-200">{tours.length}</span>{' '}
            Tournaments ·{' '}
            <span className="font-mono-num text-zinc-200">{joins.length}</span> Joined
            Players (Tournaments &amp; Winners Only)
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onLogout()}
          className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-4 py-2 text-xs font-bold text-zinc-200 hover:border-red-500/60"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </section>

      <AdminOperationsSections
        tours={tours}
        joins={joins}
        currentAdminUid={firebaseUser.uid}
        isOwnerAdmin={isOwner}
        showDeposits={false}
        showWithdrawals={false}
        onAddTournament={onAddTournament}
        onUpdateTournamentRoom={onUpdateTournamentRoom}
        onSetTournamentStatus={onSetTournamentStatus}
        onDeleteTournament={onDeleteTournament}
        onSettleJoinWin={onSettleJoinWin}
        onPublishMatchResults={onPublishMatchResults}
      />
    </div>
  );
};

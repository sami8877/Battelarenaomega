import React, {useState} from 'react';
import type {User as FirebaseUser} from 'firebase/auth';
import {Ban, KeyRound, LogOut, ShieldCheck} from 'lucide-react';
import type {Scrim, ScrimGroupSlot, ScrimJoin, ScrimResultEntry, ScrimStatus} from '../types';
import {ScrimAdminManager} from './ScrimAdminManager';

interface SecondAdminViewProps {
  firebaseUser: FirebaseUser | null;
  isOwnerAccount: boolean;
  secondAdminBlocked: boolean;
  isAdmin2SessionActive: boolean;
  scrims: Scrim[];
  joins: ScrimJoin[];
  onGoogleSignIn: () => Promise<boolean>;
  onUnlockAdmin2: (passcode: string) => Promise<boolean>;
  onLogout: () => Promise<void>;
  onCreateScrim: (params: {
    name: string;
    time: string;
    platform: string;
    entry?: number;
    prize?: number;
    roomId?: string;
    roomPass?: string;
  }) => Promise<boolean>;
  onUpdateRoom: (scrimId: string, roomId: string, roomPass: string) => Promise<boolean>;
  onSetStatus: (scrimId: string, status: ScrimStatus) => Promise<boolean>;
  onDeleteScrim: (scrimId: string) => Promise<boolean>;
  onRemoveSlot: (scrimId: string, slot: ScrimGroupSlot) => Promise<boolean>;
  onPublishResults: (scrimId: string, results: ScrimResultEntry[]) => Promise<boolean>;
  onCopy: (value: string, label: string) => Promise<void> | void;
}

export const SecondAdminView: React.FC<SecondAdminViewProps> = ({
  firebaseUser,
  isOwnerAccount,
  secondAdminBlocked,
  isAdmin2SessionActive,
  scrims,
  joins,
  onGoogleSignIn,
  onUnlockAdmin2,
  onLogout,
  onCreateScrim,
  onUpdateRoom,
  onSetStatus,
  onDeleteScrim,
  onRemoveSlot,
  onPublishResults,
  onCopy,
}) => {
  const [passInput, setPassInput] = useState('');
  const [checking, setChecking] = useState(false);

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-[#11131A] p-8 text-center arena-enter">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
          <ShieldCheck className="h-7 w-7" />
        </div>
        <h1 className="font-display mt-4 text-3xl font-black text-white">
          Second Admin Panel
        </h1>
        <p className="mt-2 text-sm text-zinc-300">
          Daily Scrims manage karne ke liye pehle Google se sign in karein.
        </p>
        <button
          type="button"
          onClick={() => void onGoogleSignIn()}
          className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-3 text-sm font-extrabold text-white"
        >
          <ShieldCheck className="h-4 w-4" />
          Sign in with Google
        </button>
      </div>
    );
  }

  if (secondAdminBlocked && !isOwnerAccount) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-red-500/35 bg-[#191113] p-8 text-center arena-enter">
        <Ban className="mx-auto h-10 w-10 text-red-400" />
        <h1 className="font-display mt-3 text-3xl font-black text-white">
          Panel Blocked
        </h1>
        <p className="mt-2 text-sm text-zinc-300">
          Owner ne Second Admin Panel ko filhaal block kiya hua hai. Unblock karwane ke liye Owner se rabta karein.
        </p>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#191C26] px-5 py-2.5 text-xs font-extrabold text-white"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    );
  }

  if (!isAdmin2SessionActive) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-emerald-500/35 bg-[#11131A] p-8 arena-enter">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
            <KeyRound className="h-7 w-7" />
          </div>
          <h1 className="font-display mt-4 text-3xl font-black text-white">
            Admin 2 Password
          </h1>
          <p className="mt-1.5 text-xs text-zinc-400">
            Signed in as {firebaseUser.email}
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (checking) return;
            setChecking(true);
            try {
              await onUnlockAdmin2(passInput);
            } finally {
              setChecking(false);
            }
          }}
          className="mt-6 space-y-4"
        >
          <input
            type="password"
            inputMode="numeric"
            required
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            placeholder="Enter Admin 2 Password"
            className="font-mono-num min-h-[48px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-4 py-3 text-center text-base font-black tracking-widest text-white focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={checking}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-emerald-500 px-6 py-3 text-sm font-extrabold text-[#041812] hover:bg-emerald-400 disabled:opacity-60"
          >
            {checking ? 'Verifying...' : 'Unlock Second Admin Panel'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6 arena-enter">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-500/35 bg-[#11131A] p-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-extrabold text-emerald-400">Second Admin Console</p>
          <h1 className="font-display mt-0.5 text-3xl font-black text-white">
            Daily Scrims Management
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-4 py-2 text-xs font-bold text-zinc-200 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>

      <ScrimAdminManager
        scrims={scrims}
        joins={joins}
        onCreateScrim={onCreateScrim}
        onUpdateRoom={onUpdateRoom}
        onSetStatus={onSetStatus}
        onDeleteScrim={onDeleteScrim}
        onRemoveSlot={onRemoveSlot}
        onPublishResults={onPublishResults}
        onCopy={onCopy}
      />
    </div>
  );
};

import React, {useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  LogOut,
  Save,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import {
  DEFAULT_AVATAR_URL,
  getGroupLabel,
  getOrdinalShort,
} from '../data/initialData';
import type {PlayerAccount, Scrim, ScrimJoin} from '../types';

interface ProfileViewProps {
  player: PlayerAccount | null;
  isSignedIn: boolean;
  scrims: Scrim[];
  joins: ScrimJoin[];
  onGoogleSignIn: () => Promise<boolean>;
  onSaveProfile: (params: {
    name: string;
    inGameUid: string;
    team: string;
    num: string;
  }) => Promise<boolean>;
  onLogout: () => Promise<void>;
  onOpenRoom: (joined: ScrimJoin) => void;
  onCopy: (value: string, label: string) => Promise<void> | void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  player,
  isSignedIn,
  scrims,
  joins,
  onGoogleSignIn,
  onSaveProfile,
  onLogout,
  onOpenRoom,
  onCopy,
}) => {
  const [name, setName] = useState(player?.name || '');
  const [team, setTeam] = useState(player?.team || '');
  const [inGameUid, setInGameUid] = useState(player?.inGameUid || '');
  const [num, setNum] = useState(player?.num || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(player?.name || '');
    setTeam(player?.team || '');
    setInGameUid(player?.inGameUid || '');
    setNum(player?.num || '');
  }, [player?.name, player?.team, player?.inGameUid, player?.num]);

  const myJoins = useMemo(() => {
    if (!player) return [];
    return joins.filter((j) => j.playerUid === player.uid);
  }, [joins, player]);

  const scrimById = useMemo(() => {
    const map = new Map<string, Scrim>();
    scrims.forEach((s) => map.set(s.id, s));
    return map;
  }, [scrims]);

  if (!isSignedIn || !player) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-[#11131A] p-8 text-center arena-enter">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FF6B00]/15 text-[#FF8A3D]">
          <ShieldCheck className="h-7 w-7" />
        </div>
        <h1 className="font-display mt-4 text-3xl font-black text-white">
          Player Profile
        </h1>
        <p className="mt-2 text-sm text-zinc-300">
          Apni IGL profile, Team Name, booked groups aur Room ID &amp; Password dekhne ke liye Google se sign in karein.
        </p>
        <button
          type="button"
          onClick={() => void onGoogleSignIn()}
          className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-[#FF6B00]/20 hover:brightness-110"
        >
          <ShieldCheck className="h-4 w-4" />
          Sign in with Google
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSaveProfile({name, inGameUid, team, num});
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 arena-enter">
      {/* Left: Profile Card & Edit Form */}
      <section className="rounded-2xl border border-white/10 bg-[#11131A] p-6 lg:col-span-5">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <img
              src={player.pic || DEFAULT_AVATAR_URL}
              alt={player.name}
              referrerPolicy="no-referrer"
              className="h-14 w-14 shrink-0 rounded-2xl border border-white/15 bg-[#0D0F16] object-cover"
            />
            <div className="min-w-0">
              <h1 className="font-display truncate text-2xl font-black text-white">
                {player.name}
              </h1>
              <p className="truncate text-xs font-medium text-zinc-400">
                {player.gmail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#181B25] px-3 py-2 text-xs font-bold text-zinc-200 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>

        {/* Clean Stats Row */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-b border-white/10 pb-5">
          <div>
            <p className="text-[11px] font-semibold text-zinc-400">Scrims Joined</p>
            <p className="font-mono-num text-2xl font-black text-white">
              {Math.max(myJoins.length, player.joinsCount)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-zinc-400">Saved Team</p>
            <p className="truncate text-lg font-extrabold text-[#FF8A3D]">
              {player.team || 'Not set'}
            </p>
          </div>
        </div>

        {/* Edit Profile Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <p className="text-xs font-extrabold text-zinc-200">
            Update IGL Profile
          </p>

          <div>
            <label
              htmlFor="prof-name"
              className="block text-xs font-bold text-zinc-300"
            >
              IGL Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Apna IGL Name"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="prof-team"
              className="block text-xs font-bold text-zinc-300"
            >
              Default Team Name
            </label>
            <input
              id="prof-team"
              type="text"
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              placeholder="e.g. Zero Squad"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="prof-uid"
              className="block text-xs font-bold text-zinc-300"
            >
              Free Fire UID
            </label>
            <input
              id="prof-uid"
              type="text"
              value={inGameUid}
              onChange={(e) => setInGameUid(e.target.value)}
              placeholder="e.g. 512098441"
              className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="prof-phone"
              className="block text-xs font-bold text-zinc-300"
            >
              WhatsApp / Mobile (Optional)
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={num}
              onChange={(e) => setNum(e.target.value)}
              placeholder="03XX XXXXXXX"
              className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-sm font-extrabold text-white hover:brightness-110 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </section>

      {/* Right: My Booked Daily Scrims */}
      <section className="rounded-2xl border border-white/10 bg-[#11131A] p-6 lg:col-span-7">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
          <h2 className="font-display text-2xl font-black text-white">
            My Joined Scrims
          </h2>
          <span className="font-mono-num text-xs font-bold text-zinc-400">
            {myJoins.length} Active
          </span>
        </div>

        {myJoins.length === 0 ? (
          <div className="py-12 text-center">
            <Trophy className="mx-auto h-10 w-10 text-zinc-600" />
            <p className="mt-3 text-sm font-bold text-white">
              Abhi koi scrim join nahi kiya
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Daily Scrims tab mein ja kar 1st se 12th Group mein apna slot book karein.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {myJoins.map((joined) => {
              const liveScrim = scrimById.get(joined.tourId);
              const roomId = liveScrim?.roomId || joined.roomId;
              const roomPass = liveScrim?.roomPass || joined.roomPass;
              const myResult = liveScrim?.results.find(
                (r) =>
                  r.joinId === joined.id ||
                  (r.groupNumber && r.groupNumber === joined.groupNumber),
              );

              return (
                <article
                  key={joined.id}
                  className="rounded-xl border border-white/10 bg-[#161923] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {getGroupLabel(joined.groupNumber || 1)}
                        <span aria-hidden="true" className="text-zinc-600">
                          ·
                        </span>
                        <span className="text-zinc-300">{joined.time}</span>
                      </p>
                      <h3 className="mt-1 text-base font-extrabold text-white">
                        {joined.tour}
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-300">
                        Team: <span className="font-bold text-white">{joined.teamName}</span> · IGL:{' '}
                        {joined.playerName}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenRoom(joined)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3.5 py-2 text-xs font-extrabold text-emerald-300 hover:bg-emerald-500/25"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Room Details
                    </button>
                  </div>

                  {roomId && roomPass ? (
                    <div className="mt-3 grid grid-cols-1 gap-2 border-t border-white/10 pt-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => void onCopy(roomId, 'Room ID')}
                        className="flex min-h-[42px] items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0D0F16] px-3 py-2 text-left hover:border-[#FF6B00]"
                      >
                        <div>
                          <span className="block text-[10px] font-bold text-zinc-400">
                            Room ID
                          </span>
                          <span className="font-mono-num text-sm font-black text-white">
                            {roomId}
                          </span>
                        </div>
                        <Copy className="h-3.5 w-3.5 text-zinc-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onCopy(roomPass, 'Room Password')}
                        className="flex min-h-[42px] items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0D0F16] px-3 py-2 text-left hover:border-[#FF6B00]"
                      >
                        <div>
                          <span className="block text-[10px] font-bold text-zinc-400">
                            Password
                          </span>
                          <span className="font-mono-num text-sm font-black text-amber-300">
                            {roomPass}
                          </span>
                        </div>
                        <Copy className="h-3.5 w-3.5 text-zinc-400" />
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 border-t border-white/10 pt-2.5 text-xs font-medium text-amber-300">
                      Room ID &amp; Password match se pehle yahan aa jayega.
                    </p>
                  )}

                  {myResult && (
                    <p className="mt-2.5 border-t border-white/10 pt-2 text-xs font-bold text-amber-300">
                      Result: {getOrdinalShort(myResult.rank)} Position
                      {typeof myResult.kills === 'number'
                        ? ` · ${myResult.kills} Kills`
                        : ''}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

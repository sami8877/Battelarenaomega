import React, {useMemo, useRef, useState} from 'react';
import {Bot, Camera, CheckCircle2, LogOut, Save, Trophy} from 'lucide-react';
import {DEFAULT_AVATAR_URL} from '../data/initialData';
import type {JoinedTournament, Tournament, UserAccount} from '../types';
import {PWAInstallButton} from './PWAInstallButton';

interface ProfileViewProps {
  user: UserAccount;
  tours: Tournament[];
  joins: JoinedTournament[];
  onSaveProfile: (params: {
    name?: string;
    inGameUid: string;
    team: string;
    num?: string;
  }) => Promise<void>;
  onUpdateAvatar: (picDataUrl: string) => Promise<boolean | undefined>;
  onLogout: () => Promise<void>;
  onOpenRoom: (joined: JoinedTournament) => void;
  onOpenResult: (tournament: Tournament) => void;
  onOpenAiHelp: () => void;
}

async function compressAvatarFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not load image'));
      image.src = objectUrl;
    });

    const renderSquare = (size: number, quality: number): string => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      const minDim = Math.min(img.width, img.height);
      const sx = (img.width - minDim) / 2;
      const sy = (img.height - minDim) / 2;
      ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
      return canvas.toDataURL('image/jpeg', quality);
    };

    let dataUrl = renderSquare(160, 0.72);
    if (dataUrl.length > 40000) {
      dataUrl = renderSquare(120, 0.55);
    }
    if (dataUrl.length > 42000) {
      dataUrl = renderSquare(96, 0.45);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  tours,
  joins,
  onSaveProfile,
  onUpdateAvatar,
  onLogout,
  onOpenRoom,
  onOpenResult,
  onOpenAiHelp,
}) => {
  const [name, setName] = useState(user.name);
  const [num, setNum] = useState(user.num);
  const [inGameUid, setInGameUid] = useState(user.inGameUid);
  const [team, setTeam] = useState(user.team);
  const [saving, setSaving] = useState(false);
  const [uploadingDp, setUploadingDp] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const userJoins = useMemo(
    () => joins.filter((j) => j.playerUid === user.uid),
    [joins, user.uid],
  );

  const totalTournaments = Math.max(user.joinsCount, userJoins.length);
  const totalWins = user.wins;
  const winRate =
    totalTournaments > 0 ? ((totalWins / totalTournaments) * 100).toFixed(1) : '0.0';
  const totalPkrWon = user.pkr;

  const xpTarget = 710;
  const xpPercent = Math.min(Math.floor((user.xp / xpTarget) * 100), 100);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSaveProfile({name, num, inGameUid, team});
    } finally {
      setSaving(false);
    }
  };

  const handleDpFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || uploadingDp) return;
    setUploadingDp(true);
    try {
      const compressed = await compressAvatarFile(file);
      if (compressed) {
        await onUpdateAvatar(compressed);
      }
    } finally {
      setUploadingDp(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Player Card + Stats + XP */}
      <div className="space-y-6 lg:col-span-5">
        <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6 text-center">
          <div className="relative mx-auto inline-block">
            <img
              src={user.pic || DEFAULT_AVATAR_URL}
              alt={`${user.name} player avatar`}
              referrerPolicy="no-referrer"
              className="h-28 w-28 rounded-full border-2 border-[#FF6B00] object-cover shadow-lg"
            />
            <button
              type="button"
              disabled={uploadingDp}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Change profile picture"
              className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#13151D] bg-[#FF6B00] text-white shadow-md transition-transform hover:scale-105 disabled:opacity-60"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleDpFileChange(e)}
            className="sr-only"
          />

          <div className="mt-3">
            <button
              type="button"
              disabled={uploadingDp}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-4 py-1.5 text-xs font-extrabold text-white transition-colors hover:border-[#FF6B00] disabled:opacity-60"
            >
              <Camera className="h-3.5 w-3.5 text-[#FF7A1A]" />
              {uploadingDp ? 'Updating DP...' : 'Change DP'}
            </button>
          </div>

          <h2 className="font-display mt-3 text-2xl font-extrabold text-white">
            {user.name}
          </h2>
          <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Verified Cloud Player
          </p>
          <p className="mt-2 text-xs font-medium text-zinc-400">
            {totalTournaments === 0
              ? 'New Arena Player · Matches khel kar apna record banayein'
              : `${totalTournaments} Matches Played · ${totalWins} Jeete`}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3 text-left">
            <div className="rounded-xl border border-white/10 bg-[#191C26] p-3.5">
              <span className="block text-xs font-semibold text-zinc-400">Win Rate</span>
              <span className="font-mono-num mt-1 block text-lg font-extrabold text-white">
                {winRate}%
              </span>
              <span className="mt-0.5 block text-[11px] text-zinc-500">
                Jeet ka hisab
              </span>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#191C26] p-3.5">
              <span className="block text-xs font-semibold text-zinc-400">
                Tournaments Khele
              </span>
              <span className="font-mono-num mt-1 block text-lg font-extrabold text-white">
                {totalTournaments}
              </span>
              <span className="mt-0.5 block text-[11px] text-zinc-500">
                Kul matches joined
              </span>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#191C26] p-3.5">
              <span className="block text-xs font-semibold text-zinc-400">
                Kitne Jeete
              </span>
              <span className="font-mono-num mt-1 block text-lg font-extrabold text-amber-300">
                {totalWins}
              </span>
              <span className="mt-0.5 block text-[11px] text-zinc-500">
                Verified wins
              </span>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#191C26] p-3.5">
              <span className="block text-xs font-semibold text-zinc-400">PKR Jeete</span>
              <span className="font-mono-num mt-1 block text-lg font-extrabold text-emerald-300">
                Rs {totalPkrWon.toLocaleString()}
              </span>
              <span className="mt-0.5 block text-[11px] text-zinc-500">
                Naye player Rs 0
              </span>
            </div>
          </div>

          <div className="mt-5 text-left">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-zinc-200">Maujooda Progress</span>
              <span className="font-mono-num font-bold text-[#FF7A1A]">
                {user.xp} / {xpTarget} XP · {xpPercent}%
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#191C26]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] transition-all duration-300"
                style={{width: `${xpPercent}%`}}
              />
            </div>
          </div>

          <div className="mt-5">
            <PWAInstallButton variant="full" />
          </div>
        </section>
      </div>

      {/* Right Column: Identity Settings + My Tournaments */}
      <div className="space-y-6 lg:col-span-7">
        <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white">Pehchan</h2>
              <p className="mt-1 text-xs font-medium text-zinc-400">
                Apna In-Game Naam, UID, Mobile Number aur DP yahan se update karein
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAiHelp}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-3.5 py-2 text-xs font-extrabold text-white"
            >
              <Bot className="h-3.5 w-3.5" />
              AI Voice Help
            </button>
          </div>

          <form onSubmit={handleSave} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-bold text-zinc-300"
                >
                  In-Game Naam
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6B00] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-num"
                  className="block text-xs font-bold text-zinc-300"
                >
                  Mobile Number
                </label>
                <input
                  id="profile-num"
                  type="tel"
                  value={num}
                  onChange={(e) => setNum(e.target.value)}
                  placeholder="03XX XXXXXXX (Optional)"
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-uid"
                  className="block text-xs font-bold text-zinc-300"
                >
                  In-Game UID
                </label>
                <input
                  id="profile-uid"
                  type="text"
                  value={inGameUid}
                  onChange={(e) => setInGameUid(e.target.value)}
                  placeholder="In-Game UID likhein"
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-team"
                  className="block text-xs font-bold text-zinc-300"
                >
                  Team Name
                </label>
                <input
                  id="profile-team"
                  type="text"
                  value={team}
                  onChange={(e) => setTeam(e.target.value)}
                  placeholder="Team Name"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-zinc-300">
                Verified Google Account
              </span>
              <div className="mt-1.5 flex min-h-[44px] items-center rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-xs text-zinc-400">
                <span className="truncate">{user.gmail || '-'}</span>
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Changes Save Karein'}
              </button>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-5 py-2.5 text-xs font-bold text-zinc-200 transition-colors hover:border-red-500/60 hover:text-red-300"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          </form>
        </section>

        {/* My Joined Tournaments */}
        <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-extrabold text-white">
              Meri Tournaments
            </h2>
            <Trophy className="h-5 w-5 text-amber-400" />
          </div>

          {userJoins.length === 0 ? (
            <p className="mt-3 text-xs font-medium text-zinc-400">
              Abhi koi tournament join nahi ki. Home tab se koi room join karein.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/10">
              {userJoins.map((j) => {
                const matchedTour = tours.find((t) => t.id === j.tourId);
                return (
                  <div
                    key={j.id}
                    className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">{j.tour}</p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {j.type} · {j.time} ·{' '}
                        <span className="font-mono-num font-bold text-amber-300">
                          {j.settled
                            ? `Result: Rs ${j.payoutAmount ?? 0}${
                                (j.payoutTokens ?? 0) > 0
                                  ? ` · +${j.payoutTokens} Tokens`
                                  : ''
                              }`
                            : `Prize Rs ${j.prize}`}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenRoom(j)}
                        className="min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-extrabold text-emerald-300 hover:bg-emerald-500/25"
                      >
                        {j.settled ? 'View Room' : 'Room Details'}
                      </button>
                      {matchedTour && (
                        <button
                          type="button"
                          onClick={() => onOpenResult(matchedTour)}
                          className="min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-extrabold text-amber-300 hover:bg-amber-500/25"
                        >
                          Result
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

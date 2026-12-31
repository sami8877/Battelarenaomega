import React from 'react';
import {Crown, Flame, Medal, Swords, Trophy} from 'lucide-react';
import {DEFAULT_AVATAR_URL} from '../data/initialData';
import type {LeaderboardEntry} from '../types';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  currentUserUid: string;
}

const RankCrownSvg: React.FC<{rank: 1 | 2 | 3}> = ({rank}) => {
  if (rank === 1) {
    // Rank 1: Heavy ornate imperial gold crown with multi-spires and gemstones
    return (
      <svg
        viewBox="0 0 80 56"
        aria-hidden="true"
        className="h-12 w-16 drop-shadow-[0_6px_16px_rgba(251,191,36,0.6)] sm:h-14 sm:w-18"
      >
        <defs>
          <linearGradient id="crownGoldHeavy" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF0A8" />
            <stop offset="45%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>
        <path
          d="M8 43 L4 16 L22 27 L31 11 L40 24 L49 11 L58 27 L76 16 L72 43 Z"
          fill="url(#crownGoldHeavy)"
          stroke="#78350F"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect
          x="8"
          y="42"
          width="64"
          height="9"
          rx="3"
          fill="url(#crownGoldHeavy)"
          stroke="#78350F"
          strokeWidth="2.2"
        />
        <circle cx="4" cy="14" r="3.5" fill="#FDE68A" stroke="#78350F" strokeWidth="1.5" />
        <circle cx="31" cy="9" r="3.8" fill="#FDE68A" stroke="#78350F" strokeWidth="1.5" />
        <circle cx="40" cy="6" r="4.8" fill="#FEF08A" stroke="#78350F" strokeWidth="1.6" />
        <path d="M40 10 L40 24" stroke="#78350F" strokeWidth="2.4" />
        <circle cx="49" cy="9" r="3.8" fill="#FDE68A" stroke="#78350F" strokeWidth="1.5" />
        <circle cx="76" cy="14" r="3.5" fill="#FDE68A" stroke="#78350F" strokeWidth="1.5" />
        <polygon points="40,29 45,35 40,40 35,35" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.2" />
        <circle cx="22" cy="36" r="2.8" fill="#10B981" stroke="#064E3B" strokeWidth="1" />
        <circle cx="58" cy="36" r="2.8" fill="#10B981" stroke="#064E3B" strokeWidth="1" />
      </svg>
    );
  }

  if (rank === 2) {
    // Rank 2: Normal balanced silver-platinum crown
    return (
      <svg
        viewBox="0 0 64 44"
        aria-hidden="true"
        className="h-8 w-11 drop-shadow-[0_4px_10px_rgba(203,213,225,0.35)]"
      >
        <defs>
          <linearGradient id="crownSilverNormal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="55%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
        </defs>
        <path
          d="M9 33 L7 14 L22 23 L32 9 L42 23 L57 14 L55 33 Z"
          fill="url(#crownSilverNormal)"
          stroke="#334155"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect
          x="9"
          y="33"
          width="46"
          height="6"
          rx="2.5"
          fill="url(#crownSilverNormal)"
          stroke="#334155"
          strokeWidth="1.8"
        />
        <circle cx="32" cy="8" r="3" fill="#E2E8F0" stroke="#334155" strokeWidth="1.2" />
        <circle cx="32" cy="26" r="2.4" fill="#38BDF8" />
      </svg>
    );
  }

  // Rank 3: Lighter minimal bronze coronet
  return (
    <svg
      viewBox="0 0 56 36"
      aria-hidden="true"
      className="h-6 w-9 drop-shadow-[0_3px_8px_rgba(217,119,6,0.3)]"
    >
      <path
        d="M10 27 L9 14 L21 21 L28 10 L35 21 L47 14 L46 27 Z"
        fill="#D97706"
        stroke="#78350F"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <rect
        x="10"
        y="27"
        width="36"
        height="4.5"
        rx="2"
        fill="#B45309"
        stroke="#78350F"
        strokeWidth="1.5"
      />
      <circle cx="28" cy="9" r="2.2" fill="#FCD34D" />
    </svg>
  );
};

interface PodiumSlotProps {
  rank: 1 | 2 | 3;
  entry?: LeaderboardEntry;
  isCurrentUser: boolean;
}

const PodiumSlot: React.FC<PodiumSlotProps> = ({rank, entry, isCurrentUser}) => {
  const isFirst = rank === 1;
  const isSecond = rank === 2;

  const avatarSize = isFirst
    ? 'h-24 w-24 sm:h-28 sm:w-28'
    : isSecond
      ? 'h-20 w-20 sm:h-22 sm:w-22'
      : 'h-16 w-16 sm:h-20 sm:w-20';

  const avatarBorder = isFirst
    ? 'border-[3px] border-amber-400 ring-4 ring-amber-400/20 shadow-[0_0_26px_rgba(251,191,36,0.45)]'
    : isSecond
      ? 'border-2 border-slate-300 ring-2 ring-slate-300/15 shadow-[0_0_16px_rgba(203,213,225,0.28)]'
      : 'border-2 border-amber-700 ring-2 ring-amber-600/15 shadow-[0_0_14px_rgba(180,83,9,0.28)]';

  const pedestalSurface = isFirst
    ? 'arena-glow-gold border-2 border-amber-400/80 border-t-4 border-t-amber-400 bg-[#191C26] pt-6 pb-6 sm:pb-7'
    : isSecond
      ? 'border border-white/20 border-t-2 border-t-slate-300 bg-[#13151D] pt-4 pb-4'
      : 'border border-white/15 border-t-2 border-t-amber-600 bg-[#13151D] pt-4 pb-4';

  const rankLabelColor = isFirst
    ? 'text-amber-300'
    : isSecond
      ? 'text-slate-200'
      : 'text-amber-400/90';

  return (
    <div
      className={`flex flex-col items-center text-center ${
        isFirst
          ? 'order-2 -mt-4 sm:-mt-8'
          : isSecond
            ? 'order-1 mt-4 sm:mt-6'
            : 'order-3 mt-6 sm:mt-8'
      }`}
    >
      {/* Crown sits directly over the player's avatar */}
      <div className="-mb-2.5 z-10 flex items-end justify-center">
        <RankCrownSvg rank={rank} />
      </div>

      {/* Avatar */}
      <div className="relative z-10">
        {entry ? (
          <img
            src={entry.pic || DEFAULT_AVATAR_URL}
            alt={entry.name}
            referrerPolicy="no-referrer"
            className={`${avatarSize} ${avatarBorder} rounded-full bg-[#13151D] object-cover`}
          />
        ) : (
          <div
            className={`${avatarSize} ${avatarBorder} flex items-center justify-center rounded-full bg-[#161923] text-zinc-500`}
          >
            <Trophy className={isFirst ? 'h-8 w-8 text-amber-400/60' : 'h-6 w-6'} />
          </div>
        )}
        <span
          className={`font-mono-num absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-lg border border-[#0A0B0F] px-2.5 py-0.5 text-xs font-extrabold ${
            isFirst
              ? 'bg-amber-400 text-[#0A0B0F]'
              : isSecond
                ? 'bg-slate-200 text-[#0A0B0F]'
                : 'bg-amber-700 text-white'
          }`}
        >
          #{rank}
        </span>
      </div>

      {/* Pedestal Info Box */}
      <div className={`mt-3 w-full rounded-2xl px-2.5 sm:px-3.5 ${pedestalSurface}`}>
        <p className={`text-[11px] font-extrabold uppercase tracking-wider ${rankLabelColor}`}>
          {isFirst ? 'Arena King' : isSecond ? 'Runner-Up' : 'Challenger'}
        </p>
        <p
          className={`mt-1 truncate font-extrabold text-white ${
            isFirst ? 'text-sm sm:text-lg' : 'text-xs sm:text-base'
          }`}
        >
          {entry ? entry.name : `Rank #${rank} Open`}
          {isCurrentUser && entry ? ' (You)' : ''}
        </p>
        <p className="mt-0.5 truncate text-[11px] font-semibold text-zinc-300">
          {entry?.team ? entry.team : entry ? 'Solo Competitor' : 'Jeet Kar Jagah Banayein'}
        </p>

        <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-white/10 pt-2.5 text-center">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-400">
              Wins
            </span>
            <span className="font-mono-num text-sm font-extrabold text-white">
              {entry ? entry.wins : 0}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-400">
              PKR
            </span>
            <span className="font-mono-num text-sm font-extrabold text-emerald-400">
              {entry ? entry.pkrWon.toLocaleString() : 0}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  entries,
  currentUserUid,
}) => {
  const first = entries[0];
  const second = entries[1];
  const third = entries[2];
  const rest = entries.slice(3);
  const myRankIndex = entries.findIndex((e) => e.uid === currentUserUid);
  const myEntry = myRankIndex >= 0 ? entries[myRankIndex] : undefined;

  return (
    <div className="space-y-7 arena-enter">
      {/* Championship Header Banner */}
      <section className="arena-glow-gold rounded-2xl border border-amber-400/50 bg-[#13151D] p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Crown className="h-3.5 w-3.5" />
              Zero E-Sports Official · Season Standings
            </p>
            <h1 className="font-display mt-1 text-3xl font-extrabold uppercase tracking-wide text-white sm:text-5xl [text-wrap:balance]">
              Championship Leaderboard
            </h1>
            <p className="mt-1.5 text-xs font-bold text-zinc-300 sm:text-sm">
              Verified 1+ Win Champions · Live PKR &amp; XP Standings
            </p>
          </div>

          <div className="flex items-center gap-4 rounded-xl border border-amber-400/35 bg-[#191C26] px-4 py-3.5">
            <Medal className="h-6 w-6 shrink-0 text-amber-300" />
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wide text-zinc-300">
                Aapki Standing
              </span>
              <span className="font-mono-num block text-xl font-extrabold text-amber-300">
                {myRankIndex >= 0 ? `Rank #${myRankIndex + 1}` : 'Unranked'}
              </span>
              {myEntry && (
                <span className="font-mono-num block text-[11px] font-bold text-emerald-400">
                  {myEntry.wins} Wins · Rs {myEntry.pkrWon.toLocaleString()}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Top 1, 2, 3 Crowned Podium */}
      <section
        aria-label="Top 3 Crowned Champions"
        className="arena-edge-glow rounded-2xl border border-white/15 bg-[#13151D] p-5 sm:p-8"
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              Podium Champions
            </p>
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
              Top 3 Arena Kings
            </h2>
          </div>
          <span className="font-mono-num text-xs font-extrabold text-zinc-300">
            {entries.length > 0
              ? `Top Prize: Rs ${(first?.pkrWon ?? 0).toLocaleString()} · ${first?.wins ?? 0} Wins`
              : 'Fresh Season · Podium Khali Hai'}
          </span>
        </div>

        {entries.length === 0 && (
          <div className="mb-6 rounded-xl border border-amber-400/30 bg-[#191C26] p-4 text-center">
            <p className="text-sm font-extrabold text-amber-300">
              Fresh Season Leaderboard Shuru Ho Chuka Hai
            </p>
            <p className="mt-1 text-xs font-semibold text-zinc-300">
              Pehla match jeet kar #1 Arena King Gold Crown apne naam karein — purane sab records reset ho chuke hain.
            </p>
          </div>
        )}

        <div className="grid grid-cols-3 items-end gap-2.5 pt-4 sm:gap-6 sm:pt-6">
          <PodiumSlot
            rank={2}
            entry={second}
            isCurrentUser={second?.uid === currentUserUid}
          />
          <PodiumSlot
            rank={1}
            entry={first}
            isCurrentUser={first?.uid === currentUserUid}
          />
          <PodiumSlot
            rank={3}
            entry={third}
            isCurrentUser={third?.uid === currentUserUid}
          />
        </div>
      </section>

      {/* Ranks #4 Onwards */}
      <section className="arena-edge-glow rounded-2xl border border-white/15 bg-[#13151D] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
              Championship Standings
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-zinc-300">
              Sirf verified match winners (1+ Win), PKR winnings aur XP ke hisab se live rankings
            </p>
          </div>
          <span className="font-mono-num text-xs font-extrabold text-amber-300">
            {entries.length} {entries.length === 1 ? 'Champion' : 'Champions'}
          </span>
        </div>

        {entries.length === 0 ? (
          <div className="mt-5 rounded-xl border border-white/10 bg-[#191C26] p-6 text-center">
            <Swords className="mx-auto h-7 w-7 text-[#FF7A1A]" />
            <p className="mt-2 text-sm font-extrabold text-white">
              Naya Season Taiyar Hai
            </p>
            <p className="mt-1 text-xs font-semibold text-zinc-300">
              Tournament join karein, kills aur jeet hasil karein — har verified winner yahan Top Leaderboard par show hoga.
            </p>
          </div>
        ) : rest.length === 0 ? (
          <p className="mt-4 text-xs font-semibold text-zinc-300">
            Abhi Top {entries.length} champions upar Podium par maujood hain. Mazeed players jeetein ge to Rank #4 se neeche yahan show honge.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            <div className="hidden items-center justify-between border-b border-white/10 px-3 pb-2 text-[11px] font-extrabold uppercase tracking-wider text-zinc-400 sm:flex">
              <span>Rank · Player</span>
              <div className="flex items-center gap-8">
                <span className="w-16 text-right">Wins</span>
                <span className="w-24 text-right">PKR Won</span>
              </div>
            </div>

            {rest.map((entry, idx) => {
              const rank = idx + 4;
              const isMe = entry.uid === currentUserUid;
              return (
                <div
                  key={entry.uid}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-3 ${
                    isMe
                      ? 'border-amber-400/55 bg-[#191C26]'
                      : 'border-white/10 bg-[#161923]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="font-mono-num w-8 shrink-0 text-sm font-extrabold text-zinc-200">
                      #{rank}
                    </span>
                    <img
                      src={entry.pic || DEFAULT_AVATAR_URL}
                      alt={entry.name}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 shrink-0 rounded-full border border-white/20 object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-white">
                        {entry.name}
                        {isMe ? ' (You)' : ''}
                      </p>
                      <p className="truncate text-xs font-semibold text-zinc-300">
                        {entry.team || 'Solo Player'} ·{' '}
                        <span className="font-mono-num">{entry.xp} XP</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-6 sm:gap-8 text-right">
                    <div className="sm:w-16">
                      <span className="block text-[10px] font-bold uppercase text-zinc-400 sm:hidden">
                        Wins
                      </span>
                      <span className="font-mono-num inline-flex items-center justify-end gap-1 text-sm font-extrabold text-amber-300">
                        <Flame className="h-3.5 w-3.5" />
                        {entry.wins}
                      </span>
                    </div>
                    <div className="sm:w-24">
                      <span className="block text-[10px] font-bold uppercase text-zinc-400 sm:hidden">
                        PKR Won
                      </span>
                      <span className="font-mono-num text-sm font-extrabold text-emerald-400">
                        Rs {entry.pkrWon.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};


import React, {useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Crosshair,
  Flame,
  Lock,
  MessageCircle,
  Radio,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {collection, limit, onSnapshot, query} from 'firebase/firestore';
import {
  ARENA_MODES,
  DEFAULT_BR_PER_KILL,
  DEFAULT_BR_POSITIONS,
  DEFAULT_SITE_SETTINGS,
  GROUP_MATCH_MAX_SLOTS,
  buildWhatsAppUrl,
  formatPhoneDisplay,
  isGroupMatchType,
} from '../data/initialData';
import {db} from '../firebase';
import type {
  AppPage,
  ArenaMode,
  JoinedTournament,
  LeaderboardEntry,
  SiteSettings,
  SquadPost,
  Tournament,
} from '../types';
import {MatchParticipantsList} from './MatchParticipantsList';
import {PWAInstallButton} from './PWAInstallButton';

interface HomeViewProps {
  tours: Tournament[];
  joins: JoinedTournament[];
  leaderboard?: LeaderboardEntry[];
  needPlayers?: SquadPost[];
  userUid: string;
  siteSettings?: SiteSettings;
  defaultPlayerName: string;
  defaultPlayerUid: string;
  defaultTeamName?: string;
  onNavigate?: (page: AppPage) => void;
  onJoinTournament: (
    tourId: string,
    details?: {
      playerName?: string;
      playerInGameUid?: string;
      teamName?: string;
      groupNumber?: number;
      partnerName?: string;
      partnerInGameUid?: string;
    },
  ) => Promise<JoinedTournament | null>;
  onOpenRoom: (joined: JoinedTournament) => void;
  onOpenResult?: (tournament: Tournament) => void;
  onCopy: (value: string, label: string) => Promise<void> | void;
}

function formatCountdown(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export const HomeView: React.FC<HomeViewProps> = ({
  tours,
  joins,
  userUid,
  siteSettings = DEFAULT_SITE_SETTINGS,
  defaultPlayerName,
  defaultPlayerUid,
  defaultTeamName = '',
  onJoinTournament,
  onOpenRoom,
  onCopy,
}) => {
  const [selectedMode, setSelectedMode] = useState<ArenaMode>('All');
  const [onlyJoinedFilter, setOnlyJoinedFilter] = useState(false);
  const [onlyOpenFilter, setOnlyOpenFilter] = useState(false);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [expandedJoinTourId, setExpandedJoinTourId] = useState<string | null>(null);
  const [inlineCardTab, setInlineCardTab] = useState<Record<string, 'teams' | 'results' | null>>({});
  const [playerNameInput, setPlayerNameInput] = useState(defaultPlayerName);
  const [playerUidInput, setPlayerUidInput] = useState(defaultPlayerUid);
  const [teamNameInput, setTeamNameInput] = useState(defaultTeamName);
  const [partnerNameInput, setPartnerNameInput] = useState('');
  const [partnerUidInput, setPartnerUidInput] = useState('');
  const [selectedGroupInput, setSelectedGroupInput] = useState<number | null>(null);
  const [takenGroupsMap, setTakenGroupsMap] = useState<Record<number, string>>({});
  const [loadingGroups, setLoadingGroups] = useState(false);

  const expandedTour = useMemo(
    () => tours.find((t) => t.id === expandedJoinTourId) || null,
    [expandedJoinTourId, tours],
  );
  const expandedIsGroupMatch = isGroupMatchType(expandedTour?.type);

  useEffect(() => {
    if (!expandedJoinTourId || !expandedIsGroupMatch) {
      setTakenGroupsMap({});
      setSelectedGroupInput(null);
      setLoadingGroups(false);
      return;
    }
    setLoadingGroups(true);
    const q = query(
      collection(db, 'tournaments', expandedJoinTourId, 'participants'),
      limit(50),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const nextMap: Record<number, string> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const g = Number(d.groupNumber ?? 0);
          if (Number.isInteger(g) && g >= 1 && g <= GROUP_MATCH_MAX_SLOTS) {
            nextMap[g] = String(d.teamName || d.ign || 'Taken');
          }
        });
        setTakenGroupsMap(nextMap);
        setSelectedGroupInput((prev) => {
          if (prev && prev >= 1 && prev <= GROUP_MATCH_MAX_SLOTS && !nextMap[prev]) {
            return prev;
          }
          for (let i = 1; i <= GROUP_MATCH_MAX_SLOTS; i += 1) {
            if (!nextMap[i]) return i;
          }
          return null;
        });
        setLoadingGroups(false);
      },
      () => {
        setLoadingGroups(false);
      },
    );
    return unsubscribe;
  }, [expandedIsGroupMatch, expandedJoinTourId]);

  useEffect(() => {
    if (expandedJoinTourId === null) {
      setPlayerNameInput(defaultPlayerName);
      setPlayerUidInput(defaultPlayerUid);
      setTeamNameInput(defaultTeamName);
    }
  }, [defaultPlayerName, defaultPlayerUid, defaultTeamName, expandedJoinTourId]);

  const joinedMap = useMemo(() => {
    const map = new Map<string, JoinedTournament>();
    joins
      .filter((j) => j.playerUid === userUid)
      .forEach((j) => map.set(j.tourId, j));
    return map;
  }, [joins, userUid]);

  const modeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    tours.forEach((t) => {
      const status = t.status || 'open';
      if (status !== 'ended') {
        counts.set(t.type, (counts.get(t.type) ?? 0) + 1);
        if (t.type === 'Daily Scrims') {
          counts.set('Scrim', (counts.get('Scrim') ?? 0) + 1);
        }
      }
    });
    return counts;
  }, [tours]);

  const myJoinedCount = useMemo(
    () => tours.filter((t) => joinedMap.has(t.id)).length,
    [joinedMap, tours],
  );

  const openMatchesCount = useMemo(
    () =>
      tours.filter((t) => {
        const st = t.status || 'open';
        return st === 'open' && t.slotsFilled < t.slotsTotal;
      }).length,
    [tours],
  );

  const arenaSummary = useMemo(() => {
    let activeMatches = 0;
    let openSeats = 0;
    let prizePool = 0;
    tours.forEach((t) => {
      const st = t.status || 'open';
      if (st !== 'ended') {
        activeMatches += 1;
        prizePool += Number(t.prize) || 0;
        if (st === 'open') {
          openSeats += Math.max(0, t.slotsTotal - t.slotsFilled);
        }
      }
    });
    return {activeMatches, openSeats, prizePool};
  }, [tours]);

  const filteredTours = useMemo(() => {
    const priorityOf = (t: Tournament): number => {
      const st = t.status || 'open';
      const isJoined = joinedMap.has(t.id);
      const hasSeats = t.slotsFilled < t.slotsTotal;
      if (st === 'live') return isJoined ? 0 : 1;
      if (isJoined && st !== 'ended') return 2;
      if (st === 'open' && hasSeats) return 3;
      if (st === 'open' && !hasSeats) return 4;
      if (st === 'closed') return 5;
      return 6;
    };

    return tours
      .filter((t) => {
        if (selectedMode !== 'All') {
          if (selectedMode === 'Scrim') {
            if (t.type !== 'Scrim' && t.type !== 'Daily Scrims') return false;
          } else if (t.type !== selectedMode) {
            return false;
          }
        }
        if (onlyJoinedFilter && !joinedMap.has(t.id)) return false;
        if (onlyOpenFilter) {
          const st = t.status || 'open';
          if (st !== 'open' || t.slotsFilled >= t.slotsTotal) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff = priorityOf(a) - priorityOf(b);
        if (diff !== 0) return diff;
        const aTime = a.startAtMs || Number.MAX_SAFE_INTEGER;
        const bTime = b.startAtMs || Number.MAX_SAFE_INTEGER;
        if (aTime !== bTime) return aTime - bTime;
        return a.countdownSec - b.countdownSec;
      });
  }, [joinedMap, onlyJoinedFilter, onlyOpenFilter, selectedMode, tours]);

  const toggleInlineJoin = (tour: Tournament) => {
    if (expandedJoinTourId === tour.id) {
      setExpandedJoinTourId(null);
      return;
    }
    setPlayerNameInput(defaultPlayerName);
    setPlayerUidInput(defaultPlayerUid);
    setTeamNameInput(defaultTeamName);
    setPartnerNameInput('');
    setPartnerUidInput('');
    setExpandedJoinTourId(tour.id);
  };

  const toggleCardTab = (tourId: string, tab: 'teams' | 'results') => {
    setInlineCardTab((prev) => ({
      ...prev,
      [tourId]: prev[tourId] === tab ? null : tab,
    }));
  };

  const handleConfirmJoin = async (e: React.FormEvent, tour: Tournament) => {
    e.preventDefault();
    if (joiningId) return;
    const isGroupMatch = isGroupMatchType(tour.type);
    setJoiningId(tour.id);
    try {
      const record = await onJoinTournament(tour.id, {
        playerName: playerNameInput,
        playerInGameUid: playerUidInput,
        teamName: teamNameInput,
        ...(isGroupMatch && selectedGroupInput ? {groupNumber: selectedGroupInput} : {}),
        partnerName: partnerNameInput,
        partnerInGameUid: partnerUidInput,
      });
      if (record) {
        setExpandedJoinTourId(null);
        setInlineCardTab((prev) => ({...prev, [tour.id]: 'teams'}));
        onOpenRoom(record);
      }
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="space-y-5 arena-enter">
      {/* Compact Header: Matches Only + 3 Matches Free + Download App */}
      <section
        aria-labelledby="matches-heading"
        className="rounded-2xl border border-[#FF6B00]/45 bg-[#0D0F16] p-5 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-extrabold">
              <span className="text-[#FF8A3D]">Zero E-Sports Official</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <Flame className="h-3.5 w-3.5" />
                3 Matches Free
              </span>
            </div>
            <h1
              id="matches-heading"
              className="font-display mt-1 text-3xl font-black tracking-wide text-white sm:text-4xl [text-wrap:balance]"
            >
              {onlyJoinedFilter
                ? 'Joined Matches'
                : selectedMode === 'All'
                  ? 'All Live Matches'
                  : `${selectedMode} Matches`}
            </h1>
            <p className="mt-1.5 text-xs font-semibold text-zinc-300 sm:text-sm">
              <span className="font-mono-num font-bold text-white">{arenaSummary.activeMatches}</span>{' '}
              Matches ·{' '}
              <span className="font-mono-num font-bold text-emerald-400">{arenaSummary.openSeats}</span>{' '}
              Seats Left · Total Prize{' '}
              <span className="font-mono-num font-bold text-amber-300">
                Rs {arenaSummary.prizePool.toLocaleString('en-PK')}
              </span>
            </p>
          </div>

          <div className="shrink-0">
            <PWAInstallButton variant="compact" />
          </div>
        </div>

        {/* Simple Mode Filter Bar */}
        <div className="mt-4 flex items-center gap-2 overflow-x-auto border-t border-white/10 pt-4 pb-1">
          <button
            type="button"
            onClick={() => {
              setSelectedMode('All');
              setOnlyJoinedFilter(false);
              setOnlyOpenFilter(false);
            }}
            className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border px-4 text-xs font-extrabold transition-colors ${
              selectedMode === 'All' && !onlyJoinedFilter && !onlyOpenFilter
                ? 'border-[#FF6B00] bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] text-white'
                : 'border-white/10 bg-[#151822] text-zinc-300 hover:border-white/25 hover:text-white'
            }`}
          >
            All ({tours.length})
          </button>

          {ARENA_MODES.map((mode) => {
            const active = selectedMode === mode.id && !onlyJoinedFilter;
            const liveCount = modeCounts.get(mode.id) ?? 0;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setOnlyJoinedFilter(false);
                  setSelectedMode((prev) => (prev === mode.id ? 'All' : mode.id));
                }}
                className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border px-4 text-xs font-extrabold transition-colors ${
                  active
                    ? 'border-[#FF6B00] bg-[#FF6B00] text-white'
                    : 'border-white/10 bg-[#151822] text-zinc-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {mode.title}
                {liveCount > 0 ? ` (${liveCount})` : ''}
              </button>
            );
          })}

          {openMatchesCount > 0 && openMatchesCount < tours.length && (
            <button
              type="button"
              onClick={() => {
                setOnlyOpenFilter((prev) => !prev);
                setOnlyJoinedFilter(false);
              }}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border px-4 text-xs font-extrabold transition-colors ${
                onlyOpenFilter
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                  : 'border-white/10 bg-[#151822] text-zinc-300 hover:border-emerald-400/50'
              }`}
            >
              Open ({openMatchesCount})
            </button>
          )}

          {myJoinedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setOnlyJoinedFilter((prev) => !prev);
                setOnlyOpenFilter(false);
              }}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border px-4 text-xs font-extrabold transition-colors ${
                onlyJoinedFilter
                  ? 'border-emerald-400 bg-emerald-500 text-[#051811]'
                  : 'border-emerald-500/35 bg-[#101815] text-emerald-300 hover:border-emerald-400'
              }`}
            >
              My Matches ({myJoinedCount})
            </button>
          )}
        </div>
      </section>

      {/* Pure Matches Grid */}
      {filteredTours.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#0D0F16] p-10 text-center">
          <Trophy className="mx-auto h-10 w-10 text-zinc-600" />
          <p className="mt-3 text-base font-extrabold text-white">
            {tours.length === 0
              ? 'Abhi koi match nahi hai'
              : onlyJoinedFilter
                ? 'Aapne abhi koi match join nahi kiya'
                : onlyOpenFilter
                  ? 'Abhi koi khali seat wala match nahi hai'
                  : `${selectedMode} mein abhi koi match nahi hai`}
          </p>
          <p className="mt-1 text-xs font-medium text-zinc-400">
            {tours.length === 0
              ? 'Admin naya match banayega to yahan foran show hoga.'
              : 'Dusre modes dekhne ke liye All button dabayein.'}
          </p>
          {(selectedMode !== 'All' || onlyJoinedFilter || onlyOpenFilter) && (
            <button
              type="button"
              onClick={() => {
                setSelectedMode('All');
                setOnlyJoinedFilter(false);
                setOnlyOpenFilter(false);
              }}
              className="mt-4 min-h-[44px] whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white"
            >
              Show All Matches
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredTours.map((tour) => {
            const joined = joinedMap.get(tour.id);
            const tourStatus = tour.status || 'open';
            const isLeague = tour.type === 'League Room';
            const isScrim = tour.type === 'Scrim' || tour.type === 'Daily Scrims';
            const isGroupMatch = isGroupMatchType(tour.type);
            const effectiveSlotsTotal = isGroupMatch
              ? Math.min(GROUP_MATCH_MAX_SLOTS, tour.slotsTotal)
              : tour.slotsTotal;
            const isFull = tour.slotsFilled >= effectiveSlotsTotal;
            const isClosed = tourStatus === 'closed';
            const isLive = tourStatus === 'live';
            const isEnded = tourStatus === 'ended';
            const isJoinBlocked = isFull || isClosed || isLive || isEnded;
            const seatsLeft = Math.max(0, effectiveSlotsTotal - tour.slotsFilled);
            const fillPercent =
              effectiveSlotsTotal > 0
                ? Math.min(100, Math.round((tour.slotsFilled / effectiveSlotsTotal) * 100))
                : 0;
            const isBr = tour.type === 'BR' || tour.type === 'BR Duo';
            const isDuoMode = tour.type === 'BR Duo' || tour.type === 'Duo';
            const brPerKill = isBr ? tour.perKill ?? DEFAULT_BR_PER_KILL : 0;
            const hasRankPrizes = isBr || isGroupMatch;
            const maxPosCount = isGroupMatch ? GROUP_MATCH_MAX_SLOTS : 20;
            const rawPositions =
              tour.positionPrizes !== undefined
                ? tour.positionPrizes.slice(0, maxPosCount)
                : isBr
                  ? DEFAULT_BR_POSITIONS.slice(0, 10)
                  : [];
            const activeBrPositions = rawPositions
              .map((amt, idx) => ({rank: idx + 1, amt: Number(amt) || 0}))
              .filter((p) => p.amt > 0);
            const isInlineOpen = expandedJoinTourId === tour.id && !joined && !isJoinBlocked;
            const activeTab = inlineCardTab[tour.id] ?? null;

            return (
              <article
                key={tour.id}
                className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-5 transition-colors ${
                  isLive
                    ? 'border-emerald-400/60 bg-[#0D1614]'
                    : joined
                      ? 'border-emerald-500/45 bg-[#0D1513]'
                      : isLeague
                        ? 'border-amber-400/45 bg-[#12110C]'
                        : isScrim
                          ? 'border-sky-400/40 bg-[#0D1219]'
                          : 'border-white/15 bg-[#0E1017] hover:border-[#FF6B00]/65'
                }`}
              >
                <div>
                  {/* Status + Seat Count Line */}
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                    {isLive ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-400">
                        <Radio className="h-4 w-4" />
                        Live Now
                      </span>
                    ) : isClosed ? (
                      <span className="inline-flex items-center gap-1.5 text-red-400">
                        <Lock className="h-4 w-4" />
                        Closed
                      </span>
                    ) : isEnded ? (
                      <span className="inline-flex items-center gap-1.5 text-zinc-400">
                        <Trophy className="h-4 w-4" />
                        Completed
                      </span>
                    ) : joined ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        {tour.roomId ? 'Joined · Room Ready' : 'Joined'}
                      </span>
                    ) : isFull ? (
                      <span className="text-red-400">Full</span>
                    ) : (
                      <span className="text-emerald-400">Open · Join Now</span>
                    )}

                    <span className="font-mono-num text-zinc-200">
                      {tour.slotsFilled}/{effectiveSlotsTotal}{' '}
                      {isGroupMatch ? 'Groups' : isDuoMode ? 'Duos' : 'Seats'}
                    </span>
                  </div>

                  {/* Match Title & Time */}
                  <h2 className="font-display mt-2 text-2xl font-extrabold tracking-wide text-white sm:text-[26px]">
                    {tour.name}
                  </h2>
                  <p className="mt-0.5 text-xs font-semibold text-zinc-300">
                    {tour.type} · {tour.time} · {tour.platform}
                    {isGroupMatch ? ' · 1 IGL = 1 Group' : ''}
                  </p>

                  {/* Seat / Group Progress Bar */}
                  <div className="mt-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className={seatsLeft > 0 ? 'text-zinc-300' : 'text-red-400'}>
                        {seatsLeft > 0
                          ? isGroupMatch
                            ? `${seatsLeft} Groups Khali`
                            : `${seatsLeft} Seats Khali`
                          : isGroupMatch
                            ? '12 Groups Full · Closed'
                            : 'Room Full'}
                      </span>
                      <span className="font-mono-num text-amber-300">{fillPercent}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#1C202C]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isFull
                            ? 'bg-red-500'
                            : 'bg-gradient-to-r from-[#FF7A00] via-amber-400 to-emerald-400'
                        }`}
                        style={{width: `${fillPercent}%`}}
                      />
                    </div>
                  </div>

                  {/* Simple 3-Number Strip: Entry | Prize | Per Kill */}
                  <div
                    className={`mt-4 grid gap-3 border-y border-white/10 py-3.5 ${
                      isBr && brPerKill > 0 ? 'grid-cols-3' : 'grid-cols-2'
                    }`}
                  >
                    <div>
                      <span className="block text-[11px] font-semibold text-zinc-400">
                        Entry Fee
                      </span>
                      <span className="font-mono-num text-xl font-black text-white">
                        {tour.entry === 0 ? 'FREE' : `${tour.entry} Tok`}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold text-zinc-400">
                        Total Prize
                      </span>
                      <span className="font-mono-num text-xl font-black text-amber-300">
                        Rs {tour.prize}
                      </span>
                    </div>
                    {isBr && brPerKill > 0 && (
                      <div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-400">
                          <Crosshair className="h-3 w-3 text-emerald-400" />
                          Per Kill
                        </span>
                        <span className="font-mono-num block text-xl font-black text-emerald-400">
                          Rs {brPerKill}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Rank Prize Breakdown (Compact) */}
                  {hasRankPrizes && activeBrPositions.length > 0 && (
                    <p className="mt-3 text-[11px] font-semibold leading-relaxed text-zinc-300">
                      <span className="font-bold text-amber-300">
                        {isGroupMatch ? 'Group Position Prize: ' : 'Rank Prize: '}
                      </span>
                      {activeBrPositions.slice(0, 5).map((pos, idx) => (
                        <React.Fragment key={`${tour.id}-p-${pos.rank}`}>
                          {idx > 0 ? ' · ' : ''}
                          <span className="font-mono-num">
                            #{pos.rank} Rs {pos.amt}
                          </span>
                        </React.Fragment>
                      ))}
                      {activeBrPositions.length > 5
                        ? ` · +${activeBrPositions.length - 5} more`
                        : ''}
                    </p>
                  )}

                  {/* Joined Room Credentials */}
                  {joined && (
                    <div className="mt-3 space-y-2 rounded-xl border border-emerald-500/35 bg-[#12191A] p-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {joined.teamName && (
                            <p className="flex items-center gap-1 font-extrabold text-sky-300">
                              <Shield className="h-3.5 w-3.5 shrink-0" />
                              Team: {joined.teamName}
                            </p>
                          )}
                          {joined.groupNumber && (
                            <span className="font-mono-num rounded-md bg-[#FF6B00]/20 px-2 py-0.5 text-[10px] font-black text-amber-300">
                              Group {joined.groupNumber}
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-white">
                          {joined.groupNumber || isGroupMatch ? 'IGL' : 'IGN'}: {joined.playerName}
                          {joined.playerInGameUid ? (
                            <span className="font-mono-num text-amber-300">
                              {' '}· UID {joined.playerInGameUid}
                            </span>
                          ) : null}
                        </p>
                      </div>

                      {tour.roomId && tour.roomPass ? (
                        <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-2">
                          <button
                            type="button"
                            onClick={() => void onCopy(tour.roomId, 'Room ID')}
                            className="flex items-center justify-between gap-1 rounded-lg border border-white/10 bg-[#0D0F16] px-2.5 py-1.5 text-left hover:border-[#FF6B00]"
                          >
                            <div className="min-w-0">
                              <span className="block text-[10px] font-bold text-zinc-400">
                                Room ID
                              </span>
                              <span className="font-mono-num block truncate font-extrabold text-white">
                                {tour.roomId}
                              </span>
                            </div>
                            <Copy className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onCopy(tour.roomPass, 'Room Password')}
                            className="flex items-center justify-between gap-1 rounded-lg border border-white/10 bg-[#0D0F16] px-2.5 py-1.5 text-left hover:border-[#FF6B00]"
                          >
                            <div className="min-w-0">
                              <span className="block text-[10px] font-bold text-zinc-400">
                                Password
                              </span>
                              <span className="font-mono-num block truncate font-extrabold text-amber-300">
                                {tour.roomPass}
                              </span>
                            </div>
                            <Copy className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                          </button>
                        </div>
                      ) : (
                        <p className="border-t border-white/10 pt-1.5 text-[11px] font-bold text-amber-300">
                          Room ID &amp; Password match se pehle yahan aa jayega
                        </p>
                      )}
                    </div>
                  )}

                  {/* Simple Countdown Line */}
                  <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" />
                    {isLive ? (
                      <span className="font-bold text-emerald-400">
                        Match Start Ho Chuka Hai
                      </span>
                    ) : isEnded ? (
                      <span className="text-zinc-400">Match Khatam</span>
                    ) : (
                      <>
                        <span>Starts in</span>
                        <span className="font-mono-num font-bold text-white">
                          {formatCountdown(tour.countdownSec)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Participate Form */}
                {isInlineOpen && (
                  <form
                    onSubmit={(e) => void handleConfirmJoin(e, tour)}
                    className="mt-4 space-y-3 rounded-xl border border-[#FF6B00]/55 bg-[#151823] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-amber-300">
                          {isGroupMatch
                            ? 'IGL Name, Team Name aur Group (1–12) Chunein'
                            : 'Apna IGN aur Team Name Dalein'}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          {isGroupMatch
                            ? '1 IGL = 1 Group · 12 Groups complete hone par auto-close'
                            : 'Ek Team Name se sirf 1 banda join kar sakta hai'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedJoinTourId(null)}
                        aria-label="Close entry form"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0D0F16] text-zinc-300 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`join-name-${tour.id}`}
                          className="block text-[11px] font-bold text-zinc-200"
                        >
                          {isGroupMatch ? 'IGL Name (Leader)' : 'IGN (Game Name)'}
                        </label>
                        <input
                          id={`join-name-${tour.id}`}
                          type="text"
                          required
                          autoFocus
                          value={playerNameInput}
                          onChange={(e) => setPlayerNameInput(e.target.value)}
                          placeholder={isGroupMatch ? 'Apna IGL Name' : 'Apna Game Name'}
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3 py-2 text-sm font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`join-team-${tour.id}`}
                          className="block text-[11px] font-bold text-sky-300"
                        >
                          Team Name (Unique)
                        </label>
                        <input
                          id={`join-team-${tour.id}`}
                          type="text"
                          required
                          value={teamNameInput}
                          onChange={(e) => setTeamNameInput(e.target.value)}
                          placeholder="e.g. Zero Squad"
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-sky-400/40 bg-[#0D0F16] px-3 py-2 text-sm font-semibold text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    {isGroupMatch && (
                      <div className="space-y-2 rounded-xl border border-[#FF6B00]/35 bg-[#0D0F16] p-3">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                          <span className="text-amber-300">
                            Select Group (1 se 12 Positions)
                          </span>
                          <span className="font-mono-num text-emerald-400">
                            {loadingGroups
                              ? 'Loading...'
                              : `${Math.max(0, GROUP_MATCH_MAX_SLOTS - Object.keys(takenGroupsMap).length)} Open`}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                          {Array.from({length: GROUP_MATCH_MAX_SLOTS}, (_, i) => i + 1).map(
                            (groupNum) => {
                              const takenBy = takenGroupsMap[groupNum];
                              const isSelected = selectedGroupInput === groupNum && !takenBy;
                              return (
                                <button
                                  key={`pick-g-${tour.id}-${groupNum}`}
                                  type="button"
                                  disabled={Boolean(takenBy)}
                                  onClick={() => setSelectedGroupInput(groupNum)}
                                  className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg border px-1.5 py-1 text-center transition-colors ${
                                    takenBy
                                      ? 'cursor-not-allowed border-red-500/25 bg-[#1B1214] text-zinc-500'
                                      : isSelected
                                        ? 'border-[#FF6B00] bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] text-white'
                                        : 'border-white/15 bg-[#151822] text-zinc-200 hover:border-emerald-400/60'
                                  }`}
                                >
                                  <span className="font-mono-num text-[11px] font-black leading-none">
                                    G{groupNum}
                                  </span>
                                  <span
                                    className={`mt-0.5 max-w-full truncate text-[9px] font-bold leading-none ${
                                      takenBy
                                        ? 'text-red-400'
                                        : isSelected
                                          ? 'text-white/95'
                                          : 'text-emerald-400'
                                    }`}
                                  >
                                    {takenBy ? 'Taken' : 'Open'}
                                  </span>
                                </button>
                              );
                            },
                          )}
                        </div>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor={`join-uid-${tour.id}`}
                        className="block text-[11px] font-bold text-amber-300"
                      >
                        Game UID
                      </label>
                      <input
                        id={`join-uid-${tour.id}`}
                        type="text"
                        required
                        value={playerUidInput}
                        onChange={(e) => setPlayerUidInput(e.target.value)}
                        placeholder="e.g. 512098441"
                        className="font-mono-num mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3 py-2 text-sm font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>

                    {isDuoMode && (
                      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-emerald-500/35 bg-[#0D0F16] p-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`join-partner-name-${tour.id}`}
                            className="block text-[11px] font-bold text-emerald-300"
                          >
                            Partner Name
                          </label>
                          <input
                            id={`join-partner-name-${tour.id}`}
                            type="text"
                            required
                            value={partnerNameInput}
                            onChange={(e) => setPartnerNameInput(e.target.value)}
                            placeholder="Partner Game Name"
                            className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#151823] px-3 py-1.5 text-sm font-semibold text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`join-partner-uid-${tour.id}`}
                            className="block text-[11px] font-bold text-emerald-300"
                          >
                            Partner UID
                          </label>
                          <input
                            id={`join-partner-uid-${tour.id}`}
                            type="text"
                            required
                            value={partnerUidInput}
                            onChange={(e) => setPartnerUidInput(e.target.value)}
                            placeholder="Partner Game UID"
                            className="font-mono-num mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#151823] px-3 py-1.5 text-sm font-semibold text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={
                        joiningId === tour.id ||
                        (isGroupMatch && !selectedGroupInput)
                      }
                      className="min-h-[46px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-4 py-2 text-xs font-extrabold text-white shadow-lg shadow-[#FF6B00]/20 disabled:opacity-60"
                    >
                      {joiningId === tour.id
                        ? 'Joining...'
                        : isGroupMatch && selectedGroupInput
                          ? tour.entry === 0
                            ? `Confirm Group ${selectedGroupInput} (FREE)`
                            : `Confirm Group ${selectedGroupInput} (${tour.entry} Tokens)`
                          : tour.entry === 0
                            ? 'Confirm Participate (FREE)'
                            : `Confirm Participate (${tour.entry} Tokens)`}
                    </button>
                  </form>
                )}

                {/* Action Buttons */}
                <div className="mt-4 space-y-2">
                  {joined ? (
                    <button
                      type="button"
                      onClick={() => onOpenRoom(joined)}
                      className="min-h-[46px] w-full whitespace-nowrap rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-4 py-2.5 text-sm font-extrabold text-emerald-300 transition-colors hover:bg-emerald-500/30"
                    >
                      {tour.roomId ? 'Open Room ID & Password' : 'Joined · Room Coming Soon'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isJoinBlocked || joiningId === tour.id}
                      onClick={() => toggleInlineJoin(tour)}
                      className="min-h-[48px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-[#FF6B00]/25 transition-transform hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:bg-none disabled:text-zinc-400 disabled:shadow-none"
                    >
                      {joiningId === tour.id
                        ? 'Joining...'
                        : isInlineOpen
                          ? 'Cancel'
                          : isLive
                            ? 'Match Live'
                            : isClosed || (isGroupMatch && isFull)
                              ? isGroupMatch
                                ? '12 Groups Full · Closed'
                                : 'Registration Closed'
                              : isFull
                                ? 'Room Full'
                                : isGroupMatch
                                  ? tour.entry === 0
                                    ? 'Join Group (FREE)'
                                    : `Join Group (${tour.entry} Tokens)`
                                  : tour.entry === 0
                                    ? 'Participate (FREE)'
                                    : `Participate (${tour.entry} Tokens)`}
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCardTab(tour.id, 'teams')}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
                        activeTab === 'teams'
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-white/10 bg-[#151822] text-zinc-200 hover:border-sky-400/60 hover:text-sky-200'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5 shrink-0" />
                      {isGroupMatch
                        ? `Groups (${tour.slotsFilled}/${effectiveSlotsTotal})`
                        : `Teams (${tour.slotsFilled})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCardTab(tour.id, 'results')}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-extrabold transition-colors ${
                        activeTab === 'results'
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/10 bg-[#151822] text-zinc-200 hover:border-amber-400/60 hover:text-amber-200'
                      }`}
                    >
                      <Trophy className="h-3.5 w-3.5 shrink-0" />
                      Result ({tour.results?.length || 0})
                    </button>
                  </div>
                </div>

                {/* Inline Match Participants / 12 Groups Board */}
                {activeTab === 'teams' && (
                  <div className="mt-3">
                    <MatchParticipantsList
                      tourId={tour.id}
                      currentUserUid={userUid}
                      isGroupMatch={isGroupMatch}
                    />
                  </div>
                )}

                {/* Inline Match Results */}
                {activeTab === 'results' && (
                  <div className="mt-3 space-y-2 overflow-hidden rounded-xl border border-amber-400/35 bg-[#121210] p-3">
                    <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 text-xs">
                      <span className="font-extrabold text-amber-300">Match Results</span>
                      <span className="font-mono-num text-zinc-400">
                        Prize Rs {tour.prize}
                      </span>
                    </div>

                    {!tour.results || tour.results.length === 0 ? (
                      <p className="py-2 text-center text-xs font-medium text-zinc-400">
                        Result abhi publish nahi hua.
                      </p>
                    ) : (
                      <div className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
                        {tour.results.map((r, rIdx) => {
                          const isWinner = r.won || r.pkrWon > 0 || r.tokensSent > 0;
                          const rankNum = r.rank && r.rank > 0 ? r.rank : rIdx + 1;
                          const posLabel =
                            rankNum === 1
                              ? '1st'
                              : rankNum === 2
                                ? '2nd'
                                : rankNum === 3
                                  ? '3rd'
                                  : `${rankNum}th`;
                          return (
                            <div
                              key={r.joinId || `res-${rIdx}`}
                              className={`flex min-w-0 items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                                isWinner
                                  ? 'border-emerald-500/40 bg-[#101E19]'
                                  : 'border-white/10 bg-[#17181E]'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-extrabold text-white">
                                  <span
                                    className={`font-mono-num mr-1.5 ${
                                      isWinner ? 'text-amber-300' : 'text-zinc-500'
                                    }`}
                                  >
                                    {posLabel}
                                  </span>
                                  {r.teamName || r.playerName}
                                </p>
                                <p className="truncate text-[11px] text-zinc-300">
                                  IGN: {r.playerName}
                                  {r.playerInGameUid ? ` · UID ${r.playerInGameUid}` : ''}
                                </p>
                              </div>
                              <div className="font-mono-num shrink-0 text-right">
                                {isWinner ? (
                                  <>
                                    {r.pkrWon > 0 && (
                                      <p className="font-black text-emerald-400">
                                        +Rs {r.pkrWon}
                                      </p>
                                    )}
                                    {r.tokensSent > 0 && (
                                      <p className="text-[10px] font-bold text-amber-300">
                                        +{r.tokensSent} Tok
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-[11px] text-zinc-500">Rs 0</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Minimal Help & Download Bar */}
      <section className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#0D0F16] p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={buildWhatsAppUrl(siteSettings.whatsappPrimary)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-[#041812] hover:bg-emerald-400"
          >
            <MessageCircle className="h-4 w-4 stroke-[2.5]" />
            {siteSettings.whatsappPrimaryLabel || 'WhatsApp'}:{' '}
            {formatPhoneDisplay(siteSettings.whatsappPrimary)}
          </a>
          <button
            type="button"
            onClick={() =>
              void onCopy(
                siteSettings.whatsappPrimary,
                siteSettings.whatsappPrimaryLabel || 'WhatsApp #1',
              )
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#151822] px-3 text-xs font-bold text-zinc-200 hover:border-emerald-400"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy
          </button>

          {(siteSettings?.whatsappSecondary || '').trim() && (
            <>
              <a
                href={buildWhatsAppUrl(siteSettings.whatsappSecondary)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-4 text-xs font-extrabold text-emerald-300 hover:bg-emerald-500/25"
              >
                <MessageCircle className="h-4 w-4" />
                {siteSettings.whatsappSecondaryLabel || 'Support #2'}:{' '}
                {formatPhoneDisplay(siteSettings.whatsappSecondary)}
              </a>
              <button
                type="button"
                onClick={() =>
                  void onCopy(
                    siteSettings.whatsappSecondary,
                    siteSettings.whatsappSecondaryLabel || 'WhatsApp #2',
                  )
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#151822] px-3 text-xs font-bold text-zinc-200 hover:border-emerald-400"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </>
          )}
        </div>

        <div className="w-full sm:w-auto sm:min-w-[240px]">
          <PWAInstallButton variant="full" />
        </div>
      </section>
    </div>
  );
};

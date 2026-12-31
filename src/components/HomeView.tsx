import React, {useMemo, useState} from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Lock,
  MessageCircle,
  Radio,
  Shield,
  Trophy,
  X,
} from 'lucide-react';
import {
  buildWhatsAppUrl,
  formatPhoneDisplay,
  getGroupLabel,
  getOrdinalShort,
  SCRIM_MAX_GROUPS,
  SCRIMS_HERO_IMAGE_URL,
} from '../data/initialData';
import type {PlayerAccount, Scrim, ScrimGroupSlot, ScrimJoin, SiteSettings} from '../types';
import {PWAInstallButton} from './PWAInstallButton';
import {ScrimGroupsBoard} from './ScrimGroupsBoard';

interface HomeViewProps {
  scrims: Scrim[];
  scrimsLoaded: boolean;
  joins: ScrimJoin[];
  player: PlayerAccount | null;
  siteSettings: SiteSettings;
  isSignedIn: boolean;
  isAdmin: boolean;
  onGoogleSignIn: () => Promise<boolean>;
  onBookGroup: (params: {
    scrimId: string;
    groupNumber: number;
    iglName: string;
    teamName: string;
    inGameUid: string;
  }) => Promise<ScrimJoin | null>;
  onRemoveSlot?: (scrimId: string, slot: ScrimGroupSlot) => Promise<boolean>;
  onOpenRoom: (joined: ScrimJoin) => void;
  onCopy: (value: string, label: string) => Promise<void> | void;
}

type ScrimFilter = 'all' | 'open' | 'live' | 'joined';

export const HomeView: React.FC<HomeViewProps> = ({
  scrims,
  scrimsLoaded,
  joins,
  player,
  siteSettings,
  isSignedIn,
  isAdmin,
  onGoogleSignIn,
  onBookGroup,
  onRemoveSlot,
  onOpenRoom,
  onCopy,
}) => {
  const [filter, setFilter] = useState<ScrimFilter>('all');
  const [expandedFormScrimId, setExpandedFormScrimId] = useState<string | null>(null);
  const [selectedGroupByScrim, setSelectedGroupByScrim] = useState<Record<string, number>>({});
  const [resultsOpenByScrim, setResultsOpenByScrim] = useState<Record<string, boolean>>({});
  const [slotsCache, setSlotsCache] = useState<Record<string, ScrimGroupSlot[]>>({});
  const [iglName, setIglName] = useState(player?.name || '');
  const [teamName, setTeamName] = useState(player?.team || '');
  const [gameUid, setGameUid] = useState(player?.inGameUid || '');
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const isInAppBrowser = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|TikTok|Snapchat|; wv\)/i.test(
      ua,
    );
  }, []);

  const joinedMap = useMemo(() => {
    const map = new Map<string, ScrimJoin>();
    if (!player) return map;
    joins
      .filter((j) => j.playerUid === player.uid)
      .forEach((j) => map.set(j.tourId, j));
    return map;
  }, [joins, player]);

  const stats = useMemo(() => {
    let openCount = 0;
    let liveCount = 0;
    let openGroups = 0;
    scrims.forEach((s) => {
      if (s.status === 'live') liveCount += 1;
      if (s.status === 'open' && s.slotsFilled < SCRIM_MAX_GROUPS) {
        openCount += 1;
        openGroups += Math.max(0, SCRIM_MAX_GROUPS - s.slotsFilled);
      }
    });
    return {total: scrims.length, openCount, liveCount, openGroups};
  }, [scrims]);

  const filteredScrims = useMemo(() => {
    return scrims.filter((s) => {
      if (filter === 'open') return s.status === 'open' && s.slotsFilled < SCRIM_MAX_GROUPS;
      if (filter === 'live') return s.status === 'live';
      if (filter === 'joined') return joinedMap.has(s.id);
      return true;
    });
  }, [scrims, filter, joinedMap]);

  const openBookingFor = (scrim: Scrim, groupNumber?: number) => {
    setIglName((prev) => prev || player?.name || '');
    setTeamName((prev) => prev || player?.team || '');
    setGameUid((prev) => prev || player?.inGameUid || '');

    if (groupNumber) {
      setSelectedGroupByScrim((prev) => ({...prev, [scrim.id]: groupNumber}));
    } else {
      const taken = new Set((slotsCache[scrim.id] || []).map((s) => s.groupNumber));
      for (let i = 1; i <= SCRIM_MAX_GROUPS; i += 1) {
        if (!taken.has(i)) {
          setSelectedGroupByScrim((prev) => ({...prev, [scrim.id]: i}));
          break;
        }
      }
    }
    setExpandedFormScrimId(scrim.id);
  };

  const handleConfirmBooking = async (e: React.FormEvent, scrim: Scrim) => {
    e.preventDefault();
    if (submittingId) return;
    if (!isSignedIn || !player) {
      await onGoogleSignIn();
      return;
    }
    const chosenGroup = selectedGroupByScrim[scrim.id];
    if (!chosenGroup) return;

    setSubmittingId(scrim.id);
    try {
      const joined = await onBookGroup({
        scrimId: scrim.id,
        groupNumber: chosenGroup,
        iglName,
        teamName,
        inGameUid: gameUid,
      });
      if (joined) {
        setExpandedFormScrimId(null);
        onOpenRoom(joined);
      }
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-6 arena-enter">
      {/* In-app browser notice (WhatsApp/Instagram/FB) */}
      {isInAppBrowser && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/45 bg-[#19150B] p-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-amber-300">
              Best Experience: Chrome / Safari
            </p>
            <p className="mt-0.5 text-xs text-zinc-200">
              Group book aur Google login ke liye is link ko Chrome (Android) ya Safari (iPhone) mein kholein.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onCopy(window.location.href, 'Website Link')}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-[#1A1205]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Link
          </button>
        </div>
      )}

      {/* Clean Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101219]">
        <img
          src={SCRIMS_HERO_IMAGE_URL}
          alt="Zero E-Sports Daily Scrims Lobby"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#08090D] via-[#08090D]/85 to-[#08090D]/45" />

        <div className="relative z-10 flex flex-col justify-between gap-5 p-6 sm:p-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-wide text-[#FF8A3D]">
              Zero E-Sports Official · 12 Groups Per Scrim
            </p>
            <h1 className="font-display mt-1.5 text-4xl font-black leading-none tracking-wide text-white sm:text-5xl [text-wrap:balance]">
              Daily Scrims
            </h1>
            <p className="mt-2.5 text-sm font-medium leading-relaxed text-zinc-200 sm:text-base">
              Har scrim mein 1st se 12th Group tak slots hain. Apna khali group chunein, IGL Name aur Team Name darj karein — 12 groups complete hotay hi lobby auto-close ho jati hai.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-zinc-300">
              <span>
                <span className="font-mono-num text-white">{stats.total}</span> Scrims
              </span>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span>
                <span className="font-mono-num text-emerald-400">{stats.openGroups}</span> Open Groups
              </span>
              {stats.liveCount > 0 && (
                <>
                  <span aria-hidden="true" className="text-zinc-600">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <Radio className="h-3.5 w-3.5" />
                    {stats.liveCount} Live
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={buildWhatsAppUrl(siteSettings.whatsappPrimary)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-[#041812] transition-colors hover:bg-emerald-400"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp {formatPhoneDisplay(siteSettings.whatsappPrimary)}
            </a>
            <PWAInstallButton variant="compact" />
          </div>
        </div>
      </section>

      {/* Secondary WhatsApp bar if configured by Owner */}
      {siteSettings.whatsappSecondary && (
        <div className="flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-[#11131A] px-4 py-3 text-xs sm:flex-row sm:items-center">
          <p className="font-semibold text-zinc-300">
            {siteSettings.whatsappSecondaryLabel || 'Admin 2 Support'}:{' '}
            <span className="font-mono-num font-bold text-emerald-400">
              {formatPhoneDisplay(siteSettings.whatsappSecondary)}
            </span>
          </p>
          <a
            href={buildWhatsAppUrl(siteSettings.whatsappSecondary)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 font-bold text-emerald-300 hover:bg-emerald-500/25"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Message Admin 2
          </a>
        </div>
      )}

      {/* Interactive Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              {id: 'all', label: `All Scrims (${stats.total})`},
              {id: 'open', label: `Open (${stats.openCount})`},
              {id: 'live', label: `Live (${stats.liveCount})`},
              ...(isSignedIn
                ? [{id: 'joined' as const, label: `My Groups (${joinedMap.size})`}]
                : []),
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-extrabold transition-colors ${
                  active
                    ? 'border-[#FF6B00] bg-[#FF6B00] text-white'
                    : 'border-white/10 bg-[#11131A] text-zinc-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily Scrims List */}
      {!scrimsLoaded ? (
        <div className="rounded-2xl border border-white/10 bg-[#11131A] p-10 text-center">
          <p className="font-display text-2xl font-bold text-white">Loading Daily Scrims...</p>
          <p className="mt-1 text-xs text-zinc-400">12-Group slot sheet sync ho raha hai.</p>
        </div>
      ) : filteredScrims.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#11131A] p-10 text-center">
          <Trophy className="mx-auto h-10 w-10 text-zinc-600" />
          <p className="mt-3 text-base font-extrabold text-white">
            {scrims.length === 0
              ? 'Abhi koi Daily Scrim schedule nahi hai'
              : filter === 'joined'
                ? 'Aapne abhi koi group book nahi kiya'
                : 'Is filter mein koi scrim nahi mila'}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            {scrims.length === 0
              ? 'Owner ya Admin 2 panel se naya Daily Scrim banate hi yahan live show hoga.'
              : 'Saare scrims dekhne ke liye All Scrims dabayein.'}
          </p>
          {filter !== 'all' && (
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="mt-4 min-h-[42px] rounded-xl bg-[#FF6B00] px-5 py-2 text-xs font-extrabold text-white"
            >
              Show All Scrims
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {filteredScrims.map((scrim) => {
            const joined = joinedMap.get(scrim.id);
            const isFull = scrim.slotsFilled >= SCRIM_MAX_GROUPS;
            const isClosed = scrim.status === 'closed';
            const isLive = scrim.status === 'live';
            const isEnded = scrim.status === 'ended';
            const canBook = !joined && !isFull && !isClosed && !isLive && !isEnded;
            const isFormOpen = expandedFormScrimId === scrim.id && canBook;
            const selectedGroup = selectedGroupByScrim[scrim.id] || null;
            const fillPct = Math.min(100, Math.round((scrim.slotsFilled / SCRIM_MAX_GROUPS) * 100));
            const resultsOpen = Boolean(resultsOpenByScrim[scrim.id]);

            return (
              <article
                key={scrim.id}
                className={`overflow-hidden rounded-2xl border p-5 sm:p-6 ${
                  isLive
                    ? 'border-emerald-400/55 bg-[#0E1513]'
                    : joined
                      ? 'border-emerald-500/40 bg-[#0F1415]'
                      : 'border-white/10 bg-[#11131A]'
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold">
                      {isLive ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Radio className="h-3.5 w-3.5" />
                          Live Now
                        </span>
                      ) : isClosed || (isFull && !isEnded) ? (
                        <span className="inline-flex items-center gap-1 text-red-400">
                          <Lock className="h-3.5 w-3.5" />
                          Closed · 12/12 Full
                        </span>
                      ) : isEnded ? (
                        <span className="inline-flex items-center gap-1 text-zinc-400">
                          <Trophy className="h-3.5 w-3.5" />
                          Completed
                        </span>
                      ) : (
                        <span className="text-emerald-400">Open for Booking</span>
                      )}
                      <span aria-hidden="true" className="text-zinc-600">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-zinc-300">
                        <Clock className="h-3.5 w-3.5 text-zinc-400" />
                        {scrim.time}
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">
                        ·
                      </span>
                      <span className="text-zinc-300">{scrim.platform}</span>
                      {scrim.entry === 0 ? (
                        <>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span className="text-amber-300">FREE Entry</span>
                        </>
                      ) : (
                        <>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span className="font-mono-num text-amber-300">
                            Entry {scrim.entry}
                          </span>
                        </>
                      )}
                      {scrim.prize > 0 && (
                        <>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span className="font-mono-num text-emerald-400">
                            Prize Rs {scrim.prize}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display mt-1.5 text-2xl font-black tracking-wide text-white sm:text-3xl">
                      {scrim.name}
                    </h2>
                  </div>

                  {/* Primary Action */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {joined ? (
                      <button
                        type="button"
                        onClick={() => onOpenRoom(joined)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-[#041812] hover:bg-emerald-400"
                      >
                        <KeyRound className="h-4 w-4" />
                        {scrim.roomId ? 'View Room ID & Pass' : `${getGroupLabel(joined.groupNumber || 1)} Booked`}
                      </button>
                    ) : canBook ? (
                      <button
                        type="button"
                        onClick={() =>
                          isFormOpen ? setExpandedFormScrimId(null) : openBookingFor(scrim)
                        }
                        className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-[#FF6B00]/20 hover:brightness-110"
                      >
                        {isFormOpen ? 'Cancel Booking' : 'Book Open Group'}
                      </button>
                    ) : null}

                    {scrim.results.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setResultsOpenByScrim((prev) => ({
                            ...prev,
                            [scrim.id]: !prev[scrim.id],
                          }))
                        }
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs font-extrabold text-amber-300 hover:bg-amber-500/20"
                      >
                        <Trophy className="h-4 w-4" />
                        {resultsOpen ? 'Hide Results' : 'Results'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-zinc-300">
                      {isFull
                        ? 'All 12 Groups Filled · Closed'
                        : `${SCRIM_MAX_GROUPS - scrim.slotsFilled} Groups Available`}
                    </span>
                    <span className="font-mono-num text-amber-300">
                      {scrim.slotsFilled}/{SCRIM_MAX_GROUPS} Groups ({fillPct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#1C202C]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isFull ? 'bg-red-500' : 'bg-gradient-to-r from-[#FF7A00] to-emerald-400'
                      }`}
                      style={{width: `${fillPct}%`}}
                    />
                  </div>
                </div>

                {/* Joined Player Room Credentials */}
                {joined && (
                  <div className="mt-4 rounded-xl border border-emerald-500/35 bg-[#121B18] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        Your Slot: {getGroupLabel(joined.groupNumber || 1)}
                      </span>
                      <span className="font-bold text-white">
                        {joined.teamName} · IGL: {joined.playerName}
                      </span>
                    </div>
                    {scrim.roomId && scrim.roomPass ? (
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => void onCopy(scrim.roomId, 'Room ID')}
                          className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0D0F16] px-3 py-2 text-left hover:border-[#FF6B00]"
                        >
                          <div>
                            <span className="block text-[10px] font-bold text-zinc-400">
                              Room ID
                            </span>
                            <span className="font-mono-num text-sm font-black text-white">
                              {scrim.roomId}
                            </span>
                          </div>
                          <Copy className="h-4 w-4 text-zinc-400" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onCopy(scrim.roomPass, 'Room Password')}
                          className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0D0F16] px-3 py-2 text-left hover:border-[#FF6B00]"
                        >
                          <div>
                            <span className="block text-[10px] font-bold text-zinc-400">
                              Password
                            </span>
                            <span className="font-mono-num text-sm font-black text-amber-300">
                              {scrim.roomPass}
                            </span>
                          </div>
                          <Copy className="h-4 w-4 text-zinc-400" />
                        </button>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs font-medium text-amber-300">
                        Room ID aur Password match start hone se pehle yahan show hoga.
                      </p>
                    )}
                  </div>
                )}

                {/* Inline Group Booking Form */}
                {isFormOpen && (
                  <form
                    onSubmit={(e) => void handleConfirmBooking(e, scrim)}
                    className="mt-5 space-y-3.5 rounded-xl border border-[#FF6B00]/55 bg-[#161923] p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-amber-300">
                          {selectedGroup
                            ? `Booking ${getGroupLabel(selectedGroup)}`
                            : 'Neeche 1st se 12th Group mein se koi khali group chunein'}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          1 IGL = 1 Group · Unique Team Name zaroori hai
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedFormScrimId(null)}
                        aria-label="Close booking form"
                        className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/10 bg-[#0E1017] text-zinc-300 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor={`igl-${scrim.id}`}
                          className="block text-xs font-bold text-zinc-200"
                        >
                          IGL Name (Leader)
                        </label>
                        <input
                          id={`igl-${scrim.id}`}
                          type="text"
                          required
                          value={iglName}
                          onChange={(e) => setIglName(e.target.value)}
                          placeholder="Apna IGL Name"
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`team-${scrim.id}`}
                          className="block text-xs font-bold text-sky-300"
                        >
                          Team Name
                        </label>
                        <input
                          id={`team-${scrim.id}`}
                          type="text"
                          required
                          value={teamName}
                          onChange={(e) => setTeamName(e.target.value)}
                          placeholder="e.g. Zero Squad"
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none sm:text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`uid-${scrim.id}`}
                          className="block text-xs font-bold text-amber-300"
                        >
                          Free Fire UID
                        </label>
                        <input
                          id={`uid-${scrim.id}`}
                          type="text"
                          required
                          value={gameUid}
                          onChange={(e) => setGameUid(e.target.value)}
                          placeholder="e.g. 512098441"
                          className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingId === scrim.id || (isSignedIn && !selectedGroup)}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-[#FF6B00]/20 hover:brightness-110 disabled:opacity-60"
                    >
                      {!isSignedIn ? (
                        <>
                          <Shield className="h-4 w-4" />
                          Sign in with Google &amp; Book {selectedGroup ? getGroupLabel(selectedGroup) : 'Group'}
                        </>
                      ) : submittingId === scrim.id ? (
                        'Booking Group...'
                      ) : selectedGroup ? (
                        `Confirm ${getGroupLabel(selectedGroup)}`
                      ) : (
                        'Select an Open Group Below'
                      )}
                    </button>
                  </form>
                )}

                {/* Published Results Table (with optional Kills) */}
                {resultsOpen && scrim.results.length > 0 && (
                  <div className="mt-5 overflow-x-auto rounded-xl border border-amber-400/35 bg-[#15130E] p-4">
                    <p className="mb-3 text-xs font-extrabold text-amber-300">
                      Published Scrim Results
                    </p>
                    <table className="w-full min-w-[360px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-[11px] font-bold text-zinc-400">
                          <th className="py-2 pr-3">Pos</th>
                          <th className="py-2 pr-3">Group / Team</th>
                          <th className="py-2 pr-3">IGL</th>
                          <th className="py-2 text-right">Kills</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scrim.results.map((r, i) => (
                          <tr
                            key={r.joinId || `res-${i}`}
                            className="border-b border-white/5 last:border-b-0"
                          >
                            <td className="font-mono-num py-2.5 pr-3 font-black text-amber-300">
                              {getOrdinalShort(r.rank || i + 1)}
                            </td>
                            <td className="py-2.5 pr-3 font-bold text-white">
                              {r.groupNumber ? `${getGroupLabel(r.groupNumber)} · ` : ''}
                              {r.teamName}
                            </td>
                            <td className="py-2.5 pr-3 text-zinc-300">{r.playerName}</td>
                            <td className="font-mono-num py-2.5 text-right font-bold text-emerald-400">
                              {typeof r.kills === 'number' ? r.kills : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Always-visible 1st–12th Group Slot Sheet */}
                <div className="mt-5 border-t border-white/10 pt-4">
                  <ScrimGroupsBoard
                    scrimId={scrim.id}
                    scrimTitle={scrim.name}
                    scrimTime={scrim.time}
                    currentUserUid={player?.uid}
                    selectedGroup={isFormOpen ? selectedGroup : null}
                    canSelectOpen={canBook}
                    isAdmin={isAdmin}
                    onSelectOpenGroup={(gNum) => openBookingFor(scrim, gNum)}
                    onRemoveSlot={
                      isAdmin && onRemoveSlot ? (slot) => onRemoveSlot(scrim.id, slot) : undefined
                    }
                    onCopy={onCopy}
                    onSlotsUpdate={(list) =>
                      setSlotsCache((prev) => ({...prev, [scrim.id]: list}))
                    }
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

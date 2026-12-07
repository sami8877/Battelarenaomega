import React, {useEffect, useMemo, useState} from 'react';
import {
  Bot,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Crosshair,
  Crown,
  Flame,
  Lock,
  MessageCircle,
  Radio,
  Swords,
  Target,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  ARENA_MODES,
  DEFAULT_BR_PER_KILL,
  DEFAULT_BR_POSITIONS,
  HERO_SLIDES,
  WHATSAPP_SUPPORT_DISPLAY,
  WHATSAPP_SUPPORT_LINK,
  WHATSAPP_SUPPORT_NUMBER,
} from '../data/initialData';
import type {AppPage, ArenaMode, JoinedTournament, Tournament} from '../types';
import {PWAInstallButton} from './PWAInstallButton';

interface HomeViewProps {
  tours: Tournament[];
  joins: JoinedTournament[];
  userUid: string;
  defaultPlayerName: string;
  defaultPlayerUid: string;
  onNavigate: (page: AppPage) => void;
  onJoinTournament: (
    tourId: string,
    details?: {
      playerName?: string;
      playerInGameUid?: string;
      partnerName?: string;
      partnerInGameUid?: string;
    },
  ) => Promise<JoinedTournament | null>;
  onOpenRoom: (joined: JoinedTournament) => void;
  onOpenResult: (tournament: Tournament) => void;
  onCopy: (value: string, label: string) => Promise<void> | void;
  onOpenAiHelp: () => void;
}

function formatCountdown(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(' : ');
}

function getModeIcon(mode: Exclude<ArenaMode, 'All'>) {
  switch (mode) {
    case 'BR':
      return Swords;
    case 'BR Duo':
    case 'CS':
    case 'Duo':
      return Users;
    case 'Lone Wolf':
    case 'Solo':
      return Flame;
    case 'Daily Scrims':
      return Calendar;
  }
}

export const HomeView: React.FC<HomeViewProps> = ({
  tours,
  joins,
  userUid,
  defaultPlayerName,
  defaultPlayerUid,
  onNavigate,
  onJoinTournament,
  onOpenRoom,
  onOpenResult,
  onCopy,
  onOpenAiHelp,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedMode, setSelectedMode] = useState<ArenaMode>('All');
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [joinTargetTour, setJoinTargetTour] = useState<Tournament | null>(null);
  const [playerNameInput, setPlayerNameInput] = useState(defaultPlayerName);
  const [playerUidInput, setPlayerUidInput] = useState('');
  const [partnerNameInput, setPartnerNameInput] = useState('');
  const [partnerUidInput, setPartnerUidInput] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  const currentSlide = HERO_SLIDES[slideIdx];

  const filteredTours = useMemo(() => {
    if (selectedMode === 'All') return tours;
    return tours.filter((t) => t.type === selectedMode);
  }, [selectedMode, tours]);

  const joinedMap = useMemo(() => {
    const map = new Map<string, JoinedTournament>();
    joins
      .filter((j) => j.playerUid === userUid)
      .forEach((j) => map.set(j.tourId, j));
    return map;
  }, [joins, userUid]);

  const openJoinPrompt = (tour: Tournament) => {
    setPlayerNameInput(defaultPlayerName);
    setPlayerUidInput('');
    setPartnerNameInput('');
    setPartnerUidInput('');
    setJoinTargetTour(tour);
  };

  const handleConfirmJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinTargetTour || joiningId) return;
    setJoiningId(joinTargetTour.id);
    try {
      const record = await onJoinTournament(joinTargetTour.id, {
        playerName: playerNameInput,
        playerInGameUid: playerUidInput,
        partnerName: partnerNameInput,
        partnerInGameUid: partnerUidInput,
      });
      if (record) {
        setJoinTargetTour(null);
        onOpenRoom(record);
      }
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="space-y-7">
      {/* Bold Official WhatsApp Contact Banner */}
      <section
        aria-label="Official WhatsApp Support"
        className="relative overflow-hidden rounded-2xl border-2 border-emerald-500/45 bg-gradient-to-r from-[#111D18] via-[#131820] to-[#171312] p-5 shadow-xl shadow-emerald-950/30 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-lg shadow-emerald-500/25">
              <MessageCircle className="h-7 w-7 stroke-[2.4]" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                Official Arena Helpline · 24/7 Support
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                  WhatsApp Contact:
                </h2>
                <span className="font-mono-num text-2xl font-extrabold tracking-wide text-emerald-300 sm:text-3xl">
                  {WHATSAPP_SUPPORT_DISPLAY}
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-zinc-300 sm:text-sm">
                Match rooms, deposit verification ya kisi bhi madad ke liye sab players is WhatsApp number par rabta karein.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenAiHelp}
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-[#FF6B00]/25 transition-transform active:scale-[0.98]"
            >
              <Bot className="h-4 w-4 stroke-[2.4]" />
              AI Voice Help
            </button>
            <a
              href={WHATSAPP_SUPPORT_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 transition-transform active:scale-[0.98]"
            >
              <MessageCircle className="h-4 w-4 stroke-[2.4]" />
              WhatsApp Chat
            </a>
            <button
              type="button"
              onClick={() => void onCopy(WHATSAPP_SUPPORT_NUMBER, 'WhatsApp Number')}
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-white/15 bg-[#191C26] px-4 py-2.5 text-xs font-extrabold text-white transition-colors hover:border-emerald-400"
            >
              <Copy className="h-4 w-4" />
              Copy Number
            </button>
          </div>
        </div>
      </section>

      {/* Beginner 3-Step Visual Guide: Kaise Khelein */}
      <section
        aria-label="Kaise Khelein Guide"
        className="rounded-2xl border border-white/15 bg-[#13151D] p-5 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#FF7A1A]">
              Naye Players Ke Liye Asaan Guide
            </p>
            <h2 className="font-display mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
              3 Asaan Steps: Match Kaise Khelein?
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenAiHelp}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs font-extrabold text-amber-300 transition-colors hover:bg-amber-500/20"
          >
            <Bot className="h-3.5 w-3.5" />
            Samajh Na Aaye? AI Se Poochein
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#191C26] p-3.5">
            <span className="font-mono-num flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF6B00] text-sm font-extrabold text-white">
              1
            </span>
            <div>
              <p className="text-sm font-extrabold text-white">Match Chunein &amp; Join Karein</p>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                Neeche apna mode select karein aur orange{' '}
                <span className="font-bold text-white">Abhi Join Karein</span> button dabaein. Free Bonus ya Top-Up Tokens se entry hogi.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#191C26] p-3.5">
            <span className="font-mono-num flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF6B00] text-sm font-extrabold text-white">
              2
            </span>
            <div>
              <p className="text-sm font-extrabold text-white">Room ID &amp; Password Copy Karein</p>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                Join karte hi{' '}
                <span className="font-bold text-emerald-300">Room ID &amp; Password</span> milega. Match time par game ke Custom Room mein enter karein.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#191C26] p-3.5">
            <span className="font-mono-num flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-sm font-extrabold text-white">
              3
            </span>
            <div>
              <p className="text-sm font-extrabold text-white">Kills &amp; Rank Se PKR Jeetein</p>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                Match jeetne par PKR seedhe aapke{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('wallet')}
                  className="font-bold text-amber-300 underline"
                >
                  Wallet
                </button>{' '}
                mein aate hain — JazzCash / Easypaisa se nikalein.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Hero Carousel + Highlights */}
      <section className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <div className="relative min-h-[220px] overflow-hidden rounded-2xl border border-white/15 bg-[#13151D] shadow-xl sm:min-h-[260px] lg:col-span-8">
          <img
            src={currentSlide.image}
            alt={currentSlide.title}
            referrerPolicy="no-referrer"
            className="h-64 w-full object-cover transition-opacity duration-300 sm:h-72 lg:h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0F] via-[#0A0B0F]/60 to-transparent" />

          <div className="absolute inset-x-0 bottom-0 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-6">
            <div className="max-w-lg">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#FF7A1A]">
                Arena Guide · Slide {slideIdx + 1} of {HERO_SLIDES.length}
              </p>
              <h1 className="font-display mt-1 text-2xl font-extrabold text-white sm:text-3xl [text-wrap:balance]">
                {currentSlide.title}
              </h1>
              <p className="mt-1.5 text-xs font-medium leading-relaxed text-zinc-200 sm:text-sm">
                {currentSlide.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(currentSlide.targetPage)}
              className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-[#FF6B00]/25 transition-transform active:scale-[0.98]"
            >
              {currentSlide.actionLabel}
            </button>
          </div>

          <div className="absolute right-4 top-4 flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() =>
                setSlideIdx(
                  (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length,
                )
              }
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/20 bg-black/60 text-white backdrop-blur-sm transition-colors hover:border-[#FF6B00]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/20 bg-black/60 text-white backdrop-blur-sm transition-colors hover:border-[#FF6B00]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Side Action Cards */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="flex flex-1 flex-col justify-between rounded-2xl border border-white/15 bg-gradient-to-br from-[#161924] to-[#11131B] p-5 text-left shadow-lg transition-colors hover:border-[#FF6B00]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#FF7A1A]">
                  Khaas Challenges
                </p>
                <h2 className="font-display mt-1 text-2xl font-extrabold text-white">
                  Bonus Token Hub
                </h2>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF6B00]/20 text-[#FF7A1A]">
                <Target className="h-5 w-5 stroke-[2.2]" />
              </div>
            </div>
            <p className="mt-3 text-xs font-medium leading-relaxed text-zinc-300">
              Free Ads, Spin wheel aur Tasks se Bonus Tokens kamayein (sirf match entry ke liye).
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-white">
              Free Rewards Kholen <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedMode('Daily Scrims')}
            className="flex flex-1 flex-col justify-between rounded-2xl border border-white/15 bg-gradient-to-br from-[#181822] to-[#11131B] p-5 text-left shadow-lg transition-colors hover:border-amber-500/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                  Daily Custom Lobbies
                </p>
                <h2 className="font-display mt-1 text-2xl font-extrabold text-white">
                  Elite Tournaments
                </h2>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
                <Crown className="h-5 w-5 stroke-[2.2]" />
              </div>
            </div>
            <p className="mt-3 text-xs font-medium leading-relaxed text-zinc-300">
              Rozana ke custom matches aur slots seedha neeche dekhein aur seat book karein.
            </p>
          </button>

          <PWAInstallButton variant="full" />
        </div>
      </section>

      {/* Arena Modes Selector */}
      <section aria-labelledby="arena-modes-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="arena-modes-heading"
              className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl"
            >
              Step 1 · Arena Modes
            </h2>
            <p className="text-xs font-semibold text-zinc-400">
              Apna pasandida game mode dabaein (ya neeche sab matches dekhein)
            </p>
          </div>
          {selectedMode !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedMode('All')}
              className="min-h-[40px] whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-4 py-2 text-xs font-extrabold text-white hover:border-[#FF6B00]"
            >
              Show All Modes
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
          {ARENA_MODES.map((mode) => {
            const Icon = getModeIcon(mode.id);
            const active = selectedMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() =>
                  setSelectedMode((prev) => (prev === mode.id ? 'All' : mode.id))
                }
                className={`group flex min-h-[104px] flex-col justify-between rounded-2xl border-2 p-4 text-left shadow-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] ${
                  active
                    ? 'border-[#FF6B00] bg-gradient-to-br from-[#FF6B00]/20 to-[#161822]'
                    : 'border-white/12 bg-gradient-to-br from-[#171A26] to-[#11131B] hover:border-amber-400/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-lg font-extrabold tracking-wide text-white sm:text-xl">
                    {mode.title}
                  </span>
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      active
                        ? 'bg-[#FF6B00] text-white'
                        : 'bg-[#1F2333] text-amber-400 group-hover:bg-[#FF6B00]/20'
                    }`}
                  >
                    <Icon className="h-4 w-4 stroke-[2.3]" />
                  </div>
                </div>
                <span className="font-mono-num mt-2 text-xs font-extrabold text-amber-300">
                  {mode.caption}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Tournaments */}
      <section aria-labelledby="tournaments-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h2
              id="tournaments-heading"
              className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl"
            >
              {selectedMode === 'All'
                ? 'Step 2 · Active Tournaments'
                : `${selectedMode} Tournaments`}
            </h2>
            <p className="text-xs font-semibold text-zinc-400">
              Match join karne ke baad Room ID &amp; Password turant mil jata hai
            </p>
          </div>
          <span className="font-mono-num tabular-nums text-xs font-extrabold text-zinc-300">
            {filteredTours.length} {filteredTours.length === 1 ? 'Match' : 'Matches'}
          </span>
        </div>

        {filteredTours.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-white/15 bg-[#13151D] p-8 text-center">
            <p className="text-sm font-extrabold text-white">
              {tours.length === 0
                ? 'Abhi koi tournament publish nahi hua'
                : `${selectedMode} mein abhi koi match active nahi hai`}
            </p>
            <p className="mt-1 text-xs font-medium text-zinc-400">
              {tours.length === 0
                ? 'Naye matches publish hote hi yahan live show ho jayenge.'
                : 'Sabhi active matches dekhne ke liye neeche button dabaein.'}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              {selectedMode !== 'All' && (
                <button
                  type="button"
                  onClick={() => setSelectedMode('All')}
                  className="min-h-[44px] whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white"
                >
                  View All Tournaments
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredTours.map((tour) => {
              const joined = joinedMap.get(tour.id);
              const tourStatus = tour.status || 'open';
              const isFull = tour.slotsFilled >= tour.slotsTotal;
              const isClosed = tourStatus === 'closed';
              const isLive = tourStatus === 'live';
              const isEnded = tourStatus === 'ended';
              const isJoinBlocked = isFull || isClosed || isLive || isEnded;
              const isBr = tour.type === 'BR' || tour.type === 'BR Duo';
              const isDuoMode = tour.type === 'BR Duo' || tour.type === 'Duo';
              const brPerKill = tour.perKill ?? DEFAULT_BR_PER_KILL;
              const rawPositions =
                tour.positionPrizes !== undefined
                  ? tour.positionPrizes.slice(0, 20)
                  : DEFAULT_BR_POSITIONS.slice(0, 10);
              const activeBrPositions = rawPositions
                .map((amt, idx) => ({rank: idx + 1, amt: Number(amt) || 0}))
                .filter((p) => p.amt > 0);
              const showBrBreakdown = isBr && (brPerKill > 0 || activeBrPositions.length > 0);

              return (
                <article
                  key={tour.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/15 bg-gradient-to-b from-[#161924] to-[#11131B] p-5 shadow-lg"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      {isLive ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-400">
                          <Radio className="h-4 w-4 stroke-[2.4]" />
                          LIVE · Match Start Ho Gaya Hai
                        </span>
                      ) : isClosed ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                          <Lock className="h-4 w-4 stroke-[2.3]" />
                          Registration Closed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-400">
                          <CheckCircle2 className="h-4 w-4 stroke-[2.3]" />
                          {joined
                            ? 'Joined (Seat Pakki)'
                            : isFull
                              ? 'Room Full'
                              : 'Open · Join Kar Sakte Hain'}
                        </span>
                      )}
                      <span className="font-mono-num tabular-nums text-xs font-bold text-zinc-300">
                        {tour.slotsFilled}/{tour.slotsTotal} {isDuoMode ? 'Duos' : 'Players'}
                      </span>
                    </div>

                    <h3 className="font-display mt-2 text-2xl font-extrabold text-white">
                      {tour.name}
                    </h3>

                    <p className="mt-1 text-xs font-semibold text-zinc-400">
                      {tour.type} · {tour.time} · {tour.platform}
                      {isDuoMode ? ' · 1 Join = Apna + Partner UID' : ''}
                    </p>

                    <div
                      className={`mt-4 grid gap-3 border-y border-white/10 py-3 ${
                        isBr && brPerKill > 0 ? 'grid-cols-3' : 'grid-cols-2'
                      }`}
                    >
                      <div>
                        <span className="block text-xs font-bold text-zinc-400">
                          Entry Fee
                        </span>
                        <span className="font-mono-num text-lg font-extrabold text-white">
                          {tour.entry} Tokens
                        </span>
                        <span className="block text-[11px] font-medium text-zinc-400">
                          Bonus ya Top-Up
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs font-bold text-zinc-400">
                          Prize Pool
                        </span>
                        <span className="font-mono-num text-lg font-extrabold text-amber-300">
                          Rs {tour.prize}
                        </span>
                        <span className="block text-[11px] font-medium text-zinc-400">
                          Withdrawable PKR
                        </span>
                      </div>
                      {isBr && brPerKill > 0 && (
                        <div>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                            <Crosshair className="h-3.5 w-3.5" />
                            Per Kill
                          </span>
                          <span className="font-mono-num block text-lg font-extrabold text-emerald-300">
                            Rs {brPerKill}
                          </span>
                          <span className="block text-[11px] font-medium text-zinc-400">
                            Har Kill Par
                          </span>
                        </div>
                      )}
                    </div>

                    {showBrBreakdown && activeBrPositions.length > 0 && (
                      <div className="mt-3 rounded-xl border border-white/10 bg-[#0E1017] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                            <Trophy className="h-3.5 w-3.5" />
                            Top {activeBrPositions.length} Position Prizes (PKR)
                          </span>
                          <span className="text-[11px] font-bold text-zinc-400">
                            Rank Reward
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                          {activeBrPositions.map((pos) => (
                            <div
                              key={`${tour.id}-pos-${pos.rank}`}
                              className="flex items-center justify-between rounded-lg border border-white/10 bg-[#171A25] px-2 py-1.5 text-[11px]"
                            >
                              <span className="font-extrabold text-zinc-400">
                                #{pos.rank}
                              </span>
                              <span className="font-mono-num font-extrabold text-amber-300">
                                Rs {pos.amt}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-zinc-300">
                      <Clock className="h-3.5 w-3.5 text-[#FF7A1A]" />
                      {isLive ? (
                        <span className="font-extrabold text-emerald-400">
                          Match Shuru Ho Chuka Hai (LIVE)
                        </span>
                      ) : (
                        <>
                          <span>Shuru hone me:</span>
                          <span className="font-mono-num font-extrabold text-white">
                            {formatCountdown(tour.countdownSec)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2.5">
                    {joined ? (
                      <button
                        type="button"
                        onClick={() => onOpenRoom(joined)}
                        className="min-h-[44px] flex-1 whitespace-nowrap rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-4 py-2.5 text-xs font-extrabold text-emerald-300 transition-colors hover:bg-emerald-500/25"
                      >
                        {tour.roomId
                          ? 'Room ID & Password Dekhein'
                          : 'Joined · Room ID Wait Karein'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isJoinBlocked || joiningId === tour.id}
                        onClick={() => openJoinPrompt(tour)}
                        className="min-h-[44px] flex-1 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-[#FF6B00]/20 transition-transform active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:bg-none disabled:text-zinc-400"
                      >
                        {joiningId === tour.id
                          ? 'Seat Book Ho Rahi Hai...'
                          : isLive
                            ? 'Match LIVE Start Ho Gaya'
                            : isClosed
                              ? 'Registration Closed'
                              : isFull
                                ? 'Room Full'
                                : `Abhi Join Karein (${tour.entry} Tokens)`}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenResult(tour)}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2.5 text-xs font-extrabold text-amber-300 transition-colors hover:bg-amber-500/25"
                    >
                      <Trophy className="h-3.5 w-3.5" />
                      Result
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Join Match Modal: Enter In-Game Name + UID (and Partner Details for BR Duo) */}
      {joinTargetTour && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="join-modal-title"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-white/15 bg-[#13151D] p-6 sm:rounded-2xl">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#FF7A1A]">
                  {joinTargetTour.type} · Entry {joinTargetTour.entry} Tokens
                </p>
                <h3
                  id="join-modal-title"
                  className="font-display mt-1 text-2xl font-extrabold text-white"
                >
                  {joinTargetTour.name}
                </h3>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Apna In-Game Name aur UID dalein taake Admin aapko room mein verify kar sake
                </p>
              </div>
              <button
                type="button"
                onClick={() => setJoinTargetTour(null)}
                aria-label="Close join dialog"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#191C26] text-zinc-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmJoin} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="join-player-name"
                  className="block text-xs font-bold text-zinc-300"
                >
                  Apna In-Game Name
                </label>
                <input
                  id="join-player-name"
                  type="text"
                  required
                  value={playerNameInput}
                  onChange={(e) => setPlayerNameInput(e.target.value)}
                  placeholder="Game wala naam likhein"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="join-player-uid"
                  className="block text-xs font-bold text-amber-300"
                >
                  Apna In-Game UID Khud Likhein (Lazmi · Auto Nahi)
                </label>
                <input
                  id="join-player-uid"
                  type="text"
                  required
                  value={playerUidInput}
                  onChange={(e) => setPlayerUidInput(e.target.value)}
                  placeholder="Apni Free Fire UID likhein (e.g. 512098441)"
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
                {defaultPlayerUid ? (
                  <button
                    type="button"
                    onClick={() => setPlayerUidInput(defaultPlayerUid)}
                    className="mt-1.5 text-[11px] font-bold text-amber-300 underline hover:text-amber-200"
                  >
                    Saved Profile UID use karein ({defaultPlayerUid})
                  </button>
                ) : null}
              </div>

              {(joinTargetTour.type === 'BR Duo' || joinTargetTour.type === 'Duo') && (
                <div className="space-y-3 rounded-xl border border-emerald-500/35 bg-[#111D18] p-3.5">
                  <p className="text-xs font-extrabold text-emerald-300">
                    BR Duo · Apne Saathi (Partner) Ki Details Dalein
                  </p>
                  <div>
                    <label
                      htmlFor="join-partner-name"
                      className="block text-xs font-bold text-zinc-200"
                    >
                      Saathi (Partner) In-Game Name
                    </label>
                    <input
                      id="join-partner-name"
                      type="text"
                      required
                      value={partnerNameInput}
                      onChange={(e) => setPartnerNameInput(e.target.value)}
                      placeholder="Partner ka game name"
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-white/10 bg-[#191C26] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="join-partner-uid"
                      className="block text-xs font-bold text-zinc-200"
                    >
                      Saathi (Partner) In-Game UID
                    </label>
                    <input
                      id="join-partner-uid"
                      type="text"
                      required
                      value={partnerUidInput}
                      onChange={(e) => setPartnerUidInput(e.target.value)}
                      placeholder="Partner ka UID likhein"
                      className="font-mono-num mt-1 min-h-[42px] w-full rounded-lg border border-white/10 bg-[#191C26] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={joiningId === joinTargetTour.id}
                className="min-h-[46px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-[#FF6B00]/25 disabled:opacity-60"
              >
                {joiningId === joinTargetTour.id
                  ? 'Seat Book Ho Rahi Hai...'
                  : `Join Confirm Karein (${joinTargetTour.entry} Tokens)`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

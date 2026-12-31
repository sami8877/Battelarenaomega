import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  KeyRound,
  Lock,
  Minus,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Shield,
  Trash2,
  Trophy,
  Unlock,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_BR_PER_KILL,
  DEFAULT_BR_POSITIONS,
  GROUP_MATCH_MAX_SLOTS,
  isGroupMatchType,
} from '../data/initialData';
import type {
  CoinTransfer,
  DepositRequest,
  JoinedTournament,
  Tournament,
  TournamentStatus,
  WithdrawRequest,
} from '../types';
import {MatchParticipantsList} from './MatchParticipantsList';

interface AdminOperationsSectionsProps {
  tours: Tournament[];
  deps?: DepositRequest[];
  wds?: WithdrawRequest[];
  joins: JoinedTournament[];
  transfers?: CoinTransfer[];
  currentAdminUid?: string;
  isOwnerAdmin?: boolean;
  showDeposits?: boolean;
  showWithdrawals?: boolean;
  showTransfers?: boolean;
  visibleSection?: 'all' | 'matches' | 'create' | 'finance';
  onRequestCreateTab?: () => void;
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
  onCancelTournament?: (tourId: string) => Promise<boolean | void>;
  onApproveDeposit?: (depositId: string) => Promise<void>;
  onRejectDeposit?: (depositId: string) => Promise<void>;
  onApproveWithdraw?: (withdrawId: string) => Promise<void>;
  onRejectWithdraw?: (withdrawId: string) => Promise<void>;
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
  onProcessTransfer?: (
    transferId: string,
    action: 'Completed' | 'Rejected',
  ) => Promise<void>;
}

const TOURNAMENT_TYPES: Tournament['type'][] = [
  'Lone Wolf',
  'BR',
  'BR Duo',
  'League Room',
  'Scrim',
  'CS',
  'Daily Scrims',
];

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const AdminOperationsSections: React.FC<AdminOperationsSectionsProps> = ({
  tours,
  deps = [],
  wds = [],
  joins,
  transfers = [],
  currentAdminUid,
  isOwnerAdmin = false,
  showDeposits = true,
  showWithdrawals = true,
  showTransfers = false,
  visibleSection = 'all',
  onRequestCreateTab,
  onAddTournament,
  onUpdateTournamentRoom,
  onSetTournamentStatus,
  onDeleteTournament,
  onCancelTournament,
  onApproveDeposit,
  onRejectDeposit,
  onApproveWithdraw,
  onRejectWithdraw,
  onSettleJoinWin,
  onSettleMatchBatch,
  onPublishMatchResults,
  onProcessTransfer,
}) => {
  const toLocalDateStr = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const now = new Date();
  const todayStr = toLocalDateStr(now);
  const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowStr = toLocalDateStr(tomorrowDate);

  const [tName, setTName] = useState('');
  const [tType, setTType] = useState<Tournament['type']>('Lone Wolf');
  const [tEntry, setTEntry] = useState('0');
  const [tPrize, setTPrize] = useState('150');

  // Accurate Date + Time Picker (supports month/year rollover cleanly)
  const [schedDate, setSchedDate] = useState<string>(() => {
    const initTarget = new Date(now.getTime() + 60 * 60 * 1000);
    return toLocalDateStr(initTarget);
  });
  const [schedHour, setSchedHour] = useState<number>(() => {
    const initTarget = new Date(now.getTime() + 60 * 60 * 1000);
    const h = initTarget.getHours() % 12;
    return h === 0 ? 12 : h;
  });
  const [schedMinute, setSchedMinute] = useState<number>(0);
  const [schedAmPm, setSchedAmPm] = useState<'AM' | 'PM'>(() => {
    const initTarget = new Date(now.getTime() + 60 * 60 * 1000);
    return initTarget.getHours() >= 12 ? 'PM' : 'AM';
  });

  const [tRoomId, setTRoomId] = useState('');
  const [tRoomPass, setTRoomPass] = useState('');
  const [tPerKill, setTPerKill] = useState(String(DEFAULT_BR_PER_KILL));
  const [topPosCount, setTopPosCount] = useState<0 | 2 | 5 | 10 | 20>(10);
  const [tPositions, setTPositions] = useState<string[]>(() =>
    DEFAULT_BR_POSITIONS.map(String),
  );
  const [payoutInputs, setPayoutInputs] = useState<Record<string, string>>({});
  const [tokenInputs, setTokenInputs] = useState<Record<string, string>>({});
  const [rankInputs, setRankInputs] = useState<Record<string, number>>({});
  const [selectedResultTourId, setSelectedResultTourId] = useState<string>('');
  const [matchTabs, setMatchTabs] = useState<Record<string, 'room' | 'teams' | 'results'>>({});
  const [publishingResultId, setPublishingResultId] = useState<string | null>(null);
  const [batchSavingTourId, setBatchSavingTourId] = useState<string | null>(null);
  const [cancelingTourId, setCancelingTourId] = useState<string | null>(null);
  const [deletingTourId, setDeletingTourId] = useState<string | null>(null);
  const [confirmDeleteTourId, setConfirmDeleteTourId] = useState<string | null>(null);
  const matchCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (selectedResultTourId && !tours.some((t) => t.id === selectedResultTourId)) {
      setSelectedResultTourId('');
    }
    if (confirmDeleteTourId && !tours.some((t) => t.id === confirmDeleteTourId)) {
      setConfirmDeleteTourId(null);
    }
  }, [confirmDeleteTourId, selectedResultTourId, tours]);
  const [roomEdits, setRoomEdits] = useState<
    Record<string, {roomId: string; roomPass: string}>
  >({});
  const [roomSavingId, setRoomSavingId] = useState<string | null>(null);
  const [statusSavingId, setStatusSavingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const computedSchedule = useMemo(() => {
    const [yRaw, mRaw, dRaw] = schedDate.split('-').map(Number);
    const refNow = new Date();
    const year = Number.isFinite(yRaw) ? yRaw : refNow.getFullYear();
    const monthIdx = Number.isFinite(mRaw) ? Math.max(0, Math.min(11, mRaw - 1)) : refNow.getMonth();
    const day = Number.isFinite(dRaw) ? Math.max(1, Math.min(31, dRaw)) : refNow.getDate();
    let hour24 = schedHour % 12;
    if (schedAmPm === 'PM') hour24 += 12;
    const target = new Date(year, monthIdx, day, hour24, schedMinute, 0, 0);
    const startAtMs = target.getTime();
    const isPast = startAtMs <= Date.now() + 30 * 1000;
    const targetDateStr = toLocalDateStr(target);
    const liveToday = toLocalDateStr(refNow);
    const liveTomorrow = toLocalDateStr(
      new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate() + 1),
    );
    const minStr = String(schedMinute).padStart(2, '0');
    const dayPrefix =
      targetDateStr === liveToday
        ? 'Today'
        : targetDateStr === liveTomorrow
          ? 'Tomorrow'
          : `${target.getDate()} ${MONTH_NAMES[target.getMonth()]} ${target.getFullYear()}`;
    const label = `${dayPrefix} · ${schedHour}:${minStr} ${schedAmPm}`;
    return {label, startAtMs, isPast, targetDateStr};
  }, [schedAmPm, schedDate, schedHour, schedMinute]);

  const stepMinutes = (delta: number) => {
    const base = new Date(computedSchedule.startAtMs);
    base.setMinutes(base.getMinutes() + delta);
    setSchedDate(toLocalDateStr(base));
    const h24 = base.getHours();
    setSchedAmPm(h24 >= 12 ? 'PM' : 'AM');
    const h12 = h24 % 12;
    setSchedHour(h12 === 0 ? 12 : h12);
    setSchedMinute(base.getMinutes());
  };

  const applyTopPositionPreset = (count: 0 | 2 | 5 | 10 | 20) => {
    setTopPosCount(count);
    setTPositions((prev) =>
      Array.from({length: 20}, (_, idx) => {
        if (idx >= count) return '0';
        const existing = prev[idx];
        if (existing !== undefined && existing !== '0' && existing.trim() !== '') {
          return existing;
        }
        return String(DEFAULT_BR_POSITIONS[idx] ?? 0);
      }),
    );
  };

  const handleAddTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || computedSchedule.isPast) return;
    setBusy(true);
    const isGroupMatch = isGroupMatchType(tType);
    const isBrLike = tType === 'BR' || tType === 'BR Duo';
    const parsedEntry =
      tEntry.trim() === '' ? 0 : Math.max(0, Math.floor(Number(tEntry) || 0));
    const parsedPrize =
      tPrize.trim() === '' ? 0 : Math.max(0, Math.floor(Number(tPrize) || 0));
    const parsedPerKill =
      tPerKill.trim() === '' ? 0 : Math.max(0, Math.floor(Number(tPerKill) || 0));
    try {
      await onAddTournament({
        name: tName || 'New Tour',
        type: tType,
        entry: parsedEntry,
        prize: parsedPrize,
        time: computedSchedule.label,
        startAtMs: computedSchedule.startAtMs,
        roomId: tRoomId,
        roomPass: tRoomPass,
        perKill: isBrLike ? parsedPerKill : undefined,
        positionPrizes:
          isBrLike || isGroupMatch
            ? tPositions
                .slice(0, isGroupMatch ? GROUP_MATCH_MAX_SLOTS : 20)
                .map((val, idx) => {
                  if (idx >= topPosCount) return 0;
                  const trimmed = val.trim();
                  if (!trimmed) return 0;
                  const num = Number(trimmed);
                  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
                })
            : undefined,
      });
      setTName('');
      setTRoomId('');
      setTRoomPass('');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRoomCredentials = async (tour: Tournament) => {
    if (roomSavingId) return;
    const draft = roomEdits[tour.id] ?? {
      roomId: tour.roomId,
      roomPass: tour.roomPass,
    };
    setRoomSavingId(tour.id);
    try {
      await onUpdateTournamentRoom(tour.id, draft.roomId, draft.roomPass);
    } finally {
      setRoomSavingId(null);
    }
  };

  const handleStatusChange = async (tourId: string, nextStatus: TournamentStatus) => {
    if (statusSavingId) return;
    setStatusSavingId(tourId);
    try {
      await onSetTournamentStatus(tourId, nextStatus);
    } finally {
      setStatusSavingId(null);
    }
  };

  const handlePublishResults = async (tourId: string) => {
    if (publishingResultId) return;
    setPublishingResultId(tourId);
    try {
      await onPublishMatchResults(tourId);
    } finally {
      setPublishingResultId(null);
    }
  };

  const handleFinishAndClearMatch = async (
    tourId: string,
    options?: {force?: boolean},
  ) => {
    if (deletingTourId || cancelingTourId) return;
    setDeletingTourId(tourId);
    try {
      const ok = await onDeleteTournament(tourId, options);
      if (ok !== false) {
        if (selectedResultTourId === tourId) setSelectedResultTourId('');
        if (confirmDeleteTourId === tourId) setConfirmDeleteTourId(null);
      } else if (!options?.force) {
        setConfirmDeleteTourId(tourId);
      }
    } finally {
      setDeletingTourId(null);
    }
  };

  const handleCancelAndRefundMatch = async (tourId: string) => {
    if (!onCancelTournament || cancelingTourId || deletingTourId) return;
    setCancelingTourId(tourId);
    try {
      const ok = await onCancelTournament(tourId);
      if (ok !== false) {
        if (selectedResultTourId === tourId) setSelectedResultTourId('');
        if (confirmDeleteTourId === tourId) setConfirmDeleteTourId(null);
      }
    } finally {
      setCancelingTourId(null);
    }
  };

  const setMatchActiveTab = (tourId: string, tab: 'room' | 'teams' | 'results') => {
    setMatchTabs((prev) => ({...prev, [tourId]: tab}));
    setSelectedResultTourId(tab === 'results' ? tourId : '');
  };

  const toggleMatchResultsInline = (tourId: string, scrollToCard = false) => {
    const currentTab = matchTabs[tourId] ?? 'room';
    const nextTab = currentTab === 'results' && !scrollToCard ? 'room' : 'results';
    setMatchActiveTab(tourId, nextTab);
    if (nextTab === 'results' && scrollToCard) {
      setTimeout(() => {
        matchCardRefs.current[tourId]?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      }, 40);
    }
  };

  const handleAssignRank = (
    tour: Tournament,
    joinId: string,
    rank: number,
    matchJoins: JoinedTournament[],
    remainingBudget: number,
  ) => {
    if (rank <= 0) {
      setRankInputs((prev) => {
        const copy = {...prev};
        delete copy[joinId];
        return copy;
      });
      setPayoutInputs((prev) => ({...prev, [joinId]: '0'}));
      setTokenInputs((prev) => ({...prev, [joinId]: '0'}));
      return;
    }

    const isTwoPlayer = tour.slotsTotal <= 2;
    let autoPrize = 0;

    if (isTwoPlayer) {
      autoPrize = rank === 1 ? remainingBudget : 0;
    } else if (Array.isArray(tour.positionPrizes) && tour.positionPrizes.length >= rank) {
      const configured = Math.max(0, Math.floor(Number(tour.positionPrizes[rank - 1]) || 0));
      autoPrize = Math.min(remainingBudget, configured > 0 ? configured : 0);
    } else if (rank === 1) {
      autoPrize = remainingBudget;
    }

    setRankInputs((prev) => {
      const next = {...prev, [joinId]: rank};
      if (isTwoPlayer) {
        matchJoins.forEach((other) => {
          if (other.id !== joinId && !other.settled) {
            next[other.id] = rank === 1 ? 2 : 1;
          }
        });
      }
      return next;
    });

    setPayoutInputs((prev) => {
      const next = {...prev, [joinId]: String(autoPrize)};
      if (isTwoPlayer) {
        const otherPrize = rank === 1 ? 0 : remainingBudget;
        matchJoins.forEach((other) => {
          if (other.id !== joinId && !other.settled) {
            next[other.id] = String(otherPrize);
          }
        });
      }
      return next;
    });

    setTokenInputs((prev) => {
      const next = {...prev, [joinId]: prev[joinId] ?? '0'};
      if (isTwoPlayer && rank === 1) {
        matchJoins.forEach((other) => {
          if (other.id !== joinId && !other.settled) {
            next[other.id] = '0';
          }
        });
      }
      return next;
    });
  };

  const handleBatchSaveAndPublish = async (
    tour: Tournament,
    matchJoins: JoinedTournament[],
  ) => {
    if (!onSettleMatchBatch || batchSavingTourId) return;
    const unsettled = matchJoins.filter((j) => !j.settled);
    setBatchSavingTourId(tour.id);
    try {
      const rows = unsettled.map((mj) => {
        const pkrNum = Math.max(0, Math.floor(Number(payoutInputs[mj.id] ?? '0') || 0));
        const tokNum = Math.max(0, Math.floor(Number(tokenInputs[mj.id] ?? '0') || 0));
        const rank = rankInputs[mj.id];
        return {
          joinId: mj.id,
          pkrWon: pkrNum,
          tokensSent: tokNum,
          ...(rank && rank > 0 ? {rank} : {}),
        };
      });
      await onSettleMatchBatch(tour.id, rows);
    } finally {
      setBatchSavingTourId(null);
    }
  };

  const hasFinancialQueues = Boolean(
    (showDeposits && onApproveDeposit && onRejectDeposit) ||
      (showWithdrawals && onApproveWithdraw && onRejectWithdraw) ||
      (showTransfers && onProcessTransfer),
  );

  const tournamentsControlSection = (
    <section className="rounded-2xl border border-white/15 bg-[#0E1017] p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl font-black tracking-wide text-white sm:text-3xl">
            Manage Matches ({tours.length})
          </h2>
          <p className="mt-0.5 text-xs font-medium text-zinc-400">
            Har match ke andar Room ID, Joined Teams aur Results ke tabs maujood hain
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {onRequestCreateTab && (
            <button
              type="button"
              onClick={onRequestCreateTab}
              className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-4 py-2 text-xs font-extrabold text-white shadow-lg shadow-[#FF6B00]/20 hover:brightness-110"
            >
              <Plus className="h-4 w-4 stroke-[2.8]" />
              Naya Match Banao
            </button>
          )}
        </div>
      </div>

      {tours.length === 0 ? (
        <p className="mt-3 text-xs text-zinc-400">Koi tournament maujood nahi.</p>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Quick Match Results Jump Selector */}
          <div className="rounded-xl border border-emerald-500/35 bg-[#10161B] p-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <label
                htmlFor="top-results-match-select"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-300"
              >
                <Trophy className="h-4 w-4 text-amber-300" />
                Quick Results Select (Foran Kisi Bhi Match Ka Result Kholen)
              </label>

              <div className="flex flex-1 items-center gap-2 sm:max-w-sm">
                <select
                  id="top-results-match-select"
                  value={selectedResultTourId}
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id) {
                      setSelectedResultTourId('');
                    } else {
                      toggleMatchResultsInline(id, true);
                    }
                  }}
                  className="min-h-[40px] w-full rounded-lg border border-white/15 bg-[#171A24] px-3 py-1.5 text-xs font-extrabold text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="">-- Match Select Karein --</option>
                  {tours.map((item) => {
                    const count = joins.filter((j) => j.tourId === item.id).length;
                    return (
                      <option key={item.id} value={item.id}>
                        {item.name} ({count} Joined · Rs {item.prize})
                      </option>
                    );
                  })}
                </select>
                {selectedResultTourId && (
                  <button
                    type="button"
                    onClick={() => setSelectedResultTourId('')}
                    aria-label="Hide results panel"
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-[#191C26] px-2.5 py-1 text-xs font-extrabold text-zinc-200 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                    Hide
                  </button>
                )}
              </div>
            </div>
          </div>

          {tours.map((t) => {
            const status = t.status || 'open';
            const draft = roomEdits[t.id] ?? {
              roomId: t.roomId || '',
              roomPass: t.roomPass || '',
            };
            const isGroupMatch = isGroupMatchType(t.type);
            const effectiveSlotsTotal = isGroupMatch
              ? Math.min(GROUP_MATCH_MAX_SLOTS, t.slotsTotal)
              : t.slotsTotal;
            const matchJoins = joins
              .filter((j) => j.tourId === t.id)
              .sort((a, b) =>
                isGroupMatch ? (a.groupNumber ?? 99) - (b.groupNumber ?? 99) : 0,
              );
            const activeMatchTab: 'room' | 'teams' | 'results' =
              matchTabs[t.id] ?? (selectedResultTourId === t.id ? 'results' : 'room');
            const isSelectedForResults = activeMatchTab === 'results';
            const isTwoPlayerMatch = t.slotsTotal <= 2;
            const winnersCount = matchJoins.filter(
              (j) =>
                j.settled &&
                ((j.payoutAmount ?? 0) > 0 || (j.payoutTokens ?? 0) > 0),
            ).length;

            const alreadyAwarded = matchJoins.reduce(
              (sum, j) =>
                j.settled
                  ? sum + (j.payoutAmount ?? 0) + (j.payoutTokens ?? 0)
                  : sum,
              0,
            );
            const remainingBudget = Math.max(0, t.prize - alreadyAwarded);
            const draftPendingAward = matchJoins.reduce((sum, j) => {
              if (j.settled) return sum;
              const p = Math.max(0, Math.floor(Number(payoutInputs[j.id] ?? '0') || 0));
              const tk = Math.max(0, Math.floor(Number(tokenInputs[j.id] ?? '0') || 0));
              return sum + p + tk;
            }, 0);
            const remainingAfterDraft = Math.max(0, remainingBudget - draftPendingAward);
            const unsettledCount = matchJoins.filter((j) => !j.settled).length;

            const savedRankMap = new Map<string, number>();
            (t.results || []).forEach((r) => {
              if (r.joinId && typeof r.rank === 'number' && r.rank > 0) {
                savedRankMap.set(r.joinId, r.rank);
              }
            });

            return (
              <div
                key={t.id}
                ref={(el) => {
                  matchCardRefs.current[t.id] = el;
                }}
                className={`min-w-0 overflow-hidden rounded-xl border p-4 transition-colors ${
                  isSelectedForResults
                    ? 'border-emerald-400/60 bg-[#151A24]'
                    : activeMatchTab === 'teams'
                      ? 'border-sky-400/60 bg-[#121722]'
                      : 'border-white/15 bg-[#171A24]'
                }`}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-base font-extrabold text-white">
                        {t.name}
                      </p>
                      <span
                        className={`text-[11px] font-extrabold ${
                          status === 'live'
                            ? 'text-emerald-400'
                            : status === 'closed'
                              ? 'text-amber-300'
                              : 'text-sky-300'
                        }`}
                      >
                        {status === 'live'
                          ? '· LIVE STARTED'
                          : status === 'closed'
                            ? '· REGISTRATION CLOSED'
                            : '· OPEN'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-zinc-300">
                      {t.type} · {t.time} · Entry{' '}
                      <span className="font-mono-num">{t.entry}</span> ·{' '}
                      <span className="font-mono-num font-extrabold text-amber-300">
                        Prize Rs {t.prize}
                      </span>{' '}
                      ·{' '}
                      <span className="font-mono-num text-zinc-100">
                        {t.slotsFilled}/{effectiveSlotsTotal}
                        {isGroupMatch ? ' Groups' : ''}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {onCancelTournament && (
                      <button
                        type="button"
                        disabled={cancelingTourId === t.id}
                        onClick={() => void handleCancelAndRefundMatch(t.id)}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-extrabold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {cancelingTourId === t.id
                          ? 'Refunding...'
                          : 'Cancel & Refund'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={deletingTourId === t.id}
                      onClick={() => {
                        const unsettledPaid = matchJoins.filter(
                          (j) => !j.settled && j.entry > 0,
                        ).length;
                        if (unsettledPaid > 0) {
                          setConfirmDeleteTourId((prev) => (prev === t.id ? null : t.id));
                        } else {
                          void handleFinishAndClearMatch(t.id);
                        }
                      }}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-xs font-extrabold text-red-300 hover:bg-red-500/25 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deletingTourId === t.id ? 'Clearing...' : 'Clear / Delete'}
                    </button>
                  </div>
                </div>

                {/* Inline Confirm Strip for Matches With Unsettled Paid Joins */}
                {confirmDeleteTourId === t.id && (
                  <div className="mt-3 flex flex-col justify-between gap-2.5 rounded-xl border border-red-500/45 bg-[#1B1215] p-3 text-xs sm:flex-row sm:items-center">
                    <p className="font-bold text-red-200">
                      Is match mein{' '}
                      <span className="font-mono-num text-amber-300">
                        {matchJoins.filter((j) => !j.settled && j.entry > 0).length}
                      </span>{' '}
                      paid entries unsettled hain — delete karne se saari history remove ho jayegi:
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {onCancelTournament && (
                        <button
                          type="button"
                          disabled={cancelingTourId === t.id || deletingTourId === t.id}
                          onClick={() => void handleCancelAndRefundMatch(t.id)}
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-amber-500 px-3 py-1 font-extrabold text-[#1A1204] hover:bg-amber-400 disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {cancelingTourId === t.id ? 'Refunding...' : 'Refund & Clear'}
                        </button>
                      )}
                      {isOwnerAdmin && (
                        <button
                          type="button"
                          disabled={deletingTourId === t.id || cancelingTourId === t.id}
                          onClick={() =>
                            void handleFinishAndClearMatch(t.id, {force: true})
                          }
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-red-600 px-3 py-1 font-extrabold text-white hover:bg-red-500 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {deletingTourId === t.id
                            ? 'Deleting...'
                            : 'Force Delete (No Refund)'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTourId(null)}
                        className="min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border border-white/15 bg-[#151822] px-3 py-1 font-bold text-zinc-200 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Per-Match Separate Detail Tabs (Nothing leaks outside the card) */}
                <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#0E1017] p-1">
                  <button
                    type="button"
                    onClick={() => setMatchActiveTab(t.id, 'room')}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11px] font-black uppercase tracking-wide transition-colors ${
                      activeMatchTab === 'room'
                        ? 'bg-[#FF6B00] text-white'
                        : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <KeyRound className="h-3.5 w-3.5 shrink-0" />
                    Room
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatchActiveTab(t.id, 'teams')}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11px] font-black uppercase tracking-wide transition-colors ${
                      activeMatchTab === 'teams'
                        ? 'bg-sky-500 text-[#071019]'
                        : 'text-sky-300 hover:bg-sky-500/10'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    {isGroupMatch
                      ? `Groups (${t.slotsFilled}/${effectiveSlotsTotal})`
                      : `Teams (${t.slotsFilled})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatchActiveTab(t.id, 'results')}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11px] font-black uppercase tracking-wide transition-colors ${
                      activeMatchTab === 'results'
                        ? 'bg-emerald-500 text-[#061811]'
                        : 'text-emerald-300 hover:bg-emerald-500/10'
                    }`}
                  >
                    <Trophy className="h-3.5 w-3.5 shrink-0" />
                    Results ({matchJoins.length})
                  </button>
                </div>

                {/* TAB 1: Details, Status & Room ID/Password */}
                {activeMatchTab === 'room' && (
                  <div className="mt-3 space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {status !== 'closed' ? (
                        <button
                          type="button"
                          disabled={statusSavingId === t.id}
                          onClick={() => void handleStatusChange(t.id, 'closed')}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-extrabold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          Close Registration
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={statusSavingId === t.id}
                          onClick={() => void handleStatusChange(t.id, 'open')}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-extrabold text-sky-300 hover:bg-sky-500/25 disabled:opacity-50"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          Re-Open Registration
                        </button>
                      )}

                      {status !== 'live' && (
                        <button
                          type="button"
                          disabled={statusSavingId === t.id}
                          onClick={() => void handleStatusChange(t.id, 'live')}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-extrabold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                        >
                          <Radio className="h-3.5 w-3.5" />
                          Live / Start Match
                        </button>
                      )}
                    </div>

                    <div className="rounded-lg border border-white/10 bg-[#11131B] p-3">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-zinc-300">
                        <KeyRound className="h-3.5 w-3.5 text-[#FF7A1A]" />
                        Room ID &amp; Password Dalein / Update Karein
                      </p>
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={draft.roomId}
                          onChange={(e) =>
                            setRoomEdits((prev) => ({
                              ...prev,
                              [t.id]: {...draft, roomId: e.target.value},
                            }))
                          }
                          placeholder="Room ID likhein"
                          aria-label={`Room ID for ${t.name}`}
                          className="font-mono-num min-h-[38px] w-full rounded-lg border border-white/10 bg-[#191C26] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={draft.roomPass}
                          onChange={(e) =>
                            setRoomEdits((prev) => ({
                              ...prev,
                              [t.id]: {...draft, roomPass: e.target.value},
                            }))
                          }
                          placeholder="Password likhein"
                          aria-label={`Room Password for ${t.name}`}
                          className="font-mono-num min-h-[38px] w-full rounded-lg border border-white/10 bg-[#191C26] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={roomSavingId === t.id}
                        onClick={() => void handleSaveRoomCredentials(t)}
                        className="mt-2 min-h-[38px] w-full whitespace-nowrap rounded-lg bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-3 py-1.5 text-xs font-extrabold text-white disabled:opacity-50"
                      >
                        {roomSavingId === t.id
                          ? 'Updating...'
                          : 'Room ID & Pass Players Ko Show Karein'}
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 2: Exact Participants / 12 Groups Who Joined THIS Match Only */}
                {activeMatchTab === 'teams' && (
                  <div className="mt-3">
                    <MatchParticipantsList
                      tourId={t.id}
                      showUid
                      isGroupMatch={isGroupMatch}
                    />
                  </div>
                )}

                {/* TAB 3: Inline Expanded Results & Player Rows Directly Inside This Match */}
                {isSelectedForResults && (
                  <div className="mt-3 space-y-3 overflow-hidden rounded-xl border border-emerald-500/40 bg-[#0F131B] p-3.5">
                    {/* Live Prize Pool & Awarded Summary */}
                    <div className="flex flex-col justify-between gap-2.5 border-b border-white/10 pb-3 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                          {t.name} · All Joined Players ({matchJoins.length})
                        </p>
                        <div className="font-mono-num mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-extrabold">
                          <span className="text-amber-300">
                            Prize Pool: Rs {t.prize}
                          </span>
                          <span className="text-emerald-300">
                            Sent/Selected: Rs {alreadyAwarded + draftPendingAward}
                          </span>
                          <span
                            className={
                              draftPendingAward > remainingBudget
                                ? 'text-red-400'
                                : 'text-zinc-200'
                            }
                          >
                            Baaki: Rs {remainingAfterDraft}
                          </span>
                        </div>
                        {!isOwnerAdmin && (
                          <p className="mt-0.5 text-[11px] font-bold text-zinc-400">
                            Note: Admin apni khud ki ID par send nahi kar sakta
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {onSettleMatchBatch && unsettledCount > 0 && (
                          <button
                            type="button"
                            disabled={
                              batchSavingTourId === t.id ||
                              draftPendingAward > remainingBudget
                            }
                            onClick={() => void handleBatchSaveAndPublish(t, matchJoins)}
                            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-emerald-500 to-green-600 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-md disabled:opacity-40"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {batchSavingTourId === t.id
                              ? 'Saving All...'
                              : `Save All & Publish (${unsettledCount})`}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={
                            matchJoins.length === 0 || publishingResultId === t.id
                          }
                          onClick={() => void handlePublishResults(t.id)}
                          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/45 bg-amber-500/15 px-3 py-1.5 text-[11px] font-extrabold text-amber-300 hover:bg-amber-500/25 disabled:opacity-40"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {publishingResultId === t.id
                            ? 'Publishing...'
                            : t.resultsPublished
                              ? 'Update Result'
                              : 'Publish Result'}
                        </button>
                      </div>
                    </div>

                    {matchJoins.length === 0 ? (
                      <p className="py-2 text-xs font-semibold text-zinc-300">
                        Is match mein abhi kisi player ne join nahi kiya.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {matchJoins.map((mj, rowIdx) => {
                          const pkrVal = payoutInputs[mj.id] ?? '0';
                          const tokVal = tokenInputs[mj.id] ?? '0';
                          const pkrNum = Math.max(0, Math.floor(Number(pkrVal) || 0));
                          const tokNum = Math.max(0, Math.floor(Number(tokVal) || 0));
                          const selectedRank =
                            rankInputs[mj.id] ?? savedRankMap.get(mj.id) ?? 0;
                          const totalToSend = pkrNum + tokNum;
                          const exceedsBudget = totalToSend > remainingBudget;
                          const wonAny =
                            mj.settled &&
                            ((mj.payoutAmount ?? 0) > 0 ||
                              (mj.payoutTokens ?? 0) > 0);
                          const isSelfJoin =
                            !isOwnerAdmin &&
                            Boolean(
                              currentAdminUid && mj.playerUid === currentAdminUid,
                            );
                          const rankLabel =
                            selectedRank === 1
                              ? '1st'
                              : selectedRank === 2
                                ? '2nd'
                                : selectedRank === 3
                                  ? '3rd'
                                  : selectedRank > 3
                                    ? `${selectedRank}th`
                                    : '';

                          return (
                            <div
                              key={mj.id}
                              className="rounded-lg border border-white/12 bg-[#161B26] p-3"
                            >
                              {/* Player Line Info */}
                              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                <div className="min-w-0">
                                  <p className="text-xs font-extrabold text-white break-words">
                                    <span className="font-mono-num mr-1.5 text-zinc-400">
                                      {mj.groupNumber ? `G${mj.groupNumber}` : `#${rowIdx + 1}`}
                                    </span>
                                    {mj.teamName && (
                                      <span className="mr-1.5 inline-flex items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-black text-sky-300">
                                        <Shield className="h-2.5 w-2.5" />
                                        {mj.teamName}
                                      </span>
                                    )}
                                    {isGroupMatch || mj.groupNumber ? 'IGL' : 'IGN'}: {mj.playerName}{' '}
                                    <span className="font-mono-num text-amber-300">
                                      · UID: {mj.playerInGameUid || 'N/A'}
                                    </span>
                                  </p>
                                  <p className="font-mono-num mt-0.5 text-[11px] font-semibold text-zinc-400">
                                    ID: {mj.playerUid.slice(0, 12)}
                                    {mj.num ? ` · ${mj.num}` : ''}
                                  </p>
                                  {(mj.partnerName || mj.partnerInGameUid) && (
                                    <p className="mt-0.5 text-[11px] font-extrabold text-emerald-300">
                                      Saathi: {mj.partnerName || '-'} · UID:{' '}
                                      <span className="font-mono-num">
                                        {mj.partnerInGameUid || '-'}
                                      </span>
                                    </p>
                                  )}
                                </div>

                                {mj.settled && (
                                  <span
                                    className={`font-mono-num shrink-0 text-xs font-extrabold ${
                                      wonAny ? 'text-emerald-400' : 'text-zinc-400'
                                    }`}
                                  >
                                    {rankLabel ? `${rankLabel} · ` : ''}
                                    {wonAny
                                      ? `Won Rs ${mj.payoutAmount ?? 0} · ${mj.payoutTokens ?? 0} Tokens`
                                      : 'Settled: 0 PKR / 0 Tokens'}
                                  </span>
                                )}
                              </div>

                              {/* Controls Row: Position (1st/2nd/3rd) + PKR + Tokens + Send */}
                              {!mj.settled &&
                                (isSelfJoin ? (
                                  <p className="mt-2 rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-bold text-red-300">
                                    Blocked: Admin apni khud ki ID par tokens/PKR send nahi kar sakta.
                                  </p>
                                ) : (
                                  <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5">
                                    {/* Position Selector Line */}
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="mr-1 text-[11px] font-extrabold text-zinc-300">
                                        Position:
                                      </span>
                                      {isTwoPlayerMatch ? (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleAssignRank(
                                                t,
                                                mj.id,
                                                1,
                                                matchJoins,
                                                remainingBudget,
                                              )
                                            }
                                            className={`min-h-[32px] whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-extrabold transition-colors ${
                                              selectedRank === 1
                                                ? 'border-amber-400 bg-amber-400 text-[#0A0B0F]'
                                                : 'border-white/15 bg-[#11131B] text-amber-300 hover:border-amber-400'
                                            }`}
                                          >
                                            1st (Prize Rs {remainingBudget})
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleAssignRank(
                                                t,
                                                mj.id,
                                                2,
                                                matchJoins,
                                                remainingBudget,
                                              )
                                            }
                                            className={`min-h-[32px] whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-extrabold transition-colors ${
                                              selectedRank === 2
                                                ? 'border-slate-300 bg-slate-200 text-[#0A0B0F]'
                                                : 'border-white/15 bg-[#11131B] text-zinc-300 hover:border-slate-300'
                                            }`}
                                          >
                                            2nd (0)
                                          </button>
                                        </>
                                      ) : (
                                        <>
                                          {([1, 2, 3] as const).map((pos) => (
                                            <button
                                              key={`${mj.id}-pos-${pos}`}
                                              type="button"
                                              onClick={() =>
                                                handleAssignRank(
                                                  t,
                                                  mj.id,
                                                  pos,
                                                  matchJoins,
                                                  remainingBudget,
                                                )
                                              }
                                              className={`min-h-[32px] whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-extrabold transition-colors ${
                                                selectedRank === pos
                                                  ? 'border-amber-400 bg-amber-400 text-[#0A0B0F]'
                                                  : 'border-white/15 bg-[#11131B] text-amber-300 hover:border-amber-400'
                                              }`}
                                            >
                                              {pos === 1
                                                ? '1st'
                                                : pos === 2
                                                  ? '2nd'
                                                  : '3rd'}
                                            </button>
                                          ))}
                                          <select
                                            aria-label={`Position for ${mj.playerName}`}
                                            value={selectedRank}
                                            onChange={(e) =>
                                              handleAssignRank(
                                                t,
                                                mj.id,
                                                Number(e.target.value),
                                                matchJoins,
                                                remainingBudget,
                                              )
                                            }
                                            className="min-h-[32px] rounded-lg border border-white/15 bg-[#11131B] px-2 text-[11px] font-extrabold text-white focus:border-[#FF6B00] focus:outline-none"
                                          >
                                            <option value={0}>Rank / Clear</option>
                                            {Array.from({length: 20}, (_, idx) => idx + 1).map(
                                              (pos) => (
                                                <option key={pos} value={pos}>
                                                  #{pos}{' '}
                                                  {pos === 1
                                                    ? '(1st)'
                                                    : pos === 2
                                                      ? '(2nd)'
                                                      : pos === 3
                                                        ? '(3rd)'
                                                        : ''}
                                                </option>
                                              ),
                                            )}
                                          </select>
                                        </>
                                      )}
                                    </div>

                                    {/* Input Boxes Line: PKR + Tokens + Send */}
                                    <div className="flex flex-wrap items-end gap-2">
                                      <div className="w-24">
                                        <label className="block text-[10px] font-extrabold text-zinc-300">
                                          PKR Won
                                        </label>
                                        <input
                                          type="number"
                                          min={0}
                                          max={remainingBudget}
                                          value={pkrVal}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setPayoutInputs((prev) => {
                                              const next = {...prev, [mj.id]: val};
                                              if (isTwoPlayerMatch) {
                                                const numVal = Math.max(
                                                  0,
                                                  Math.floor(Number(val) || 0),
                                                );
                                                if (numVal >= remainingBudget) {
                                                  matchJoins.forEach((other) => {
                                                    if (
                                                      other.id !== mj.id &&
                                                      !other.settled
                                                    ) {
                                                      next[other.id] = '0';
                                                    }
                                                  });
                                                }
                                              }
                                              return next;
                                            });
                                          }}
                                          aria-label={`PKR prize for ${mj.playerName}`}
                                          className="font-mono-num mt-0.5 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#11131B] px-2 py-1 text-xs font-extrabold text-white focus:border-[#FF6B00] focus:outline-none"
                                        />
                                      </div>

                                      <div className="w-24">
                                        <label className="block text-[10px] font-extrabold text-zinc-300">
                                          Tokens Send
                                        </label>
                                        <input
                                          type="number"
                                          min={0}
                                          max={remainingBudget}
                                          value={tokVal}
                                          onChange={(e) =>
                                            setTokenInputs((prev) => ({
                                              ...prev,
                                              [mj.id]: e.target.value,
                                            }))
                                          }
                                          aria-label={`Tokens for ${mj.playerName}`}
                                          className="font-mono-num mt-0.5 min-h-[38px] w-full rounded-lg border border-white/15 bg-[#11131B] px-2 py-1 text-xs font-extrabold text-white focus:border-[#FF6B00] focus:outline-none"
                                        />
                                      </div>

                                      <button
                                        type="button"
                                        disabled={exceedsBudget}
                                        onClick={() =>
                                          void onSettleJoinWin(
                                            mj.id,
                                            pkrNum,
                                            tokNum,
                                            selectedRank > 0 ? selectedRank : undefined,
                                          )
                                        }
                                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-3 py-1.5 text-[11px] font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-40"
                                      >
                                        <Send className="h-3 w-3" />
                                        Send Win
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          void onSettleJoinWin(
                                            mj.id,
                                            0,
                                            0,
                                            isTwoPlayerMatch ? 2 : undefined,
                                          )
                                        }
                                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-[#191C26] px-2.5 py-1.5 text-[11px] font-extrabold text-zinc-200 hover:border-zinc-400"
                                      >
                                        0 (No Win)
                                      </button>
                                    </div>

                                    {pkrNum + tokNum > 0 && (
                                      <p className="font-mono-num text-[11px] font-extrabold text-emerald-300">
                                        {rankLabel ? `${rankLabel} · ` : ''}
                                        Prize Pool Preview: Rs {pkrNum} PKR
                                        {tokNum > 0 ? ` + ${tokNum} Tokens` : ''} ·
                                        Baaki Rs {Math.max(0, remainingBudget - totalToSend)}
                                      </p>
                                    )}

                                    {exceedsBudget && (
                                      <p className="text-[11px] font-bold text-red-400">
                                        Match Prize Limit: Baaki sirf Rs{' '}
                                        {remainingBudget} (PKR + Tokens) bacha hai — Rs{' '}
                                        {t.prize} se zyada allowed nahi.
                                      </p>
                                    )}
                                  </div>
                                ))}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  const showCreateSection = visibleSection === 'all' || visibleSection === 'create';
  const showMatchesSection = visibleSection === 'all' || visibleSection === 'matches';
  const showFinanceSection = visibleSection === 'all' || visibleSection === 'finance';

  return (
    <div className="space-y-6">
      {/* FULL-WIDTH BOLD MATCH CREATOR */}
      {showCreateSection && (
      <section className="rounded-2xl border-2 border-[#FF6B00]/55 bg-[#0E1017] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#FF8A3D]">
              Zero E-Sports Official Match Creator
            </p>
            <h2 className="font-display mt-0.5 text-2xl font-black tracking-wide text-white sm:text-3xl">
              Naya Match Publish Karein
            </h2>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF7A00] to-[#FF3D00] text-white shadow-lg shadow-[#FF6B00]/25">
            <Plus className="h-6 w-6 stroke-[2.6]" />
          </div>
        </div>

        <form onSubmit={handleAddTournament} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <label
                htmlFor="admin-tour-name"
                className="block text-xs font-extrabold uppercase tracking-wider text-zinc-200"
              >
                Tournament / Match Name
              </label>
              <input
                id="admin-tour-name"
                type="text"
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="e.g. NIGHT BR FULL MAP / LEAGUE S1"
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-white/15 bg-[#191C26] px-4 py-3 text-base font-bold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
              <div>
                <label
                  htmlFor="admin-tour-type"
                  className="block text-xs font-bold text-zinc-300"
                >
                  Mode Type
                </label>
                <select
                  id="admin-tour-type"
                  value={tType}
                  onChange={(e) => setTType(e.target.value as Tournament['type'])}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-white/15 bg-[#191C26] px-4 py-3 text-base font-extrabold text-white focus:border-[#FF6B00] focus:outline-none"
                >
                  {TOURNAMENT_TYPES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode === 'BR Duo'
                        ? 'BR Duo (1 Join · Apna + Partner UID)'
                        : mode === 'League Room'
                          ? 'League Room (12 Groups · 1 IGL = 1 Group)'
                          : mode === 'Scrim'
                            ? 'Scrim (12 Groups · 1 IGL = 1 Group)'
                            : mode === 'Daily Scrims'
                              ? 'Daily Scrims (12 Groups · 1 IGL = 1 Group)'
                              : mode}
                    </option>
                  ))}
                </select>
              </div>
          </div>

          {/* Accurate Date + Time Picker (Handles Month/Year Rollover Cleanly) */}
          <div className={`rounded-xl border p-4 ${computedSchedule.isPast ? 'border-red-500/50 bg-[#1A1215]' : 'border-white/15 bg-[#161822]'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF7A1A]">
                    <CalendarClock className="h-4 w-4" />
                    Exact Match Date &amp; Time
                  </span>
                  <span className={`font-mono-num text-xs font-extrabold ${computedSchedule.isPast ? 'text-red-400' : 'text-emerald-300'}`}>
                    {computedSchedule.label}
                  </span>
                </div>

                {computedSchedule.isPast && (
                  <p className="mt-2 rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-300">
                    Yeh time guzar chuka hai — match publish karne se pehle future time select karein.
                  </p>
                )}

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setSchedDate(todayStr)}
                    className={`min-h-[38px] rounded-lg border text-xs font-bold transition-colors ${
                      computedSchedule.targetDateStr === todayStr
                        ? 'border-[#FF6B00] bg-[#FF6B00] text-white'
                        : 'border-white/10 bg-[#191C26] text-zinc-300'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setSchedDate(tomorrowStr)}
                    className={`min-h-[38px] rounded-lg border text-xs font-bold transition-colors ${
                      computedSchedule.targetDateStr === tomorrowStr
                        ? 'border-[#FF6B00] bg-[#FF6B00] text-white'
                        : 'border-white/10 bg-[#191C26] text-zinc-300'
                    }`}
                  >
                    Tomorrow
                  </button>
                  <input
                    type="date"
                    aria-label="Match date"
                    min={todayStr}
                    value={schedDate}
                    onChange={(e) => {
                      if (e.target.value) setSchedDate(e.target.value);
                    }}
                    className="font-mono-num min-h-[38px] w-full rounded-lg border border-white/10 bg-[#191C26] px-2.5 text-xs font-bold text-white focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  <select
                    aria-label="Hour"
                    value={schedHour}
                    onChange={(e) => setSchedHour(Number(e.target.value))}
                    className="font-mono-num min-h-[40px] rounded-lg border border-white/10 bg-[#191C26] px-2 text-xs font-extrabold text-white focus:border-[#FF6B00] focus:outline-none"
                  >
                    {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')} Hr
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Minute"
                    value={schedMinute}
                    onChange={(e) => setSchedMinute(Number(e.target.value))}
                    className="font-mono-num min-h-[40px] rounded-lg border border-white/10 bg-[#191C26] px-2 text-xs font-extrabold text-white focus:border-[#FF6B00] focus:outline-none"
                  >
                    {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
                      <option key={m} value={m}>
                        {String(m).padStart(2, '0')} Min
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-2 gap-1">
                    {(['AM', 'PM'] as const).map((period) => (
                      <button
                        key={period}
                        type="button"
                        onClick={() => setSchedAmPm(period)}
                        className={`min-h-[40px] rounded-lg border text-xs font-extrabold transition-colors ${
                          schedAmPm === period
                            ? 'border-[#FF6B00] bg-[#FF6B00] text-white'
                            : 'border-white/10 bg-[#191C26] text-zinc-300'
                        }`}
                      >
                        {period}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => stepMinutes(-15)}
                    className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#191C26] text-[11px] font-bold text-zinc-200 hover:border-[#FF6B00]"
                  >
                    <Minus className="h-3 w-3" /> 15m
                  </button>
                  <button
                    type="button"
                    onClick={() => stepMinutes(-5)}
                    className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#191C26] text-[11px] font-bold text-zinc-200 hover:border-[#FF6B00]"
                  >
                    <Minus className="h-3 w-3" /> 5m
                  </button>
                  <button
                    type="button"
                    onClick={() => stepMinutes(5)}
                    className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#191C26] text-[11px] font-bold text-zinc-200 hover:border-[#FF6B00]"
                  >
                    <Plus className="h-3 w-3" /> 5m
                  </button>
                  <button
                    type="button"
                    onClick={() => stepMinutes(15)}
                    className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#191C26] text-[11px] font-bold text-zinc-200 hover:border-[#FF6B00]"
                  >
                    <Plus className="h-3 w-3" /> 15m
                  </button>
                </div>
              </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="admin-tour-entry"
                  className="block text-xs font-bold text-zinc-300"
                >
                  Entry Fee
                </label>
                <input
                  id="admin-tour-entry"
                  type="number"
                  min={0}
                  value={tEntry}
                  onChange={(e) => setTEntry(e.target.value)}
                  placeholder="100"
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-tour-prize"
                  className="block text-xs font-bold text-zinc-300"
                >
                  Prize Pool (PKR)
                </label>
                <input
                  id="admin-tour-prize"
                  type="number"
                  min={0}
                  value={tPrize}
                  onChange={(e) => setTPrize(e.target.value)}
                  placeholder="150"
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
            </div>

            {(tType === 'BR' || tType === 'BR Duo' || isGroupMatchType(tType)) && (
              <div className="space-y-3 rounded-xl border border-amber-500/30 bg-[#161822] p-3.5">
                {isGroupMatchType(tType) ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-400/35 bg-[#0F1522] px-3 py-2 text-xs">
                    <span className="font-extrabold text-sky-300">
                      12 Groups System · 1 IGL = 1 Group
                    </span>
                    <span className="font-bold text-amber-300">
                      No Per Kill · Auto-Close at 12
                    </span>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="admin-br-perkill"
                      className="block text-xs font-extrabold text-emerald-400"
                    >
                      {tType} Per Kill Reward (PKR)
                    </label>
                    <input
                      id="admin-br-perkill"
                      type="number"
                      min={0}
                      value={tPerKill}
                      onChange={(e) => setTPerKill(e.target.value)}
                      className="font-mono-num mt-1 min-h-[40px] w-full rounded-lg border border-white/10 bg-[#11131B] px-3 py-2 text-xs text-white focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="block text-xs font-extrabold text-amber-300">
                      {isGroupMatchType(tType)
                        ? 'Position Prizes (1st – 12th Groups · 0 = Hide)'
                        : 'Position Prizes (Top 1st – 20th · 0 = Hide)'}
                    </span>
                    <span className="text-[11px] font-bold text-zinc-400">
                      {topPosCount === 0
                        ? 'All 0'
                        : `Top ${isGroupMatchType(tType) ? Math.min(GROUP_MATCH_MAX_SLOTS, topPosCount) : topPosCount} Active`}
                    </span>
                  </div>

                  <div className="mt-2 grid grid-cols-5 gap-1.5">
                    {([2, 5, 10, 20, 0] as const).map((preset) => (
                      <button
                        key={`preset-${preset}`}
                        type="button"
                        onClick={() => applyTopPositionPreset(preset)}
                        className={`min-h-[34px] whitespace-nowrap rounded-lg border px-2 text-[11px] font-extrabold transition-colors ${
                          topPosCount === preset
                            ? 'border-[#FF6B00] bg-[#FF6B00] text-white'
                            : 'border-white/10 bg-[#11131B] text-zinc-300 hover:border-[#FF6B00]'
                        }`}
                      >
                        {preset === 0
                          ? 'All 0'
                          : isGroupMatchType(tType) && preset === 20
                            ? 'Top 12'
                            : `Top ${preset}`}
                      </button>
                    ))}
                  </div>

                  {topPosCount > 0 && (
                    <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {tPositions
                        .slice(
                          0,
                          isGroupMatchType(tType)
                            ? Math.min(GROUP_MATCH_MAX_SLOTS, topPosCount)
                            : topPosCount,
                        )
                        .map((val, idx) => (
                          <div key={`br-pos-input-${idx + 1}`}>
                            <label
                              htmlFor={`br-pos-${idx + 1}`}
                              className="block text-[10px] font-bold text-zinc-400"
                            >
                              #{idx + 1} Pos
                            </label>
                            <input
                              id={`br-pos-${idx + 1}`}
                              type="number"
                              min={0}
                              value={val}
                              onChange={(e) => {
                                const nextVal = e.target.value;
                                setTPositions((prev) =>
                                  prev.map((item, i) => (i === idx ? nextVal : item)),
                                );
                              }}
                              className="font-mono-num mt-0.5 min-h-[36px] w-full rounded-lg border border-white/10 bg-[#11131B] px-2 py-1 text-xs text-white focus:border-[#FF6B00] focus:outline-none"
                            />
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="admin-room-id"
                  className="block text-xs font-bold text-zinc-300"
                >
                  Room ID (Khud Dalein · Auto Nahi)
                </label>
                <input
                  id="admin-room-id"
                  type="text"
                  value={tRoomId}
                  onChange={(e) => setTRoomId(e.target.value)}
                  placeholder="Khali ya baad mein dalein"
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-room-pass"
                  className="block text-xs font-bold text-zinc-300"
                >
                  Room Pass (Khud Dalein · Auto Nahi)
                </label>
                <input
                  id="admin-room-pass"
                  type="text"
                  value={tRoomPass}
                  onChange={(e) => setTRoomPass(e.target.value)}
                  placeholder="Khali ya baad mein dalein"
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || computedSchedule.isPast}
              className="min-h-[54px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-3.5 text-base font-black uppercase tracking-wider text-white shadow-lg shadow-[#FF6B00]/30 transition-transform hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
            >
              {busy
                ? 'Publishing Match...'
                : computedSchedule.isPast
                  ? 'Sahi Future Time Select Karein'
                  : 'Create & Publish Match'}
            </button>
          </form>
      </section>
      )}

      {/* FULL-WIDTH TOURNAMENTS CONTROL */}
      {showMatchesSection && tournamentsControlSection}

      {/* Owner Financial Queues */}
      {showFinanceSection && hasFinancialQueues && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Deposit Requests (Owner Only) */}
        {showDeposits && onApproveDeposit && onRejectDeposit && (
          <section className="rounded-2xl border border-white/15 bg-[#0E1017] p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-extrabold text-white">
                Deposit Requests
              </h2>
              <span className="font-mono-num text-xs font-bold text-zinc-400">
                {deps.length} Total
              </span>
            </div>

            {deps.length === 0 ? (
              <p className="mt-3 text-xs text-zinc-400">Koi deposit request nahi.</p>
            ) : (
              <div className="mt-4 divide-y divide-white/10">
                {deps.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">
                        {d.playerName || d.num} ·{' '}
                        <span className="font-mono-num text-emerald-400">
                          {d.amount} PKR (+{d.bonus || 15})
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {d.tid ? (
                          <>
                            TID: <span className="font-mono-num">{d.tid}</span> ·{' '}
                          </>
                        ) : null}
                        File: {d.fileName}
                      </p>
                      <p className="mt-1 text-xs font-bold">
                        {d.status === 'Approved' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approved +{d.bonus || 15}
                          </span>
                        ) : d.status === 'Rejected' ? (
                          <span className="inline-flex items-center gap-1 text-red-400">
                            <XCircle className="h-3.5 w-3.5" />
                            Rejected
                          </span>
                        ) : (
                          <span className="text-amber-300">Pending Review</span>
                        )}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={d.status !== 'Pending'}
                        onClick={() => void onApproveDeposit(d.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={d.status !== 'Pending'}
                        onClick={() => void onRejectDeposit(d.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/25 disabled:opacity-40"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Withdraw Requests (Owner Only) */}
        {showWithdrawals && onApproveWithdraw && onRejectWithdraw && (
          <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-extrabold text-white">
                Withdraw Requests
              </h2>
              <span className="font-mono-num text-xs font-bold text-zinc-400">
                {wds.length} Total
              </span>
            </div>

            {wds.length === 0 ? (
              <p className="mt-3 text-xs text-zinc-400">Koi withdraw request nahi.</p>
            ) : (
              <div className="mt-4 divide-y divide-white/10">
                {wds.map((w) => (
                  <div
                    key={w.id}
                    className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">
                        {w.playerName || w.num} ·{' '}
                        <span className="font-mono-num text-amber-300">
                          Rs {w.amount} PKR
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        Account: <span className="font-mono-num">{w.targetNumber}</span> ·{' '}
                        {w.createdAt}
                      </p>
                      <p className="mt-1 text-xs font-bold">
                        {w.status === 'Approved' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approved
                          </span>
                        ) : w.status === 'Rejected' ? (
                          <span className="inline-flex items-center gap-1 text-red-400">
                            <XCircle className="h-3.5 w-3.5" />
                            Rejected (Refunded)
                          </span>
                        ) : (
                          <span className="text-amber-300">Pending Review</span>
                        )}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={w.status !== 'Pending'}
                        onClick={() => void onApproveWithdraw(w.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={w.status !== 'Pending'}
                        onClick={() => void onRejectWithdraw(w.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/25 disabled:opacity-40"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Coin Transfers (Owner Panel) */}
        {showTransfers && onProcessTransfer && (
          <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-extrabold text-white">
                Token Transfer Queue
              </h2>
              <Send className="h-5 w-5 text-[#FF7A1A]" />
            </div>

            {transfers.length === 0 ? (
              <p className="mt-3 text-xs text-zinc-400">Koi token transfer request nahi.</p>
            ) : (
              <div className="mt-4 divide-y divide-white/10">
                {transfers.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">
                        {t.fromName} → {t.to} ·{' '}
                        <span className="font-mono-num text-amber-300">
                          {t.amount} Tokens
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        Status: {t.status} · {t.createdAt}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={t.status !== 'Pending'}
                        onClick={() => void onProcessTransfer(t.id, 'Completed')}
                        className="inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Send Tokens
                      </button>
                      <button
                        type="button"
                        disabled={t.status !== 'Pending'}
                        onClick={() => void onProcessTransfer(t.id, 'Rejected')}
                        className="inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/25 disabled:opacity-40"
                      >
                        <X className="h-3.5 w-3.5" />
                        Refund
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        </div>
      )}
    </div>
  );
};

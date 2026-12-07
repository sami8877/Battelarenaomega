import React, {useMemo, useState} from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  KeyRound,
  Lock,
  Minus,
  Plus,
  Radio,
  Send,
  Trash2,
  Trophy,
  Unlock,
  X,
  XCircle,
} from 'lucide-react';
import {DEFAULT_BR_PER_KILL, DEFAULT_BR_POSITIONS} from '../data/initialData';
import type {
  CoinTransfer,
  DepositRequest,
  JoinedTournament,
  Tournament,
  TournamentStatus,
  WithdrawRequest,
} from '../types';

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
  onApproveDeposit?: (depositId: string) => Promise<void>;
  onRejectDeposit?: (depositId: string) => Promise<void>;
  onApproveWithdraw?: (withdrawId: string) => Promise<void>;
  onRejectWithdraw?: (withdrawId: string) => Promise<void>;
  onSettleJoinWin: (
    joinId: string,
    customPkr?: number,
    customTokens?: number,
  ) => Promise<void>;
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
  onAddTournament,
  onUpdateTournamentRoom,
  onSetTournamentStatus,
  onDeleteTournament,
  onApproveDeposit,
  onRejectDeposit,
  onApproveWithdraw,
  onRejectWithdraw,
  onSettleJoinWin,
  onPublishMatchResults,
  onProcessTransfer,
}) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const todayDay = now.getDate();

  const [tName, setTName] = useState('');
  const [tType, setTType] = useState<Tournament['type']>('Lone Wolf');
  const [tEntry, setTEntry] = useState('100');
  const [tPrize, setTPrize] = useState('150');

  // Smart Time Picker: Month & Year stay locked to current month/year; adjust Day + Hour + Minute + AM/PM
  const [schedDay, setSchedDay] = useState<number>(() => todayDay);
  const [schedHour, setSchedHour] = useState<number>(() => {
    const h = (now.getHours() + 1) % 12;
    return h === 0 ? 12 : h;
  });
  const [schedMinute, setSchedMinute] = useState<number>(0);
  const [schedAmPm, setSchedAmPm] = useState<'AM' | 'PM'>(() =>
    (now.getHours() + 1) % 24 >= 12 ? 'PM' : 'AM',
  );

  const [tRoomId, setTRoomId] = useState('');
  const [tRoomPass, setTRoomPass] = useState('');
  const [tPerKill, setTPerKill] = useState(String(DEFAULT_BR_PER_KILL));
  const [topPosCount, setTopPosCount] = useState<0 | 2 | 5 | 10 | 20>(10);
  const [tPositions, setTPositions] = useState<string[]>(() =>
    DEFAULT_BR_POSITIONS.map(String),
  );
  const [payoutInputs, setPayoutInputs] = useState<Record<string, string>>({});
  const [tokenInputs, setTokenInputs] = useState<Record<string, string>>({});
  const [expandedResultId, setExpandedResultId] = useState<string | null>(null);
  const [publishingResultId, setPublishingResultId] = useState<string | null>(null);
  const [roomEdits, setRoomEdits] = useState<
    Record<string, {roomId: string; roomPass: string}>
  >({});
  const [roomSavingId, setRoomSavingId] = useState<string | null>(null);
  const [statusSavingId, setStatusSavingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const computedSchedule = useMemo(() => {
    const safeDay = Math.min(Math.max(1, schedDay), daysInMonth);
    let hour24 = schedHour % 12;
    if (schedAmPm === 'PM') hour24 += 12;
    const target = new Date(currentYear, currentMonth, safeDay, hour24, schedMinute, 0, 0);
    let startAtMs = target.getTime();
    if (startAtMs < Date.now() + 60 * 1000) {
      startAtMs = Date.now() + 15 * 60 * 1000;
    }
    const minStr = String(schedMinute).padStart(2, '0');
    const dayPrefix =
      safeDay === todayDay
        ? 'Today'
        : safeDay === todayDay + 1
          ? 'Tomorrow'
          : `${safeDay} ${MONTH_NAMES[currentMonth]} ${currentYear}`;
    const label = `${dayPrefix} · ${schedHour}:${minStr} ${schedAmPm}`;
    return {label, startAtMs, safeDay};
  }, [currentMonth, currentYear, daysInMonth, schedAmPm, schedDay, schedHour, schedMinute, todayDay]);

  const stepMinutes = (delta: number) => {
    let totalMins = ((schedHour % 12) + (schedAmPm === 'PM' ? 12 : 0)) * 60 + schedMinute + delta;
    if (totalMins < 0) totalMins += 24 * 60;
    totalMins = totalMins % (24 * 60);
    const h24 = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    setSchedAmPm(h24 >= 12 ? 'PM' : 'AM');
    const h12 = h24 % 12;
    setSchedHour(h12 === 0 ? 12 : h12);
    setSchedMinute(m);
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
    if (busy) return;
    setBusy(true);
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
        positionPrizes: isBrLike
          ? tPositions.map((val, idx) => {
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

  const hasFinancialQueues = Boolean(
    (showDeposits && onApproveDeposit && onRejectDeposit) ||
      (showWithdrawals && onApproveWithdraw && onRejectWithdraw) ||
      (showTransfers && onProcessTransfer),
  );

  const tournamentsControlSection = (
    <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-white">
            Tournaments Control
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Match banne ke baad Registration Close karein, Room ID/Pass dalein, aur phir neeche Results kholein
          </p>
        </div>
        <Trophy className="h-5 w-5 text-amber-400" />
      </div>

      {tours.length === 0 ? (
        <p className="mt-3 text-xs text-zinc-400">Koi tournament maujood nahi.</p>
      ) : (
        <div className="mt-4 space-y-4">
          {tours.map((t) => {
            const status = t.status || 'open';
            const draft = roomEdits[t.id] ?? {
              roomId: t.roomId || '',
              roomPass: t.roomPass || '',
            };
            const matchJoins = joins.filter((j) => j.tourId === t.id);
            const canOpenResults = status !== 'open' || t.slotsFilled >= t.slotsTotal;
            const isExpanded = canOpenResults && expandedResultId === t.id;
            const winnersCount = matchJoins.filter(
              (j) =>
                j.settled &&
                ((j.payoutAmount ?? 0) > 0 || (j.payoutTokens ?? 0) > 0),
            ).length;

            return (
              <div
                key={t.id}
                className="rounded-xl border border-white/10 bg-[#171A24] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-extrabold text-white">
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
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {t.type} · {t.time} · Entry{' '}
                      <span className="font-mono-num">{t.entry}</span> ·{' '}
                      <span className="font-mono-num text-amber-300">Rs {t.prize}</span> ·{' '}
                      <span className="font-mono-num text-zinc-200">
                        {t.slotsFilled}/{t.slotsTotal}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onDeleteTournament(t.id)}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-xs font-bold text-red-300 hover:bg-red-500/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>

                {/* Registration Close & Go Live Controls */}
                <div className="mt-3 flex flex-wrap gap-2">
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

                {/* Post-Creation Room ID & Password Push */}
                <div className="mt-3 rounded-lg border border-white/10 bg-[#11131B] p-3">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-zinc-300">
                    <KeyRound className="h-3.5 w-3.5 text-[#FF7A1A]" />
                    Room ID &amp; Password Dalein / Update Karein
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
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

                {/* Per-Match Results Drawer (Strict: directly below Room ID & Pass, gated by Closed/Full, click to open) */}
                <div className="mt-3 rounded-lg border border-emerald-500/25 bg-[#10161B] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={!canOpenResults}
                      onClick={() => {
                        if (!canOpenResults) return;
                        setExpandedResultId((prev) => (prev === t.id ? null : t.id));
                      }}
                      className={`inline-flex min-h-[38px] flex-1 items-center justify-between gap-2 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                        canOpenResults
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                          : 'cursor-not-allowed border-white/10 bg-[#161922] text-zinc-400 opacity-75'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {canOpenResults ? (
                          <Trophy className="h-3.5 w-3.5 text-amber-300" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-zinc-400" />
                        )}
                        {canOpenResults
                          ? `Results (${matchJoins.length})`
                          : 'Results (Pehle Close Registration ya Room Full Karein)'}
                      </span>
                      {canOpenResults && (
                        <span className="font-mono-num text-[11px] text-amber-300">
                          {isExpanded
                            ? 'Hide'
                            : winnersCount > 0
                              ? `${winnersCount} Winners`
                              : 'Open Results'}
                        </span>
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold text-zinc-300">
                            Joined players ki UID + ID dekhein aur Winners ko PKR / Tokens send karein
                          </p>
                          {!isOwnerAdmin && (
                            <p className="mt-0.5 text-[11px] font-bold text-amber-300">
                              Max Limit: Rs {t.prize} · Apni khud ki ID par send allowed nahi
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={
                            matchJoins.length === 0 || publishingResultId === t.id
                          }
                          onClick={() => void handlePublishResults(t.id)}
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-[11px] font-extrabold text-amber-300 hover:bg-amber-500/25 disabled:opacity-40"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {publishingResultId === t.id
                            ? 'Publishing...'
                            : t.resultsPublished
                              ? 'Update Player Result'
                              : 'Publish Result (Baaqi 0)'}
                        </button>
                      </div>

                      {matchJoins.length === 0 ? (
                        <p className="text-xs text-zinc-400">
                          Is match mein abhi kisi player ne join nahi kiya.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {matchJoins.map((mj) => {
                            const pkrVal = payoutInputs[mj.id] ?? '0';
                            const tokVal = tokenInputs[mj.id] ?? '0';
                            const pkrNum = Math.max(
                              0,
                              Math.floor(Number(pkrVal) || 0),
                            );
                            const tokNum = Math.max(
                              0,
                              Math.floor(Number(tokVal) || 0),
                            );
                            const wonAny =
                              mj.settled &&
                              ((mj.payoutAmount ?? 0) > 0 ||
                                (mj.payoutTokens ?? 0) > 0);
                            const isSelfJoin =
                              !isOwnerAdmin &&
                              Boolean(
                                currentAdminUid && mj.playerUid === currentAdminUid,
                              );
                            return (
                              <div
                                key={mj.id}
                                className="rounded-lg border border-white/10 bg-[#161A24] p-3"
                              >
                                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                                  <div className="min-w-0">
                                    <p className="text-xs font-extrabold text-white">
                                      {mj.playerName}{' '}
                                      <span className="font-mono-num text-amber-300">
                                        · UID: {mj.playerInGameUid || 'N/A'}
                                      </span>
                                    </p>
                                    <p className="font-mono-num mt-0.5 text-[11px] text-zinc-400">
                                      ID: {mj.playerUid.slice(0, 12)}
                                      {mj.num ? ` · ${mj.num}` : ''}
                                    </p>
                                    {(mj.partnerName || mj.partnerInGameUid) && (
                                      <p className="mt-0.5 text-[11px] font-bold text-emerald-300">
                                        Saathi: {mj.partnerName || '-'} · UID:{' '}
                                        <span className="font-mono-num">
                                          {mj.partnerInGameUid || '-'}
                                        </span>
                                      </p>
                                    )}
                                  </div>

                                  {mj.settled && (
                                    <span
                                      className={`font-mono-num shrink-0 text-[11px] font-extrabold ${
                                        wonAny
                                          ? 'text-emerald-400'
                                          : 'text-zinc-400'
                                      }`}
                                    >
                                      {wonAny
                                        ? `Won Rs ${mj.payoutAmount ?? 0} · ${mj.payoutTokens ?? 0} Tokens`
                                        : 'Settled: 0 PKR / 0 Tokens'}
                                    </span>
                                  )}
                                </div>

                                {!mj.settled &&
                                  (isSelfJoin ? (
                                    <p className="mt-2 rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-bold text-red-300">
                                      Blocked: Admin apni khud ki ID par tokens/PKR send nahi kar sakta.
                                    </p>
                                  ) : (
                                    <div className="mt-2.5 flex flex-wrap items-end gap-2">
                                      <div className="w-24">
                                        <label className="block text-[10px] font-bold text-zinc-400">
                                          PKR Won
                                        </label>
                                        <input
                                          type="number"
                                          min={0}
                                          value={pkrVal}
                                          onChange={(e) =>
                                            setPayoutInputs((prev) => ({
                                              ...prev,
                                              [mj.id]: e.target.value,
                                            }))
                                          }
                                          aria-label={`PKR prize for ${mj.playerName}`}
                                          className="font-mono-num mt-0.5 min-h-[36px] w-full rounded-lg border border-white/10 bg-[#11131B] px-2 py-1 text-xs text-white focus:border-[#FF6B00] focus:outline-none"
                                        />
                                      </div>
                                      <div className="w-24">
                                        <label className="block text-[10px] font-bold text-zinc-400">
                                          Tokens Send
                                        </label>
                                        <input
                                          type="number"
                                          min={0}
                                          value={tokVal}
                                          onChange={(e) =>
                                            setTokenInputs((prev) => ({
                                              ...prev,
                                              [mj.id]: e.target.value,
                                            }))
                                          }
                                          aria-label={`Tokens for ${mj.playerName}`}
                                          className="font-mono-num mt-0.5 min-h-[36px] w-full rounded-lg border border-white/10 bg-[#11131B] px-2 py-1 text-xs text-white focus:border-[#FF6B00] focus:outline-none"
                                        />
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void onSettleJoinWin(
                                            mj.id,
                                            pkrNum,
                                            tokNum,
                                          )
                                        }
                                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-3 py-1 text-[11px] font-extrabold text-white"
                                      >
                                        <Send className="h-3 w-3" />
                                        Send Win
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void onSettleJoinWin(mj.id, 0, 0)
                                        }
                                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-[#191C26] px-2.5 py-1 text-[11px] font-bold text-zinc-300 hover:border-zinc-400"
                                      >
                                        0 (No Win)
                                      </button>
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
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Create Tournament (+ Tournaments Control when Financial Queues are shown) */}
      <div className="space-y-6 lg:col-span-5">
        <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-extrabold text-white">
              Naya Tournament Banao
            </h2>
            <Plus className="h-5 w-5 text-[#FF7A1A]" />
          </div>

          <form onSubmit={handleAddTournament} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="admin-tour-name"
                className="block text-xs font-bold text-zinc-300"
              >
                Tournament Name
              </label>
              <input
                id="admin-tour-name"
                type="text"
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="Naam - BR / LW 1v1"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3">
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
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3 py-2.5 text-sm font-bold text-white focus:border-[#FF6B00] focus:outline-none"
                >
                  {TOURNAMENT_TYPES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode === 'BR Duo' ? 'BR Duo (1 Join · Apna + Partner UID)' : mode}
                    </option>
                  ))}
                </select>
              </div>

              {/* Advanced Smart Time Picker (Month & Year Locked) */}
              <div className="rounded-xl border border-white/10 bg-[#161822] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF7A1A]">
                    <CalendarClock className="h-4 w-4" />
                    Match Time ({MONTH_NAMES[currentMonth]} {currentYear})
                  </span>
                  <span className="font-mono-num text-xs font-extrabold text-emerald-300">
                    {computedSchedule.label}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSchedDay(todayDay)}
                    className={`min-h-[38px] rounded-lg border text-xs font-bold transition-colors ${
                      computedSchedule.safeDay === todayDay
                        ? 'border-[#FF6B00] bg-[#FF6B00] text-white'
                        : 'border-white/10 bg-[#191C26] text-zinc-300'
                    }`}
                  >
                    Today ({todayDay})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSchedDay(Math.min(daysInMonth, todayDay + 1))
                    }
                    className={`min-h-[38px] rounded-lg border text-xs font-bold transition-colors ${
                      computedSchedule.safeDay === Math.min(daysInMonth, todayDay + 1) &&
                      todayDay < daysInMonth
                        ? 'border-[#FF6B00] bg-[#FF6B00] text-white'
                        : 'border-white/10 bg-[#191C26] text-zinc-300'
                    }`}
                  >
                    Tomorrow ({Math.min(daysInMonth, todayDay + 1)})
                  </button>
                  <select
                    aria-label="Day of month"
                    value={computedSchedule.safeDay}
                    onChange={(e) => setSchedDay(Number(e.target.value))}
                    className="font-mono-num min-h-[38px] rounded-lg border border-white/10 bg-[#191C26] px-2 text-xs font-bold text-white focus:border-[#FF6B00] focus:outline-none"
                  >
                    {Array.from({length: daysInMonth - todayDay + 1}, (_, i) => todayDay + i).map(
                      (dayNum) => (
                        <option key={dayNum} value={dayNum}>
                          {dayNum} {MONTH_NAMES[currentMonth]}
                        </option>
                      ),
                    )}
                  </select>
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
            </div>

            <div className="grid grid-cols-2 gap-3">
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

            {(tType === 'BR' || tType === 'BR Duo') && (
              <div className="space-y-3 rounded-xl border border-amber-500/30 bg-[#161822] p-3.5">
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

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="block text-xs font-extrabold text-amber-300">
                      Position Prizes (Top 1st – 20th · 0 = Hide)
                    </span>
                    <span className="text-[11px] font-bold text-zinc-400">
                      {topPosCount === 0 ? 'All 0' : `Top ${topPosCount} Active`}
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
                        {preset === 0 ? 'All 0' : `Top ${preset}`}
                      </button>
                    ))}
                  </div>

                  {topPosCount > 0 && (
                    <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {tPositions.slice(0, topPosCount).map((val, idx) => (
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
              disabled={busy}
              className="min-h-[44px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-60"
            >
              {busy ? 'Publishing...' : 'Tournament Banao'}
            </button>
          </form>
        </section>

        {hasFinancialQueues && tournamentsControlSection}
      </div>

      {/* Right Column: Deposits/Withdrawals/Transfers (Owner) OR Tournaments Control (Second Admin) */}
      <div className="space-y-6 lg:col-span-7">
        {!hasFinancialQueues && tournamentsControlSection}
        {/* Deposit Requests (Owner Only) */}
        {showDeposits && onApproveDeposit && onRejectDeposit && (
          <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6">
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
    </div>
  );
};

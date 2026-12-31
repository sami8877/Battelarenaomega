import React, {useState} from 'react';
import {
  CheckCircle2,
  KeyRound,
  Plus,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import {getGroupLabel, SCRIM_MAX_GROUPS} from '../data/initialData';
import type {Scrim, ScrimGroupSlot, ScrimJoin, ScrimResultEntry, ScrimStatus} from '../types';
import {ScrimGroupsBoard} from './ScrimGroupsBoard';

interface ScrimAdminManagerProps {
  scrims: Scrim[];
  joins: ScrimJoin[];
  isOwner?: boolean;
  onCreateScrim: (params: {
    name: string;
    time: string;
    platform: string;
    entry?: number;
    prize?: number;
    roomId?: string;
    roomPass?: string;
  }) => Promise<boolean>;
  onSeedStarter?: () => Promise<void>;
  onUpdateRoom: (scrimId: string, roomId: string, roomPass: string) => Promise<boolean>;
  onSetStatus: (scrimId: string, status: ScrimStatus) => Promise<boolean>;
  onDeleteScrim: (scrimId: string) => Promise<boolean>;
  onRemoveSlot: (scrimId: string, slot: ScrimGroupSlot) => Promise<boolean>;
  onPublishResults: (scrimId: string, results: ScrimResultEntry[]) => Promise<boolean>;
  onCopy: (value: string, label: string) => Promise<void> | void;
}

export const ScrimAdminManager: React.FC<ScrimAdminManagerProps> = ({
  scrims,
  joins,
  isOwner = false,
  onCreateScrim,
  onSeedStarter,
  onUpdateRoom,
  onSetStatus,
  onDeleteScrim,
  onRemoveSlot,
  onPublishResults,
  onCopy,
}) => {
  const [name, setName] = useState('');
  const [time, setTime] = useState('Today, 9:00 PM');
  const [platform, setPlatform] = useState('Bermuda · Mobile');
  const [entry, setEntry] = useState('0');
  const [prize, setPrize] = useState('0');
  const [roomId, setRoomId] = useState('');
  const [roomPass, setRoomPass] = useState('');
  const [creating, setCreating] = useState(false);

  const [expandedTab, setExpandedTab] = useState<Record<string, 'groups' | 'room' | 'results' | null>>({});
  const [roomDrafts, setRoomDrafts] = useState<Record<string, {id: string; pass: string}>>({});
  const [resultDrafts, setResultDrafts] = useState<Record<string, Record<string, {rank: string; kills: string}>>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const ok = await onCreateScrim({
        name,
        time,
        platform,
        entry: Number(entry) || 0,
        prize: Number(prize) || 0,
        roomId,
        roomPass,
      });
      if (ok) {
        setName('');
        setRoomId('');
        setRoomPass('');
      }
    } finally {
      setCreating(false);
    }
  };

  const toggleTab = (scrim: Scrim, tab: 'groups' | 'room' | 'results') => {
    setExpandedTab((prev) => ({
      ...prev,
      [scrim.id]: prev[scrim.id] === tab ? null : tab,
    }));
    if (tab === 'room' && !roomDrafts[scrim.id]) {
      setRoomDrafts((prev) => ({
        ...prev,
        [scrim.id]: {id: scrim.roomId, pass: scrim.roomPass},
      }));
    }
    if (tab === 'results' && !resultDrafts[scrim.id]) {
      const scrimJoins = joins.filter((j) => j.tourId === scrim.id);
      const map: Record<string, {rank: string; kills: string}> = {};
      scrimJoins.forEach((j, idx) => {
        const existing = scrim.results.find((r) => r.joinId === j.id);
        map[j.id] = {
          rank: String(existing?.rank ?? j.groupNumber ?? idx + 1),
          kills: existing?.kills !== undefined ? String(existing.kills) : '',
        };
      });
      setResultDrafts((prev) => ({...prev, [scrim.id]: map}));
    }
  };

  const handleSaveResults = async (scrim: Scrim) => {
    const scrimJoins = joins.filter((j) => j.tourId === scrim.id);
    const draft = resultDrafts[scrim.id] || {};
    const built: ScrimResultEntry[] = scrimJoins
      .map((j, idx) => {
        const row = draft[j.id] || {rank: String(idx + 1), kills: ''};
        const rankNum = Math.max(1, Math.min(SCRIM_MAX_GROUPS, Math.floor(Number(row.rank) || idx + 1)));
        const killsVal = row.kills.trim() === '' ? 0 : Math.max(0, Math.floor(Number(row.kills) || 0));
        return {
          joinId: j.id,
          groupNumber: j.groupNumber || undefined,
          rank: rankNum,
          teamName: j.teamName,
          playerName: j.playerName,
          playerInGameUid: j.playerInGameUid || '',
          kills: killsVal,
          pkrWon: 0,
          tokensSent: 0,
          won: rankNum === 1,
        };
      })
      .sort((a, b) => a.rank - b.rank);
    await onPublishResults(scrim.id, built);
  };

  return (
    <div className="space-y-6">
      {/* Create New Daily Scrim Form */}
      <section className="rounded-2xl border border-white/10 bg-[#11131A] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-2xl font-black text-white">
              Create Daily Scrim (12 Groups)
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Har scrim mein automatically 1st se 12th Group tak slots bante hain aur 12/12 par auto-close hota hai.
            </p>
          </div>
          {isOwner && onSeedStarter && scrims.length === 0 && (
            <button
              type="button"
              onClick={() => void onSeedStarter()}
              className="min-h-[40px] whitespace-nowrap rounded-xl border border-amber-400/45 bg-amber-500/15 px-4 py-2 text-xs font-extrabold text-amber-300 hover:bg-amber-500/25"
            >
              Add 2 Sample Scrims
            </button>
          )}
        </div>

        <form onSubmit={(e) => void handleCreate(e)} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-zinc-300">Scrim Title</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Night Scrim Lobby #1"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300">Time / Date</label>
              <input
                type="text"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                placeholder="Today, 9:00 PM"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300">Map / Mode Note</label>
              <input
                type="text"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                placeholder="Bermuda · Mobile"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300">Room ID (Optional)</label>
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="Baad mein bhi add kar sakte hain"
                className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300">Room Password (Optional)</label>
              <input
                type="text"
                value={roomPass}
                onChange={(e) => setRoomPass(e.target.value)}
                placeholder="Baad mein bhi add kar sakte hain"
                className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-zinc-300">Entry (0 = Free)</label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={entry}
                  onChange={(e) => setEntry(e.target.value)}
                  className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3 py-2 text-base font-semibold text-white focus:border-[#FF6B00] focus:outline-none sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-300">Prize (Rs)</label>
                <input
                  type="number"
                  min={0}
                  max={isOwner ? 1000000 : 10000}
                  value={prize}
                  onChange={(e) => setPrize(e.target.value)}
                  className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3 py-2 text-base font-semibold text-white focus:border-[#FF6B00] focus:outline-none sm:text-sm"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-2.5 text-sm font-extrabold text-white hover:brightness-110 disabled:opacity-60 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            {creating ? 'Creating...' : 'Create Daily Scrim (12 Groups)'}
          </button>
        </form>
      </section>

      {/* Active Scrims Management */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-black text-white">
            Manage Daily Scrims ({scrims.length})
          </h2>
        </div>

        {scrims.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#11131A] p-8 text-center text-sm text-zinc-400">
            Abhi koi Daily Scrim nahi bana hai. Upar form se pehla scrim banayein.
          </div>
        ) : (
          scrims.map((scrim) => {
            const tab = expandedTab[scrim.id] ?? null;
            const roomDraft = roomDrafts[scrim.id] || {id: scrim.roomId, pass: scrim.roomPass};
            const scrimJoins = joins
              .filter((j) => j.tourId === scrim.id)
              .sort((a, b) => (a.groupNumber || 99) - (b.groupNumber || 99));

            return (
              <article
                key={scrim.id}
                className="rounded-2xl border border-white/10 bg-[#11131A] p-5"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span
                        className={
                          scrim.status === 'live'
                            ? 'text-emerald-400'
                            : scrim.status === 'closed'
                              ? 'text-red-400'
                              : scrim.status === 'ended'
                                ? 'text-zinc-400'
                                : 'text-amber-300'
                        }
                      >
                        {scrim.status.toUpperCase()}
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">
                        ·
                      </span>
                      <span className="font-mono-num text-white">
                        {scrim.slotsFilled}/{SCRIM_MAX_GROUPS} Groups
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">
                        ·
                      </span>
                      <span className="text-zinc-300">{scrim.time}</span>
                      {scrim.roomId && (
                        <>
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                          <span className="font-mono-num text-emerald-400">
                            Room: {scrim.roomId}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display mt-1 text-2xl font-black text-white">
                      {scrim.name}
                    </h3>
                  </div>

                  {/* Quick Status Selector & Delete */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={scrim.status}
                      aria-label="Scrim status"
                      onChange={(e) => void onSetStatus(scrim.id, e.target.value as ScrimStatus)}
                      className="min-h-[40px] rounded-xl border border-white/15 bg-[#0D0F16] px-3 py-2 text-xs font-bold text-white focus:border-[#FF6B00] focus:outline-none"
                    >
                      <option value="open">Open</option>
                      <option value="live">Live</option>
                      <option value="closed">Closed</option>
                      <option value="ended">Ended</option>
                    </select>

                    <button
                      type="button"
                      disabled={deletingId === scrim.id}
                      onClick={async () => {
                        setDeletingId(scrim.id);
                        try {
                          await onDeleteScrim(scrim.id);
                        } finally {
                          setDeletingId(null);
                        }
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-xs font-extrabold text-red-400 hover:bg-red-500/20 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deletingId === scrim.id ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>

                {/* Action Tabs */}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3.5">
                  <button
                    type="button"
                    onClick={() => toggleTab(scrim, 'groups')}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-extrabold ${
                      tab === 'groups'
                        ? 'border-[#FF6B00] bg-[#FF6B00]/20 text-white'
                        : 'border-white/10 bg-[#171A24] text-zinc-200 hover:border-white/25'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    12 Groups ({scrim.slotsFilled}/12)
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleTab(scrim, 'room')}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-extrabold ${
                      tab === 'room'
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/10 bg-[#171A24] text-zinc-200 hover:border-white/25'
                    }`}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Room ID &amp; Pass
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleTab(scrim, 'results')}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-extrabold ${
                      tab === 'results'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-[#171A24] text-zinc-200 hover:border-white/25'
                    }`}
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    Results {scrim.resultsPublished ? '(Live)' : ''}
                  </button>
                </div>

                {/* Tab Content */}
                {tab === 'groups' && (
                  <div className="mt-4 border-t border-white/10 pt-4">
                    <ScrimGroupsBoard
                      scrimId={scrim.id}
                      scrimTitle={scrim.name}
                      scrimTime={scrim.time}
                      isAdmin
                      onRemoveSlot={(slot) => onRemoveSlot(scrim.id, slot)}
                      onCopy={onCopy}
                    />
                  </div>
                )}

                {tab === 'room' && (
                  <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-500/30 bg-[#101815] p-4 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <label className="block text-xs font-bold text-zinc-300">Room ID</label>
                      <input
                        type="text"
                        value={roomDraft.id}
                        onChange={(e) =>
                          setRoomDrafts((prev) => ({
                            ...prev,
                            [scrim.id]: {...roomDraft, id: e.target.value},
                          }))
                        }
                        placeholder="e.g. 88441122"
                        className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white focus:border-emerald-400 focus:outline-none sm:text-sm"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="block text-xs font-bold text-zinc-300">Password</label>
                      <input
                        type="text"
                        value={roomDraft.pass}
                        onChange={(e) =>
                          setRoomDrafts((prev) => ({
                            ...prev,
                            [scrim.id]: {...roomDraft, pass: e.target.value},
                          }))
                        }
                        placeholder="e.g. ZS12"
                        className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white focus:border-emerald-400 focus:outline-none sm:text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void onUpdateRoom(scrim.id, roomDraft.id, roomDraft.pass)}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-5 py-2 text-xs font-extrabold text-[#041812] hover:bg-emerald-400"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Save &amp; Push Live
                    </button>
                  </div>
                )}

                {tab === 'results' && (
                  <div className="mt-4 space-y-3 rounded-xl border border-amber-400/30 bg-[#17140E] p-4">
                    <p className="text-xs font-bold text-amber-300">
                      Position (1st–12th) aur optional Kills darj karke Results publish karein:
                    </p>
                    {scrimJoins.length === 0 ? (
                      <p className="text-xs text-zinc-400">
                        Abhi is scrim mein kisi team ne group book nahi kiya.
                      </p>
                    ) : (
                      <>
                        <div className="space-y-2">
                          {scrimJoins.map((j, idx) => {
                            const draft = resultDrafts[scrim.id]?.[j.id] || {
                              rank: String(j.groupNumber || idx + 1),
                              kills: '',
                            };
                            return (
                              <div
                                key={j.id}
                                className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#0F1117] p-3 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-bold text-white">
                                    {j.groupNumber ? `${getGroupLabel(j.groupNumber)} · ` : ''}
                                    {j.teamName}
                                  </p>
                                  <p className="truncate text-xs text-zinc-400">
                                    IGL: {j.playerName}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <label className="flex items-center gap-1.5 text-xs text-zinc-300">
                                    Pos
                                    <input
                                      type="number"
                                      min={1}
                                      max={SCRIM_MAX_GROUPS}
                                      value={draft.rank}
                                      onChange={(e) =>
                                        setResultDrafts((prev) => ({
                                          ...prev,
                                          [scrim.id]: {
                                            ...(prev[scrim.id] || {}),
                                            [j.id]: {...draft, rank: e.target.value},
                                          },
                                        }))
                                      }
                                      className="font-mono-num min-h-[38px] w-16 rounded-lg border border-white/15 bg-[#171A24] px-2 text-center text-base font-bold text-white sm:text-xs"
                                    />
                                  </label>
                                  <label className="flex items-center gap-1.5 text-xs text-zinc-300">
                                    Kills
                                    <input
                                      type="number"
                                      min={0}
                                      max={99}
                                      value={draft.kills}
                                      placeholder="0"
                                      onChange={(e) =>
                                        setResultDrafts((prev) => ({
                                          ...prev,
                                          [scrim.id]: {
                                            ...(prev[scrim.id] || {}),
                                            [j.id]: {...draft, kills: e.target.value},
                                          },
                                        }))
                                      }
                                      className="font-mono-num min-h-[38px] w-16 rounded-lg border border-white/15 bg-[#171A24] px-2 text-center text-base font-bold text-emerald-400 sm:text-xs"
                                    />
                                  </label>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleSaveResults(scrim)}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2 text-xs font-extrabold text-[#1A1205] hover:bg-amber-300 sm:w-auto"
                        >
                          <Trophy className="h-4 w-4" />
                          Publish Results
                        </button>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
};

import React, {useEffect, useState} from 'react';
import {collection, limit, onSnapshot, query} from 'firebase/firestore';
import {Shield, Users} from 'lucide-react';
import {db} from '../firebase';
import {GROUP_MATCH_MAX_SLOTS} from '../data/initialData';
import type {TournamentParticipant} from '../types';

interface MatchParticipantsListProps {
  tourId: string;
  currentUserUid?: string;
  showUid?: boolean;
  isGroupMatch?: boolean;
}

export const MatchParticipantsList: React.FC<MatchParticipantsListProps> = ({
  tourId,
  currentUserUid,
  showUid = false,
  isGroupMatch = false,
}) => {
  const [participants, setParticipants] = useState<TournamentParticipant[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    setLoading(true);
    setLoadError(false);
    const q = query(
      collection(db, 'tournaments', tourId, 'participants'),
      limit(100),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const rows: TournamentParticipant[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const rawTs = d.createdAt;
          const createdAt =
            rawTs && typeof (rawTs as {toMillis?: () => number}).toMillis === 'function'
              ? String((rawTs as {toMillis: () => number}).toMillis())
              : '';
          return {
            teamKey: String(d.teamKey || docSnap.id),
            tourId: String(d.tourId || tourId),
            playerUid: String(d.playerUid || ''),
            ign: String(d.ign || 'Player'),
            teamName: String(d.teamName || 'Team'),
            groupNumber:
              typeof d.groupNumber === 'number' && Number.isFinite(d.groupNumber) && d.groupNumber >= 1
                ? Math.floor(d.groupNumber)
                : undefined,
            playerInGameUid: d.playerInGameUid ? String(d.playerInGameUid) : undefined,
            partnerName: d.partnerName ? String(d.partnerName) : undefined,
            createdAt,
          };
        });
        rows.sort((a, b) => {
          if (isGroupMatch) {
            const ga = a.groupNumber ?? 99;
            const gb = b.groupNumber ?? 99;
            if (ga !== gb) return ga - gb;
          }
          return Number(a.createdAt || 0) - Number(b.createdAt || 0);
        });
        setParticipants(rows);
        setLoading(false);
      },
      () => {
        setLoadError(true);
        setLoading(false);
      },
    );
    return unsubscribe;
  }, [isGroupMatch, tourId]);

  if (loading) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#0F1219] p-3 text-center text-xs font-bold text-zinc-400">
        {isGroupMatch ? 'Loading 12 groups...' : 'Loading teams for this match...'}
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-center text-xs font-bold text-red-300">
        Teams list abhi load nahi ho saki. Dobara try karein.
      </div>
    );
  }

  if (isGroupMatch) {
    const groupMap = new Map<number, TournamentParticipant>();
    const unassigned: TournamentParticipant[] = [];
    participants.forEach((p) => {
      if (p.groupNumber && p.groupNumber >= 1 && p.groupNumber <= GROUP_MATCH_MAX_SLOTS && !groupMap.has(p.groupNumber)) {
        groupMap.set(p.groupNumber, p);
      } else {
        unassigned.push(p);
      }
    });
    // Backfill any legacy participants lacking groupNumber into open group numbers for display
    let nextFree = 1;
    unassigned.forEach((p) => {
      while (nextFree <= GROUP_MATCH_MAX_SLOTS && groupMap.has(nextFree)) {
        nextFree += 1;
      }
      if (nextFree <= GROUP_MATCH_MAX_SLOTS) {
        groupMap.set(nextFree, p);
      }
    });
    const filledCount = Math.min(GROUP_MATCH_MAX_SLOTS, groupMap.size);
    const isAllFull = filledCount >= GROUP_MATCH_MAX_SLOTS;

    return (
      <div className="space-y-2.5 overflow-hidden rounded-xl border border-sky-400/35 bg-[#0E121B] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-sky-300">
            <Users className="h-3.5 w-3.5 shrink-0" />
            12 Groups ({filledCount}/{GROUP_MATCH_MAX_SLOTS})
          </p>
          <span
            className={`text-[10px] font-extrabold ${
              isAllFull ? 'text-red-400' : 'text-emerald-400'
            }`}
          >
            {isAllFull ? 'Full · Closed' : '1 IGL = 1 Group'}
          </span>
        </div>

        <div className="grid max-h-72 grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
          {Array.from({length: GROUP_MATCH_MAX_SLOTS}, (_, i) => i + 1).map((groupNum) => {
            const p = groupMap.get(groupNum);
            const isMe = Boolean(p && currentUserUid && p.playerUid === currentUserUid);
            return (
              <div
                key={`group-slot-${groupNum}`}
                className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 ${
                  !p
                    ? 'border-dashed border-white/10 bg-[#11141D]'
                    : isMe
                      ? 'border-emerald-400/60 bg-[#11201B]'
                      : 'border-sky-500/30 bg-[#151924]'
                }`}
              >
                <span
                  className={`font-mono-num flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-[10px] font-black ${
                    p
                      ? 'bg-[#FF6B00]/20 text-amber-300'
                      : 'bg-white/5 text-zinc-500'
                  }`}
                >
                  G{groupNum}
                </span>
                {p ? (
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-xs font-black text-white">
                      <Shield className="h-3 w-3 shrink-0 text-sky-400" />
                      <span className="truncate">{p.teamName}</span>
                      {isMe && (
                        <span className="shrink-0 text-[10px] font-extrabold text-emerald-400">
                          (You)
                        </span>
                      )}
                    </p>
                    <p className="truncate text-[11px] font-semibold text-zinc-300">
                      IGL: <span className="font-bold text-amber-200">{p.ign}</span>
                      {showUid && p.playerInGameUid ? (
                        <span className="font-mono-num text-zinc-400">
                          {' '}
                          · UID {p.playerInGameUid}
                        </span>
                      ) : null}
                    </p>
                  </div>
                ) : (
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-zinc-500">Group {groupNum}</p>
                    <p className="text-[10px] font-semibold text-emerald-400/75">Open Slot</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (participants.length === 0) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#0F1219] p-3.5 text-center">
        <p className="text-xs font-extrabold text-zinc-200">
          Abhi is match mein koi team nahi aayi
        </p>
        <p className="mt-0.5 text-[11px] font-semibold text-zinc-400">
          Pehle participate karke apna IGN aur Team Name register karein!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2 overflow-hidden rounded-xl border border-sky-400/35 bg-[#0E121B] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-sky-300">
          <Users className="h-3.5 w-3.5 shrink-0" />
          Joined Teams ({participants.length})
        </p>
        <span className="text-[10px] font-bold text-zinc-400">
          1 Team Name = 1 Entry
        </span>
      </div>

      <div className="grid max-h-60 grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
        {participants.map((p, idx) => {
          const isMe = Boolean(currentUserUid && p.playerUid === currentUserUid);
          return (
            <div
              key={p.teamKey}
              className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 ${
                isMe
                  ? 'border-emerald-400/50 bg-[#11201B]'
                  : 'border-white/10 bg-[#151924]'
              }`}
            >
              <span className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/10 text-[10px] font-black text-amber-300">
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 truncate text-xs font-black text-white">
                  <Shield className="h-3 w-3 shrink-0 text-sky-400" />
                  <span className="truncate">{p.teamName}</span>
                  {isMe && (
                    <span className="shrink-0 text-[10px] font-extrabold text-emerald-400">
                      (You)
                    </span>
                  )}
                </p>
                <p className="truncate text-[11px] font-semibold text-zinc-300">
                  IGN: <span className="font-bold text-amber-200">{p.ign}</span>
                  {showUid && p.playerInGameUid ? (
                    <span className="font-mono-num text-zinc-400">
                      {' '}
                      · UID {p.playerInGameUid}
                    </span>
                  ) : null}
                  {p.partnerName ? (
                    <span className="text-emerald-300"> · + {p.partnerName}</span>
                  ) : null}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

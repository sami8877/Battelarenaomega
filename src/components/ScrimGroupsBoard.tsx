import React, {useEffect, useMemo, useState} from 'react';
import {CheckCircle2, Copy, Trash2, Users} from 'lucide-react';
import {collection, limit, onSnapshot, query} from 'firebase/firestore';
import {getGroupLabel, SCRIM_MAX_GROUPS} from '../data/initialData';
import {db} from '../firebase';
import type {ScrimGroupSlot} from '../types';

interface ScrimGroupsBoardProps {
  scrimId: string;
  scrimTitle: string;
  scrimTime: string;
  currentUserUid?: string;
  selectedGroup?: number | null;
  canSelectOpen?: boolean;
  isAdmin?: boolean;
  onSelectOpenGroup?: (groupNumber: number) => void;
  onRemoveSlot?: (slot: ScrimGroupSlot) => Promise<boolean>;
  onCopy?: (value: string, label: string) => Promise<void> | void;
  onSlotsUpdate?: (slots: ScrimGroupSlot[]) => void;
}

export const ScrimGroupsBoard: React.FC<ScrimGroupsBoardProps> = ({
  scrimId,
  scrimTitle,
  scrimTime,
  currentUserUid,
  selectedGroup,
  canSelectOpen = false,
  isAdmin = false,
  onSelectOpenGroup,
  onRemoveSlot,
  onCopy,
  onSlotsUpdate,
}) => {
  const [slots, setSlots] = useState<ScrimGroupSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingGroup, setRemovingGroup] = useState<number | null>(null);

  useEffect(() => {
    setLoading(true);
    const q = query(
      collection(db, 'tournaments', scrimId, 'groups'),
      limit(SCRIM_MAX_GROUPS + 8),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: ScrimGroupSlot[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const g = Number(d.groupNumber ?? 0);
            if (!Number.isInteger(g) || g < 1 || g > SCRIM_MAX_GROUPS) return null;
            return {
              groupNumber: g,
              tourId: String(d.tourId || scrimId),
              playerUid: String(d.playerUid || ''),
              teamKey: String(d.teamKey || ''),
              teamName: String(d.teamName || 'Team'),
              ign: String(d.ign || 'IGL'),
            };
          })
          .filter((item): item is ScrimGroupSlot => item !== null)
          .sort((a, b) => a.groupNumber - b.groupNumber);
        setSlots(list);
        setLoading(false);
        onSlotsUpdate?.(list);
      },
      (err) => {
        console.warn('Group board listener warning:', err);
        setLoading(false);
      },
    );
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrimId]);

  const slotByNumber = useMemo(() => {
    const map = new Map<number, ScrimGroupSlot>();
    slots.forEach((s) => map.set(s.groupNumber, s));
    return map;
  }, [slots]);

  const handleCopyList = () => {
    const lines = [
      `${scrimTitle}`,
      `Time: ${scrimTime}`,
      `Slots: ${slots.length}/${SCRIM_MAX_GROUPS} Groups`,
      '',
    ];
    for (let i = 1; i <= SCRIM_MAX_GROUPS; i += 1) {
      const slot = slotByNumber.get(i);
      lines.push(
        `${getGroupLabel(i)}: ${slot ? `${slot.teamName} (IGL: ${slot.ign})` : 'OPEN'}`,
      );
    }
    const text = lines.join('\n');
    void onCopy?.(text, '12-Group Slot Sheet');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-bold text-zinc-200">
          <Users className="h-4 w-4 text-[#FF8A3D]" />
          <span>12 Groups Slot Sheet</span>
          <span aria-hidden="true" className="text-zinc-600">
            ·
          </span>
          <span className="font-mono-num text-emerald-400">
            {loading ? 'Loading...' : `${slots.length}/${SCRIM_MAX_GROUPS} Booked`}
          </span>
        </div>
        {onCopy && (
          <button
            type="button"
            onClick={handleCopyList}
            className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-[#171A24] px-3 py-1.5 text-[11px] font-bold text-zinc-200 transition-colors hover:border-[#FF6B00]/60 hover:text-white"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Slot List
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({length: SCRIM_MAX_GROUPS}, (_, idx) => idx + 1).map((groupNum) => {
          const booked = slotByNumber.get(groupNum);
          const isMine = Boolean(booked && currentUserUid && booked.playerUid === currentUserUid);
          const isSelected = Boolean(!booked && selectedGroup === groupNum);
          const label = getGroupLabel(groupNum);

          if (booked) {
            return (
              <div
                key={`slot-${scrimId}-${groupNum}`}
                className={`flex min-h-[58px] items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                  isMine
                    ? 'border-emerald-400/55 bg-emerald-500/10'
                    : 'border-white/10 bg-[#161923]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                    <span className="font-mono-num text-[#FF8A3D]">{label}</span>
                    {isMine && (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        You
                      </span>
                    )}
                  </div>
                  <p className="truncate text-sm font-bold text-white">{booked.teamName}</p>
                  <p className="truncate text-[11px] font-medium text-zinc-400">
                    IGL: {booked.ign}
                  </p>
                </div>

                {isAdmin && onRemoveSlot && (
                  <button
                    type="button"
                    disabled={removingGroup === groupNum}
                    onClick={async () => {
                      setRemovingGroup(groupNum);
                      try {
                        await onRemoveSlot(booked);
                      } finally {
                        setRemovingGroup(null);
                      }
                    }}
                    aria-label={`Remove ${label}`}
                    className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 transition-colors hover:bg-red-500/20 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          }

          return (
            <button
              key={`slot-${scrimId}-${groupNum}`}
              type="button"
              disabled={!canSelectOpen}
              onClick={() => onSelectOpenGroup?.(groupNum)}
              className={`flex min-h-[58px] w-full flex-col items-start justify-center rounded-xl border px-3 py-2.5 text-left transition-colors ${
                isSelected
                  ? 'border-[#FF6B00] bg-[#FF6B00]/20 text-white'
                  : canSelectOpen
                    ? 'border-white/10 bg-[#0E1017] text-zinc-200 hover:border-emerald-400/60 hover:bg-[#121918]'
                    : 'cursor-default border-white/10 bg-[#0E1017] text-zinc-400'
              }`}
            >
              <span
                className={`font-mono-num text-[11px] font-extrabold ${
                  isSelected ? 'text-amber-300' : 'text-zinc-300'
                }`}
              >
                {label}
              </span>
              <span
                className={`mt-0.5 text-xs font-bold ${
                  isSelected ? 'text-white' : 'text-emerald-400'
                }`}
              >
                {isSelected ? 'Selected · Fill Form' : canSelectOpen ? 'Open · Tap to Book' : 'Open Slot'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

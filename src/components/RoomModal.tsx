import React from 'react';
import {Copy, KeyRound, X} from 'lucide-react';
import {getGroupLabel} from '../data/initialData';
import type {ScrimJoin, ScrimStatus} from '../types';

interface RoomModalProps {
  joined: ScrimJoin | null;
  roomId: string;
  roomPass: string;
  scrimStatus: ScrimStatus;
  onClose: () => void;
  onCopy: (value: string, label: string) => Promise<void> | void;
}

export const RoomModal: React.FC<RoomModalProps> = ({
  joined,
  roomId,
  roomPass,
  scrimStatus,
  onClose,
  onCopy,
}) => {
  if (!joined) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
    >
      <div className="w-full max-w-md rounded-t-3xl border border-white/15 bg-[#11131A] p-6 sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold text-emerald-400">
              {getGroupLabel(joined.groupNumber || 1)} · {scrimStatus.toUpperCase()}
            </p>
            <h2
              id="room-modal-title"
              className="font-display mt-1 text-2xl font-black text-white"
            >
              {joined.tour}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close room modal"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/10 bg-[#191C26] text-zinc-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-1.5 border-y border-white/10 py-3.5 text-xs">
          <p className="text-zinc-300">
            Team: <span className="font-bold text-white">{joined.teamName}</span>
          </p>
          <p className="text-zinc-300">
            IGL: <span className="font-bold text-white">{joined.playerName}</span>
            {joined.playerInGameUid ? (
              <span className="font-mono-num text-amber-300">
                {' '}· UID {joined.playerInGameUid}
              </span>
            ) : null}
          </p>
          <p className="text-zinc-400">Time: {joined.time}</p>
        </div>

        {roomId && roomPass ? (
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={() => void onCopy(roomId, 'Room ID')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D0F16] px-4 py-3 text-left hover:border-[#FF6B00]"
            >
              <div>
                <span className="block text-[11px] font-bold text-zinc-400">Room ID</span>
                <span className="font-mono-num text-lg font-black text-white">{roomId}</span>
              </div>
              <Copy className="h-4 w-4 text-[#FF8A3D]" />
            </button>
            <button
              type="button"
              onClick={() => void onCopy(roomPass, 'Room Password')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D0F16] px-4 py-3 text-left hover:border-[#FF6B00]"
            >
              <div>
                <span className="block text-[11px] font-bold text-zinc-400">Room Password</span>
                <span className="font-mono-num text-lg font-black text-amber-300">
                  {roomPass}
                </span>
              </div>
              <Copy className="h-4 w-4 text-amber-300" />
            </button>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-amber-400/35 bg-[#19150B] p-4 text-center">
            <KeyRound className="mx-auto h-6 w-6 text-amber-300" />
            <p className="mt-2 text-sm font-bold text-white">Room Abhi Upload Nahi Hua</p>
            <p className="mt-1 text-xs text-zinc-300">
              Admin jaise hi Room ID aur Password dalega, yahan live show ho jayega.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 min-h-[46px] w-full rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-sm font-extrabold text-white"
        >
          Done
        </button>
      </div>
    </div>
  );
};

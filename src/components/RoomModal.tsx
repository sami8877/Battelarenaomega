import React from 'react';
import {Copy, Radio, Users, X} from 'lucide-react';
import type {JoinedTournament, TournamentStatus} from '../types';

interface RoomModalProps {
  joined: JoinedTournament | null;
  tourStatus?: TournamentStatus;
  onClose: () => void;
  onCopy: (value: string, label: string) => void;
}

export const RoomModal: React.FC<RoomModalProps> = ({
  joined,
  tourStatus = 'open',
  onClose,
  onCopy,
}) => {
  if (!joined) return null;
  const hasCredentials = Boolean(joined.roomId?.trim() && joined.roomPass?.trim());

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
    >
      <div className="w-full max-w-md rounded-t-3xl border border-white/15 bg-[#12151E] p-6 shadow-2xl sm:rounded-2xl">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold text-emerald-400">
              Slot Confirmed · {joined.type}
            </p>
            <h3
              id="room-modal-title"
              className="font-display mt-1 text-2xl font-bold text-white"
            >
              {joined.tour}
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              {joined.time} · Prize Rs {joined.prize} PKR
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close room details"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#191C26] text-zinc-300 transition-colors hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {tourStatus === 'live' && (
          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-extrabold text-emerald-300">
            <Radio className="h-4 w-4 shrink-0" />
            <span>Match LIVE Start Ho Gaya Hai — Jaldi Room ID &amp; Password Se Enter Karein!</span>
          </div>
        )}

        {(joined.playerInGameUid || joined.partnerName || joined.groupNumber || joined.teamName) && (
          <div className="mt-4 rounded-xl border border-white/10 bg-[#161924] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 font-extrabold text-amber-300">
                <Users className="h-3.5 w-3.5" />
                Registered In-Game Details
              </p>
              {joined.groupNumber ? (
                <span className="font-mono-num rounded-md border border-[#FF6B00]/50 bg-[#FF6B00]/15 px-2 py-0.5 text-[11px] font-black text-amber-300">
                  Group {joined.groupNumber}
                </span>
              ) : null}
            </div>
            {joined.teamName ? (
              <p className="mt-1.5 font-extrabold text-sky-300">
                Team: {joined.teamName}
              </p>
            ) : null}
            <p className="mt-1 font-semibold text-white">
              {joined.groupNumber ? 'IGL' : 'Player'}: {joined.playerName}{' '}
              {joined.playerInGameUid ? (
                <span className="font-mono-num text-amber-300">
                  (UID: {joined.playerInGameUid})
                </span>
              ) : null}
            </p>
            {(joined.partnerName || joined.partnerInGameUid) && (
              <p className="mt-1 font-semibold text-emerald-300">
                Teammate (Duo): {joined.partnerName || 'Partner'}{' '}
                {joined.partnerInGameUid ? (
                  <span className="font-mono-num">
                    (UID: {joined.partnerInGameUid})
                  </span>
                ) : null}
              </p>
            )}
          </div>
        )}

        {hasCredentials ? (
          <div className="mt-4 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#191C26]">
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div>
                <span className="block text-xs text-zinc-400">Room ID</span>
                <span className="font-mono-num text-base font-bold text-white">
                  {joined.roomId}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onCopy(joined.roomId, 'Room ID')}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-[#13151D] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#FF6B00]"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div>
                <span className="block text-xs text-zinc-400">Password</span>
                <span className="font-mono-num text-base font-bold text-amber-300">
                  {joined.roomPass}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onCopy(joined.roomPass, 'Room Password')}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-[#13151D] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#FF6B00]"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-amber-500/35 bg-[#1B1710] p-4 text-center">
            <p className="text-xs font-extrabold text-amber-300">
              Room ID &amp; Password Abhi Admin Dalenge
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-300">
              Aapki seat pakki hai! Match time se pehle Admin jaise hi Room ID &amp; Password dalenge, woh seedha yahan show ho jayega.
            </p>
          </div>
        )}

        <p className="mt-4 text-xs leading-relaxed text-zinc-400">
          {joined.settled
            ? `Match settled — Rs ${joined.payoutAmount ?? joined.prize} PKR prize credited to winner’s wallet.`
            : 'Match shuru hone se 10 minute pehle Custom Room join karein. Jeetne par PKR seedha Wallet mein credit honge.'}
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-sm font-black uppercase tracking-wide text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

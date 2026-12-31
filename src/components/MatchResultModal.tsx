import React from 'react';
import {Coins, Trophy, Users, X} from 'lucide-react';
import type {Tournament} from '../types';

interface MatchResultModalProps {
  tournament: Tournament | null;
  onClose: () => void;
}

export const MatchResultModal: React.FC<MatchResultModalProps> = ({
  tournament,
  onClose,
}) => {
  if (!tournament) return null;

  const entries = tournament.results || [];
  const winners = entries.filter(
    (r) => r.won || r.pkrWon > 0 || r.tokensSent > 0,
  );
  const nonWinners = entries.filter(
    (r) => !r.won && r.pkrWon <= 0 && r.tokensSent <= 0,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-white/15 bg-[#13151D] p-6 sm:rounded-2xl">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
              Match Result · {tournament.type}
            </p>
            <h3
              id="result-modal-title"
              className="font-display mt-1 text-2xl font-extrabold text-white"
            >
              {tournament.name}
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              {tournament.time} · Prize Pool Rs {tournament.prize} PKR
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match result"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#191C26] text-zinc-300 transition-colors hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {entries.length === 0 ? (
          <div className="mt-5 rounded-xl border border-white/10 bg-[#181B25] p-5 text-center">
            <p className="text-sm font-extrabold text-white">
              Abhi Result Declare Nahi Hua
            </p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Match khatam hone ke baad Admin jaise hi winners update kareinge,
              jeetne wale players ke naam aur baaqi players ka 0 / 0 score yahan
              show ho jayega.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* Winners List */}
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                Winners ({winners.length})
              </p>
              {winners.length === 0 ? (
                <div className="mt-2 rounded-xl border border-white/10 bg-[#181B25] p-3.5 text-xs text-zinc-400">
                  Kisi player ne abhi win claim nahi ki (0 PKR / 0 Tokens).
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  {winners.map((w, idx) => {
                    const posNum = w.rank && w.rank > 0 ? w.rank : idx + 1;
                    const posLabel =
                      posNum === 1
                        ? '1st'
                        : posNum === 2
                          ? '2nd'
                          : posNum === 3
                            ? '3rd'
                            : `${posNum}th`;
                    return (
                    <div
                      key={w.joinId || `winner-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-[#101D18] p-3.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-white">
                          <span className="font-mono-num mr-1.5 text-amber-300">
                            {posLabel}
                          </span>
                          · {w.playerName}
                        </p>
                        <p className="mt-0.5 text-[11px] font-bold text-sky-300">
                          {w.groupNumber ? (
                            <span className="font-mono-num mr-1.5 text-amber-300">
                              G{w.groupNumber} ·
                            </span>
                          ) : null}
                          {w.teamName ? `Team: ${w.teamName} · ` : ''}
                          <span className="font-mono-num text-amber-300">
                            UID: {w.playerInGameUid || '-'}
                          </span>
                        </p>
                        {w.partnerName && (
                          <p className="mt-0.5 text-[11px] font-semibold text-emerald-300">
                            Saathi: {w.partnerName} (UID: {w.partnerInGameUid || '-'})
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        {w.pkrWon > 0 && (
                          <p className="font-mono-num text-sm font-extrabold text-emerald-300">
                            +Rs {w.pkrWon}
                          </p>
                        )}
                        {w.tokensSent > 0 && (
                          <p className="font-mono-num inline-flex items-center gap-1 text-xs font-extrabold text-amber-300">
                            <Coins className="h-3 w-3" />+{w.tokensSent} Tokens
                          </p>
                        )}
                      </div>
                    </div>
                  );
                  })}
                </div>
              )}
            </div>

            {/* Non-Winners List (0 / 0) */}
            {nonWinners.length > 0 && (
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                  <Users className="h-3.5 w-3.5" />
                  Other Players ({nonWinners.length})
                </p>
                <div className="mt-2 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#171A24]">
                  {nonWinners.map((p, idx) => (
                    <div
                      key={p.joinId || `other-${idx}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-zinc-200">
                          {p.groupNumber ? (
                            <span className="font-mono-num mr-1.5 text-amber-300">
                              G{p.groupNumber}
                            </span>
                          ) : null}
                          {p.playerName}
                          {p.teamName ? (
                            <span className="ml-1.5 text-[11px] font-semibold text-sky-300">
                              · {p.teamName}
                            </span>
                          ) : null}
                        </p>
                        <p className="font-mono-num text-[11px] text-zinc-500">
                          UID: {p.playerInGameUid || '-'}
                        </p>
                      </div>
                      <span className="font-mono-num shrink-0 font-bold text-zinc-400">
                        Rs 0 · 0 Tokens
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

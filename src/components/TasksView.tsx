import React, {useMemo, useRef, useState} from 'react';
import {
  Bot,
  Check,
  Copy,
  Flame,
  Gift,
  Lock,
  PlayCircle,
  Share2,
  Sparkles,
} from 'lucide-react';
import {
  DAILY_AD_LIMIT,
  DAILY_SPIN_LIMIT,
  WEEKLY_TASKS,
  WHEEL_SEGMENTS,
} from '../data/initialData';
import type {JoinedTournament, UserAccount, WheelSegment} from '../types';

interface TasksViewProps {
  user: UserAccount;
  joins: JoinedTournament[];
  onClaimAd: () => Promise<void> | void;
  onSpinResult: (segment: WheelSegment) => Promise<void> | void;
  onClaimStreak: () => Promise<boolean> | boolean;
  onClaimWeeklyTask: (taskId: string) => Promise<void> | void;
  onShareReferral: (code: string) => void;
  onOpenAiHelp: () => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x,
    start.y,
    'A',
    r,
    r,
    0,
    largeArc,
    0,
    end.x,
    end.y,
    'Z',
  ].join(' ');
}

export const TasksView: React.FC<TasksViewProps> = ({
  user,
  joins,
  onClaimAd,
  onSpinResult,
  onClaimStreak,
  onClaimWeeklyTask,
  onShareReferral,
  onOpenAiHelp,
}) => {
  const [adLoading, setAdLoading] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [lastSpinLabel, setLastSpinLabel] = useState('');
  const spinLockRef = useRef(false);

  const today = new Date().toISOString().slice(0, 10);
  const streakClaimedToday = user.lastStreakDate === today;
  const adClaimsToday = user.adClaimsDate === today ? user.adClaimsToday : 0;
  const adRemainingToday = Math.max(0, DAILY_AD_LIMIT - adClaimsToday);
  const spinsToday = user.lastSpinDate === today ? user.spinsToday : 0;
  const spinUsedToday = spinsToday >= DAILY_SPIN_LIMIT;
  const referralCode = `OMEGA${(user.num.slice(-4) || user.uid.slice(-4)).toUpperCase()}`;

  const userJoinsCount = useMemo(
    () => joins.filter((j) => j.playerUid === user.uid).length,
    [joins, user.uid],
  );

  const handleWatchAd = () => {
    if (adLoading || adRemainingToday <= 0) return;
    setAdLoading(true);
    window.setTimeout(() => {
      setAdLoading(false);
      void onClaimAd();
    }, 1200);
  };

  const handleSpin = () => {
    if (spinning || spinUsedToday || spinLockRef.current) return;
    spinLockRef.current = true;
    setSpinning(true);
    setLastSpinLabel('');

    const winnerIdx = Math.floor(Math.random() * WHEEL_SEGMENTS.length);
    const segmentAngle = 360 / WHEEL_SEGMENTS.length;
    const centerOfSlice = winnerIdx * segmentAngle + segmentAngle / 2;
    const targetMod = (360 - centerOfSlice) % 360;

    setWheelAngle((prev) => {
      const currentMod = ((prev % 360) + 360) % 360;
      const delta = (targetMod - currentMod + 360) % 360;
      return prev + 360 * 5 + delta;
    });

    window.setTimeout(() => {
      const winner = WHEEL_SEGMENTS[winnerIdx];
      setSpinning(false);
      spinLockRef.current = false;
      setLastSpinLabel(winner.label);
      void onSpinResult(winner);
    }, 3200);
  };

  const streakDays = [
    {day: 'WED', reward: '+1 Bonus', active: user.streakDays >= 1},
    {day: 'THU', reward: '+1 Bonus', active: user.streakDays >= 2},
    {day: 'FRI', reward: '+1 Bonus', active: user.streakDays >= 3},
  ];

  return (
    <div className="space-y-6">
      {/* Bonus Tokens Rule Banner */}
      <section className="rounded-2xl border border-amber-500/35 bg-[#161822] p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
              Free Tokens Kaise Milte Hain?
            </p>
            <h1 className="font-display mt-1 text-2xl font-extrabold text-white">
              Free Rewards = Bonus Tokens ({user.bonusCoins} Available)
            </h1>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-zinc-300">
              Ad (roz 5 baar), Lucky Spin (roz 1 baar), Daily Check-in aur Tasks se free Bonus Tokens milte hain. Yeh sirf Match Entry ke liye hain — withdraw nahi hote.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
            <div className="shrink-0 rounded-xl border border-white/10 bg-[#11131B] px-4 py-2.5 text-right">
              <span className="block text-[11px] font-bold text-zinc-400">
                Bonus Balance
              </span>
              <span className="font-mono-num text-xl font-extrabold text-amber-300">
                {user.bonusCoins} Bonus
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenAiHelp}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-4 py-2 text-xs font-extrabold text-white shadow-md shadow-[#FF6B00]/20"
            >
              <Bot className="h-4 w-4" />
              AI Voice Help
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Watch Ad + Daily Streak + Weekly Tasks */}
        <div className="space-y-6 lg:col-span-7">
          {/* Ad Reward (Max 5 per day) */}
          <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-extrabold text-[#FF7A1A]">
                  Daily Video Reward · {adClaimsToday}/{DAILY_AD_LIMIT} Used Today
                </p>
                <h2 className="font-display mt-1 text-2xl font-extrabold text-white">
                  Ad Dekhein Aur Bonus Hasil Karein
                </h2>
                <p className="mt-1 text-xs font-medium text-zinc-400">
                  Din mein sirf {DAILY_AD_LIMIT} baar +1 Bonus Token (+5 XP) milta hai ({adRemainingToday} baaqi aaj)
                </p>
              </div>
              <button
                type="button"
                disabled={adLoading || adRemainingToday <= 0}
                onClick={handleWatchAd}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white transition-opacity disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:bg-none disabled:text-zinc-400"
              >
                <PlayCircle className="h-4 w-4" />
                {adLoading
                  ? 'Claiming Reward...'
                  : adRemainingToday <= 0
                    ? 'Daily 5/5 Limit Complete'
                    : `Watch Ad +1 (${adRemainingToday} Left)`}
              </button>
            </div>
          </section>

          {/* Daily Streak */}
          <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold text-amber-400">Daily Check-In</p>
                <h2 className="font-display mt-1 text-2xl font-extrabold text-white">
                  Daily Streak · {user.streakDays} Din
                </h2>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                <Flame className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              {streakDays.map((item) => (
                <div
                  key={item.day}
                  className={`rounded-xl border p-3 text-center ${
                    item.active
                      ? 'border-[#FF6B00]/50 bg-[#FF6B00]/15 text-white'
                      : 'border-white/10 bg-[#191C26] text-zinc-400'
                  }`}
                >
                  <span className="block text-xs font-extrabold">{item.day}</span>
                  <span className="font-mono-num mt-1 block text-xs font-bold text-amber-300">
                    {item.reward}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={streakClaimedToday}
              onClick={onClaimStreak}
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:bg-none disabled:text-zinc-400"
            >
              {streakClaimedToday ? (
                <>
                  <Check className="h-4 w-4" />
                  Aaj Ka Streak Claimed
                </>
              ) : (
                'Aaj Ka Streak Lo (+1 Bonus)'
              )}
            </button>
          </section>

          {/* Weekly Tasks */}
          <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-white">
                  Weekly Tasks
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-zinc-400">
                  Target poora hone par hi Bonus Token reward claim hoga
                </p>
              </div>
              <span className="font-mono-num text-xs font-extrabold text-zinc-300">
                {user.claimedTasks.length}/{WEEKLY_TASKS.length} Claimed
              </span>
            </div>

            <div className="mt-4 divide-y divide-white/10">
              {WEEKLY_TASKS.map((task) => {
                const claimed = user.claimedTasks.includes(task.id);
                const effectiveJoins = Math.max(user.joinsCount, userJoinsCount);
                const progress =
                  task.type === 'joins'
                    ? Math.min(effectiveJoins, task.target)
                    : task.type === 'streak_wins'
                      ? Math.min(user.wins, task.target)
                      : task.type === 'leaderboard'
                        ? Math.min(user.wins, task.target)
                        : Math.min(user.referralsCount, task.target);
                const isCompleted = progress >= task.target;

                return (
                  <div
                    key={task.id}
                    className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-extrabold text-white">{task.title}</p>
                      <p className="mt-0.5 text-xs font-medium text-zinc-400">
                        {task.description} ·{' '}
                        <span className="font-mono-num font-bold text-amber-300">
                          +{task.xpReward} XP / +{task.coinReward} Bonus Tokens
                        </span>
                      </p>
                      <p className="font-mono-num mt-1 text-xs font-bold text-zinc-400">
                        Progress:{' '}
                        <span className={isCompleted ? 'text-emerald-400' : 'text-zinc-200'}>
                          {progress} / {task.target}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={claimed || !isCompleted}
                      onClick={() => void onClaimWeeklyTask(task.id)}
                      className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold transition-colors ${
                        claimed
                          ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                          : isCompleted
                            ? 'bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] text-white shadow-md shadow-[#FF6B00]/20'
                            : 'cursor-not-allowed border border-white/10 bg-[#191C26] text-zinc-500'
                      }`}
                    >
                      {claimed ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Claimed
                        </>
                      ) : isCompleted ? (
                        `Claim +${task.coinReward} Bonus`
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          Locked ({progress}/{task.target})
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Lucky Spin Wheel (1 Spin/Day) + Refer & Earn */}
        <div className="space-y-6 lg:col-span-5">
          {/* Lucky Spin */}
          <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6 text-center">
            <div className="flex items-center justify-between text-left">
              <div>
                <p className="text-xs font-extrabold text-[#FF7A1A]">
                  Daily Bonus Wheel · {spinUsedToday ? '0/1 Left Today' : '1/1 Ready'}
                </p>
                <h2 className="font-display mt-1 text-2xl font-extrabold text-white">
                  Lucky Spin
                </h2>
              </div>
              <Sparkles className="h-5 w-5 text-amber-400" />
            </div>

            <div className="relative mx-auto mt-6 flex h-56 w-56 items-center justify-center">
              {/* Top Pointer */}
              <div
                aria-hidden="true"
                className="absolute -top-2 left-1/2 z-20 -translate-x-1/2"
              >
                <div className="h-0 w-0 border-x-[10px] border-t-[16px] border-x-transparent border-t-amber-300" />
              </div>

              <div
                className="h-52 w-52 rounded-full border-4 border-amber-400/80 shadow-xl"
                style={{
                  transform: `rotate(${wheelAngle}deg)`,
                  transition: spinning
                    ? 'transform 3.2s cubic-bezier(0.16, 1, 0.3, 1)'
                    : 'none',
                }}
              >
                <svg viewBox="0 0 200 200" className="h-full w-full">
                  {WHEEL_SEGMENTS.map((seg, i) => {
                    const start = i * 60;
                    const end = start + 60;
                    const mid = start + 30;
                    const labelPos = polarToCartesian(100, 100, 62, mid);
                    return (
                      <g key={seg.label}>
                        <path
                          d={describeSlice(100, 100, 98, start, end)}
                          fill={seg.color}
                          stroke="#0A0B0F"
                          strokeWidth="2"
                        />
                        <text
                          x={labelPos.x}
                          y={labelPos.y}
                          fill="#FFFFFF"
                          fontSize="10"
                          fontWeight="700"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          transform={`rotate(${mid}, ${labelPos.x}, ${labelPos.y})`}
                        >
                          {seg.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <button
                type="button"
                disabled={spinning || spinUsedToday}
                onClick={handleSpin}
                className="absolute z-10 flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#0A0B0F] bg-white text-xs font-extrabold text-[#0A0B0F] shadow-lg transition-transform hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:bg-zinc-600 disabled:text-zinc-300"
              >
                {spinning ? '...' : spinUsedToday ? 'DONE' : 'SPIN'}
              </button>
            </div>

            <div className="mt-4 min-h-[24px]">
              {spinUsedToday ? (
                <p className="text-xs font-extrabold text-amber-300">
                  {lastSpinLabel
                    ? `Won Bonus: ${lastSpinLabel} · Aaj ka spin complete ho gaya (Kal dobara)`
                    : 'Aaj ka Lucky Spin use ho chuka hai · Kal dobara spin milega'}
                </p>
              ) : lastSpinLabel ? (
                <p className="text-sm font-extrabold text-amber-300">
                  Won Bonus: {lastSpinLabel}
                </p>
              ) : (
                <p className="text-xs font-medium text-zinc-400">
                  Din mein 1 baar SPIN karein aur instant Bonus Tokens jeetein
                </p>
              )}
            </div>
          </section>

          {/* Refer & Earn */}
          <section className="rounded-2xl border border-white/15 bg-[#13151D] p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold text-[#FF7A1A]">Squad Bonus</p>
                <h2 className="font-display mt-1 text-2xl font-extrabold text-white">
                  Refer Karein Aur Kamayein
                </h2>
              </div>
              <Gift className="h-5 w-5 text-[#FF7A1A]" />
            </div>

            <p className="mt-2 text-xs font-medium leading-relaxed text-zinc-400">
              Doston ko invite karein — har verified signup par 3 Bonus Tokens reward hasil karein.
            </p>

            <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-[#191C26] px-4 py-3.5">
              <div>
                <span className="block text-xs font-semibold text-zinc-400">Apka Code</span>
                <span className="font-mono-num text-xl font-extrabold tracking-widest text-amber-300">
                  {referralCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onShareReferral(referralCode)}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#13151D] px-3 py-2 text-xs font-bold text-white hover:border-[#FF6B00]"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>

            <button
              type="button"
              onClick={() => onShareReferral(referralCode)}
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white"
            >
              <Share2 className="h-4 w-4" />
              Link Share Karein
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};

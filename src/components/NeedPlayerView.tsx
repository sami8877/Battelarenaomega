import React, {useMemo, useState} from 'react';
import {
  CheckCircle2,
  Copy,
  Crosshair,
  Flame,
  MessageCircle,
  Plus,
  Radio,
  Shield,
  Target,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {PlayerRole, SquadPost, SquadPostMode, UserAccount} from '../types';

const NEED_PLAYER_BANNER = '/src/assets/images/need_player_banner_1798563670571.jpg';

const SQUAD_MODES: SquadPostMode[] = [
  'League Room',
  'Scrim',
  'BR',
  'BR Duo',
  'CS',
  'Lone Wolf',
];

interface RoleMeta {
  id: PlayerRole;
  label: string;
  urduLabel: string;
  desc: string;
  accentText: string;
  accentBorder: string;
  accentBg: string;
  iconBg: string;
  glowClass: string;
}

const ROLE_META_LIST: RoleMeta[] = [
  {
    id: 'Sniper',
    label: 'Sniper',
    urduLabel: 'سنائپر',
    desc: 'Long-range knock & high-ground pickoffs',
    accentText: 'text-amber-300',
    accentBorder: 'border-amber-400/55',
    accentBg: 'bg-[#17140E]',
    iconBg: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
    glowClass: 'arena-glow-league',
  },
  {
    id: 'Supporter',
    label: 'Supporter',
    urduLabel: 'سپورٹر',
    desc: 'Cover fire, revive control & team sustain',
    accentText: 'text-emerald-300',
    accentBorder: 'border-emerald-400/50',
    accentBg: 'bg-[#0F1715]',
    iconBg: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
    glowClass: 'arena-glow-emerald',
  },
  {
    id: 'Primary',
    label: 'Primary',
    urduLabel: 'پرائمری',
    desc: 'Entry rusher, close-range fragger & push lead',
    accentText: 'text-[#FF8A3D]',
    accentBorder: 'border-[#FF6B00]/55',
    accentBg: 'bg-[#18120F]',
    iconBg: 'border-[#FF6B00]/45 bg-[#FF6B00]/15 text-[#FF8A3D]',
    glowClass: 'arena-edge-glow',
  },
  {
    id: 'Nader',
    label: 'Nader',
    urduLabel: 'نیٹر / Grenadier',
    desc: 'Precise grenades, zone denial & flush plays',
    accentText: 'text-rose-300',
    accentBorder: 'border-rose-400/50',
    accentBg: 'bg-[#181013]',
    iconBg: 'border-rose-400/40 bg-rose-500/15 text-rose-300',
    glowClass: 'arena-glow-crimson',
  },
  {
    id: 'IGL',
    label: 'IGL',
    urduLabel: 'آئی جی ایل',
    desc: 'Rotations, zone calls & squad shot-caller',
    accentText: 'text-sky-300',
    accentBorder: 'border-sky-400/55',
    accentBg: 'bg-[#0F151E]',
    iconBg: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    glowClass: 'arena-glow-scrim',
  },
];

const ROLE_META_MAP = new Map<PlayerRole, RoleMeta>(
  ROLE_META_LIST.map((role) => [role.id, role]),
);

function getRoleIcon(role: PlayerRole) {
  switch (role) {
    case 'Sniper':
      return Crosshair;
    case 'Supporter':
      return Shield;
    case 'Primary':
      return Flame;
    case 'Nader':
      return Target;
    case 'IGL':
      return Radio;
  }
}

function buildWhatsAppHref(rawNumber: string, post: SquadPost): string | null {
  const digits = rawNumber.replace(/\D/g, '');
  if (digits.length < 10) return null;
  const intl =
    digits.startsWith('0') && digits.length === 11
      ? `92${digits.slice(1)}`
      : digits.startsWith('92')
        ? digits
        : digits;
  const text = encodeURIComponent(
    `Salam ${post.authorName}! Zero Sports par aapki ${post.role} (${post.mode}) Need Player post dekhi. Main khelne ke liye ready hoon.`,
  );
  return `https://wa.me/${intl}?text=${text}`;
}

interface NeedPlayerViewProps {
  posts: SquadPost[];
  user: UserAccount;
  isAdmin: boolean;
  onCreatePost: (params: {
    role: PlayerRole;
    mode: SquadPostMode;
    playersNeeded: number;
    inGameUid: string;
    squadName?: string;
    whatsapp?: string;
    note?: string;
  }) => Promise<boolean>;
  onToggleStatus: (postId: string, nextStatus: 'Open' | 'Filled') => Promise<boolean>;
  onDeletePost: (postId: string) => Promise<boolean>;
  onMarkInterested: (postId: string) => Promise<boolean>;
  onCopy: (value: string, label: string) => Promise<void> | void;
}

export const NeedPlayerView: React.FC<NeedPlayerViewProps> = ({
  posts,
  user,
  isAdmin,
  onCreatePost,
  onToggleStatus,
  onDeletePost,
  onMarkInterested,
  onCopy,
}) => {
  const [selectedRole, setSelectedRole] = useState<PlayerRole | 'All'>('All');
  const [showClosed, setShowClosed] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bannerError, setBannerError] = useState(false);

  const [roleInput, setRoleInput] = useState<PlayerRole>('Sniper');
  const [modeInput, setModeInput] = useState<SquadPostMode>('League Room');
  const [neededInput, setNeededInput] = useState<number>(1);
  const [uidInput, setUidInput] = useState<string>(user.inGameUid || '');
  const [squadInput, setSquadInput] = useState<string>(user.team || '');
  const [waInput, setWaInput] = useState<string>(user.num || '');
  const [noteInput, setNoteInput] = useState<string>('');

  // Dynamic role demand ranking — whichever role has the most open demand moves FIRST!
  const rankedRoles = useMemo(() => {
    const openPosts = posts.filter((p) => p.status === 'Open');
    const countMap = new Map<PlayerRole, {requests: number; seats: number}>();
    ROLE_META_LIST.forEach((r) => countMap.set(r.id, {requests: 0, seats: 0}));
    openPosts.forEach((post) => {
      const cur = countMap.get(post.role) || {requests: 0, seats: 0};
      countMap.set(post.role, {
        requests: cur.requests + 1,
        seats: cur.seats + post.playersNeeded,
      });
    });

    return [...ROLE_META_LIST]
      .map((meta) => {
        const stats = countMap.get(meta.id) || {requests: 0, seats: 0};
        return {
          ...meta,
          openRequests: stats.requests,
          openSeats: stats.seats,
        };
      })
      .sort((a, b) => {
        if (b.openSeats !== a.openSeats) return b.openSeats - a.openSeats;
        if (b.openRequests !== a.openRequests) return b.openRequests - a.openRequests;
        return 0;
      });
  }, [posts]);

  const rolePriorityMap = useMemo(() => {
    const map = new Map<PlayerRole, number>();
    rankedRoles.forEach((r, idx) => map.set(r.id, idx));
    return map;
  }, [rankedRoles]);

  const topRole = rankedRoles[0];
  const totalOpenPosts = useMemo(
    () => posts.filter((p) => p.status === 'Open').length,
    [posts],
  );
  const totalOpenSeats = useMemo(
    () =>
      posts
        .filter((p) => p.status === 'Open')
        .reduce((acc, p) => acc + p.playersNeeded, 0),
    [posts],
  );

  // Listings sorted so highest-demand roles appear FIRST, Open before Filled, then newest
  const visiblePosts = useMemo(() => {
    return posts
      .filter((post) => {
        if (!showClosed && post.status === 'Filled') return false;
        if (selectedRole !== 'All' && post.role !== selectedRole) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'Open' ? -1 : 1;
        const prioA = rolePriorityMap.get(a.role) ?? 99;
        const prioB = rolePriorityMap.get(b.role) ?? 99;
        if (prioA !== prioB) return prioA - prioB;
        return b.createdAtMs - a.createdAtMs;
      });
  }, [posts, rolePriorityMap, selectedRole, showClosed]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const ok = await onCreatePost({
        role: roleInput,
        mode: modeInput,
        playersNeeded: neededInput,
        inGameUid: uidInput,
        squadName: squadInput,
        whatsapp: waInput,
        note: noteInput,
      });
      if (ok) {
        setNoteInput('');
        setFormOpen(false);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-7 arena-enter">
      {/* Bold Hero Banner */}
      <section className="arena-edge-glow relative overflow-hidden rounded-3xl border border-white/15 bg-[#0D1017]">
        {!bannerError ? (
          <img
            src={NEED_PLAYER_BANNER}
            alt="Esports squad bootcamp"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="h-60 w-full object-cover object-center opacity-60 sm:h-64"
          />
        ) : (
          <div className="h-60 w-full bg-gradient-to-br from-[#1B130B] via-[#0D1017] to-[#0B1622] sm:h-64" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#07080C] via-[#07080C]/75 to-[#07080C]/25" />

        <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-300">
                Squad Finder · Live Role Demand
              </p>
              <h1 className="font-display mt-1 text-4xl font-black uppercase tracking-wide text-white sm:text-5xl [text-wrap:balance]">
                Need Player Hub
              </h1>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-zinc-200 sm:text-sm">
                Jis role ki sab se zyada zaroorat hogi woh khud pehle number par aa jayega — Sniper, Supporter, Primary, Nader ya IGL.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setFormOpen((prev) => !prev);
                if (!formOpen && topRole) setRoleInput(topRole.id);
              }}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-2.5 text-sm font-black uppercase tracking-wide text-white shadow-lg shadow-[#FF6B00]/30 transition-transform hover:brightness-110 active:scale-[0.98]"
            >
              {formOpen ? (
                <>
                  <X className="h-4 w-4 stroke-[2.6]" />
                  Close Form
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 stroke-[2.8]" />
                  Need Player Post
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Unboxed Live Demand Stats Strip */}
      <div className="grid grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-3.5">
        <div className="pr-3">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            #1 Top Needed
          </span>
          <span className="font-display text-2xl font-black uppercase tracking-wide text-amber-300 sm:text-3xl">
            {topRole && topRole.openSeats > 0 ? topRole.label : 'All Roles'}
          </span>
        </div>
        <div className="px-3">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Open Requests
          </span>
          <span className="font-mono-num tabular-nums text-2xl font-black text-white sm:text-3xl">
            {totalOpenPosts}
          </span>
        </div>
        <div className="pl-3">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Players Needed
          </span>
          <span className="font-mono-num tabular-nums text-2xl font-black text-emerald-400 sm:text-3xl">
            {totalOpenSeats}
          </span>
        </div>
      </div>

      {/* Create Request Form */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="arena-edge-glow space-y-4 rounded-2xl border border-[#FF6B00]/50 bg-[#101219] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-black uppercase tracking-wide text-white">
                Apne Squad Ke Liye Player Mangein
              </h2>
              <p className="text-xs font-medium text-zinc-400">
                Role chunein aur detail dalein — post foran live board par top priority ke saath lag jayegi.
              </p>
            </div>
          </div>

          {/* Role Selection Grid (ordered by live demand) */}
          <div>
            <span className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-zinc-300">
              Kis Role Ki Need Hai?
            </span>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {rankedRoles.map((r, idx) => {
                const Icon = getRoleIcon(r.id);
                const active = roleInput === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRoleInput(r.id)}
                    className={`flex min-h-[72px] flex-col items-start justify-between rounded-xl border p-3 text-left transition-all ${
                      active
                        ? 'border-[#FF6B00] bg-[#1F150E] text-white'
                        : 'border-white/10 bg-[#151822] text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <Icon className={`h-4 w-4 ${active ? 'text-[#FF8A3D]' : r.accentText}`} />
                      <span className="font-mono-num text-[10px] font-bold text-zinc-400">
                        {r.openSeats > 0 ? `#${idx + 1}` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="font-display block text-lg font-black uppercase leading-none tracking-wide">
                        {r.label}
                      </span>
                      <span className="mt-0.5 block text-[10px] font-semibold text-zinc-400">
                        {r.urduLabel}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="np-mode"
                className="block text-xs font-bold text-zinc-300"
              >
                Match Mode
              </label>
              <select
                id="np-mode"
                value={modeInput}
                onChange={(e) => setModeInput(e.target.value as SquadPostMode)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#151822] px-3 text-sm font-bold text-white focus:border-[#FF6B00] focus:outline-none"
              >
                {SQUAD_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="np-count"
                className="block text-xs font-bold text-zinc-300"
              >
                Kitne Players Chahiye?
              </label>
              <select
                id="np-count"
                value={neededInput}
                onChange={(e) => setNeededInput(Number(e.target.value))}
                className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#151822] px-3 text-sm font-bold text-white focus:border-[#FF6B00] focus:outline-none"
              >
                {[1, 2, 3, 4].map((num) => (
                  <option key={num} value={num}>
                    {num} {num === 1 ? 'Player' : 'Players'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="np-uid"
                className="block text-xs font-bold text-amber-300"
              >
                In-Game UID (Lazmi)
              </label>
              <input
                id="np-uid"
                type="text"
                required
                value={uidInput}
                onChange={(e) => setUidInput(e.target.value)}
                placeholder="e.g. 512098441"
                className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#151822] px-3.5 text-sm font-bold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="np-squad"
                className="block text-xs font-bold text-zinc-300"
              >
                Squad / Guild Name (Optional)
              </label>
              <input
                id="np-squad"
                type="text"
                value={squadInput}
                onChange={(e) => setSquadInput(e.target.value)}
                placeholder="e.g. Team Zero Sports"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#151822] px-3.5 text-sm font-bold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="np-wa"
                className="block text-xs font-bold text-zinc-300"
              >
                WhatsApp Number (Optional)
              </label>
              <input
                id="np-wa"
                type="tel"
                value={waInput}
                onChange={(e) => setWaInput(e.target.value)}
                placeholder="e.g. 03046667932"
                className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#151822] px-3.5 text-sm font-bold text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="np-note"
              className="block text-xs font-bold text-zinc-300"
            >
              Requirement Note (Optional)
            </label>
            <input
              id="np-note"
              type="text"
              maxLength={200}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="e.g. Night League Room 9 PM, mic on, good cover"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#151822] px-3.5 text-sm font-medium text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[44px] rounded-xl border border-white/15 bg-[#151822] px-5 text-xs font-bold text-zinc-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 text-xs font-black uppercase tracking-wide text-white shadow-lg shadow-[#FF6B00]/25 disabled:opacity-60"
            >
              {busy ? 'Posting...' : `Publish ${roleInput} Request`}
            </button>
          </div>
        </form>
      )}

      {/* Priority-Ranked Role Cards (#1 Most Needed ALWAYS First!) */}
      <section aria-labelledby="role-priority-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="role-priority-heading"
              className="font-display text-2xl font-black uppercase tracking-wide text-white sm:text-3xl"
            >
              Top Needed Roles (Live Priority)
            </h2>
            <p className="text-xs font-medium text-zinc-400">
              Zyada demand wala role sab se pehle show hota hai — filter karne ke liye tap karein.
            </p>
          </div>

          {selectedRole !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedRole('All')}
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[#FF6B00]/60 bg-[#151822] px-4 text-xs font-extrabold text-white hover:border-[#FF6B00]"
            >
              Show All Roles
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {rankedRoles.map((role, idx) => {
            const Icon = getRoleIcon(role.id);
            const isFirst = idx === 0 && role.openSeats > 0;
            const active = selectedRole === role.id;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() =>
                  setSelectedRole((prev) => (prev === role.id ? 'All' : role.id))
                }
                className={`arena-card flex min-h-[126px] flex-col justify-between rounded-2xl border p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] ${
                  active
                    ? `${role.glowClass} ${role.accentBorder} ${role.accentBg} ring-1 ring-white/25`
                    : isFirst
                      ? 'arena-glow-league border-amber-400/70 bg-[#17140D]'
                      : 'border-white/12 bg-[#101218] hover:border-white/30'
                }`}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${role.iconBg}`}
                  >
                    <Icon className="h-4 w-4 stroke-[2.5]" />
                  </div>
                  <span
                    className={`font-mono-num text-[11px] font-black uppercase ${
                      isFirst ? 'text-amber-300' : 'text-zinc-500'
                    }`}
                  >
                    {isFirst ? '#1 Hot' : `#${idx + 1}`}
                  </span>
                </div>

                <div className="mt-2">
                  <span className="font-display block text-xl font-black uppercase leading-none tracking-wide text-white">
                    {role.label}
                  </span>
                  <span className="mt-1 block text-[11px] font-semibold text-zinc-400">
                    {role.urduLabel}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2">
                  <span
                    className={`font-mono-num text-xs font-extrabold ${
                      role.openSeats > 0 ? role.accentText : 'text-zinc-500'
                    }`}
                  >
                    {role.openSeats > 0 ? `${role.openSeats} Need` : '0 Open'}
                  </span>
                  <span className="font-mono-num text-[10px] font-semibold text-zinc-500">
                    {role.openRequests} {role.openRequests === 1 ? 'Post' : 'Posts'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Listings Feed */}
      <section aria-labelledby="squad-posts-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="squad-posts-heading"
              className="font-display text-2xl font-black uppercase tracking-wide text-white sm:text-3xl"
            >
              {selectedRole === 'All'
                ? 'Active Squad Requests'
                : `${selectedRole} Requests`}
            </h2>
            <p className="text-xs font-medium text-zinc-400">
              High-demand roles upar sort hain · UID copy karein ya seedha WhatsApp karein.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowClosed((prev) => !prev)}
            className={`min-h-[38px] whitespace-nowrap rounded-xl border px-3.5 text-xs font-bold transition-colors ${
              showClosed
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                : 'border-white/12 bg-[#101218] text-zinc-300 hover:border-white/25'
            }`}
          >
            {showClosed ? 'Hide Filled' : 'Show Filled'}
          </button>
        </div>

        {visiblePosts.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-white/12 bg-[#101218] p-8 text-center">
            <Users className="mx-auto h-9 w-9 text-zinc-500" />
            <p className="font-display mt-3 text-2xl font-black uppercase text-white">
              Abhi Koi {selectedRole === 'All' ? '' : `${selectedRole} `}Request Nahi Hai
            </p>
            <p className="mt-1 text-xs font-medium text-zinc-400">
              Pehli post lagayein aur apni team ke liye Sniper, Supporter, Primary, Nader ya IGL dhoondein.
            </p>
            <button
              type="button"
              onClick={() => {
                if (selectedRole !== 'All') setRoleInput(selectedRole);
                setFormOpen(true);
              }}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 text-xs font-black uppercase tracking-wide text-white"
            >
              <Plus className="h-4 w-4" />
              Post Lagayein
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {visiblePosts.map((post) => {
              const meta = ROLE_META_MAP.get(post.role) || ROLE_META_LIST[0];
              const Icon = getRoleIcon(post.role);
              const isMine = post.authorUid === user.uid;
              const canManage = isMine || isAdmin;
              const isFilled = post.status === 'Filled';
              const waHref = post.whatsapp ? buildWhatsAppHref(post.whatsapp, post) : null;

              return (
                <article
                  key={post.id}
                  className={`arena-card flex flex-col justify-between rounded-2xl border p-5 ${
                    isFilled
                      ? 'border-white/10 bg-[#0E1016] opacity-75'
                      : `${meta.accentBorder} ${meta.accentBg}`
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${meta.iconBg}`}
                        >
                          <Icon className="h-5 w-5 stroke-[2.5]" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                            <span className={`font-display text-xl font-black uppercase tracking-wide ${meta.accentText}`}>
                              Need {post.role}
                            </span>
                            <span className="text-zinc-500">·</span>
                            <span className="text-zinc-300">{meta.urduLabel}</span>
                          </div>
                          <p className="text-xs font-semibold text-zinc-400">
                            {post.mode} · {post.playersNeeded}{' '}
                            {post.playersNeeded === 1 ? 'Slot Open' : 'Slots Open'}
                            {isFilled ? ' · Filled' : ''}
                          </p>
                        </div>
                      </div>

                      <span className="font-mono-num shrink-0 text-[11px] font-bold text-zinc-400">
                        {post.interestedCount} Ready
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-y border-white/10 py-3 text-xs">
                      <div>
                        <span className="block text-[11px] font-medium text-zinc-400">
                          Captain / Squad
                        </span>
                        <span className="font-extrabold text-white">
                          {post.authorName}
                          {post.squadName ? ` · ${post.squadName}` : ''}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-[11px] font-medium text-zinc-400">
                          In-Game UID
                        </span>
                        <button
                          type="button"
                          onClick={() => void onCopy(post.inGameUid, 'In-Game UID')}
                          className="font-mono-num inline-flex items-center gap-1 font-extrabold text-amber-300 hover:text-amber-200"
                        >
                          {post.inGameUid}
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {post.note && (
                      <p className="mt-3 text-xs font-medium leading-relaxed text-zinc-200">
                        {post.note}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {!isFilled && !isMine && (
                      <button
                        type="button"
                        onClick={() => void onMarkInterested(post.id)}
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-4 text-xs font-black uppercase tracking-wide text-white transition-transform active:scale-[0.98]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Main Ready Hoon
                      </button>
                    )}

                    {waHref && !isFilled && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-4 text-xs font-black uppercase tracking-wide text-[#051811] transition-colors hover:bg-emerald-400"
                      >
                        <MessageCircle className="h-4 w-4 stroke-[2.5]" />
                        WhatsApp
                      </a>
                    )}

                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void onToggleStatus(post.id, isFilled ? 'Open' : 'Filled')
                          }
                          className="min-h-[42px] whitespace-nowrap rounded-xl border border-white/15 bg-[#151822] px-3.5 text-xs font-bold text-zinc-200 hover:border-amber-400/60"
                        >
                          {isFilled ? 'Re-Open' : 'Mark Filled'}
                        </button>
                        <button
                          type="button"
                          aria-label="Delete request"
                          onClick={() => void onDeletePost(post.id)}
                          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-red-500/45 bg-red-500/15 px-3.5 text-xs font-extrabold text-red-300 transition-colors hover:bg-red-500/25"
                        >
                          <Trash2 className="h-4 w-4 shrink-0" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

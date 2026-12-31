import React, {useEffect, useState} from 'react';
import type {User as FirebaseUser} from 'firebase/auth';
import {
  Ban,
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AdminRecord,
  PlayerAccount,
  Scrim,
  ScrimGroupSlot,
  ScrimJoin,
  ScrimResultEntry,
  ScrimStatus,
  SiteSettings,
} from '../types';
import {ScrimAdminManager} from './ScrimAdminManager';

interface OwnerPanelViewProps {
  firebaseUser: FirebaseUser | null;
  isOwnerAccount: boolean;
  isOwnerSessionActive: boolean;
  secondAdminBlocked: boolean;
  ownerPasscode: string;
  admin2Passcode: string;
  siteSettings: SiteSettings;
  scrims: Scrim[];
  joins: ScrimJoin[];
  allPlayers: PlayerAccount[];
  adminsList: AdminRecord[];
  onGoogleSignIn: () => Promise<boolean>;
  onUnlockOwner: (passcode: string) => Promise<boolean>;
  onLogout: () => Promise<void>;
  onToggleAdmin2Blocked: (blocked: boolean) => Promise<boolean>;
  onUpdateOwnerPasscode: (pass: string) => Promise<boolean>;
  onUpdateAdmin2Passcode: (pass: string) => Promise<boolean>;
  onUpdateSiteSettings: (settings: SiteSettings) => Promise<boolean>;
  onRevokeAdmin: (adminUid: string) => Promise<boolean>;
  onCreateScrim: (params: {
    name: string;
    time: string;
    platform: string;
    entry?: number;
    prize?: number;
    roomId?: string;
    roomPass?: string;
  }) => Promise<boolean>;
  onSeedStarter: () => Promise<void>;
  onUpdateRoom: (scrimId: string, roomId: string, roomPass: string) => Promise<boolean>;
  onSetStatus: (scrimId: string, status: ScrimStatus) => Promise<boolean>;
  onDeleteScrim: (scrimId: string) => Promise<boolean>;
  onRemoveSlot: (scrimId: string, slot: ScrimGroupSlot) => Promise<boolean>;
  onPublishResults: (scrimId: string, results: ScrimResultEntry[]) => Promise<boolean>;
  onCopy: (value: string, label: string) => Promise<void> | void;
}

type OwnerTab = 'scrims' | 'controls' | 'numbers' | 'players';

export const OwnerPanelView: React.FC<OwnerPanelViewProps> = ({
  firebaseUser,
  isOwnerAccount,
  isOwnerSessionActive,
  secondAdminBlocked,
  ownerPasscode,
  admin2Passcode,
  siteSettings,
  scrims,
  joins,
  allPlayers,
  adminsList,
  onGoogleSignIn,
  onUnlockOwner,
  onLogout,
  onToggleAdmin2Blocked,
  onUpdateOwnerPasscode,
  onUpdateAdmin2Passcode,
  onUpdateSiteSettings,
  onRevokeAdmin,
  onCreateScrim,
  onSeedStarter,
  onUpdateRoom,
  onSetStatus,
  onDeleteScrim,
  onRemoveSlot,
  onPublishResults,
  onCopy,
}) => {
  const [passInput, setPassInput] = useState('');
  const [activeTab, setActiveTab] = useState<OwnerTab>('scrims');
  const [newOwnerPass, setNewOwnerPass] = useState(ownerPasscode);
  const [newAdmin2Pass, setNewAdmin2Pass] = useState(admin2Passcode);
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(siteSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setNewOwnerPass(ownerPasscode);
  }, [ownerPasscode]);

  useEffect(() => {
    setNewAdmin2Pass(admin2Passcode);
  }, [admin2Passcode]);

  useEffect(() => {
    setSettingsDraft(siteSettings);
  }, [siteSettings]);

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-[#11131A] p-8 text-center arena-enter">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FF6B00]/15 text-[#FF8A3D]">
          <ShieldCheck className="h-7 w-7" />
        </div>
        <h1 className="font-display mt-4 text-3xl font-black text-white">Owner Panel</h1>
        <p className="mt-2 text-sm text-zinc-300">
          Owner Panel open karne ke liye apne Owner Google account se sign in karein.
        </p>
        <button
          type="button"
          onClick={() => void onGoogleSignIn()}
          className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-3 text-sm font-extrabold text-white"
        >
          <ShieldCheck className="h-4 w-4" />
          Sign in as Owner
        </button>
      </div>
    );
  }

  if (!isOwnerAccount) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-red-500/35 bg-[#191113] p-8 text-center arena-enter">
        <Lock className="mx-auto h-10 w-10 text-red-400" />
        <h1 className="font-display mt-3 text-3xl font-black text-white">Access Denied</h1>
        <p className="mt-2 text-sm text-zinc-300">
          Signed in as <span className="font-bold text-white">{firebaseUser.email}</span>. Yeh panel sirf Owner account ke liye hai.
        </p>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#191C26] px-5 py-2.5 text-xs font-extrabold text-white"
        >
          <LogOut className="h-4 w-4" />
          Switch Account
        </button>
      </div>
    );
  }

  if (!isOwnerSessionActive) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[#FF6B00]/45 bg-[#11131A] p-8 arena-enter">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FF6B00]/15 text-[#FF8A3D]">
            <KeyRound className="h-7 w-7" />
          </div>
          <h1 className="font-display mt-4 text-3xl font-black text-white">
            Owner Password
          </h1>
          <p className="mt-1.5 text-xs text-zinc-400">
            Apna Owner password darj karein (default: 00786)
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onUnlockOwner(passInput);
          }}
          className="mt-6 space-y-4"
        >
          <input
            type="password"
            inputMode="numeric"
            required
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            placeholder="Enter Owner Password"
            className="font-mono-num min-h-[48px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-4 py-3 text-center text-base font-black tracking-widest text-white focus:border-[#FF6B00] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-3 text-sm font-extrabold text-white"
          >
            Unlock Owner Panel
          </button>
        </form>
      </div>
    );
  }

  const handleSaveNumbers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    setSavingSettings(true);
    try {
      await onUpdateSiteSettings(settingsDraft);
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6 arena-enter">
      {/* Owner Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#FF6B00]/40 bg-[#11131A] p-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-extrabold text-[#FF8A3D]">Owner Control Center</p>
          <h1 className="font-display mt-0.5 text-3xl font-black text-white">
            Zero E-Sports · Owner Panel
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void onToggleAdmin2Blocked(!secondAdminBlocked)}
            className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-extrabold ${
              secondAdminBlocked
                ? 'bg-emerald-500 text-[#041812] hover:bg-emerald-400'
                : 'bg-red-500/20 text-red-300 hover:bg-red-500/30 border border-red-500/40'
            }`}
          >
            {secondAdminBlocked ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Unblock Admin 2
              </>
            ) : (
              <>
                <Ban className="h-4 w-4" />
                Block Admin 2
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-4 py-2 text-xs font-bold text-zinc-200 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            {id: 'scrims', label: `Daily Scrims (${scrims.length})`},
            {id: 'controls', label: 'Admin Control & Passwords'},
            {id: 'numbers', label: 'Change Numbers'},
            {id: 'players', label: `Players (${allPlayers.length})`},
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-extrabold ${
              activeTab === tab.id
                ? 'border-[#FF6B00] bg-[#FF6B00] text-white'
                : 'border-white/10 bg-[#11131A] text-zinc-300 hover:border-white/25 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Daily Scrims Manager */}
      {activeTab === 'scrims' && (
        <ScrimAdminManager
          scrims={scrims}
          joins={joins}
          isOwner
          onCreateScrim={onCreateScrim}
          onSeedStarter={onSeedStarter}
          onUpdateRoom={onUpdateRoom}
          onSetStatus={onSetStatus}
          onDeleteScrim={onDeleteScrim}
          onRemoveSlot={onRemoveSlot}
          onPublishResults={onPublishResults}
          onCopy={onCopy}
        />
      )}

      {/* Tab 2: Admin 2 Block/Unblock + Owner & Admin 2 Passwords */}
      {activeTab === 'controls' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-white/10 bg-[#11131A] p-6">
            <h2 className="font-display text-2xl font-black text-white">
              Second Admin Status
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Yahan se aap Second Admin Panel ko kabhi bhi block ya unblock kar sakte hain.
            </p>
            <div className="mt-4 rounded-xl border border-white/10 bg-[#161923] p-4">
              <p className="text-xs font-bold text-zinc-400">Current Status</p>
              <p
                className={`mt-1 text-lg font-black ${
                  secondAdminBlocked ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {secondAdminBlocked ? 'BLOCKED — Admin 2 Band Hai' : 'ACTIVE — Admin 2 On Hai'}
              </p>
              <button
                type="button"
                onClick={() => void onToggleAdmin2Blocked(!secondAdminBlocked)}
                className={`mt-4 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold ${
                  secondAdminBlocked
                    ? 'bg-emerald-500 text-[#041812] hover:bg-emerald-400'
                    : 'bg-red-500 text-white hover:bg-red-400'
                }`}
              >
                {secondAdminBlocked ? 'Unblock Second Admin' : 'Block Second Admin'}
              </button>
            </div>

            {adminsList.length > 0 && (
              <div className="mt-5 space-y-2 border-t border-white/10 pt-4">
                <p className="text-xs font-extrabold text-zinc-300">
                  Authorized Second Admins ({adminsList.length})
                </p>
                {adminsList.map((adm) => (
                  <div
                    key={adm.uid}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0D0F16] px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">{adm.email}</p>
                      <p className="text-[11px] text-zinc-500">{adm.createdAt}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onRevokeAdmin(adm.uid)}
                      aria-label={`Remove ${adm.email}`}
                      className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-5 rounded-2xl border border-white/10 bg-[#11131A] p-6">
            <div>
              <h2 className="font-display text-2xl font-black text-white">
                Panel Passwords
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Dono panels ka default password <span className="font-mono-num text-white">00786</span> hai. Yahan se change kar sakte hain.
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-white/10 bg-[#161923] p-4">
              <label className="block text-xs font-bold text-amber-300">
                Owner Panel Password
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={newOwnerPass}
                  onChange={(e) => setNewOwnerPass(e.target.value)}
                  className="font-mono-num min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-bold text-white focus:border-[#FF6B00] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => void onUpdateOwnerPasscode(newOwnerPass)}
                  className="min-h-[44px] whitespace-nowrap rounded-xl bg-[#FF6B00] px-4 py-2 text-xs font-extrabold text-white hover:brightness-110"
                >
                  Save Owner Pass
                </button>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-white/10 bg-[#161923] p-4">
              <label className="block text-xs font-bold text-emerald-300">
                Second Admin Password
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={newAdmin2Pass}
                  onChange={(e) => setNewAdmin2Pass(e.target.value)}
                  className="font-mono-num min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-bold text-white focus:border-emerald-400 focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => void onUpdateAdmin2Passcode(newAdmin2Pass)}
                  className="min-h-[44px] whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-[#041812] hover:bg-emerald-400"
                >
                  Save Admin 2 Pass
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Tab 3: Live Contact & Payment Numbers */}
      {activeTab === 'numbers' && (
        <section className="rounded-2xl border border-white/10 bg-[#11131A] p-6">
          <div className="flex items-center gap-2 border-b border-white/10 pb-4">
            <Phone className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-2xl font-black text-white">
                Contact &amp; Numbers
              </h2>
              <p className="text-xs text-zinc-400">
                Jo number yahan save karenge wo foran poori website par update ho jayega.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSaveNumbers(e)} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-zinc-300">
                  Owner WhatsApp #1
                </label>
                <input
                  type="tel"
                  value={settingsDraft.whatsappPrimary}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({...prev, whatsappPrimary: e.target.value}))
                  }
                  placeholder="03046667932"
                  className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white focus:border-[#FF6B00] focus:outline-none sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-300">
                  Label #1
                </label>
                <input
                  type="text"
                  value={settingsDraft.whatsappPrimaryLabel}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({...prev, whatsappPrimaryLabel: e.target.value}))
                  }
                  placeholder="Owner Support"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white focus:border-[#FF6B00] focus:outline-none sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-300">
                  Admin 2 WhatsApp #2 (Optional)
                </label>
                <input
                  type="tel"
                  value={settingsDraft.whatsappSecondary}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({...prev, whatsappSecondary: e.target.value}))
                  }
                  placeholder="03XX XXXXXXX"
                  className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white focus:border-[#FF6B00] focus:outline-none sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-300">
                  Label #2
                </label>
                <input
                  type="text"
                  value={settingsDraft.whatsappSecondaryLabel}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({...prev, whatsappSecondaryLabel: e.target.value}))
                  }
                  placeholder="Admin 2 Support"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white focus:border-[#FF6B00] focus:outline-none sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-300">
                  JazzCash Number (Optional)
                </label>
                <input
                  type="tel"
                  value={settingsDraft.jazzcashNumber}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({...prev, jazzcashNumber: e.target.value}))
                  }
                  placeholder="03XX XXXXXXX"
                  className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white focus:border-[#FF6B00] focus:outline-none sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-300">
                  Easypaisa Number (Optional)
                </label>
                <input
                  type="tel"
                  value={settingsDraft.easypaisaNumber}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({...prev, easypaisaNumber: e.target.value}))
                  }
                  placeholder="03XX XXXXXXX"
                  className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0D0F16] px-3.5 py-2 text-base font-semibold text-white focus:border-[#FF6B00] focus:outline-none sm:text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-2.5 text-sm font-extrabold text-white disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingSettings ? 'Saving...' : 'Save Numbers Live'}
            </button>
          </form>
        </section>
      )}

      {/* Tab 4: Registered Players */}
      {activeTab === 'players' && (
        <section className="rounded-2xl border border-white/10 bg-[#11131A] p-6">
          <div className="flex items-center gap-2 border-b border-white/10 pb-4">
            <Users className="h-5 w-5 text-[#FF8A3D]" />
            <h2 className="font-display text-2xl font-black text-white">
              Registered Players ({allPlayers.length})
            </h2>
          </div>

          {allPlayers.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-400">
              Abhi koi player register nahi hua.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {allPlayers.map((p) => (
                <div
                  key={p.uid}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#161923] px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{p.name}</p>
                    <p className="truncate text-zinc-400">
                      {p.team || 'No Team'} · {p.inGameUid || 'No UID'}
                    </p>
                    <p className="truncate text-[11px] text-zinc-500">
                      {p.gmail}
                      {p.num ? ` · ${p.num}` : ''}
                    </p>
                  </div>
                  <span className="font-mono-num shrink-0 font-bold text-emerald-400">
                    {p.joinsCount} Scrims
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

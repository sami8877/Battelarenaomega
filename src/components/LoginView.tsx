import React, {useState} from 'react';
import type {User as FirebaseUser} from 'firebase/auth';
import {
  CheckCircle2,
  LogOut,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_SITE_SETTINGS,
  OMEGA_LOGO_URL,
  PREMIUM_HERO_IMAGE_URL,
  buildWhatsAppUrl,
  formatPhoneDisplay,
} from '../data/initialData';
import type {SiteSettings} from '../types';
import {PWAInstallButton} from './PWAInstallButton';

interface LoginViewProps {
  firebaseUser: FirebaseUser | null;
  siteSettings?: SiteSettings;
  onGoogleSignIn: () => Promise<boolean>;
  onCompleteOnboarding: (params: {
    num: string;
    name: string;
    inGameUid?: string;
    team?: string;
  }) => Promise<boolean | undefined>;
  onLogout: () => Promise<void>;
}

export const LoginView: React.FC<LoginViewProps> = ({
  firebaseUser,
  siteSettings = DEFAULT_SITE_SETTINGS,
  onGoogleSignIn,
  onCompleteOnboarding,
  onLogout,
}) => {
  const [num, setNum] = useState('');
  const [name, setName] = useState(firebaseUser?.displayName || '');
  const [inGameUid, setInGameUid] = useState('');
  const [team, setTeam] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await onCompleteOnboarding({num, name, inGameUid, team});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-6 md:py-12 arena-enter">
      {/* Official Live WhatsApp Support Card */}
      <div className="arena-glow-emerald mb-6 rounded-2xl border border-emerald-500/50 bg-[#13151D] p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white">
              <MessageCircle className="h-8 w-8 stroke-[2.5]" />
            </div>
            <div>
              <p className="font-display text-xl font-extrabold uppercase tracking-wider text-white sm:text-2xl">
                WhatsApp Support
              </p>
              <p className="font-mono-num text-2xl font-black text-emerald-400 sm:text-3xl">
                {formatPhoneDisplay(siteSettings.whatsappPrimary)}
              </p>
              <p className="text-xs font-bold text-zinc-300">
                {siteSettings.whatsappPrimaryLabel || 'Owner Support'} · Match room, deposit ya account help ke liye rabta karein
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildWhatsAppUrl(siteSettings.whatsappPrimary)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-[#041812] hover:bg-emerald-400"
            >
              <MessageCircle className="h-4 w-4 stroke-[2.5]" />
              WhatsApp Chat
            </a>
          </div>
        </div>

        {(siteSettings?.whatsappSecondary || '').trim() && (
          <div className="mt-4 flex flex-col justify-between gap-3 border-t border-emerald-500/20 pt-3.5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-extrabold uppercase tracking-wide text-zinc-300">
                {siteSettings.whatsappSecondaryLabel || 'Admin 2 Support'}:
              </span>
              <span className="font-mono-num text-lg font-black text-emerald-300">
                {formatPhoneDisplay(siteSettings.whatsappSecondary)}
              </span>
            </div>
            <a
              href={buildWhatsAppUrl(siteSettings.whatsappSecondary)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-4 py-2 text-xs font-extrabold text-emerald-300 hover:bg-emerald-500/25"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Chat #2
            </a>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        {/* Left Player Showcase Panel */}
        <div className="arena-edge-glow relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-2xl border border-[#FF6B00]/40 bg-[#13151D] lg:col-span-6">
          <img
            src={PREMIUM_HERO_IMAGE_URL}
            alt="Zero E-Sports Official Pro Esports Championship Stage"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0F] via-[#0A0B0F]/75 to-[#0A0B0F]/40" />

          {/* Top Zero E-Sports Official Emblem */}
          <div className="relative z-10 flex items-center justify-between gap-3 p-5 md:p-6">
            <div className="flex items-center gap-3 rounded-2xl border-2 border-[#FF6B00]/70 bg-[#0A0B0F]/95 p-2.5 pr-4 ring-1 ring-amber-400/30 shadow-xl shadow-[#FF6B00]/20">
              <img
                src={OMEGA_LOGO_URL}
                alt="Zero E-Sports Official Logo"
                className="arena-logo-motion h-14 w-14 rounded-xl border-2 border-[#FF6B00]/80 bg-[#0A0B0F] object-cover ring-1 ring-amber-400/40 shadow-lg shadow-[#FF6B00]/30"
              />
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                  3 Matches Free
                </p>
                <p className="font-display text-lg font-extrabold text-white">
                  Zero E-Sports Official
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#13151D]/90 px-3 py-1.5 text-[11px] font-extrabold text-zinc-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Cloud Secured
            </span>
          </div>

          <div className="relative z-10 p-6 md:p-8">
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              Official Competitive Arena
            </p>
            <h1 className="font-display mt-1.5 text-3xl font-extrabold leading-tight text-white md:text-4xl [text-wrap:balance]">
              Play Pro Tournaments &amp; Win Real PKR Everyday
            </h1>
            <p className="mt-2.5 max-w-md text-sm font-semibold leading-relaxed text-zinc-200">
              Google se login karne par aapki ID, tokens aur tournament record hamesha mehfooz rehte hain — kabhi delete nahi hote.
            </p>

            {!firebaseUser && (
              <button
                type="button"
                onClick={() => void onGoogleSignIn()}
                className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-[#FF6B00]/25 transition-transform active:scale-[0.99]"
              >
                <ShieldCheck className="h-5 w-5" />
                Sign in with Google
              </button>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-extrabold">
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                15 Free Bonus Tokens
              </span>
              <span aria-hidden="true" className="text-zinc-500">·</span>
              <span className="text-zinc-200">New Player Starts Rs 0 Real Stats</span>
            </div>
          </div>
        </div>

        {/* Right Auth / Onboarding Card */}
        <div className="arena-edge-glow flex flex-col justify-between rounded-2xl border border-white/15 bg-[#13151D] p-6 md:p-8 lg:col-span-6">
          {!firebaseUser ? (
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                3 Asaan Steps Mein Shuru Karein
              </p>
              <h2 className="font-display mt-1 text-2xl font-extrabold text-white">
                Player Sign In
              </h2>
              <p className="mt-1.5 text-sm font-semibold text-zinc-300">
                Naye players ke liye bilkul asaan tareeqa — bas 30 second mein account banayein:
              </p>

              <div className="mt-5 space-y-3">
                <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#191C26] p-3.5">
                  <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FF6B00] text-xs font-black text-white">
                    1
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-white">Google Button Dabaein</p>
                    <p className="mt-0.5 text-xs font-semibold text-zinc-300">
                      Neeche button se apni Gmail select karein (koi naya password yaad rakhne ki zaroorat nahi).
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#191C26] p-3.5">
                  <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FF6B00] text-xs font-black text-white">
                    2
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-white">Direct App Mein Daakhil Hon</p>
                    <p className="mt-0.5 text-xs font-semibold text-zinc-300">
                      Kisi lambe form ki zaroorat nahi — sign in hote hi seedha tournaments aur wallet screen khul jayegi.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#191C26] p-3.5">
                  <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FF6B00] text-xs font-black text-white">
                    3
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-white">15 Free Bonus Tokens Payein</p>
                    <p className="mt-0.5 text-xs font-semibold text-zinc-300">
                      Account bante hi free tokens se match join karein aur Room ID/Password lein.
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void onGoogleSignIn()}
                className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-[#FF6B00]/20 transition-transform active:scale-[0.99]"
              >
                <ShieldCheck className="h-4 w-4" />
                Continue with Google
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                    Akhri Step · Profile Mukammal Karein
                  </p>
                  <h2 className="font-display mt-1 text-2xl font-extrabold text-white">
                    Complete Player Profile
                  </h2>
                  <p className="mt-1 text-xs text-zinc-400">
                    Signed in as <span className="text-zinc-200">{firebaseUser.email}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#191C26] px-3 py-1.5 text-xs font-bold text-zinc-300 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Switch Account
                </button>
              </div>

              <form onSubmit={handleOnboardingSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="onboard-number"
                    className="block text-xs font-bold text-zinc-300"
                  >
                    Mobile Number (JazzCash / Easypaisa)
                  </label>
                  <input
                    id="onboard-number"
                    type="tel"
                    required
                    value={num}
                    onChange={(e) => setNum(e.target.value)}
                    placeholder="03XX XXXXXXX"
                    className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onboard-name"
                    className="block text-xs font-bold text-zinc-300"
                  >
                    Apni Game ID (In-Game Name)
                  </label>
                  <input
                    id="onboard-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Apni Free Fire ID / Name likhein"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="onboard-uid"
                      className="block text-xs font-bold text-amber-300"
                    >
                      Apni Game UID (Free Fire UID)
                    </label>
                    <input
                      id="onboard-uid"
                      type="text"
                      required
                      value={inGameUid}
                      onChange={(e) => setInGameUid(e.target.value)}
                      placeholder="e.g. 512098441"
                      className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="onboard-team"
                      className="block text-xs font-bold text-zinc-300"
                    >
                      Team Name (Optional)
                    </label>
                    <input
                      id="onboard-team"
                      type="text"
                      value={team}
                      onChange={(e) => setTeam(e.target.value)}
                      placeholder="Squad Name"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-[#FF6B00]/20 disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {submitting ? 'Saving Profile...' : 'Save & Claim 15 Bonus Tokens'}
                </button>
              </form>
            </div>
          )}

          <div className="mt-6 border-t border-white/10 pt-4">
            <PWAInstallButton variant="full" />
          </div>
        </div>
      </div>
    </div>
  );
};

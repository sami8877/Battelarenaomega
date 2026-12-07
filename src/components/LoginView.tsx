import React, {useState} from 'react';
import type {User as FirebaseUser} from 'firebase/auth';
import {
  Bot,
  CheckCircle2,
  LogOut,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_AVATAR_URL,
  PREMIUM_HERO_IMAGE_URL,
  WHATSAPP_SUPPORT_DISPLAY,
  WHATSAPP_SUPPORT_LINK,
} from '../data/initialData';
import {PWAInstallButton} from './PWAInstallButton';

interface LoginViewProps {
  firebaseUser: FirebaseUser | null;
  onGoogleSignIn: () => Promise<boolean>;
  onCompleteOnboarding: (params: {
    num: string;
    name: string;
    inGameUid?: string;
    team?: string;
  }) => Promise<boolean | undefined>;
  onLogout: () => Promise<void>;
  onOpenAiHelp: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  firebaseUser,
  onGoogleSignIn,
  onCompleteOnboarding,
  onLogout,
  onOpenAiHelp,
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
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-6 md:py-12">
      {/* Top Official WhatsApp + AI Support Strip */}
      <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border-2 border-emerald-500/45 bg-gradient-to-r from-[#111C17] via-[#131722] to-[#1A1410] p-4 shadow-xl sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
            <MessageCircle className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
              Samajh Na Aaye? Madad Yahan Hai · Sami Sir
            </p>
            <p className="font-mono-num text-lg font-extrabold text-white sm:text-xl">
              {WHATSAPP_SUPPORT_DISPLAY}
            </p>
            <p className="text-xs font-medium text-zinc-300">
              Bol kar poochein (AI Voice) ya seedha WhatsApp par rabta karein.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenAiHelp}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-4 py-2 text-xs font-extrabold text-white shadow-md shadow-[#FF6B00]/20"
          >
            <Bot className="h-4 w-4" />
            AI Voice Help
          </button>
          <a
            href={WHATSAPP_SUPPORT_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-500"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp Chat
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        {/* Left Ultra-Premium Player Showcase Panel (with Direct Google Sign-In on Player Side) */}
        <div className="relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-2xl border-2 border-amber-500/30 bg-[#11131B] shadow-2xl lg:col-span-6">
          <img
            src={PREMIUM_HERO_IMAGE_URL}
            alt="Battle Arena PK Pro Esports Championship Stage"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0F] via-[#0A0B0F]/70 to-[#0A0B0F]/30" />

          {/* Top Outer Premium DP & Pro Brand Badge */}
          <div className="relative z-10 flex items-center justify-between gap-3 p-5 md:p-6">
            <div className="flex items-center gap-3 rounded-2xl border border-amber-400/35 bg-black/65 p-2.5 pr-4 backdrop-blur-md">
              <img
                src={DEFAULT_AVATAR_URL}
                alt="Battle Arena PK Pro Player Emblem"
                className="h-12 w-12 rounded-xl border-2 border-amber-400 object-cover shadow-md"
              />
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                  Omega Pro League
                </p>
                <p className="font-display text-base font-extrabold text-white">
                  Battle Arena PK
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl border border-amber-400/35 bg-black/65 px-3 py-1.5 text-[11px] font-extrabold text-amber-300 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              Cloud Secured
            </span>
          </div>

          <div className="relative z-10 p-6 md:p-8">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#FF8A3D]">
              Official Competitive Arena
            </p>
            <h1 className="font-display mt-1.5 text-3xl font-extrabold leading-tight text-white md:text-4xl [text-wrap:balance]">
              Play Pro Tournaments &amp; Win Real PKR Everyday
            </h1>
            <p className="mt-2.5 max-w-md text-sm font-medium leading-relaxed text-zinc-200">
              Google se login karne par aapki ID, tokens aur tournament record hamesha mehfooz rehte hain — kabhi delete nahi hote.
            </p>

            {/* Direct Sign in with Google right on the player showcase side */}
            {!firebaseUser && (
              <button
                type="button"
                onClick={() => void onGoogleSignIn()}
                className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-6 py-3 text-sm font-extrabold text-white shadow-xl shadow-[#FF6B00]/30 transition-transform active:scale-[0.99]"
              >
                <ShieldCheck className="h-5 w-5" />
                Sign in with Google
              </button>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                15 Free Bonus Tokens
              </span>
              <span aria-hidden="true">·</span>
              <span>New Player Starts Rs 0 Real Stats</span>
            </div>
          </div>
        </div>

        {/* Right Auth / Onboarding Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-[#13151D] p-6 shadow-xl md:p-8 lg:col-span-6">
          {!firebaseUser ? (
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#FF7A1A]">
                3 Asaan Steps Mein Shuru Karein
              </p>
              <h2 className="font-display mt-1 text-2xl font-extrabold text-white">
                Player Sign In
              </h2>
              <p className="mt-1.5 text-sm font-medium text-zinc-400">
                Naye players ke liye bilkul asaan tareeqa — bas 30 second mein account banayein:
              </p>

              <div className="mt-5 space-y-3">
                <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#191C26] p-3.5">
                  <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FF6B00] text-xs font-extrabold text-white">
                    1
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-white">Google Button Dabaein</p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Neeche orange button se apni Gmail select karein (koi naya password yaad rakhne ki zaroorat nahi).
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#191C26] p-3.5">
                  <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FF6B00] text-xs font-extrabold text-white">
                    2
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-white">Direct App Mein Daakhil Hon</p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Kisi lambe form ki zaroorat nahi — sign in hote hi seedha tournaments aur wallet screen khul jayegi.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#191C26] p-3.5">
                  <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-xs font-extrabold text-white">
                    3
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-white">15 Free Bonus Tokens Payein</p>
                    <p className="mt-0.5 text-xs text-zinc-400">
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
                    In-Game Name
                  </label>
                  <input
                    id="onboard-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your IGN"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="onboard-uid"
                      className="block text-xs font-bold text-zinc-300"
                    >
                      In-Game UID (Optional)
                    </label>
                    <input
                      id="onboard-uid"
                      type="text"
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

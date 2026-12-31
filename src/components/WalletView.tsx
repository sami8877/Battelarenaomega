import React, {useMemo, useState} from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  MessageCircle,
  Send,
  ShieldAlert,
  Upload,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_SITE_SETTINGS,
  DEPOSIT_AMOUNTS,
  buildWhatsAppUrl,
  formatPhoneDisplay,
} from '../data/initialData';
import type {
  CoinTransfer,
  DepositRequest,
  JoinedTournament,
  SiteSettings,
  UserAccount,
  WithdrawRequest,
} from '../types';

interface WalletViewProps {
  user: UserAccount;
  deps: DepositRequest[];
  wds: WithdrawRequest[];
  transfers: CoinTransfer[];
  joins: JoinedTournament[];
  siteSettings?: SiteSettings;
  onCopy: (value: string, label: string) => void;
  onSubmitDeposit: (params: {
    amount: number;
    fileName: string;
  }) => Promise<boolean>;
  onSubmitWithdraw: (params: {
    targetNumber: string;
    amount: number;
  }) => Promise<boolean>;
  onSendCoins: (params: {recipient: string; amount: number}) => Promise<boolean>;
}

export const WalletView: React.FC<WalletViewProps> = ({
  user,
  deps,
  wds,
  transfers,
  joins,
  siteSettings = DEFAULT_SITE_SETTINGS,
  onCopy,
  onSubmitDeposit,
  onSubmitWithdraw,
  onSendCoins,
}) => {
  const [depAmt, setDepAmt] = useState(100);
  const [depFileName, setDepFileName] = useState('');
  const [depPreview, setDepPreview] = useState<string | undefined>(undefined);

  const [wdNum, setWdNum] = useState('');
  const [wdAmt, setWdAmt] = useState('');

  const [sendTo, setSendTo] = useState('');
  const [sendAmt, setSendAmt] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setDepFileName('');
      setDepPreview(undefined);
      return;
    }
    setDepFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDepPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction) return;
    setBusyAction('deposit');
    try {
      const ok = await onSubmitDeposit({
        amount: depAmt,
        fileName: depFileName,
      });
      if (ok) {
        setDepFileName('');
        setDepPreview(undefined);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction) return;
    setBusyAction('withdraw');
    try {
      const ok = await onSubmitWithdraw({
        targetNumber: wdNum,
        amount: Number(wdAmt),
      });
      if (ok) setWdAmt('');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendCoinsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction) return;
    setBusyAction('send');
    try {
      const ok = await onSendCoins({
        recipient: sendTo,
        amount: Number(sendAmt),
      });
      if (ok) {
        setSendTo('');
        setSendAmt('');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const userDeps = useMemo(
    () => deps.filter((d) => d.playerUid === user.uid),
    [deps, user.uid],
  );
  const userWds = useMemo(
    () => wds.filter((w) => w.playerUid === user.uid),
    [wds, user.uid],
  );
  const userTransfers = useMemo(
    () => transfers.filter((t) => t.fromUid === user.uid),
    [transfers, user.uid],
  );
  const userJoins = useMemo(
    () => joins.filter((j) => j.playerUid === user.uid),
    [joins, user.uid],
  );

  const hasHistory =
    userDeps.length > 0 ||
    userWds.length > 0 ||
    userTransfers.length > 0 ||
    userJoins.length > 0;

  return (
    <div className="space-y-6 arena-enter">
      {/* Wallet Summary Banner */}
      <section className="arena-glow-emerald rounded-2xl border border-emerald-500/40 bg-[#13151D] p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-zinc-300">
              Mera Cloud Wallet
            </p>
            <div className="font-mono-num mt-1 text-3xl font-extrabold text-emerald-400 sm:text-4xl">
              Rs {user.pkr.toLocaleString()} PKR
            </div>
            <p className="mt-1 text-xs font-semibold text-zinc-300">
              Match kills aur placements se jeete gaye PKR withdraw ho sakte hain
            </p>
          </div>
          <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 sm:flex">
            <Wallet className="h-6 w-6" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-[#191C26] p-3.5">
            <span className="block text-xs font-bold text-zinc-300">
              Withdrawable Winnings
            </span>
            <span className="font-mono-num mt-1 block text-xl font-extrabold text-emerald-400">
              Rs {user.pkr.toLocaleString()} PKR
            </span>
            <span className="mt-1 block text-[11px] font-semibold text-zinc-400">
              Match kills &amp; wins ki kamai — JazzCash se nikalein
            </span>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#191C26] p-3.5">
            <span className="block text-xs font-bold text-zinc-300">
              Top-Up Tokens
            </span>
            <span className="font-mono-num mt-1 block text-xl font-extrabold text-white">
              {user.coins.toLocaleString()} Tokens
            </span>
            <span className="mt-1 block text-[11px] font-semibold text-zinc-400">
              Deposit kiye gaye tokens — match join ya dost ko bhejein
            </span>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#191C26] p-3.5">
            <span className="block text-xs font-bold text-zinc-300">
              Bonus Tokens (Free Entry Only)
            </span>
            <span className="font-mono-num mt-1 block text-xl font-extrabold text-amber-300">
              {user.bonusCoins.toLocaleString()} Bonus
            </span>
            <span className="mt-1 block text-[11px] font-semibold text-zinc-400">
              Spin/Streak se free mile — sirf match entry ke liye (withdraw nahi)
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Deposit Form */}
        <section className="arena-edge-glow rounded-2xl border border-white/15 bg-[#13151D] p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white">
                Deposit Tokens (3 Asaan Steps)
              </h2>
              <p className="text-xs font-semibold text-zinc-300">
                Amount chunein, JazzCash par bhejein, aur sirf payment screenshot upload karein
              </p>
            </div>
            <ArrowDownLeft className="h-5 w-5 text-emerald-400" />
          </div>

          <p className="mt-4 text-xs font-extrabold text-amber-300">
            Step 1 · Deposit Amount Chunein (Rs)
          </p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {DEPOSIT_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setDepAmt(amt)}
                className={`font-mono-num min-h-[44px] rounded-xl border text-xs font-extrabold transition-colors ${
                  depAmt === amt
                    ? 'border-[#FF6B00] bg-[#FF6B00] text-white'
                    : 'border-white/10 bg-[#191C26] text-zinc-200 hover:border-white/25'
                }`}
              >
                {amt}
              </button>
            ))}
          </div>

          <p className="mt-4 text-xs font-extrabold text-emerald-400">
            Step 2 · Is Number Par Paisay Bhejein
          </p>
          <div className="mt-2 space-y-2.5">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-[#141E1A] px-4 py-3.5">
              <div>
                <span className="block text-xs font-bold text-emerald-400">
                  Send Rs {depAmt} via{' '}
                  {(siteSettings?.easypaisaNumber || '').trim()
                    ? 'JazzCash'
                    : siteSettings?.jazzcashLabel || 'JazzCash / Easypaisa'}
                </span>
                <span className="font-mono-num text-lg font-extrabold tracking-wide text-white">
                  {siteSettings?.jazzcashNumber || ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onCopy(
                    siteSettings?.jazzcashNumber || '',
                    (siteSettings?.easypaisaNumber || '').trim()
                      ? 'JazzCash Number'
                      : siteSettings?.jazzcashLabel || 'JazzCash / Easypaisa',
                  )
                }
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#13151D] px-3.5 py-1.5 text-xs font-extrabold text-white hover:border-[#FF6B00]"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>

            {(siteSettings?.easypaisaNumber || '').trim() && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-400/35 bg-[#111922] px-4 py-3.5">
                <div>
                  <span className="block text-xs font-bold text-sky-300">
                    Send Rs {depAmt} via Easypaisa
                  </span>
                  <span className="font-mono-num text-lg font-extrabold tracking-wide text-white">
                    {siteSettings.easypaisaNumber}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onCopy(siteSettings.easypaisaNumber, 'Easypaisa Number')
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#13151D] px-3.5 py-1.5 text-xs font-extrabold text-white hover:border-sky-400"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </button>
              </div>
            )}
          </div>

          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-zinc-300">
                {siteSettings.whatsappPrimaryLabel || 'Deposit Help'}:{' '}
                <span className="font-mono-num font-extrabold text-emerald-300">
                  {formatPhoneDisplay(siteSettings.whatsappPrimary)}
                </span>
              </span>
              <a
                href={buildWhatsAppUrl(siteSettings.whatsappPrimary)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 font-extrabold text-emerald-400 hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Chat
              </a>
            </div>

            {(siteSettings?.whatsappSecondary || '').trim() && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-zinc-300">
                  {siteSettings.whatsappSecondaryLabel || 'Support #2'}:{' '}
                  <span className="font-mono-num font-extrabold text-emerald-300">
                    {formatPhoneDisplay(siteSettings.whatsappSecondary)}
                  </span>
                </span>
                <a
                  href={buildWhatsAppUrl(siteSettings.whatsappSecondary)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-extrabold text-emerald-400 hover:underline"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Chat
                </a>
              </div>
            )}
          </div>

          <form onSubmit={handleDepositSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="deposit-file"
                className="block text-xs font-extrabold text-amber-300"
              >
                Step 3 · Payment Screenshot Upload Karein (Lazmi)
              </label>
              <p className="mt-0.5 text-[11px] font-medium text-zinc-400">
                TID likhne ki zaroorat nahi — bas payment ki tasveer (screenshot) select karein.
              </p>
              <label
                htmlFor="deposit-file"
                className="mt-2 flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-white/20 bg-[#191C26] px-4 py-2.5 text-xs text-zinc-300 hover:border-[#FF6B00]"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Upload className="h-4 w-4 shrink-0 text-[#FF7A1A]" />
                  {depFileName ? depFileName : 'Screenshot gallery se chunein...'}
                </span>
                <span className="shrink-0 font-extrabold text-white">Browse</span>
              </label>
              <input
                id="deposit-file"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
              {depPreview && (
                <img
                  src={depPreview}
                  alt="Deposit receipt preview"
                  className="mt-2 h-24 w-auto rounded-lg border border-white/10 object-cover"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={busyAction === 'deposit'}
              className="min-h-[44px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-60"
            >
              {busyAction === 'deposit'
                ? 'Submitting...'
                : `Deposit Request Bhejein (${depAmt} + 15 Bonus Tokens)`}
            </button>
          </form>
        </section>

        {/* Right Stack: Withdraw + Send Coins */}
        <div className="space-y-6 lg:col-span-6">
          {/* Withdraw */}
          <section className="arena-glow-gold rounded-2xl border border-amber-400/40 bg-[#13151D] p-6">
            {/* Prominent Non-Withdrawable Bonus Tokens Header */}
            <div className="mb-4 rounded-xl border border-amber-400/35 bg-[#191C26] p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="text-xs font-extrabold text-amber-300">
                    Bonus Tokens (Non-Withdrawable)
                  </span>
                </div>
                <span className="font-mono-num text-sm font-extrabold text-amber-300">
                  {user.bonusCoins} Tokens
                </span>
              </div>
              <p className="mt-1.5 text-[11px] font-medium leading-relaxed text-zinc-300">
                Free Bonus Tokens sirf tournament entry ke liye hain aur withdraw nahi ho sakte. Sirf matches mein kills aur wins se kamaye gaye PKR withdraw honge.
              </p>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-white">
                  Withdraw PKR
                </h2>
                <p className="text-xs font-semibold text-zinc-300">
                  Available Match/Kill Winnings:{' '}
                  <span className="font-mono-num font-extrabold text-emerald-400">
                    Rs {user.pkr} PKR
                  </span>
                </p>
              </div>
              <ArrowUpRight className="h-5 w-5 text-amber-300" />
            </div>

            <form onSubmit={handleWithdrawSubmit} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="withdraw-number"
                  className="block text-xs font-bold text-zinc-300"
                >
                  JazzCash / Easypaisa Number
                </label>
                <input
                  id="withdraw-number"
                  type="tel"
                  value={wdNum}
                  onChange={(e) => setWdNum(e.target.value)}
                  placeholder="03XX XXXXXXX"
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="withdraw-amount"
                  className="block text-xs font-bold text-zinc-300"
                >
                  Amount (Minimum Rs 50)
                </label>
                <input
                  id="withdraw-amount"
                  type="number"
                  min={50}
                  value={wdAmt}
                  onChange={(e) => setWdAmt(e.target.value)}
                  placeholder="Enter PKR amount"
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busyAction === 'withdraw'}
                className="min-h-[44px] w-full whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-60"
              >
                {busyAction === 'withdraw' ? 'Submitting...' : 'Withdraw Request'}
              </button>
            </form>
          </section>

          {/* Send Coins */}
          <section className="arena-edge-glow rounded-2xl border border-white/15 bg-[#13151D] p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-white">
                  Tokens Bhejein · Token Send
                </h2>
                <p className="text-xs font-medium text-zinc-300">
                  Sirf Top-Up Tokens ({user.coins} available) dost ko send ho sakte hain
                </p>
              </div>
              <Send className="h-5 w-5 text-[#FF7A1A]" />
            </div>

            <form onSubmit={handleSendCoinsSubmit} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="send-recipient"
                    className="block text-xs font-bold text-zinc-300"
                  >
                    Dost ka Number / Gmail
                  </label>
                  <input
                    id="send-recipient"
                    type="text"
                    value={sendTo}
                    onChange={(e) => setSendTo(e.target.value)}
                    placeholder="03XX... or gmail"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="send-amount"
                    className="block text-xs font-bold text-zinc-300"
                  >
                    Top-Up Tokens Amount
                  </label>
                  <input
                    id="send-amount"
                    type="number"
                    min={1}
                    value={sendAmt}
                    onChange={(e) => setSendAmt(e.target.value)}
                    placeholder="e.g. 10"
                    className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busyAction === 'send'}
                className="min-h-[44px] w-full whitespace-nowrap rounded-xl border border-white/15 bg-[#191C26] px-5 py-2.5 text-xs font-extrabold text-white transition-colors hover:border-[#FF6B00] disabled:opacity-60"
              >
                {busyAction === 'send' ? 'Sending...' : 'Token Send Karo'}
              </button>
            </form>
          </section>
        </div>
      </div>

      {/* Recent Transactions */}
      <section className="arena-edge-glow rounded-2xl border border-white/15 bg-[#13151D] p-6">
        <h2 className="font-display text-2xl font-extrabold text-white">
          Haliya Transactions
        </h2>

        {!hasHistory ? (
          <p className="mt-3 text-xs font-medium text-zinc-400">
            Abhi koi transaction nahi hai. Deposits, withdrawals, token transfers, aur match entries yahan nazar ayengi.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-white/10">
            {userDeps.map((d) => (
              <div
                key={d.id}
                className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    Deposit Request ·{' '}
                    <span className="font-mono-num text-emerald-400">
                      +{d.amount} (+{d.bonus} Bonus) Tokens
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {d.tid ? (
                      <>
                        TID: <span className="font-mono-num">{d.tid}</span> ·{' '}
                      </>
                    ) : null}
                    Receipt: {d.fileName} · {d.createdAt}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {d.status === 'Pending' ? (
                    <span className="text-xs font-bold text-amber-300">
                      Pending Admin Review
                    </span>
                  ) : d.status === 'Rejected' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-red-400">
                      <XCircle className="h-3.5 w-3.5" />
                      Rejected
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approved
                    </span>
                  )}
                </div>
              </div>
            ))}

            {userWds.map((w) => (
              <div
                key={w.id}
                className="flex flex-col justify-between gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    Withdrawal ·{' '}
                    <span className="font-mono-num text-amber-300">
                      Rs {w.amount} PKR
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    To <span className="font-mono-num">{w.targetNumber}</span> · {w.createdAt}
                  </p>
                </div>
                {w.status === 'Approved' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approved
                  </span>
                ) : w.status === 'Rejected' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-red-400">
                    <XCircle className="h-3.5 w-3.5" />
                    Rejected (Refunded)
                  </span>
                ) : (
                  <span className="text-xs font-bold text-amber-300">{w.status}</span>
                )}
              </div>
            ))}

            {userTransfers.map((t) => (
              <div
                key={t.id}
                className="flex flex-col justify-between gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    Tokens Sent ·{' '}
                    <span className="font-mono-num text-zinc-200">-{t.amount} Tokens</span>
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    To {t.to} · {t.createdAt}
                  </p>
                </div>
                {t.status === 'Completed' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Completed
                  </span>
                ) : t.status === 'Rejected' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-red-400">
                    <XCircle className="h-3.5 w-3.5" />
                    Rejected (Refunded)
                  </span>
                ) : (
                  <span className="text-xs font-bold text-amber-300">Pending</span>
                )}
              </div>
            ))}

            {userJoins.map((j) => (
              <div
                key={j.id}
                className="flex flex-col justify-between gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    Match Entry · {j.tour}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    <span className="font-mono-num">Entry Fee: {j.entry}</span> · {j.createdAt}
                  </p>
                </div>
                <span className="text-xs font-extrabold text-emerald-400">
                  {j.settled ? `Won Rs ${j.payoutAmount ?? j.prize}` : 'Joined'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

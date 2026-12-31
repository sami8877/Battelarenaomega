import type {Scrim, SiteSettings} from '../types';

export const BRAND_LOGO_URL = '/zero-sports-logo-v3.jpg';
export const DEFAULT_AVATAR_URL = '/src/assets/images/premium_player_dp_1796559467855.jpg';
export const SCRIMS_HERO_IMAGE_URL = '/src/assets/images/premium_arena_hero_1796559467859.jpg';

export const OWNER_EMAIL = 'samiullahasifriaz1@gmail.com';
export const DEFAULT_OWNER_PASSCODE = '00786';
export const DEFAULT_ADMIN2_PASSCODE = '00786';

export const SCRIM_MAX_GROUPS = 12;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  jazzcashNumber: '03462172149',
  jazzcashLabel: 'JazzCash / Easypaisa',
  easypaisaNumber: '',
  whatsappPrimary: '03046667932',
  whatsappPrimaryLabel: 'Owner Support',
  whatsappSecondary: '',
  whatsappSecondaryLabel: 'Admin 2 Support',
};

export function getOrdinalShort(num: number): string {
  const n = Math.floor(num);
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function getGroupLabel(num: number): string {
  return `${getOrdinalShort(num)} Group`;
}

export function isScrimDocType(type?: unknown): boolean {
  const s = String(type || '');
  return s === 'Daily Scrims' || s === 'Scrim' || s === 'League Room';
}

export function formatPhoneDisplay(raw?: string | null): string {
  const safe = typeof raw === 'string' ? raw : '';
  const digits = safe.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('03')) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  return safe.trim();
}

export function buildWhatsAppUrl(raw?: string | null): string {
  const safe = typeof raw === 'string' ? raw : '';
  const digits = safe.replace(/\D/g, '');
  if (!digits) return 'https://wa.me/923046667932';
  const intl = digits.length === 11 && digits.startsWith('0') ? `92${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}`;
}

export const STARTER_SCRIMS: Omit<Scrim, 'id' | 'results' | 'resultsPublished'>[] = [
  {
    name: 'Daily Scrims · 8:00 PM Lobby',
    type: 'Daily Scrims',
    entry: 0,
    prize: 0,
    time: 'Today, 8:00 PM',
    platform: 'Bermuda · Mobile',
    slotsTotal: SCRIM_MAX_GROUPS,
    slotsFilled: 0,
    startAtMs: Date.now() + 2 * 60 * 60 * 1000,
    roomId: '',
    roomPass: '',
    status: 'open',
  },
  {
    name: 'Daily Scrims · 10:00 PM Night',
    type: 'Daily Scrims',
    entry: 0,
    prize: 0,
    time: 'Tonight, 10:00 PM',
    platform: 'Purgatory · Mobile',
    slotsTotal: SCRIM_MAX_GROUPS,
    slotsFilled: 0,
    startAtMs: Date.now() + 4 * 60 * 60 * 1000,
    roomId: '',
    roomPass: '',
    status: 'open',
  },
];

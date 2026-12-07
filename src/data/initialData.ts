import type {ArenaMode, Tournament, WeeklyTask, WheelSegment} from '../types';

export const DEFAULT_AVATAR_URL = '/src/assets/images/premium_player_dp_1796559467855.jpg';
export const PREMIUM_HERO_IMAGE_URL = '/src/assets/images/premium_arena_hero_1796559467859.jpg';

export const DAILY_AD_LIMIT = 5;
export const DAILY_SPIN_LIMIT = 1;

export const MERCHANT_JAZZCASH_NUMBER = '03462172149';
export const MERCHANT_ACCOUNT_LABEL = 'JazzCash / Easypaisa';
export const WHATSAPP_SUPPORT_NUMBER = '03166866847';
export const WHATSAPP_SUPPORT_DISPLAY = '0316-6866847';
export const WHATSAPP_SUPPORT_LINK = 'https://wa.me/923166866847';

export const DEFAULT_BR_PER_KILL = 15;
export const DEFAULT_BR_POSITIONS = [
  350, 200, 120, 80, 60, 50, 40, 35, 35, 30, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

export interface HeroSlide {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  actionLabel: string;
  targetPage: 'home' | 'tasks' | 'wallet';
}

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'deposit',
    image: '/src/assets/images/arena_slide_rewards_1796450747401.jpg',
    title: 'How to Deposit Coins',
    subtitle: 'Send via JazzCash or Easypaisa, upload your payment screenshot, and unlock +15 bonus tokens.',
    actionLabel: 'Open Wallet',
    targetPage: 'wallet',
  },
  {
    id: 'tournaments',
    image: '/src/assets/images/arena_slide_battle_1796450747153.jpg',
    title: 'How to Join a Tournament',
    subtitle: 'Pick Battle Royale, Clash Squad, or Lone Wolf rooms and claim instant room credentials.',
    actionLabel: 'Browse Matches',
    targetPage: 'home',
  },
  {
    id: 'rewards',
    image: '/src/assets/images/arena_slide_squad_1796450747472.jpg',
    title: 'How to Refer & Earn Coins',
    subtitle: 'Invite squadmates with your Omega code and spin daily rewards to build your coin stack.',
    actionLabel: 'Go to Tasks',
    targetPage: 'tasks',
  },
];

export const ARENA_MODES: {
  id: Exclude<ArenaMode, 'All'>;
  title: string;
  caption: string;
}[] = [
  {id: 'BR', title: 'Battle Royale', caption: 'Full Map Matches'},
  {id: 'BR Duo', title: 'BR Duo', caption: '1 Join · Apna + Partner UID'},
  {id: 'CS', title: 'Clash Squad', caption: 'Squad Rooms Ready'},
  {id: 'Lone Wolf', title: 'Lone Wolf', caption: '1v1 / 2v2 Rooms'},
  {id: 'Daily Scrims', title: 'Daily Scrims', caption: 'Custom Scrims'},
];

export const INITIAL_TOURNAMENTS: Omit<Tournament, 'countdownSec'>[] = [
  {
    id: 'lw-head-1',
    name: 'LW 1v1 (HEAD) - 1',
    type: 'Lone Wolf',
    entry: 100,
    prize: 150,
    time: '5 Dec, 12:00 PM',
    platform: 'Mobile Only',
    slotsTotal: 2,
    slotsFilled: 1,
    startAtMs: Date.now() + 3663 * 1000,
    roomId: '88492014',
    roomPass: 'PK11',
  },
  {
    id: 'lw-body-1',
    name: 'LW 1v1 (BODY) - 1',
    type: 'Lone Wolf',
    entry: 100,
    prize: 150,
    time: '5 Dec, 12:10 PM',
    platform: 'Mobile Only',
    slotsTotal: 2,
    slotsFilled: 1,
    startAtMs: Date.now() + 4263 * 1000,
    roomId: '88492188',
    roomPass: 'BODY2',
  },
  {
    id: 'br-bermuda-booyah',
    name: 'BR BERMUDA BOOYAH',
    type: 'BR',
    entry: 100,
    prize: 1000,
    time: 'Today, 8:00 PM',
    platform: 'Mobile Only',
    slotsTotal: 48,
    slotsFilled: 34,
    startAtMs: Date.now() + 11400 * 1000,
    roomId: '71904412',
    roomPass: 'BOOYAH',
    perKill: DEFAULT_BR_PER_KILL,
    positionPrizes: DEFAULT_BR_POSITIONS,
  },
  {
    id: 'cs-1v1-fight',
    name: 'CS 1v1 FIGHT',
    type: 'CS',
    entry: 50,
    prize: 500,
    time: 'Today, 9:00 PM',
    platform: 'Mobile Only',
    slotsTotal: 8,
    slotsFilled: 5,
    startAtMs: Date.now() + 15000 * 1000,
    roomId: '63910055',
    roomPass: 'CS50',
  },
];

export const WEEKLY_TASKS: WeeklyTask[] = [
  {
    id: 'refer-3',
    title: 'Refer 3 friends',
    description: 'Share your Omega code with squadmates',
    xpReward: 15,
    coinReward: 10,
    target: 3,
    type: 'refer',
  },
  {
    id: 'top-1',
    title: 'Get Top 1 in leaderboard',
    description: 'Finish first in an active bracket',
    xpReward: 25,
    coinReward: 30,
    target: 1,
    type: 'leaderboard',
  },
  {
    id: 'win-streak-3',
    title: 'Consecutive win 3 matches',
    description: 'Win three arena matches in a row',
    xpReward: 15,
    coinReward: 15,
    target: 3,
    type: 'streak_wins',
  },
  {
    id: 'join-50',
    title: 'Join 50 tournaments',
    description: 'Enter 50 competitive rooms across any mode',
    xpReward: 30,
    coinReward: 50,
    target: 50,
    type: 'joins',
  },
];

export const WHEEL_SEGMENTS: WheelSegment[] = [
  {label: '+1 Coin', coins: 1, xp: 5, color: '#EA580C'},
  {label: '+5 Coins', coins: 5, xp: 10, color: '#D97706'},
  {label: '+20 XP', coins: 0, xp: 20, color: '#059669'},
  {label: '+3 Coins', coins: 3, xp: 5, color: '#2563EB'},
  {label: '+10 Coins', coins: 10, xp: 15, color: '#7C3AED'},
  {label: 'Try Again', coins: 0, xp: 2, color: '#334155'},
];

export const DEPOSIT_AMOUNTS = [50, 100, 250, 500, 1000];

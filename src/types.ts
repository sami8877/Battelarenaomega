export type PanelMode = 'player' | 'owner' | 'admin2';

export type AppPage = 'login' | 'home' | 'tasks' | 'wallet' | 'profile';

export type ArenaMode =
  | 'All'
  | 'BR'
  | 'BR Duo'
  | 'CS'
  | 'Lone Wolf'
  | 'Solo'
  | 'Duo'
  | 'Daily Scrims';

export type TournamentStatus = 'open' | 'closed' | 'live' | 'ended';

export interface UserAccount {
  uid: string;
  num: string;
  name: string;
  gmail: string;
  coins: number;
  bonusCoins: number;
  pkr: number;
  xp: number;
  inGameUid: string;
  team: string;
  pic: string;
  streakDays: number;
  lastStreakDate: string;
  claimedTasks: string[];
  adClaimsCount: number;
  adClaimsDate: string;
  adClaimsToday: number;
  lastSpinDate: string;
  spinsToday: number;
  wins: number;
  joinsCount: number;
  referralsCount: number;
}

export interface MatchResultEntry {
  joinId: string;
  playerName: string;
  playerInGameUid: string;
  partnerName?: string;
  partnerInGameUid?: string;
  pkrWon: number;
  tokensSent: number;
  won: boolean;
}

export interface Tournament {
  id: string;
  name: string;
  type: Exclude<ArenaMode, 'All'>;
  entry: number;
  prize: number;
  time: string;
  platform: string;
  slotsTotal: number;
  slotsFilled: number;
  startAtMs: number;
  countdownSec: number;
  roomId: string;
  roomPass: string;
  status?: TournamentStatus;
  perKill?: number;
  positionPrizes?: number[];
  results?: MatchResultEntry[];
  resultsPublished?: boolean;
}

export interface DepositRequest {
  id: string;
  playerUid: string;
  num: string;
  playerName: string;
  amount: number;
  bonus: number;
  tid?: string;
  fileName: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
}

export interface WithdrawRequest {
  id: string;
  playerUid: string;
  num: string;
  playerName: string;
  targetNumber: string;
  amount: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
}

export interface CoinTransfer {
  id: string;
  fromUid: string;
  fromNum: string;
  fromName: string;
  to: string;
  amount: number;
  status: 'Pending' | 'Completed' | 'Rejected';
  createdAt: string;
}

export interface JoinedTournament {
  id: string;
  playerUid: string;
  num: string;
  playerName: string;
  playerInGameUid?: string;
  partnerName?: string;
  partnerInGameUid?: string;
  tourId: string;
  tour: string;
  type: Exclude<ArenaMode, 'All'>;
  entry: number;
  prize: number;
  time: string;
  roomId: string;
  roomPass: string;
  settled: boolean;
  payoutAmount?: number;
  payoutTokens?: number;
  createdAt: string;
}

export interface WeeklyTask {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  coinReward: number;
  target: number;
  type: 'refer' | 'leaderboard' | 'streak_wins' | 'joins';
}

export interface WheelSegment {
  label: string;
  coins: number;
  xp: number;
  color: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

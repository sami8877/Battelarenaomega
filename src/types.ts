export type PanelMode = 'player' | 'owner' | 'admin2';

export type AppPage = 'login' | 'home' | 'squad' | 'leaderboard' | 'tasks' | 'wallet' | 'profile';

export type ArenaMode =
  | 'All'
  | 'BR'
  | 'BR Duo'
  | 'CS'
  | 'Lone Wolf'
  | 'League Room'
  | 'Scrim'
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
  teamName?: string;
  partnerName?: string;
  partnerInGameUid?: string;
  groupNumber?: number;
  rank?: number;
  pkrWon: number;
  tokensSent: number;
  won: boolean;
}

export interface TournamentParticipant {
  teamKey: string;
  tourId: string;
  playerUid: string;
  ign: string;
  teamName: string;
  groupNumber?: number;
  playerInGameUid?: string;
  partnerName?: string;
  createdAt: string;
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
  teamName?: string;
  teamKey?: string;
  groupNumber?: number;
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

export interface LeaderboardEntry {
  uid: string;
  name: string;
  pic: string;
  team: string;
  wins: number;
  xp: number;
  pkrWon: number;
}

export interface CancelRequest {
  id: string;
  joinId: string;
  tourId: string;
  tourName: string;
  playerUid: string;
  playerName: string;
  playerInGameUid: string;
  num: string;
  entry: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
}

export type PlayerRole = 'Sniper' | 'Supporter' | 'Primary' | 'Nader' | 'IGL';

export type SquadPostMode = 'League Room' | 'Scrim' | 'BR' | 'BR Duo' | 'CS' | 'Lone Wolf';

export interface SquadPost {
  id: string;
  authorUid: string;
  authorName: string;
  inGameUid: string;
  squadName: string;
  role: PlayerRole;
  mode: SquadPostMode;
  playersNeeded: number;
  whatsapp: string;
  note: string;
  status: 'Open' | 'Filled';
  interestedCount: number;
  createdAt: string;
  createdAtMs: number;
}

export interface SiteSettings {
  jazzcashNumber: string;
  jazzcashLabel: string;
  easypaisaNumber: string;
  whatsappPrimary: string;
  whatsappPrimaryLabel: string;
  whatsappSecondary: string;
  whatsappSecondaryLabel: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

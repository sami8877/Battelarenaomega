export type PanelMode = 'player' | 'admin2' | 'owner';

export type AppPage = 'scrims' | 'profile';

export type ScrimStatus = 'open' | 'closed' | 'live' | 'ended';

export interface PlayerAccount {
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
  wins: number;
  joinsCount: number;
}

export interface ScrimGroupSlot {
  groupNumber: number;
  tourId: string;
  playerUid: string;
  teamKey: string;
  teamName: string;
  ign: string;
}

export interface ScrimResultEntry {
  joinId: string;
  groupNumber?: number;
  rank: number;
  teamName: string;
  playerName: string;
  playerInGameUid?: string;
  kills?: number;
  pkrWon: number;
  tokensSent: number;
  won: boolean;
}

export interface Scrim {
  id: string;
  name: string;
  type: 'Daily Scrims' | 'Scrim' | 'League Room';
  entry: number;
  prize: number;
  time: string;
  platform: string;
  slotsTotal: number;
  slotsFilled: number;
  startAtMs: number;
  roomId: string;
  roomPass: string;
  status: ScrimStatus;
  results: ScrimResultEntry[];
  resultsPublished: boolean;
}

export interface ScrimJoin {
  id: string;
  playerUid: string;
  num: string;
  playerName: string;
  playerInGameUid?: string;
  teamName: string;
  teamKey: string;
  groupNumber: number;
  tourId: string;
  tour: string;
  type: 'Daily Scrims' | 'Scrim' | 'League Room';
  entry: number;
  prize: number;
  time: string;
  roomId: string;
  roomPass: string;
  settled: boolean;
  createdAt: string;
}

export interface AdminRecord {
  uid: string;
  email: string;
  createdAt: string;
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

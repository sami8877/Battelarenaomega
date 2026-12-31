import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DAILY_AD_LIMIT,
  DAILY_SPIN_LIMIT,
  DEFAULT_AVATAR_URL,
  DEFAULT_SITE_SETTINGS,
  GROUP_MATCH_MAX_SLOTS,
  INITIAL_TOURNAMENTS,
  isGroupMatchType,
  WEEKLY_TASKS,
} from '../data/initialData';
import {auth, db, googleProvider, handleFirestoreError, OperationType} from '../firebase';
import type {
  CoinTransfer,
  DepositRequest,
  JoinedTournament,
  LeaderboardEntry,
  MatchResultEntry,
  PlayerRole,
  SiteSettings,
  SquadPost,
  SquadPostMode,
  ToastMessage,
  Tournament,
  TournamentStatus,
  UserAccount,
  WheelSegment,
  WithdrawRequest,
} from '../types';

const OWNER_EMAIL = 'samiullahasifriaz1@gmail.com';

function formatTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toLocaleString();
  }
  if (typeof val === 'string') return val;
  return 'Just now';
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

function makeTeamLockKey(raw: string): string {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  const ascii = normalized
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `${ascii || 'team'}_${hex}`;
}

function isPermissionDeniedError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code)
      : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    code.includes('permission-denied') ||
    msg.toLowerCase().includes('missing or insufficient permissions')
  );
}

const SECOND_ADMIN_SESSION_KEY = 'battle_arena_admin2_uid';

export function useArenaStore() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isSecondAdminDoc, setIsSecondAdminDoc] = useState(false);
  const [secondAdminBlocked, setSecondAdminBlocked] = useState(false);
  const [secondAdminUnlocked, setSecondAdminUnlocked] = useState(false);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [allPlayers, setAllPlayers] = useState<UserAccount[]>([]);

  const [toursRaw, setToursRaw] = useState<Omit<Tournament, 'countdownSec'>[]>([]);
  const [toursLoaded, setToursLoaded] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [deps, setDeps] = useState<DepositRequest[]>([]);
  const [wds, setWds] = useState<WithdrawRequest[]>([]);
  const [transfers, setTransfers] = useState<CoinTransfer[]>([]);
  const [joins, setJoins] = useState<JoinedTournament[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [needPlayers, setNeedPlayers] = useState<SquadPost[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const lastLeaderboardSyncKeyRef = useRef<string>('');
  const actionLocksRef = useRef<Set<string>>(new Set());

  const runWithLock = useCallback(
    async <T,>(key: string, task: () => Promise<T>): Promise<T | null> => {
      if (actionLocksRef.current.has(key)) {
        return null;
      }
      actionLocksRef.current.add(key);
      try {
        return await task();
      } finally {
        actionLocksRef.current.delete(key);
      }
    },
    [],
  );

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    setToast({id: Date.now(), text, tone});
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Local UI countdown tick (does not write to Firestore)
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Auth listener with safety fallback so the app never hangs on restricted networks/iframes
  useEffect(() => {
    const authFallbackTimer = window.setTimeout(() => {
      setAuthReady(true);
      setProfileLoaded(true);
    }, 4000);

    const unsubscribe = onAuthStateChanged(
      auth,
      (fbUser) => {
        window.clearTimeout(authFallbackTimer);
        setFirebaseUser(fbUser);
        if (!fbUser) {
          setIsSecondAdminDoc(false);
          setSecondAdminBlocked(false);
          setSecondAdminUnlocked(false);
          setAllPlayers([]);
          setUser(null);
          setProfileLoaded(true);
          setAuthReady(true);
          return;
        }

        try {
          const savedUid = window.sessionStorage.getItem(SECOND_ADMIN_SESSION_KEY);
          setSecondAdminUnlocked(savedUid === fbUser.uid);
        } catch {
          setSecondAdminUnlocked(false);
        }
        setProfileLoaded(false);
        setAuthReady(true);
      },
      (error) => {
        window.clearTimeout(authFallbackTimer);
        console.warn('Auth state listener warning:', error);
        setUser(null);
        setProfileLoaded(true);
        setAuthReady(true);
      },
    );
    return () => {
      window.clearTimeout(authFallbackTimer);
      unsubscribe();
    };
  }, []);

  const uid = firebaseUser?.uid || '';
  const emailVerified = Boolean(
    firebaseUser &&
      (firebaseUser.emailVerified ||
        firebaseUser.providerData.some((p) => p.providerId === 'google.com')),
  );
  const isOwner = Boolean(
    firebaseUser?.emailVerified && firebaseUser?.email?.toLowerCase() === OWNER_EMAIL,
  );
  const isStaffAdmin = Boolean(isSecondAdminDoc && !secondAdminBlocked);
  const isSecondAdminSessionActive = Boolean(
    isOwner || (isStaffAdmin && secondAdminUnlocked),
  );
  const isAdmin = isOwner || isStaffAdmin;

  // Live subscription to public Owner-controlled payment & contact numbers
  useEffect(() => {
    const contactPath = 'settings/siteContact';
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'siteContact'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setSiteSettings({
            jazzcashNumber:
              typeof data.jazzcashNumber === 'string' && data.jazzcashNumber.trim()
                ? data.jazzcashNumber.trim()
                : DEFAULT_SITE_SETTINGS.jazzcashNumber,
            jazzcashLabel:
              typeof data.jazzcashLabel === 'string' && data.jazzcashLabel.trim()
                ? data.jazzcashLabel.trim()
                : DEFAULT_SITE_SETTINGS.jazzcashLabel,
            easypaisaNumber:
              typeof data.easypaisaNumber === 'string' ? data.easypaisaNumber.trim() : '',
            whatsappPrimary:
              typeof data.whatsappPrimary === 'string' && data.whatsappPrimary.trim()
                ? data.whatsappPrimary.trim()
                : DEFAULT_SITE_SETTINGS.whatsappPrimary,
            whatsappPrimaryLabel:
              typeof data.whatsappPrimaryLabel === 'string' && data.whatsappPrimaryLabel.trim()
                ? data.whatsappPrimaryLabel.trim()
                : DEFAULT_SITE_SETTINGS.whatsappPrimaryLabel,
            whatsappSecondary:
              typeof data.whatsappSecondary === 'string' ? data.whatsappSecondary.trim() : '',
            whatsappSecondaryLabel:
              typeof data.whatsappSecondaryLabel === 'string' && data.whatsappSecondaryLabel.trim()
                ? data.whatsappSecondaryLabel.trim()
                : DEFAULT_SITE_SETTINGS.whatsappSecondaryLabel,
          });
        } else {
          setSiteSettings(DEFAULT_SITE_SETTINGS);
        }
      },
      (error) => {
        console.warn(`Unable to load ${contactPath}`, error);
      },
    );
    return unsubscribe;
  }, []);

  // Live subscription to Second Admin block status
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setSecondAdminBlocked(false);
      return;
    }
    const statusPath = 'settings/secondAdminStatus';
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'secondAdminStatus'),
      (snap) => {
        if (snap.exists()) {
          setSecondAdminBlocked(Boolean(snap.data().blocked));
        } else {
          setSecondAdminBlocked(false);
        }
      },
      (error) => {
        console.warn(`Unable to load ${statusPath}:`, error);
        setSecondAdminBlocked(false);
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified]);

  // Live subscription to current user's Second Admin registration doc
  useEffect(() => {
    if (!authReady || !uid || !emailVerified || isOwner) {
      setIsSecondAdminDoc(false);
      return;
    }
    const adminPath = `admins/${uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'admins', uid),
      (snap) => {
        setIsSecondAdminDoc(snap.exists());
      },
      (error) => {
        console.warn(`Unable to load ${adminPath}:`, error);
        setIsSecondAdminDoc(false);
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified, isOwner]);

  // One-time initialization of Second Admin settings when Owner signs in (never inside onSnapshot)
  useEffect(() => {
    if (!authReady || !uid || !isOwner) return;
    let cancelled = false;
    void (async () => {
      try {
        const [statusSnap, secretSnap] = await Promise.all([
          getDoc(doc(db, 'settings', 'secondAdminStatus')),
          getDoc(doc(db, 'settings', 'secondAdminSecret')),
        ]);
        if (cancelled) return;
        if (!statusSnap.exists()) {
          await setDoc(doc(db, 'settings', 'secondAdminStatus'), {
            blocked: false,
            updatedAt: serverTimestamp(),
          });
        }
        if (!secretSnap.exists() || secretSnap.data().passcode === '82600') {
          await setDoc(doc(db, 'settings', 'secondAdminSecret'), {
            passcode: '123456',
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-blocking fallback: firestore.rules defaults unblocked + 123456 if absent
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, isOwner]);

  // Owner-only live players directory (for player count + direct token/coin top-up)
  useEffect(() => {
    if (!authReady || !uid || !isOwner) {
      setAllPlayers([]);
      return;
    }
    const q = query(collection(db, 'players'), limit(500));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: UserAccount[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: String(d.uid || docSnap.id),
            num: String(d.num || ''),
            name: String(d.name || 'Player'),
            gmail: String(d.gmail || ''),
            coins: Number(d.coins ?? 0),
            bonusCoins: Number(d.bonusCoins ?? 0),
            pkr: Number(d.pkr ?? 0),
            xp: Number(d.xp ?? 0),
            inGameUid: String(d.inGameUid || ''),
            team: String(d.team || ''),
            pic: String(d.pic || DEFAULT_AVATAR_URL),
            streakDays: Number(d.streakDays ?? 0),
            lastStreakDate: String(d.lastStreakDate || ''),
            claimedTasks: Array.isArray(d.claimedTasks)
              ? d.claimedTasks.map(String)
              : [],
            adClaimsCount: Number(d.adClaimsCount ?? 0),
            adClaimsDate: String(d.adClaimsDate || ''),
            adClaimsToday: Number(d.adClaimsToday ?? 0),
            lastSpinDate: String(d.lastSpinDate || ''),
            spinsToday: Number(d.spinsToday ?? 0),
            wins: Number(d.wins ?? 0),
            joinsCount: Number(d.joinsCount ?? 0),
            referralsCount: Number(d.referralsCount ?? 0),
          };
        });
        setAllPlayers(list);
      },
      (error) => {
        console.warn('Players listener warning:', error);
      },
    );
    return unsubscribe;
  }, [authReady, uid, isOwner]);

  // Player profile subscription (server-verified fallback prevents false logout/missing ID on resume)
  useEffect(() => {
    if (!authReady || !uid) return;
    if (!emailVerified) {
      setUser(null);
      setProfileLoaded(true);
      return;
    }
    let active = true;
    const profileFallbackTimer = window.setTimeout(() => {
      if (active) setProfileLoaded(true);
    }, 5000);
    const playerRef = doc(db, 'players', uid);

    const mapPlayerDoc = (d: Record<string, unknown>): UserAccount => ({
      uid: String(d.uid || uid),
      num: String(d.num || ''),
      name: String(d.name || 'Player'),
      gmail: String(d.gmail || firebaseUser?.email || ''),
      coins: Number(d.coins ?? 0),
      bonusCoins: Number(d.bonusCoins ?? 0),
      pkr: Number(d.pkr ?? 0),
      xp: Number(d.xp ?? 0),
      inGameUid: String(d.inGameUid || ''),
      team: String(d.team || ''),
      pic: String(d.pic || DEFAULT_AVATAR_URL),
      streakDays: Number(d.streakDays ?? 0),
      lastStreakDate: String(d.lastStreakDate || ''),
      claimedTasks: Array.isArray(d.claimedTasks) ? d.claimedTasks.map(String) : [],
      adClaimsCount: Number(d.adClaimsCount ?? 0),
      adClaimsDate: String(d.adClaimsDate || ''),
      adClaimsToday: Number(d.adClaimsToday ?? 0),
      lastSpinDate: String(d.lastSpinDate || ''),
      spinsToday: Number(d.spinsToday ?? 0),
      wins: Number(d.wins ?? 0),
      joinsCount: Number(d.joinsCount ?? 0),
      referralsCount: Number(d.referralsCount ?? 0),
    });

    const unsubscribe = onSnapshot(
      playerRef,
      async (snap) => {
        if (!active) return;
        if (snap.exists()) {
          setUser(mapPlayerDoc(snap.data()));
          setProfileLoaded(true);
          return;
        }
        try {
          const serverSnap = await getDocFromServer(playerRef);
          if (!active) return;
          if (serverSnap.exists()) {
            setUser(mapPlayerDoc(serverSnap.data()));
            setProfileLoaded(true);
            return;
          }

          // Direct 1-tap entry: auto-create Cloud Player profile on first Google Sign-In
          const email = (firebaseUser?.email || '').trim().slice(0, 120);
          const fallbackName =
            (firebaseUser?.displayName || email.split('@')[0] || 'Arena Player')
              .trim()
              .slice(0, 60) || 'Arena Player';
          if (email) {
            await setDoc(playerRef, {
              uid,
              num: '',
              name: fallbackName,
              gmail: email,
              coins: 0,
              bonusCoins: 15,
              pkr: 0,
              xp: 0,
              inGameUid: '',
              team: '',
              pic: DEFAULT_AVATAR_URL,
              streakDays: 3,
              lastStreakDate: '',
              claimedTasks: [],
              adClaimsCount: 0,
              adClaimsDate: '',
              adClaimsToday: 0,
              lastSpinDate: '',
              spinsToday: 0,
              wins: 0,
              joinsCount: 0,
              referralsCount: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            notify(`Welcome ${fallbackName} — 15 Bonus Tokens credit ho gaye!`, 'success');
            return;
          }
        } catch {
          // Fall back cleanly if offline or interrupted
        }
        if (!active) return;
        setUser(null);
        setProfileLoaded(true);
      },
      (error) => {
        console.warn('Profile snapshot warning:', error);
        setProfileLoaded(true);
      },
    );
    return () => {
      active = false;
      window.clearTimeout(profileFallbackTimer);
      unsubscribe();
    };
  }, [authReady, uid, emailVerified, firebaseUser?.email]);

  // Public PII-free Leaderboard subscription
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setLeaderboard([]);
      return;
    }
    const q = query(
      collection(db, 'leaderboard'),
      orderBy('wins', 'desc'),
      limit(50),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: LeaderboardEntry[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              uid: String(d.uid || docSnap.id),
              name: String(d.name || 'Player'),
              pic: String(d.pic || DEFAULT_AVATAR_URL),
              team: String(d.team || ''),
              wins: Number(d.wins ?? 0),
              xp: Number(d.xp ?? 0),
              pkrWon: Number(d.pkrWon ?? 0),
            };
          })
          .filter((entry) => entry.wins > 0)
          .sort((a, b) => {
            if (b.wins !== a.wins) return b.wins - a.wins;
            if (b.pkrWon !== a.pkrWon) return b.pkrWon - a.pkrWon;
            return b.xp - a.xp;
          });
        setLeaderboard(list);
      },
      (error) => {
        console.warn('Leaderboard listener warning:', error);
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified]);

  // Sync current player's safe stats to public leaderboard ONLY if verified match winner (wins > 0)
  useEffect(() => {
    if (!authReady || !uid || !emailVerified || !user) return;
    if (user.wins <= 0) return;

    const picUrl = (user.pic || DEFAULT_AVATAR_URL).slice(0, 44000);
    const teamStr = (user.team || '').slice(0, 60);
    const syncKey = `${uid}|${user.name}|${picUrl.length}|${teamStr}|${user.wins}|${user.xp}|${user.pkr}`;
    if (lastLeaderboardSyncKeyRef.current === syncKey) return;

    const existing = leaderboard.find((e) => e.uid === uid);
    if (
      existing &&
      existing.name === user.name &&
      existing.team === teamStr &&
      existing.wins === user.wins &&
      existing.xp === user.xp &&
      existing.pkrWon === user.pkr &&
      existing.pic === picUrl
    ) {
      lastLeaderboardSyncKeyRef.current = syncKey;
      return;
    }

    lastLeaderboardSyncKeyRef.current = syncKey;
    const syncedPkrWon = existing
      ? Math.min(existing.pkrWon, Math.max(0, Math.floor(user.pkr)))
      : Math.max(0, Math.floor(user.pkr));
    void setDoc(doc(db, 'leaderboard', uid), {
      uid,
      name: user.name.slice(0, 60) || 'Player',
      pic: picUrl,
      team: teamStr,
      wins: Math.max(1, Math.floor(user.wins)),
      xp: Math.max(0, Math.floor(user.xp)),
      pkrWon: syncedPkrWon,
      updatedAt: serverTimestamp(),
    }).catch(() => {
      // Non-blocking retry on next state update
      lastLeaderboardSyncKeyRef.current = '';
    });
  }, [authReady, uid, emailVerified, user, leaderboard]);

  // Need Player role recruitment subscription
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setNeedPlayers([]);
      return;
    }
    const q = query(collection(db, 'needPlayers'), limit(60));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: SquadPost[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const createdAtMs =
              d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : 0;
            return {
              id: String(d.id || docSnap.id),
              authorUid: String(d.authorUid || ''),
              authorName: String(d.authorName || 'Player'),
              inGameUid: String(d.inGameUid || ''),
              squadName: String(d.squadName || ''),
              role: (d.role || 'Primary') as PlayerRole,
              mode: (d.mode || 'League Room') as SquadPostMode,
              playersNeeded: Math.min(4, Math.max(1, Number(d.playersNeeded ?? 1))),
              whatsapp: String(d.whatsapp || ''),
              note: String(d.note || ''),
              status: (d.status === 'Filled' ? 'Filled' : 'Open') as SquadPost['status'],
              interestedCount: Math.max(0, Number(d.interestedCount ?? 0)),
              createdAt: formatTimestamp(d.createdAt),
              createdAtMs,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setNeedPlayers(list);
      },
      (error) => {
        console.warn('NeedPlayers listener warning:', error);
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified]);

  // Tournaments subscription
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setToursRaw([]);
      setToursLoaded(false);
      return;
    }
    const q = query(collection(db, 'tournaments'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: Omit<Tournament, 'countdownSec'>[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            name: String(d.name || 'Tournament'),
            type: (d.type || 'Lone Wolf') as Tournament['type'],
            entry: Number(d.entry ?? 0),
            prize: Number(d.prize ?? 0),
            time: String(d.time || ''),
            platform: String(d.platform || 'Mobile Only'),
            slotsTotal: Number(d.slotsTotal ?? 2),
            slotsFilled: Number(d.slotsFilled ?? 0),
            startAtMs: Number(d.startAtMs ?? Date.now() + 3600000),
            roomId: String(d.roomId || ''),
            roomPass: String(d.roomPass || ''),
            status: (d.status || 'open') as TournamentStatus,
            perKill: typeof d.perKill === 'number' ? Number(d.perKill) : undefined,
            positionPrizes: Array.isArray(d.positionPrizes)
              ? d.positionPrizes.map(Number)
              : undefined,
            results: Array.isArray(d.results)
              ? d.results.map((r: Record<string, unknown>) => ({
                  joinId: String(r.joinId || ''),
                  playerName: String(r.playerName || 'Player'),
                  playerInGameUid: String(r.playerInGameUid || ''),
                  teamName: r.teamName ? String(r.teamName) : undefined,
                  partnerName: r.partnerName ? String(r.partnerName) : undefined,
                  partnerInGameUid: r.partnerInGameUid ? String(r.partnerInGameUid) : undefined,
                  groupNumber:
                    typeof r.groupNumber === 'number' && Number.isFinite(r.groupNumber) && r.groupNumber >= 1
                      ? Math.floor(r.groupNumber)
                      : undefined,
                  rank:
                    typeof r.rank === 'number' && Number.isFinite(r.rank) && r.rank > 0
                      ? Math.floor(r.rank)
                      : undefined,
                  pkrWon: Number(r.pkrWon ?? 0),
                  tokensSent: Number(r.tokensSent ?? 0),
                  won: Boolean(r.won),
                }))
              : undefined,
            resultsPublished: Boolean(d.resultsPublished),
          };
        });
        setToursRaw(list);
        setToursLoaded(true);
      },
      (error) => {
        console.warn('Tournaments listener warning:', error);
        setToursLoaded(true);
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified]);

  // Joins subscription (admin sees all, player sees own)
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setJoins([]);
      return;
    }
    const q = isAdmin
      ? query(collection(db, 'joins'), limit(100))
      : query(collection(db, 'joins'), where('playerUid', '==', uid), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: JoinedTournament[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            playerUid: String(d.playerUid || ''),
            num: String(d.num || ''),
            playerName: String(d.playerName || 'Player'),
            playerInGameUid: d.playerInGameUid ? String(d.playerInGameUid) : undefined,
            teamName: d.teamName ? String(d.teamName) : undefined,
            teamKey: d.teamKey ? String(d.teamKey) : undefined,
            groupNumber:
              typeof d.groupNumber === 'number' && Number.isFinite(d.groupNumber) && d.groupNumber >= 1
                ? Math.floor(d.groupNumber)
                : undefined,
            partnerName: d.partnerName ? String(d.partnerName) : undefined,
            partnerInGameUid: d.partnerInGameUid ? String(d.partnerInGameUid) : undefined,
            tourId: String(d.tourId || ''),
            tour: String(d.tour || ''),
            type: (d.type || 'Lone Wolf') as JoinedTournament['type'],
            entry: Number(d.entry ?? 0),
            prize: Number(d.prize ?? 0),
            time: String(d.time || ''),
            roomId: String(d.roomId || ''),
            roomPass: String(d.roomPass || ''),
            settled: Boolean(d.settled),
            payoutAmount:
              typeof d.payoutAmount === 'number' ? Number(d.payoutAmount) : undefined,
            payoutTokens:
              typeof d.payoutTokens === 'number' ? Number(d.payoutTokens) : undefined,
            createdAt: formatTimestamp(d.createdAt),
          };
        });
        setJoins(list);
      },
      (error) => {
        console.warn('Joins listener warning:', error);
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified, isAdmin]);

  // Deposits subscription (Owner sees all; Second Admin & players only see own)
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setDeps([]);
      return;
    }
    const q = isOwner
      ? query(collection(db, 'deposits'), limit(100))
      : query(collection(db, 'deposits'), where('playerUid', '==', uid), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: DepositRequest[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            playerUid: String(d.playerUid || ''),
            num: String(d.num || ''),
            playerName: String(d.playerName || 'Player'),
            amount: Number(d.amount ?? 0),
            bonus: Number(d.bonus ?? 15),
            tid: d.tid ? String(d.tid) : undefined,
            fileName: String(d.fileName || ''),
            status: (d.status || 'Pending') as DepositRequest['status'],
            createdAt: formatTimestamp(d.createdAt),
          };
        });
        setDeps(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'deposits');
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified, isOwner]);

  // Withdrawals subscription (Owner sees all; Second Admin & players only see own)
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setWds([]);
      return;
    }
    const q = isOwner
      ? query(collection(db, 'withdrawals'), limit(100))
      : query(collection(db, 'withdrawals'), where('playerUid', '==', uid), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: WithdrawRequest[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            playerUid: String(d.playerUid || ''),
            num: String(d.num || ''),
            playerName: String(d.playerName || 'Player'),
            targetNumber: String(d.targetNumber || ''),
            amount: Number(d.amount ?? 0),
            status: (d.status || 'Pending') as WithdrawRequest['status'],
            createdAt: formatTimestamp(d.createdAt),
          };
        });
        setWds(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'withdrawals');
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified, isOwner]);

  // Transfers subscription (Owner sees all; players see own)
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setTransfers([]);
      return;
    }
    const q = isOwner
      ? query(collection(db, 'transfers'), limit(100))
      : query(collection(db, 'transfers'), where('fromUid', '==', uid), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: CoinTransfer[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            fromUid: String(d.fromUid || ''),
            fromNum: String(d.fromNum || ''),
            fromName: String(d.fromName || 'Player'),
            to: String(d.to || ''),
            amount: Number(d.amount ?? 0),
            status: (d.status || 'Pending') as CoinTransfer['status'],
            createdAt: formatTimestamp(d.createdAt),
          };
        });
        setTransfers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'transfers');
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified, isOwner]);

  const tours: Tournament[] = toursRaw.map((t) => ({
    ...t,
    countdownSec: Math.max(0, Math.floor((t.startAtMs - nowMs) / 1000)),
  }));

  const visibleJoins = useMemo(() => {
    if (!toursLoaded) return joins;
    const activeIds = new Set(toursRaw.map((t) => t.id));
    return joins.filter((j) => activeIds.has(j.tourId));
  }, [joins, toursLoaded, toursRaw]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Google account verified.', 'success');
      return true;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as {code?: unknown}).code)
          : '';
      if (
        code.includes('popup-blocked') ||
        code.includes('operation-not-supported')
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return true;
        } catch (redirectErr) {
          const rMsg =
            redirectErr instanceof Error
              ? redirectErr.message
              : 'Google sign-in failed.';
          notify(rMsg, 'warning');
          return false;
        }
      }
      const msg = err instanceof Error ? err.message : 'Google sign-in cancelled.';
      notify(msg, 'warning');
      return false;
    }
  }, [notify]);

  const completeOnboarding = useCallback(
    async (params: {num: string; name: string; inGameUid?: string; team?: string}) => {
      if (!firebaseUser) return false;
      const num = params.num.replace(/\s+/g, '').trim();
      const name = params.name.trim().slice(0, 60);
      const email = (firebaseUser.email || '').trim().slice(0, 120);

      if (!/^[0-9+]{10,20}$/.test(num)) {
        notify('Enter a valid 11-digit mobile number (03XX XXXXXXX).', 'warning');
        return false;
      }
      if (!name) {
        notify('Enter your in-game player name.', 'warning');
        return false;
      }

      const playerRef = doc(db, 'players', firebaseUser.uid);
      const path = `players/${firebaseUser.uid}`;
      try {
        const existingSnap = await getDocFromServer(playerRef).catch(() => null);
        if (existingSnap && existingSnap.exists()) {
          notify('Welcome back! Apki purani ID aur wallet safe hai.', 'success');
          return true;
        }

        await setDoc(playerRef, {
          uid: firebaseUser.uid,
          num,
          name,
          gmail: email,
          coins: 0,
          bonusCoins: 15,
          pkr: 0,
          xp: 0,
          inGameUid: (params.inGameUid || '').trim().slice(0, 60),
          team: (params.team || '').trim().slice(0, 60),
          pic: DEFAULT_AVATAR_URL,
          streakDays: 3,
          lastStreakDate: '',
          claimedTasks: [],
          adClaimsCount: 0,
          adClaimsDate: '',
          adClaimsToday: 0,
          lastSpinDate: '',
          spinsToday: 0,
          wins: 0,
          joinsCount: 0,
          referralsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(`Welcome ${name} — 15 Bonus Tokens credited for matches!`, 'success');
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [firebaseUser, notify],
  );

  const logout = useCallback(async () => {
    try {
      window.sessionStorage.removeItem(SECOND_ADMIN_SESSION_KEY);
    } catch {
      // Ignore storage access errors
    }
    setSecondAdminUnlocked(false);
    await signOut(auth);
    notify('Signed out of Zero E-Sports Official.', 'info');
  }, [notify]);

  const joinTournament = useCallback(
    async (
      tourId: string,
      details?: {
        playerName?: string;
        playerInGameUid?: string;
        teamName?: string;
        groupNumber?: number;
        partnerName?: string;
        partnerInGameUid?: string;
      },
    ): Promise<JoinedTournament | null> => {
      if (!user || !firebaseUser) return null;
      return await runWithLock(`join:${tourId}`, async () => {
        const tour = tours.find((t) => t.id === tourId);
        if (!tour) return null;

        const existingJoin = joins.find(
          (j) => j.playerUid === user.uid && j.tourId === tour.id,
        );
        if (existingJoin) {
          notify(`Already joined ${tour.name}. Room details khol rahe hain.`, 'info');
          return existingJoin;
        }

        const isGroupMatch = isGroupMatchType(tour.type);
        const maxAllowedSlots = isGroupMatch
          ? Math.min(GROUP_MATCH_MAX_SLOTS, tour.slotsTotal)
          : tour.slotsTotal;

        const tourStatus = tour.status || 'open';
        if (tourStatus !== 'open') {
          notify(
            tourStatus === 'live'
              ? 'Yeh match LIVE start ho chuka hai — ab join nahi ho sakta.'
              : isGroupMatch
                ? 'Is match ke 12 groups close ho chuke hain — ab koi aur join nahi kar sakta.'
                : 'Is match ki registration close ho chuki hai.',
            'warning',
          );
          return null;
        }

        if (tour.slotsFilled >= maxAllowedSlots) {
          notify(
            isGroupMatch
              ? 'All 12 Groups full ho chuke hain — registration close hai!'
              : 'Is tournament ke slots full ho chuke hain.',
            'warning',
          );
          return null;
        }

        const cleanPlayerName = (details?.playerName || user.name || 'Player').trim().slice(0, 60);
        const cleanPlayerUid = (details?.playerInGameUid || '').trim().slice(0, 60);
        const cleanTeamName = (details?.teamName || '').trim().slice(0, 60);
        const cleanPartnerName = (details?.partnerName || '').trim().slice(0, 60);
        const cleanPartnerUid = (details?.partnerInGameUid || '').trim().slice(0, 60);
        const selectedGroup = isGroupMatch
          ? Math.floor(Number(details?.groupNumber ?? 0))
          : 0;

        if (!cleanPlayerName || !cleanTeamName || !cleanPlayerUid) {
          notify(
            isGroupMatch
              ? 'Join karne ke liye IGL Name, Team Name aur Game UID zaroori hain.'
              : 'Participate karne ke liye IGN (Game Name), Team Name aur Game UID zaroori hain.',
            'warning',
          );
          return null;
        }

        if (isGroupMatch && (!Number.isInteger(selectedGroup) || selectedGroup < 1 || selectedGroup > GROUP_MATCH_MAX_SLOTS)) {
          notify('Apni team ke liye Group 1 se 12 mein se ek khali Group chunein.', 'warning');
          return null;
        }

        const isDuoMode = tour.type === 'BR Duo' || tour.type === 'Duo';
        if (isDuoMode && (!cleanPartnerName || !cleanPartnerUid)) {
          notify('BR Duo ke liye apne saathi (partner) ka Name aur In-Game UID bhi darj karein.', 'warning');
          return null;
        }

        const teamKey = makeTeamLockKey(cleanTeamName);
        const participantRef = doc(db, 'tournaments', tour.id, 'participants', teamKey);
        const groupLockRef = isGroupMatch
          ? doc(db, 'tournaments', tour.id, 'groups', `group_${selectedGroup}`)
          : null;

        // Pre-check live match state + uniqueness so player gets clear feedback
        const [existingTeamSnap, existingGroupSnap, liveTourSnap] = await Promise.all([
          getDocFromServer(participantRef).catch(() => null),
          groupLockRef ? getDocFromServer(groupLockRef).catch(() => null) : Promise.resolve(null),
          getDocFromServer(doc(db, 'tournaments', tour.id)).catch(() => null),
        ]);

        if (liveTourSnap?.exists()) {
          const lt = liveTourSnap.data();
          const liveStatus = String(lt.status || 'open');
          const liveFilled = Number(lt.slotsFilled ?? 0);
          const liveTotal = isGroupMatch
            ? Math.min(GROUP_MATCH_MAX_SLOTS, Number(lt.slotsTotal ?? GROUP_MATCH_MAX_SLOTS))
            : Number(lt.slotsTotal ?? tour.slotsTotal);
          if (liveStatus !== 'open' || liveFilled >= liveTotal) {
            notify(
              isGroupMatch
                ? '12 Groups full / closed ho chuke hain — ab koi aur join nahi kar sakta.'
                : 'Yeh match full ya close ho chuka hai.',
              'warning',
            );
            return null;
          }
        }

        if (existingTeamSnap?.exists()) {
          notify(
            `Team "${cleanTeamName}" is match mein pehle hi participate kar chuki hai! Kisi doosre Team Name se join karein.`,
            'error',
          );
          return null;
        }

        if (existingGroupSnap?.exists()) {
          notify(
            `Group ${selectedGroup} pehle hi kisi IGL ne book kar liya hai! Koi aur khali Group chunein.`,
            'error',
          );
          return null;
        }

        const serverSnap = await getDocFromServer(doc(db, 'players', user.uid)).catch(() => null);
        const liveCoins = serverSnap?.exists()
          ? Math.max(0, Math.floor(Number(serverSnap.data().coins ?? 0)))
          : user.coins;
        const liveBonus = serverSnap?.exists()
          ? Math.max(0, Math.floor(Number(serverSnap.data().bonusCoins ?? 0)))
          : user.bonusCoins;

        const totalBalance = liveCoins + liveBonus;
        if (totalBalance < tour.entry) {
          notify(
            `Insufficient Entry Fee (${totalBalance} available, ${tour.entry} needed).`,
            'warning',
          );
          return null;
        }

        const usedBonus = Math.min(liveBonus, tour.entry);
        const usedMain = tour.entry - usedBonus;

        const currentFilled = liveTourSnap?.exists()
          ? Math.max(0, Math.floor(Number(liveTourSnap.data().slotsFilled ?? tour.slotsFilled)))
          : tour.slotsFilled;
        const currentTotal = liveTourSnap?.exists()
          ? Number(liveTourSnap.data().slotsTotal ?? tour.slotsTotal)
          : tour.slotsTotal;
        const nextFilled = currentFilled + 1;
        const shouldAutoClose = isGroupMatch
          ? nextFilled >= GROUP_MATCH_MAX_SLOTS || nextFilled >= currentTotal
          : nextFilled >= currentTotal;

        const joinId = sanitizeId(`join_${user.uid.slice(0, 12)}_${Date.now()}`);
        const batch = writeBatch(db);

        batch.update(doc(db, 'players', user.uid), {
          ...(usedMain > 0 ? {coins: increment(-usedMain)} : {}),
          ...(usedBonus > 0 ? {bonusCoins: increment(-usedBonus)} : {}),
          xp: increment(25),
          joinsCount: increment(1),
          updatedAt: serverTimestamp(),
        });

        batch.update(doc(db, 'tournaments', tour.id), {
          slotsFilled: increment(1),
          ...(shouldAutoClose ? {status: 'closed'} : {}),
          updatedAt: serverTimestamp(),
        });

        batch.set(participantRef, {
          teamKey,
          tourId: tour.id,
          playerUid: user.uid,
          ign: cleanPlayerName,
          teamName: cleanTeamName,
          ...(isGroupMatch ? {groupNumber: selectedGroup} : {}),
          playerInGameUid: cleanPlayerUid,
          ...(isDuoMode && cleanPartnerName ? {partnerName: cleanPartnerName} : {}),
          createdAt: serverTimestamp(),
        });

        if (groupLockRef) {
          batch.set(groupLockRef, {
            groupNumber: selectedGroup,
            tourId: tour.id,
            playerUid: user.uid,
            teamKey,
            teamName: cleanTeamName,
            ign: cleanPlayerName,
            createdAt: serverTimestamp(),
          });
        }

        const joinPayload: Record<string, unknown> = {
          id: joinId,
          playerUid: user.uid,
          num: user.num,
          playerName: cleanPlayerName,
          playerInGameUid: cleanPlayerUid,
          teamName: cleanTeamName,
          teamKey,
          ...(isGroupMatch ? {groupNumber: selectedGroup} : {}),
          ...(isDuoMode
            ? {
                partnerName: cleanPartnerName,
                partnerInGameUid: cleanPartnerUid,
              }
            : {}),
          tourId: tour.id,
          tour: tour.name,
          type: tour.type,
          entry: tour.entry,
          prize: tour.prize,
          time: tour.time,
          roomId: tour.roomId,
          roomPass: tour.roomPass,
          settled: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        batch.set(doc(db, 'joins', joinId), joinPayload);

        try {
          await batch.commit();
          notify(
            isGroupMatch
              ? shouldAutoClose
                ? `Group ${selectedGroup} confirmed for "${cleanTeamName}"! All 12 Groups full — match auto-closed!`
                : `Group ${selectedGroup} confirmed for IGL ${cleanPlayerName} ("${cleanTeamName}")! +25 XP earned.`
              : `Participated in ${tour.name} as "${cleanTeamName}"! +25 XP earned.`,
            'success',
          );
          return {
            id: joinId,
            playerUid: user.uid,
            num: user.num,
            playerName: cleanPlayerName,
            playerInGameUid: cleanPlayerUid,
            teamName: cleanTeamName,
            teamKey,
            ...(isGroupMatch ? {groupNumber: selectedGroup} : {}),
            ...(isDuoMode
              ? {
                  partnerName: cleanPartnerName,
                  partnerInGameUid: cleanPartnerUid,
                }
              : {}),
            tourId: tour.id,
            tour: tour.name,
            type: tour.type,
            entry: tour.entry,
            prize: tour.prize,
            time: tour.time,
            roomId: tour.roomId,
            roomPass: tour.roomPass,
            settled: false,
            createdAt: 'Just now',
          };
        } catch (error) {
          if (isPermissionDeniedError(error)) {
            notify(
              isGroupMatch
                ? `Group ${selectedGroup} ya Team "${cleanTeamName}" pehle hi register ho chuki hai, ya 12 Groups full/closed ho gaye hain.`
                : `Team "${cleanTeamName}" is match mein pehle hi registered hai ya match full/closed ho gaya hai.`,
              'error',
            );
            return null;
          }
          handleFirestoreError(error, OperationType.WRITE, `joins/${joinId}`);
          return null;
        }
      });
    },
    [firebaseUser, joins, notify, runWithLock, tours, user],
  );

  const claimAdReward = useCallback(async () => {
    if (!user) return;
    await runWithLock('claim-ad', async () => {
      const today = new Date().toISOString().slice(0, 10);
      const todayClaims = user.adClaimsDate === today ? user.adClaimsToday : 0;
      if (todayClaims >= DAILY_AD_LIMIT) {
        notify(
          `Aaj ki ${DAILY_AD_LIMIT} video rewards ki limit poori ho gayi hai. Kal dobara try karein.`,
          'warning',
        );
        return;
      }
      const nextClaims = todayClaims + 1;
      try {
        await updateDoc(doc(db, 'players', user.uid), {
          bonusCoins: increment(1),
          xp: increment(5),
          adClaimsCount: increment(1),
          adClaimsDate: today,
          adClaimsToday: nextClaims,
          updatedAt: serverTimestamp(),
        });
        notify(
          `Ad reward (${nextClaims}/${DAILY_AD_LIMIT} aaj): +1 Bonus Token & +5 XP.`,
          'success',
        );
      } catch (error) {
        if (isPermissionDeniedError(error)) {
          notify(
            `Aaj ki ${DAILY_AD_LIMIT} video rewards ki limit poori ho gayi hai. Kal dobara try karein.`,
            'warning',
          );
          return;
        }
        handleFirestoreError(error, OperationType.UPDATE, `players/${user.uid}`);
      }
    });
  }, [notify, runWithLock, user]);

  const applyWheelResult = useCallback(
    async (segment: WheelSegment) => {
      if (!user) return;
      await runWithLock('spin', async () => {
        const today = new Date().toISOString().slice(0, 10);
        const todaySpins = user.lastSpinDate === today ? user.spinsToday : 0;
        if (todaySpins >= DAILY_SPIN_LIMIT) {
          notify('Aaj ka Lucky Spin pehle hi istemal ho chuka hai. Kal dobara spin karein.', 'warning');
          return;
        }
        try {
          await updateDoc(doc(db, 'players', user.uid), {
            bonusCoins: increment(segment.coins),
            xp: increment(segment.xp),
            lastSpinDate: today,
            spinsToday: 1,
            updatedAt: serverTimestamp(),
          });
          notify(
            segment.coins > 0
              ? `Lucky Spin: +${segment.coins} Bonus Tokens & +${segment.xp} XP!`
              : `Lucky Spin: ${segment.label} (+${segment.xp} XP).`,
            segment.coins > 0 ? 'success' : 'info',
          );
        } catch (error) {
          if (isPermissionDeniedError(error)) {
            notify('Aaj ka Lucky Spin pehle hi istemal ho chuka hai. Kal dobara spin karein.', 'warning');
            return;
          }
          handleFirestoreError(error, OperationType.UPDATE, `players/${user.uid}`);
        }
      });
    },
    [notify, runWithLock, user],
  );

  const claimDailyStreak = useCallback(async () => {
    if (!user) return false;
    const res = await runWithLock('streak', async () => {
      const today = new Date().toISOString().slice(0, 10);
      if (user.lastStreakDate === today) {
        notify('Today’s daily streak reward is already claimed.', 'info');
        return false;
      }
      try {
        await updateDoc(doc(db, 'players', user.uid), {
          bonusCoins: increment(1),
          xp: increment(10),
          streakDays: increment(1),
          lastStreakDate: today,
          updatedAt: serverTimestamp(),
        });
        notify(`Daily streak: +1 Bonus Token & +10 XP.`, 'success');
        return true;
      } catch (error) {
        if (isPermissionDeniedError(error)) {
          notify('Daily streak abhi claim nahi ho saka. Dobara koshish karein.', 'warning');
          return false;
        }
        handleFirestoreError(error, OperationType.UPDATE, `players/${user.uid}`);
        return false;
      }
    });
    return Boolean(res);
  }, [notify, runWithLock, user]);

  const claimWeeklyTask = useCallback(
    async (taskId: string) => {
      if (!user) return;
      await runWithLock(`task:${taskId}`, async () => {
        if (user.claimedTasks.includes(taskId)) {
          notify('Task reward already claimed.', 'info');
          return;
        }
        const task = WEEKLY_TASKS.find((t) => t.id === taskId);
        if (!task) return;

        const userJoinsCount = joins.filter((j) => j.playerUid === user.uid).length;
        const effectiveJoins = Math.max(user.joinsCount, userJoinsCount);
        let completed = false;
        if (task.type === 'joins') completed = user.joinsCount >= task.target || effectiveJoins >= task.target;
        if (task.type === 'streak_wins') completed = user.wins >= task.target;
        if (task.type === 'leaderboard') completed = user.wins >= task.target;
        if (task.type === 'refer') completed = user.referralsCount >= task.target;

        if (!completed) {
          notify(
            `Task abhi complete nahi hua! Pehle "${task.title}" poora karein.`,
            'warning',
          );
          return;
        }

        try {
          await updateDoc(doc(db, 'players', user.uid), {
            bonusCoins: increment(task.coinReward),
            xp: increment(task.xpReward),
            claimedTasks: arrayUnion(taskId),
            updatedAt: serverTimestamp(),
          });
          notify(
            `${task.title} claimed: +${task.coinReward} Bonus Tokens & +${task.xpReward} XP.`,
            'success',
          );
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as {code?: unknown}).code)
              : '';
          if (code.includes('permission-denied')) {
            notify('Pehle task requirement complete karein.', 'warning');
            return;
          }
          handleFirestoreError(err, OperationType.UPDATE, `players/${user.uid}`);
        }
      });
    },
    [joins, notify, runWithLock, user],
  );

  const submitDeposit = useCallback(
    async (params: {amount: number; fileName: string}) => {
      if (!user) return false;
      const res = await runWithLock('deposit', async () => {
        const fileName = params.fileName.trim().slice(0, 120);
        const amount = Number.isFinite(params.amount)
          ? Math.max(10, Math.floor(params.amount))
          : 0;
        if (!amount || amount < 10) {
          notify('Sahi deposit amount chunein.', 'warning');
          return false;
        }
        if (!fileName) {
          notify('Please attach your payment screenshot.', 'warning');
          return false;
        }
        const depositId = sanitizeId(`dep_${user.uid.slice(0, 10)}_${Date.now()}`);
        try {
          await setDoc(doc(db, 'deposits', depositId), {
            id: depositId,
            playerUid: user.uid,
            num: user.num,
            playerName: user.name,
            amount,
            bonus: 15,
            fileName,
            status: 'Pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          notify(
            `Deposit request for ${amount} PKR submitted (Pending admin review).`,
            'success',
          );
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `deposits/${depositId}`);
          return false;
        }
      });
      return Boolean(res);
    },
    [notify, runWithLock, user],
  );

  const submitWithdraw = useCallback(
    async (params: {targetNumber: string; amount: number}) => {
      if (!user) return false;
      const res = await runWithLock('withdraw', async () => {
        const targetNumber = params.targetNumber.replace(/\s+/g, '').trim().slice(0, 25);
        const amount = Number.isFinite(params.amount) ? Math.floor(params.amount) : 0;

        if (!targetNumber || targetNumber.length < 10) {
          notify('Enter a valid JazzCash or Easypaisa number.', 'warning');
          return false;
        }
        if (!amount || amount < 50) {
          notify('Minimum withdrawal amount is Rs 50.', 'warning');
          return false;
        }

        const serverSnap = await getDocFromServer(doc(db, 'players', user.uid)).catch(() => null);
        const livePkr = serverSnap?.exists()
          ? Math.max(0, Math.floor(Number(serverSnap.data().pkr ?? 0)))
          : user.pkr;
        if (amount > livePkr) {
          notify(
            `Insufficient PKR winnings (Rs ${livePkr} available).`,
            'warning',
          );
          return false;
        }

        const wdId = sanitizeId(`wd_${user.uid.slice(0, 10)}_${Date.now()}`);
        const batch = writeBatch(db);
        batch.update(doc(db, 'players', user.uid), {
          pkr: increment(-amount),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'withdrawals', wdId), {
          id: wdId,
          playerUid: user.uid,
          num: user.num,
          playerName: user.name,
          targetNumber,
          amount,
          status: 'Pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        try {
          await batch.commit();
          notify(`Withdrawal request for Rs ${amount} submitted.`, 'success');
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `withdrawals/${wdId}`);
          return false;
        }
      });
      return Boolean(res);
    },
    [notify, runWithLock, user],
  );

  const sendCoins = useCallback(
    async (params: {recipient: string; amount: number}) => {
      if (!user) return false;
      const res = await runWithLock('send-coins', async () => {
        const recipient = params.recipient.trim().slice(0, 120);
        const amount = Number.isFinite(params.amount) ? Math.floor(params.amount) : 0;

        if (!recipient) {
          notify('Enter your friend’s mobile number or Gmail.', 'warning');
          return false;
        }
        if (recipient === user.num || recipient.toLowerCase() === user.gmail.toLowerCase()) {
          notify('You cannot transfer Coins to your own account.', 'warning');
          return false;
        }
        if (!amount || amount < 1) {
          notify('Enter at least 1 Coin to send.', 'warning');
          return false;
        }

        const serverSnap = await getDocFromServer(doc(db, 'players', user.uid)).catch(() => null);
        const liveCoins = serverSnap?.exists()
          ? Math.max(0, Math.floor(Number(serverSnap.data().coins ?? 0)))
          : user.coins;
        if (amount > liveCoins) {
          notify(
            `Sirf Top-Up Tokens (${liveCoins} available) send ho sakte hain — Bonus Tokens withdraw/transfer nahi hote.`,
            'warning',
          );
          return false;
        }

        const txId = sanitizeId(`tx_${user.uid.slice(0, 10)}_${Date.now()}`);
        const batch = writeBatch(db);
        batch.update(doc(db, 'players', user.uid), {
          coins: increment(-amount),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'transfers', txId), {
          id: txId,
          fromUid: user.uid,
          fromNum: user.num,
          fromName: user.name,
          to: recipient,
          amount,
          status: 'Pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        try {
          await batch.commit();
          notify(`Transfer request for ${amount} Tokens submitted to Owner queue.`, 'success');
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `transfers/${txId}`);
          return false;
        }
      });
      return Boolean(res);
    },
    [notify, runWithLock, user],
  );

  const saveProfile = useCallback(
    async (params: {
      name?: string;
      inGameUid: string;
      team: string;
      num?: string;
      pic?: string;
    }) => {
      if (!user) return;
      const cleanName = params.name?.trim() ? params.name.trim().slice(0, 60) : user.name;
      const cleanNum = params.num !== undefined ? params.num.replace(/[\s-]+/g, '').trim() : user.num;
      if (cleanNum && !/^[0-9+]{10,20}$/.test(cleanNum)) {
        notify('Sahi 10–20 digit mobile number likhein (03XX XXXXXXX).', 'warning');
        return;
      }
      const cleanPic =
        params.pic && params.pic.length <= 44000 ? params.pic : user.pic;
      try {
        await updateDoc(doc(db, 'players', user.uid), {
          name: cleanName,
          num: cleanNum,
          inGameUid: params.inGameUid.trim().slice(0, 60),
          team: params.team.trim().slice(0, 60),
          pic: cleanPic,
          updatedAt: serverTimestamp(),
        });
        notify('Profile aur DP save ho gayi!', 'success');
      } catch (error) {
        if (isPermissionDeniedError(error)) {
          notify('Profile update save nahi ho saki — apna number aur naam check karein.', 'warning');
          return;
        }
        handleFirestoreError(error, OperationType.UPDATE, `players/${user.uid}`);
      }
    },
    [notify, user],
  );

  const updateAvatar = useCallback(
    async (picDataUrl: string) => {
      if (!user) return false;
      if (!picDataUrl || picDataUrl.length > 44000) {
        notify('DP image size zyada hai — chhoti photo select karein.', 'warning');
        return false;
      }
      try {
        await updateDoc(doc(db, 'players', user.uid), {
          pic: picDataUrl,
          updatedAt: serverTimestamp(),
        });
        notify('Profile DP update ho gayi!', 'success');
        return true;
      } catch (error) {
        if (isPermissionDeniedError(error)) {
          notify('DP upload nahi ho saki — chhoti image select karke dobara try karein.', 'warning');
          return false;
        }
        handleFirestoreError(error, OperationType.UPDATE, `players/${user.uid}`);
      }
    },
    [notify, user],
  );

  // Admin Actions
  const adminSeedStarterTournaments = useCallback(async () => {
    if (!isAdmin) return;
    const batch = writeBatch(db);
    INITIAL_TOURNAMENTS.forEach((t) => {
      batch.set(doc(db, 'tournaments', t.id), {
        ...t,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await batch.commit();
      notify('4 starter tournaments added to cloud database.', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'tournaments');
    }
  }, [isAdmin, notify]);

  const adminAddTournament = useCallback(
    async (params: {
      name: string;
      type: Tournament['type'];
      entry: number;
      prize: number;
      time: string;
      startAtMs?: number;
      roomId?: string;
      roomPass?: string;
      perKill?: number;
      positionPrizes?: number[];
    }) => {
      if (!isAdmin) return;
      const id = sanitizeId(`tour_${Date.now()}`);
      const cleanName = (params.name.trim() || 'New Tournament').slice(0, 100);
      const cleanTime = (params.time.trim() || 'Today, 8:00 PM').slice(0, 60);
      const entry = Math.max(
        0,
        Math.floor(Number.isFinite(params.entry) ? params.entry : 0),
      );
      const prize = Math.max(
        0,
        Math.floor(Number.isFinite(params.prize) ? params.prize : 0),
      );
      if (!isOwner && prize > 10000) {
        notify('Second Admin max Prize Pool limit Rs 10,000 hai.', 'warning');
        return;
      }
      const roomId = (params.roomId || '').trim().slice(0, 40);
      const roomPass = (params.roomPass || '').trim().slice(0, 40);
      const startAtMs =
        typeof params.startAtMs === 'number' && params.startAtMs > Date.now()
          ? Math.floor(params.startAtMs)
          : Date.now() + 3600 * 1000;

      const isGroupMatch = isGroupMatchType(params.type);
      const isBrLike = params.type === 'BR' || params.type === 'BR Duo';
      const brFields = isBrLike
        ? {
            perKill: Math.max(
              0,
              Math.floor(Number.isFinite(params.perKill) ? Number(params.perKill) : 0),
            ),
            positionPrizes: (params.positionPrizes || [])
              .slice(0, 20)
              .map((n) => Math.max(0, Math.floor(Number.isFinite(n) ? n : 0))),
          }
        : isGroupMatch
          ? {
              positionPrizes: (params.positionPrizes || [])
                .slice(0, GROUP_MATCH_MAX_SLOTS)
                .map((n) => Math.max(0, Math.floor(Number.isFinite(n) ? n : 0))),
            }
          : {};

      const defaultSlots = isGroupMatch
        ? GROUP_MATCH_MAX_SLOTS
        : params.type === 'BR'
          ? 48
          : params.type === 'BR Duo'
            ? 24
            : params.type === 'CS'
              ? 8
              : 2;

      try {
        await setDoc(doc(db, 'tournaments', id), {
          id,
          name: cleanName,
          type: params.type,
          entry,
          prize,
          time: cleanTime,
          platform: 'Mobile Only',
          slotsTotal: defaultSlots,
          slotsFilled: 0,
          startAtMs,
          roomId,
          roomPass,
          status: 'open',
          results: [],
          resultsPublished: false,
          ...brFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(`Tournament "${cleanName}" publish ho gaya.`, 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `tournaments/${id}`);
      }
    },
    [isAdmin, isOwner, notify],
  );

  const adminUpdateTournamentRoom = useCallback(
    async (tourId: string, roomIdRaw: string, roomPassRaw: string) => {
      if (!isAdmin) return false;
      const roomId = roomIdRaw.trim().slice(0, 40);
      const roomPass = roomPassRaw.trim().slice(0, 40);
      if (!roomId || !roomPass) {
        notify('Room ID aur Room Password dono likhein.', 'warning');
        return false;
      }

      const batch = writeBatch(db);
      batch.update(doc(db, 'tournaments', tourId), {
        roomId,
        roomPass,
        updatedAt: serverTimestamp(),
      });

      const matchingJoins = joins.filter((j) => j.tourId === tourId);
      matchingJoins.forEach((j) => {
        batch.update(doc(db, 'joins', j.id), {
          roomId,
          roomPass,
          updatedAt: serverTimestamp(),
        });
      });

      try {
        await batch.commit();
        notify(
          `Room ID (${roomId}) & Password sabhi joined players ko bhej diya gaya!`,
          'success',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `tournaments/${tourId}`);
      }
    },
    [isAdmin, joins, notify],
  );

  const adminSetTournamentStatus = useCallback(
    async (tourId: string, status: TournamentStatus) => {
      if (!isAdmin) return false;
      try {
        await updateDoc(doc(db, 'tournaments', tourId), {
          status,
          updatedAt: serverTimestamp(),
        });
        const statusMsg =
          status === 'closed'
            ? 'Registration close ho gayi — ab naye players join nahi kar sakte.'
            : status === 'live'
              ? 'Match LIVE start ho gaya hai — sab players ko show ho raha hai!'
              : status === 'ended'
                ? 'Match ended mark kar diya gaya.'
                : 'Registration dobara open kar di gayi.';
        notify(statusMsg, 'success');
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `tournaments/${tourId}`);
      }
    },
    [isAdmin, notify],
  );

  const adminDeleteTournament = useCallback(
    async (tourId: string, options?: {force?: boolean}) => {
      if (!isAdmin) return false;
      const forceDelete = Boolean(options?.force && isOwner);
      try {
        const docsById = new Map<string, {settled: boolean; entry: number}>();
        let lastJoinDoc: import('firebase/firestore').QueryDocumentSnapshot | undefined;
        while (true) {
          const joinsQuery = lastJoinDoc
            ? query(
                collection(db, 'joins'),
                where('tourId', '==', tourId),
                startAfter(lastJoinDoc),
                limit(200),
              )
            : query(collection(db, 'joins'), where('tourId', '==', tourId), limit(200));
          const snap = await getDocs(joinsQuery);
          snap.docs.forEach((docSnap) => {
            const d = docSnap.data();
            docsById.set(docSnap.id, {
              settled: Boolean(d.settled),
              entry: Math.max(0, Math.floor(Number(d.entry ?? 0))),
            });
          });
          if (snap.docs.length < 200) break;
          lastJoinDoc = snap.docs[snap.docs.length - 1];
        }

        joins
          .filter((j) => j.tourId === tourId)
          .forEach((j) => {
            if (!docsById.has(j.id)) {
              docsById.set(j.id, {settled: Boolean(j.settled), entry: j.entry});
            }
          });

        const hasUnsettledPaidJoins = Array.from(docsById.values()).some(
          (j) => !j.settled && j.entry > 0,
        );
        if (hasUnsettledPaidJoins && !forceDelete) {
          notify(
            'Is match ke paid players abhi unsettled hain — "Cancel & Refund" ya Owner Force Delete chunein.',
            'warning',
          );
          return false;
        }

        const participantRefs: import('firebase/firestore').DocumentReference[] = [];
        try {
          let lastPartDoc: import('firebase/firestore').QueryDocumentSnapshot | undefined;
          while (true) {
            const partQuery = lastPartDoc
              ? query(
                  collection(db, 'tournaments', tourId, 'participants'),
                  startAfter(lastPartDoc),
                  limit(200),
                )
              : query(collection(db, 'tournaments', tourId, 'participants'), limit(200));
            const partSnap = await getDocs(partQuery);
            partSnap.docs.forEach((pDoc) => participantRefs.push(pDoc.ref));
            if (partSnap.docs.length < 200) break;
            lastPartDoc = partSnap.docs[partSnap.docs.length - 1];
          }
        } catch {
          // Proceed even if subcollection list fails or is already empty
        }

        const groupRefs: import('firebase/firestore').DocumentReference[] = [];
        try {
          const groupSnap = await getDocs(
            query(collection(db, 'tournaments', tourId, 'groups'), limit(50)),
          );
          groupSnap.docs.forEach((gDoc) => groupRefs.push(gDoc.ref));
        } catch {
          // Proceed even if groups subcollection is empty
        }

        const deleteRefs: import('firebase/firestore').DocumentReference[] = [];
        docsById.forEach((_, jId) => {
          deleteRefs.push(doc(db, 'joins', jId));
        });
        participantRefs.forEach((ref) => deleteRefs.push(ref));
        groupRefs.forEach((ref) => deleteRefs.push(ref));
        deleteRefs.push(doc(db, 'tournaments', tourId));

        for (let i = 0; i < deleteRefs.length; i += 400) {
          const chunk = deleteRefs.slice(i, i + 400);
          const batch = writeBatch(db);
          chunk.forEach((ref) => batch.delete(ref));
          await batch.commit();
        }

        setToursRaw((prev) => prev.filter((t) => t.id !== tourId));
        setJoins((prev) => prev.filter((j) => j.tourId !== tourId));
        notify(
          forceDelete && hasUnsettledPaidJoins
            ? 'Match aur uski saari history permanently delete ho gayi.'
            : 'Match clear aur uski saari history remove ho gayi.',
          'success',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `tournaments/${tourId}`);
        notify('Match delete karne mein masla aaya — dubara try karein.', 'error');
        return false;
      }
    },
    [isAdmin, isOwner, joins, notify],
  );

  const adminCancelTournament = useCallback(
    async (tourId: string) => {
      if (!isAdmin) return false;
      const res = await runWithLock(`cancel-tour:${tourId}`, async () => {
        try {
          const joinMap = new Map<
            string,
            {playerUid: string; entry: number; settled: boolean}
          >();
          let lastJoinDoc: import('firebase/firestore').QueryDocumentSnapshot | undefined;
          while (true) {
            const joinsQuery = lastJoinDoc
              ? query(
                  collection(db, 'joins'),
                  where('tourId', '==', tourId),
                  startAfter(lastJoinDoc),
                  limit(200),
                )
              : query(collection(db, 'joins'), where('tourId', '==', tourId), limit(200));
            const snap = await getDocs(joinsQuery);
            snap.docs.forEach((docSnap) => {
              const d = docSnap.data();
              joinMap.set(docSnap.id, {
                playerUid: String(d.playerUid || ''),
                entry: Math.max(0, Math.floor(Number(d.entry ?? 0))),
                settled: Boolean(d.settled),
              });
            });
            if (snap.docs.length < 200) break;
            lastJoinDoc = snap.docs[snap.docs.length - 1];
          }

          joins
            .filter((j) => j.tourId === tourId)
            .forEach((j) => {
              if (!joinMap.has(j.id)) {
                joinMap.set(j.id, {
                  playerUid: j.playerUid,
                  entry: Math.max(0, Math.floor(j.entry)),
                  settled: Boolean(j.settled),
                });
              }
            });

          if (!isOwner) {
            const selfUnsettled = Array.from(joinMap.values()).some(
              (j) => !j.settled && j.entry > 0 && j.playerUid === uid,
            );
            if (selfUnsettled) {
              notify(
                'Is match mein aap khud joined hain — token refund ke liye Owner se cancel karwayein.',
                'warning',
              );
              return false;
            }
          }

          const refundByPlayer = new Map<string, number>();
          let totalRefunded = 0;
          let refundedPlayersCount = 0;
          joinMap.forEach((j) => {
            if (!j.settled && j.entry > 0 && j.playerUid) {
              refundByPlayer.set(
                j.playerUid,
                (refundByPlayer.get(j.playerUid) ?? 0) + j.entry,
              );
              totalRefunded += j.entry;
              refundedPlayersCount += 1;
            }
          });

          const participantRefs: import('firebase/firestore').DocumentReference[] = [];
          try {
            let lastPartDoc: import('firebase/firestore').QueryDocumentSnapshot | undefined;
            while (true) {
              const partQuery = lastPartDoc
                ? query(
                    collection(db, 'tournaments', tourId, 'participants'),
                    startAfter(lastPartDoc),
                    limit(200),
                  )
                : query(collection(db, 'tournaments', tourId, 'participants'), limit(200));
              const partSnap = await getDocs(partQuery);
              partSnap.docs.forEach((pDoc) => participantRefs.push(pDoc.ref));
              if (partSnap.docs.length < 200) break;
              lastPartDoc = partSnap.docs[partSnap.docs.length - 1];
            }
          } catch {
            // Proceed even if subcollection list fails or is already empty
          }

          const groupRefs: import('firebase/firestore').DocumentReference[] = [];
          try {
            const groupSnap = await getDocs(
              query(collection(db, 'tournaments', tourId, 'groups'), limit(50)),
            );
            groupSnap.docs.forEach((gDoc) => groupRefs.push(gDoc.ref));
          } catch {
            // Proceed even if groups subcollection is empty
          }

          const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
          refundByPlayer.forEach((amount, playerUid) => {
            ops.push((b) =>
              b.update(doc(db, 'players', playerUid), {
                coins: increment(amount),
                updatedAt: serverTimestamp(),
              }),
            );
          });
          joinMap.forEach((_, jId) => {
            ops.push((b) => b.delete(doc(db, 'joins', jId)));
          });
          participantRefs.forEach((ref) => {
            ops.push((b) => b.delete(ref));
          });
          groupRefs.forEach((ref) => {
            ops.push((b) => b.delete(ref));
          });
          ops.push((b) => b.delete(doc(db, 'tournaments', tourId)));

          for (let i = 0; i < ops.length; i += 400) {
            const batch = writeBatch(db);
            ops.slice(i, i + 400).forEach((apply) => apply(batch));
            await batch.commit();
          }

          setToursRaw((prev) => prev.filter((t) => t.id !== tourId));
          setJoins((prev) => prev.filter((j) => j.tourId !== tourId));

          notify(
            refundedPlayersCount > 0
              ? `Match cancel & history clear: ${refundedPlayersCount} entries ko ${totalRefunded} Tokens wapas kar diye gaye.`
              : 'Match cancel aur uski saari history clear ho gayi.',
            'success',
          );
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `tournaments/${tourId}`);
          notify('Match cancel karne mein masla aaya — dubara try karein.', 'error');
          return false;
        }
      });
      return Boolean(res);
    },
    [isAdmin, isOwner, joins, notify, runWithLock, uid],
  );

  const adminApproveDeposit = useCallback(
    async (depositId: string) => {
      if (!isOwner) return;
      await runWithLock(`dep-ok:${depositId}`, async () => {
        const target = deps.find((d) => d.id === depositId);
        if (!target || target.status !== 'Pending') return;

        const totalCoins = target.amount + (target.bonus || 15);
        const batch = writeBatch(db);
        batch.update(doc(db, 'deposits', depositId), {
          status: 'Approved',
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'players', target.playerUid), {
          coins: increment(totalCoins),
          updatedAt: serverTimestamp(),
        });

        try {
          await batch.commit();
          notify(`Approved: +${totalCoins} Tokens credited to ${target.playerName}.`, 'success');
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `deposits/${depositId}`);
        }
      });
    },
    [deps, isOwner, notify, runWithLock],
  );

  const adminRejectDeposit = useCallback(
    async (depositId: string) => {
      if (!isOwner) return;
      await runWithLock(`dep-no:${depositId}`, async () => {
        const target = deps.find((d) => d.id === depositId);
        if (!target || target.status !== 'Pending') return;

        try {
          await updateDoc(doc(db, 'deposits', depositId), {
            status: 'Rejected',
            updatedAt: serverTimestamp(),
          });
          notify('Deposit request rejected.', 'warning');
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `deposits/${depositId}`);
        }
      });
    },
    [deps, isOwner, notify, runWithLock],
  );

  const adminApproveWithdraw = useCallback(
    async (withdrawId: string) => {
      if (!isOwner) return;
      await runWithLock(`wd-ok:${withdrawId}`, async () => {
        const target = wds.find((w) => w.id === withdrawId);
        if (!target || target.status !== 'Pending') return;

        try {
          await updateDoc(doc(db, 'withdrawals', withdrawId), {
            status: 'Approved',
            updatedAt: serverTimestamp(),
          });
          notify(`Withdrawal Rs ${target.amount} approved.`, 'success');
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `withdrawals/${withdrawId}`);
        }
      });
    },
    [isOwner, notify, runWithLock, wds],
  );

  const adminRejectWithdraw = useCallback(
    async (withdrawId: string) => {
      if (!isOwner) return;
      await runWithLock(`wd-no:${withdrawId}`, async () => {
        const target = wds.find((w) => w.id === withdrawId);
        if (!target || target.status !== 'Pending') return;

        const batch = writeBatch(db);
        batch.update(doc(db, 'withdrawals', withdrawId), {
          status: 'Rejected',
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'players', target.playerUid), {
          pkr: increment(target.amount),
          updatedAt: serverTimestamp(),
        });

        try {
          await batch.commit();
          notify(`Withdrawal rejected & Rs ${target.amount} refunded.`, 'warning');
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `withdrawals/${withdrawId}`);
        }
      });
    },
    [isOwner, notify, runWithLock, wds],
  );

  const buildMatchResultsArray = useCallback(
    (
      tourId: string,
      overrides?: Array<{joinId: string; pkrWon: number; tokensSent: number; rank?: number}>,
    ): MatchResultEntry[] => {
      const matchedTour = toursRaw.find((t) => t.id === tourId);
      const existingRankMap = new Map<string, number>();
      (matchedTour?.results || []).forEach((r) => {
        if (r.joinId && typeof r.rank === 'number' && r.rank > 0) {
          existingRankMap.set(r.joinId, Math.floor(r.rank));
        }
      });

      const overrideMap = new Map<
        string,
        {pkrWon: number; tokensSent: number; rank?: number}
      >();
      (overrides || []).forEach((ov) => {
        overrideMap.set(ov.joinId, ov);
      });

      const matchJoins = joins.filter((j) => j.tourId === tourId).slice(0, 100);
      const entries: MatchResultEntry[] = matchJoins.map((j) => {
        const ov = overrideMap.get(j.id);
        const pkrWon = ov
          ? Math.max(0, Math.floor(ov.pkrWon))
          : j.settled
            ? Math.max(0, Math.floor(j.payoutAmount ?? 0))
            : 0;
        const tokensSent = ov
          ? Math.max(0, Math.floor(ov.tokensSent))
          : j.settled
            ? Math.max(0, Math.floor(j.payoutTokens ?? 0))
            : 0;
        const rawRank =
          ov && ov.rank !== undefined ? ov.rank : existingRankMap.get(j.id);
        const rank =
          typeof rawRank === 'number' && Number.isFinite(rawRank) && rawRank > 0
            ? Math.floor(rawRank)
            : undefined;
        const won = pkrWon > 0 || tokensSent > 0;
        return {
          joinId: j.id,
          playerName: j.playerName || 'Player',
          playerInGameUid: j.playerInGameUid || '',
          ...(j.teamName ? {teamName: j.teamName} : {}),
          ...(j.groupNumber ? {groupNumber: j.groupNumber} : {}),
          ...(j.partnerName ? {partnerName: j.partnerName} : {}),
          ...(j.partnerInGameUid ? {partnerInGameUid: j.partnerInGameUid} : {}),
          ...(rank !== undefined ? {rank} : {}),
          pkrWon,
          tokensSent,
          won,
        };
      });

      return entries.sort((a, b) => {
        if (a.won !== b.won) return a.won ? -1 : 1;
        const aRank = a.rank ?? 9999;
        const bRank = b.rank ?? 9999;
        if (aRank !== bRank) return aRank - bRank;
        return b.pkrWon + b.tokensSent - (a.pkrWon + a.tokensSent);
      });
    },
    [joins, toursRaw],
  );

  const adminSettleJoinWin = useCallback(
    async (
      joinId: string,
      customPkr?: number,
      customTokens?: number,
      rank?: number,
    ) => {
      if (!isAdmin) return;
      await runWithLock(`settle:${joinId}`, async () => {
        const target = joins.find((j) => j.id === joinId);
        if (!target || target.settled) return;

        if (!isOwner && target.playerUid === uid) {
          notify(
            'Security: Admin apni khud ki ID par PKR ya Tokens send nahi kar sakta.',
            'error',
          );
          return;
        }

        const matchedTour = toursRaw.find((t) => t.id === target.tourId);
        const awardPkr = Math.max(0, Math.floor(customPkr ?? 0));
        const awardTokens = Math.max(0, Math.floor(customTokens ?? 0));
        const cleanRank =
          typeof rank === 'number' && Number.isFinite(rank) && rank > 0
            ? Math.floor(rank)
            : undefined;

        if (matchedTour) {
          const alreadyAwarded = joins
            .filter(
              (j) => j.tourId === target.tourId && j.settled && j.id !== joinId,
            )
            .reduce(
              (sum, j) => sum + (j.payoutAmount ?? 0) + (j.payoutTokens ?? 0),
              0,
            );
          const remainingBudget = Math.max(0, matchedTour.prize - alreadyAwarded);
          if (awardPkr + awardTokens > remainingBudget) {
            notify(
              `Match Prize Limit: Baaki sirf Rs ${remainingBudget} (PKR + Tokens) bacha hai — match prize (Rs ${matchedTour.prize}) se zyada send nahi ho sakta.`,
              'error',
            );
            return;
          }
        }

        const isWinner = awardPkr > 0 || awardTokens > 0;

        const batch = writeBatch(db);
        batch.update(doc(db, 'joins', joinId), {
          settled: true,
          payoutAmount: awardPkr,
          payoutTokens: awardTokens,
          updatedAt: serverTimestamp(),
        });

        if (isWinner) {
          batch.update(doc(db, 'players', target.playerUid), {
            ...(awardPkr > 0 ? {pkr: increment(awardPkr)} : {}),
            ...(awardTokens > 0 ? {coins: increment(awardTokens)} : {}),
            xp: increment(40),
            wins: increment(1),
            updatedAt: serverTimestamp(),
          });
          const lbSnap = await getDoc(doc(db, 'leaderboard', target.playerUid));
          if (lbSnap.exists()) {
            batch.update(doc(db, 'leaderboard', target.playerUid), {
              wins: increment(1),
              xp: increment(40),
              ...(awardPkr > 0 ? {pkrWon: increment(awardPkr)} : {}),
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(doc(db, 'leaderboard', target.playerUid), {
              uid: target.playerUid,
              name: (target.playerName || 'Player').slice(0, 60),
              pic: DEFAULT_AVATAR_URL,
              team: '',
              wins: 1,
              xp: 40,
              pkrWon: awardPkr,
              updatedAt: serverTimestamp(),
            });
          }
        }

        if (matchedTour) {
          const nextResults = buildMatchResultsArray(target.tourId, [
            {
              joinId,
              pkrWon: awardPkr,
              tokensSent: awardTokens,
              rank: cleanRank,
            },
          ]);
          batch.update(doc(db, 'tournaments', target.tourId), {
            results: nextResults,
            resultsPublished: true,
            updatedAt: serverTimestamp(),
          });
        }

        try {
          await batch.commit();
          if (isWinner) {
            const parts: string[] = [];
            if (awardPkr > 0) parts.push(`Rs ${awardPkr} PKR`);
            if (awardTokens > 0) parts.push(`${awardTokens} Tokens`);
            const rankPrefix = cleanRank ? `#${cleanRank} ` : '';
            notify(
              `${rankPrefix}Winner settled: +${parts.join(' & ')} sent to ${target.playerName}!`,
              'success',
            );
          } else {
            notify(`${target.playerName} ko 0 (No Win) mark kar diya gaya.`, 'info');
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `joins/${joinId}`);
        }
      });
    },
    [buildMatchResultsArray, isAdmin, isOwner, joins, notify, runWithLock, toursRaw, uid],
  );

  const adminSettleMatchBatch = useCallback(
    async (
      tourId: string,
      rows: Array<{joinId: string; pkrWon: number; tokensSent: number; rank?: number}>,
    ) => {
      if (!isAdmin) return false;
      const res = await runWithLock(`settle-batch:${tourId}`, async () => {
        const matchedTour = toursRaw.find((t) => t.id === tourId);
        if (!matchedTour) return false;

        const unsettledMap = new Map(
          joins
            .filter((j) => j.tourId === tourId && !j.settled)
            .map((j) => [j.id, j]),
        );
        const validRows = rows.filter((r) => unsettledMap.has(r.joinId));
        if (validRows.length === 0) {
          const nextResults = buildMatchResultsArray(tourId);
          await updateDoc(doc(db, 'tournaments', tourId), {
            results: nextResults,
            resultsPublished: true,
            updatedAt: serverTimestamp(),
          });
          notify(`Match Result update ho gaya (${nextResults.length} players)!`, 'success');
          return true;
        }

        for (const row of validRows) {
          const target = unsettledMap.get(row.joinId)!;
          if (!isOwner && target.playerUid === uid && (row.pkrWon > 0 || row.tokensSent > 0)) {
            notify(
              'Security: Admin apni khud ki ID par PKR ya Tokens send nahi kar sakta.',
              'error',
            );
            return false;
          }
        }

        const alreadyAwarded = joins
          .filter((j) => j.tourId === tourId && j.settled)
          .reduce((sum, j) => sum + (j.payoutAmount ?? 0) + (j.payoutTokens ?? 0), 0);
        const batchTotal = validRows.reduce(
          (sum, r) =>
            sum + Math.max(0, Math.floor(r.pkrWon)) + Math.max(0, Math.floor(r.tokensSent)),
          0,
        );
        const remainingBudget = Math.max(0, matchedTour.prize - alreadyAwarded);
        if (batchTotal > remainingBudget) {
          notify(
            `Match Prize Limit: Baaki sirf Rs ${remainingBudget} bacha hai — total Rs ${batchTotal} zyada hai.`,
            'error',
          );
          return false;
        }

        const batch = writeBatch(db);
        const playerAgg = new Map<
          string,
          {pkr: number; coins: number; wins: number; name: string}
        >();

        for (const row of validRows) {
          const target = unsettledMap.get(row.joinId)!;
          const pkr = Math.max(0, Math.floor(row.pkrWon));
          const tok = Math.max(0, Math.floor(row.tokensSent));
          batch.update(doc(db, 'joins', row.joinId), {
            settled: true,
            payoutAmount: pkr,
            payoutTokens: tok,
            updatedAt: serverTimestamp(),
          });

          if (pkr > 0 || tok > 0) {
            const prev = playerAgg.get(target.playerUid) || {
              pkr: 0,
              coins: 0,
              wins: 0,
              name: target.playerName || 'Player',
            };
            playerAgg.set(target.playerUid, {
              pkr: prev.pkr + pkr,
              coins: prev.coins + tok,
              wins: isOwner ? prev.wins + 1 : 1,
              name: prev.name,
            });
          }
        }

        for (const [playerUid, agg] of playerAgg.entries()) {
          batch.update(doc(db, 'players', playerUid), {
            ...(agg.pkr > 0 ? {pkr: increment(agg.pkr)} : {}),
            ...(agg.coins > 0 ? {coins: increment(agg.coins)} : {}),
            xp: increment(40),
            wins: increment(agg.wins),
            updatedAt: serverTimestamp(),
          });
          const lbSnap = await getDoc(doc(db, 'leaderboard', playerUid));
          if (lbSnap.exists()) {
            batch.update(doc(db, 'leaderboard', playerUid), {
              wins: increment(agg.wins),
              xp: increment(40),
              ...(agg.pkr > 0 ? {pkrWon: increment(agg.pkr)} : {}),
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(doc(db, 'leaderboard', playerUid), {
              uid: playerUid,
              name: agg.name.slice(0, 60),
              pic: DEFAULT_AVATAR_URL,
              team: '',
              wins: agg.wins,
              xp: 40,
              pkrWon: agg.pkr,
              updatedAt: serverTimestamp(),
            });
          }
        }

        const nextResults = buildMatchResultsArray(tourId, validRows);
        batch.update(doc(db, 'tournaments', tourId), {
          results: nextResults,
          resultsPublished: true,
          updatedAt: serverTimestamp(),
        });

        try {
          await batch.commit();
          notify(
            `Match Results save aur publish ho gaye (${nextResults.length} players settled)!`,
            'success',
          );
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `tournaments/${tourId}`);
          return false;
        }
      });
      return Boolean(res);
    },
    [buildMatchResultsArray, isAdmin, isOwner, joins, notify, runWithLock, toursRaw, uid],
  );

  const adminPublishMatchResults = useCallback(
    async (tourId: string) => {
      if (!isAdmin) return false;
      const nextResults = buildMatchResultsArray(tourId);
      try {
        await updateDoc(doc(db, 'tournaments', tourId), {
          results: nextResults,
          resultsPublished: true,
          updatedAt: serverTimestamp(),
        });
        notify(
          `Match Result publish ho gaya (${nextResults.length} players, winners + 0/0 updated)!`,
          'success',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `tournaments/${tourId}`);
      }
    },
    [buildMatchResultsArray, isAdmin, notify],
  );

  const verifySecondAdminPasscode = useCallback(
    async (rawPasscode: string) => {
      if (!firebaseUser || !firebaseUser.emailVerified) {
        notify('Pehle Google account se sign in karein.', 'warning');
        return false;
      }
      if (secondAdminBlocked) {
        notify('Second Admin Panel ko Owner ne block kar diya hai.', 'error');
        return false;
      }
      const cleanPasscode = rawPasscode.trim().slice(0, 20);
      if (cleanPasscode.length < 4) {
        notify('Sahi Second Admin password darj karein.', 'warning');
        return false;
      }

      const adminRef = doc(db, 'admins', firebaseUser.uid);
      try {
        const existingSnap = await getDoc(adminRef);
        if (existingSnap.exists()) {
          await updateDoc(adminRef, {
            passcode: cleanPasscode,
          });
        } else {
          await setDoc(adminRef, {
            uid: firebaseUser.uid,
            email: (firebaseUser.email || '').slice(0, 120),
            passcode: cleanPasscode,
            createdAt: serverTimestamp(),
          });
        }
        try {
          window.sessionStorage.setItem(SECOND_ADMIN_SESSION_KEY, firebaseUser.uid);
        } catch {
          // Ignore storage errors
        }
        setSecondAdminUnlocked(true);
        notify('Second Admin Panel unlock ho gaya!', 'success');
        return true;
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as {code?: unknown}).code)
            : '';
        if (code.includes('permission-denied')) {
          notify(
            'Galat password ya Second Admin Panel Owner ne block kiya hai.',
            'error',
          );
          return false;
        }
        handleFirestoreError(err, OperationType.WRITE, `admins/${firebaseUser.uid}`);
      }
    },
    [firebaseUser, notify, secondAdminBlocked],
  );

  const ownerSetSecondAdminBlocked = useCallback(
    async (blocked: boolean) => {
      if (!isOwner) return false;
      try {
        await setDoc(doc(db, 'settings', 'secondAdminStatus'), {
          blocked,
          updatedAt: serverTimestamp(),
        });
        notify(
          blocked
            ? 'Second Admin Panel block kar diya gaya hai.'
            : 'Second Admin Panel unblock kar diya gaya hai.',
          blocked ? 'warning' : 'success',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'settings/secondAdminStatus');
      }
    },
    [isOwner, notify],
  );

  const ownerUpdateSiteSettings = useCallback(
    async (next: SiteSettings) => {
      if (!isOwner) return false;
      const cleanLabel = next.jazzcashLabel.trim().slice(0, 60) || 'JazzCash / Easypaisa';
      const payload = {
        jazzcashNumber: next.jazzcashNumber.trim().slice(0, 25),
        jazzcashLabel: cleanLabel,
        easypaisaNumber: next.easypaisaNumber.trim().slice(0, 25),
        whatsappPrimary: next.whatsappPrimary.trim().slice(0, 25),
        whatsappPrimaryLabel: next.whatsappPrimaryLabel.trim().slice(0, 40) || 'Owner Support',
        whatsappSecondary: next.whatsappSecondary.trim().slice(0, 25),
        whatsappSecondaryLabel: next.whatsappSecondaryLabel.trim().slice(0, 40) || 'Admin 2 Support',
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'settings', 'siteContact'), payload);
        notify('Numbers live update ho gaye — ab poori app par foran show honge!', 'success');
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'settings/siteContact');
        return false;
      }
    },
    [isOwner, notify],
  );

  const ownerAdjustPlayerCoins = useCallback(
    async (playerUid: string, deltaCoins: number) => {
      if (!isOwner) return false;
      const res = await runWithLock(`adj-coins:${playerUid}`, async () => {
        const delta = Math.trunc(deltaCoins);
        if (!Number.isFinite(delta) || delta === 0) {
          notify('Coins ki sahi quantity likhein.', 'warning');
          return false;
        }

        const snap = await getDocFromServer(doc(db, 'players', playerUid));
        if (!snap.exists()) {
          notify('Player record nahi mila.', 'warning');
          return false;
        }
        const currentCoins = Number(snap.data().coins ?? 0);
        const targetName = String(snap.data().name || 'Player');
        const nextCoins = Math.max(0, Math.min(10000000, currentCoins + delta));
        try {
          await updateDoc(doc(db, 'players', playerUid), {
            coins: nextCoins,
            updatedAt: serverTimestamp(),
          });
          notify(
            delta > 0
              ? `+${delta} Coins ${targetName} ki ID mein daal diye gaye (New: ${nextCoins}).`
              : `${targetName} ki ID se Coins update ho gaye (New: ${nextCoins}).`,
            'success',
          );
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `players/${playerUid}`);
          return false;
        }
      });
      return Boolean(res);
    },
    [isOwner, notify, runWithLock],
  );

  const ownerZeroPlayerTokens = useCallback(
    async (playerUid: string) => {
      if (!isOwner) return false;
      const res = await runWithLock(`zero:${playerUid}`, async () => {
        try {
          await updateDoc(doc(db, 'players', playerUid), {
            coins: 0,
            bonusCoins: 0,
            updatedAt: serverTimestamp(),
          });
          notify('Player ke sabhi Tokens (0 Top-Up · 0 Bonus) clear kar diye gaye.', 'info');
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `players/${playerUid}`);
          return false;
        }
      });
      return Boolean(res);
    },
    [isOwner, notify, runWithLock],
  );

  const ownerResetPlayerStats = useCallback(
    async (playerUid: string) => {
      if (!isOwner) return false;
      const res = await runWithLock(`reset-stats:${playerUid}`, async () => {
        const batch = writeBatch(db);
        batch.update(doc(db, 'players', playerUid), {
          wins: 0,
          pkr: 0,
          xp: 0,
          updatedAt: serverTimestamp(),
        });
        batch.delete(doc(db, 'leaderboard', playerUid));
        try {
          await batch.commit();
          notify(
            'Player ke PKR / Wins reset ho gaye aur Leaderboard se bhi hata diya gaya!',
            'success',
          );
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `players/${playerUid}`);
          return false;
        }
      });
      return Boolean(res);
    },
    [isOwner, notify, runWithLock],
  );

  const ownerRemoveFromLeaderboard = useCallback(
    async (playerUid: string) => {
      if (!isOwner) return false;
      const res = await runWithLock(`rm-lb:${playerUid}`, async () => {
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'leaderboard', playerUid));
          const existsInPlayers = allPlayers.some((p) => p.uid === playerUid);
          if (existsInPlayers) {
            batch.update(doc(db, 'players', playerUid), {
              wins: 0,
              pkr: 0,
              xp: 0,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
          notify('Player Leaderboard se hata diya gaya aur test PKR/Wins clear ho gaye.', 'success');
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `leaderboard/${playerUid}`);
          return false;
        }
      });
      return Boolean(res);
    },
    [allPlayers, isOwner, notify, runWithLock],
  );

  const ownerZeroAllPlayersTokens = useCallback(async () => {
    if (!isOwner) return false;
    const res = await runWithLock('zero-all-tokens', async () => {
      try {
        const snap = await getDocs(query(collection(db, 'players'), limit(500)));
        const docsToZero = snap.docs.filter((docSnap) => {
          const d = docSnap.data();
          return Number(d.coins ?? 0) > 0 || Number(d.bonusCoins ?? 0) > 0;
        });
        if (docsToZero.length === 0) {
          notify('Sabhi players ke tokens pehle hi 0 hain.', 'info');
          return true;
        }
        for (let i = 0; i < docsToZero.length; i += 400) {
          const chunk = docsToZero.slice(i, i + 400);
          const batch = writeBatch(db);
          chunk.forEach((docSnap) => {
            batch.update(doc(db, 'players', docSnap.id), {
              coins: 0,
              bonusCoins: 0,
              updatedAt: serverTimestamp(),
            });
          });
          await batch.commit();
        }
        notify(
          `Sabhi ${docsToZero.length} players ke Top-Up aur Bonus Tokens 0 kar diye gaye!`,
          'success',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'players');
        return false;
      }
    });
    return Boolean(res);
  }, [isOwner, notify, runWithLock]);

  const ownerClearEntireLeaderboard = useCallback(async () => {
    if (!isOwner) return false;
    const res = await runWithLock('clear-entire-leaderboard', async () => {
      try {
        const [lbSnap, winnersSnap] = await Promise.all([
          getDocs(query(collection(db, 'leaderboard'), limit(500))),
          getDocs(query(collection(db, 'players'), where('wins', '>', 0), limit(500))),
        ]);

        const ops: Array<{kind: 'delLb' | 'resetWin'; id: string}> = [];
        lbSnap.docs.forEach((d) => ops.push({kind: 'delLb', id: d.id}));
        winnersSnap.docs.forEach((d) => ops.push({kind: 'resetWin', id: d.id}));

        if (ops.length === 0) {
          notify('Leaderboard pehle hi bilkul fresh (0 players) hai.', 'info');
          return true;
        }

        for (let i = 0; i < ops.length; i += 400) {
          const chunk = ops.slice(i, i + 400);
          const batch = writeBatch(db);
          chunk.forEach((op) => {
            if (op.kind === 'delLb') {
              batch.delete(doc(db, 'leaderboard', op.id));
            } else {
              batch.update(doc(db, 'players', op.id), {
                wins: 0,
                xp: 0,
                updatedAt: serverTimestamp(),
              });
            }
          });
          await batch.commit();
        }
        lastLeaderboardSyncKeyRef.current = '';
        notify(
          `Leaderboard shuru se fresh reset ho gaya (${lbSnap.docs.length} purane entries nikal diye gaye)!`,
          'success',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, 'leaderboard');
        return false;
      }
    });
    return Boolean(res);
  }, [isOwner, notify, runWithLock]);

  const adminProcessTransfer = useCallback(
    async (transferId: string, action: 'Completed' | 'Rejected') => {
      if (!isOwner) return;
      await runWithLock(`tx:${transferId}`, async () => {
        const target = transfers.find((t) => t.id === transferId);
        if (!target || target.status !== 'Pending') return;

        const batch = writeBatch(db);
        batch.update(doc(db, 'transfers', transferId), {
          status: action,
          updatedAt: serverTimestamp(),
        });

        if (action === 'Rejected') {
          batch.update(doc(db, 'players', target.fromUid), {
            coins: increment(target.amount),
            updatedAt: serverTimestamp(),
          });
        } else {
          let recipientUid =
            allPlayers.find(
              (p) =>
                p.num === target.to ||
                p.gmail.toLowerCase() === target.to.toLowerCase(),
            )?.uid || '';

          if (!recipientUid) {
            const byNum = await getDocs(
              query(collection(db, 'players'), where('num', '==', target.to), limit(1)),
            );
            let recipientDoc = byNum.docs[0];
            if (!recipientDoc) {
              const byGmail = await getDocs(
                query(
                  collection(db, 'players'),
                  where('gmail', '==', target.to.toLowerCase()),
                  limit(1),
                ),
              );
              recipientDoc = byGmail.docs[0];
            }
            recipientUid = recipientDoc?.id || '';
          }

          if (!recipientUid) {
            notify(`Recipient "${target.to}" not found in cloud players.`, 'warning');
            return;
          }
          batch.update(doc(db, 'players', recipientUid), {
            coins: increment(target.amount),
            updatedAt: serverTimestamp(),
          });
        }

        try {
          await batch.commit();
          notify(
            action === 'Completed'
              ? `Transfer completed: ${target.amount} Coins sent to ${target.to}.`
              : `Transfer rejected & ${target.amount} Coins refunded.`,
            action === 'Completed' ? 'success' : 'info',
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `transfers/${transferId}`);
        }
      });
    },
    [allPlayers, isOwner, notify, runWithLock, transfers],
  );

  const createNeedPlayerPost = useCallback(
    async (params: {
      role: PlayerRole;
      mode: SquadPostMode;
      playersNeeded: number;
      inGameUid: string;
      squadName?: string;
      whatsapp?: string;
      note?: string;
    }) => {
      if (!user || !uid) {
        notify('Post lagane ke liye pehle login karein.', 'warning');
        return false;
      }
      const cleanUid = params.inGameUid.trim().slice(0, 60);
      if (!cleanUid) {
        notify('Apni In-Game UID darj karein.', 'warning');
        return false;
      }
      const res = await runWithLock('create-need-player', async () => {
        const id = sanitizeId(`np_${uid.slice(0, 12)}_${Date.now()}`);
        const cleanPlayersNeeded = Math.min(4, Math.max(1, Math.floor(params.playersNeeded || 1)));
        const cleanWhatsapp = (params.whatsapp || '').replace(/[^0-9+]/g, '').slice(0, 25);
        const cleanNote = (params.note || '').trim().slice(0, 200);
        const cleanSquad = (params.squadName || user.team || '').trim().slice(0, 60);
        try {
          await setDoc(doc(db, 'needPlayers', id), {
            id,
            authorUid: uid,
            authorName: user.name.trim().slice(0, 60) || 'Player',
            inGameUid: cleanUid,
            squadName: cleanSquad,
            role: params.role,
            mode: params.mode,
            playersNeeded: cleanPlayersNeeded,
            whatsapp: cleanWhatsapp,
            note: cleanNote,
            status: 'Open',
            interestedCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          notify(`${params.role} ki request live ho gayi!`, 'success');
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `needPlayers/${id}`);
          notify('Request post nahi ho saki. Dobara koshish karein.', 'error');
          return false;
        }
      });
      return Boolean(res);
    },
    [notify, runWithLock, uid, user],
  );

  const toggleNeedPlayerStatus = useCallback(
    async (postId: string, nextStatus: 'Open' | 'Filled') => {
      if (!uid) return false;
      const res = await runWithLock(`np-status:${postId}`, async () => {
        try {
          await updateDoc(doc(db, 'needPlayers', postId), {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
          notify(
            nextStatus === 'Filled'
              ? 'Request ko Filled mark kar diya gaya.'
              : 'Request dobara Open kar di gayi.',
            'info',
          );
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `needPlayers/${postId}`);
          notify('Status update nahi ho saka.', 'error');
          return false;
        }
      });
      return Boolean(res);
    },
    [notify, runWithLock, uid],
  );

  const deleteNeedPlayerPost = useCallback(
    async (postId: string) => {
      if (!uid) return false;
      const res = await runWithLock(`np-delete:${postId}`, async () => {
        try {
          await deleteDoc(doc(db, 'needPlayers', postId));
          notify('Need Player post delete ho gayi.', 'info');
          return true;
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `needPlayers/${postId}`);
          notify('Post delete nahi ho saki.', 'error');
          return false;
        }
      });
      return Boolean(res);
    },
    [notify, runWithLock, uid],
  );

  const markNeedPlayerInterested = useCallback(
    async (postId: string) => {
      if (!uid) return false;
      const storageKey = `battle_arena_np_ready_${uid}`;
      try {
        const raw = window.localStorage.getItem(storageKey);
        const list: string[] = raw ? JSON.parse(raw) : [];
        if (list.includes(postId)) {
          notify('Aap pehle hi is squad ko Ready signal bhej chuke hain.', 'info');
          return false;
        }
        await updateDoc(doc(db, 'needPlayers', postId), {
          interestedCount: increment(1),
          updatedAt: serverTimestamp(),
        });
        window.localStorage.setItem(storageKey, JSON.stringify([...list, postId].slice(-100)));
        notify('Squad captain ko aapka Ready signal mil gaya!', 'success');
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `needPlayers/${postId}`);
        notify('Signal nahi bheja ja saka.', 'error');
        return false;
      }
    },
    [notify, uid],
  );

  return {
    authReady,
    profileLoaded,
    firebaseUser,
    isAdmin,
    isOwner,
    isStaffAdmin,
    isSecondAdminDoc,
    isSecondAdminSessionActive,
    secondAdminBlocked,
    siteSettings,
    user,
    allPlayers,
    tours,
    deps,
    wds,
    transfers,
    joins: visibleJoins,
    leaderboard,
    needPlayers,
    toast,
    dismissToast: () => setToast(null),
    notify,
    signInWithGoogle,
    completeOnboarding,
    logout,
    joinTournament,
    createNeedPlayerPost,
    toggleNeedPlayerStatus,
    deleteNeedPlayerPost,
    markNeedPlayerInterested,
    claimAdReward,
    applyWheelResult,
    claimDailyStreak,
    claimWeeklyTask,
    submitDeposit,
    submitWithdraw,
    sendCoins,
    saveProfile,
    updateAvatar,
    verifySecondAdminPasscode,
    ownerSetSecondAdminBlocked,
    ownerUpdateSiteSettings,
    ownerAdjustPlayerCoins,
    ownerZeroPlayerTokens,
    ownerZeroAllPlayersTokens,
    ownerResetPlayerStats,
    ownerRemoveFromLeaderboard,
    ownerClearEntireLeaderboard,
    adminSeedStarterTournaments,
    adminAddTournament,
    adminUpdateTournamentRoom,
    adminSetTournamentStatus,
    adminDeleteTournament,
    adminCancelTournament,
    adminApproveDeposit,
    adminRejectDeposit,
    adminApproveWithdraw,
    adminRejectWithdraw,
    adminSettleJoinWin,
    adminSettleMatchBatch,
    adminPublishMatchResults,
    adminProcessTransfer,
  };
}

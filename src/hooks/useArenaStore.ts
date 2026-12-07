import {useCallback, useEffect, useState} from 'react';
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
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DAILY_AD_LIMIT,
  DAILY_SPIN_LIMIT,
  DEFAULT_AVATAR_URL,
  INITIAL_TOURNAMENTS,
  WEEKLY_TASKS,
} from '../data/initialData';
import {auth, db, googleProvider, handleFirestoreError, OperationType} from '../firebase';
import type {
  CoinTransfer,
  DepositRequest,
  JoinedTournament,
  MatchResultEntry,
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
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [allPlayers, setAllPlayers] = useState<UserAccount[]>([]);

  const [toursRaw, setToursRaw] = useState<Omit<Tournament, 'countdownSec'>[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [deps, setDeps] = useState<DepositRequest[]>([]);
  const [wds, setWds] = useState<WithdrawRequest[]>([]);
  const [transfers, setTransfers] = useState<CoinTransfer[]>([]);
  const [joins, setJoins] = useState<JoinedTournament[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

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

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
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
    });
    return unsubscribe;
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
        handleFirestoreError(error, OperationType.GET, statusPath);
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
        handleFirestoreError(error, OperationType.GET, adminPath);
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
        if (!secretSnap.exists()) {
          await setDoc(doc(db, 'settings', 'secondAdminSecret'), {
            passcode: '82600',
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-blocking fallback: firestore.rules defaults unblocked + 82600 if absent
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
    const q = query(collection(db, 'players'), limit(100));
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
    if (!authReady || !uid || !emailVerified) return;
    let active = true;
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
      unsubscribe();
    };
  }, [authReady, uid, emailVerified, firebaseUser?.email]);

  // Tournaments subscription
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setToursRaw([]);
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
                  partnerName: r.partnerName ? String(r.partnerName) : undefined,
                  partnerInGameUid: r.partnerInGameUid ? String(r.partnerInGameUid) : undefined,
                  pkrWon: Number(r.pkrWon ?? 0),
                  tokensSent: Number(r.tokensSent ?? 0),
                  won: Boolean(r.won),
                }))
              : undefined,
            resultsPublished: Boolean(d.resultsPublished),
          };
        });
        setToursRaw(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'tournaments');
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
        handleFirestoreError(error, OperationType.LIST, 'joins');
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
    notify('Signed out of Battle Arena PK.', 'info');
  }, [notify]);

  const joinTournament = useCallback(
    async (
      tourId: string,
      details?: {
        playerName?: string;
        playerInGameUid?: string;
        partnerName?: string;
        partnerInGameUid?: string;
      },
    ): Promise<JoinedTournament | null> => {
      if (!user || !firebaseUser) return null;
      const tour = tours.find((t) => t.id === tourId);
      if (!tour) return null;

      const existingJoin = joins.find(
        (j) => j.playerUid === user.uid && j.tourId === tour.id,
      );
      if (existingJoin) {
        notify(`Already joined ${tour.name}. Room details khol rahe hain.`, 'info');
        return existingJoin;
      }

      const tourStatus = tour.status || 'open';
      if (tourStatus !== 'open') {
        notify(
          tourStatus === 'live'
            ? 'Yeh match LIVE start ho chuka hai — ab join nahi ho sakta.'
            : 'Is match ki registration close ho chuki hai.',
          'warning',
        );
        return null;
      }

      if (tour.slotsFilled >= tour.slotsTotal) {
        notify('Is tournament ke slots full ho chuke hain.', 'warning');
        return null;
      }

      const cleanPlayerName = (details?.playerName || user.name || 'Player').trim().slice(0, 60);
      const cleanPlayerUid = (details?.playerInGameUid || '').trim().slice(0, 60);
      const cleanPartnerName = (details?.partnerName || '').trim().slice(0, 60);
      const cleanPartnerUid = (details?.partnerInGameUid || '').trim().slice(0, 60);

      if (!cleanPlayerName || !cleanPlayerUid) {
        notify('Apna In-Game Name aur In-Game UID darj karna lazmi hai.', 'warning');
        return null;
      }

      const isDuoMode = tour.type === 'BR Duo' || tour.type === 'Duo';
      if (isDuoMode && (!cleanPartnerName || !cleanPartnerUid)) {
        notify('BR Duo ke liye apne saathi (partner) ka Name aur In-Game UID bhi darj karein.', 'warning');
        return null;
      }

      const totalBalance = user.coins + user.bonusCoins;
      if (totalBalance < tour.entry) {
        notify(
          `Insufficient Entry Fee (${totalBalance} available, ${tour.entry} needed).`,
          'warning',
        );
        return null;
      }

      const usedBonus = Math.min(user.bonusCoins, tour.entry);
      const usedMain = tour.entry - usedBonus;

      const joinId = sanitizeId(`join_${user.uid.slice(0, 12)}_${Date.now()}`);
      const batch = writeBatch(db);

      batch.update(doc(db, 'players', user.uid), {
        coins: user.coins - usedMain,
        bonusCoins: user.bonusCoins - usedBonus,
        xp: increment(25),
        joinsCount: increment(1),
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'tournaments', tour.id), {
        slotsFilled: increment(1),
        updatedAt: serverTimestamp(),
      });

      const joinPayload: Record<string, unknown> = {
        id: joinId,
        playerUid: user.uid,
        num: user.num,
        playerName: cleanPlayerName,
        playerInGameUid: cleanPlayerUid,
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
        notify(`Joined ${tour.name}! +25 XP earned.`, 'success');
        return {
          id: joinId,
          playerUid: user.uid,
          num: user.num,
          playerName: cleanPlayerName,
          playerInGameUid: cleanPlayerUid,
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
        handleFirestoreError(error, OperationType.WRITE, `joins/${joinId}`);
      }
    },
    [firebaseUser, joins, notify, tours, user],
  );

  const claimAdReward = useCallback(async () => {
    if (!user) return;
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
  }, [notify, user]);

  const applyWheelResult = useCallback(
    async (segment: WheelSegment) => {
      if (!user) return;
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
    },
    [notify, user],
  );

  const claimDailyStreak = useCallback(async () => {
    if (!user) return false;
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
    }
  }, [notify, user]);

  const claimWeeklyTask = useCallback(
    async (taskId: string) => {
      if (!user) return;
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
    },
    [joins, notify, user],
  );

  const submitDeposit = useCallback(
    async (params: {amount: number; fileName: string}) => {
      if (!user) return false;
      const fileName = params.fileName.trim().slice(0, 120);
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
          amount: Math.max(10, Math.floor(params.amount)),
          bonus: 15,
          fileName,
          status: 'Pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(
          `Deposit request for ${params.amount} PKR submitted (Pending admin review).`,
          'success',
        );
        return true;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `deposits/${depositId}`);
      }
    },
    [notify, user],
  );

  const submitWithdraw = useCallback(
    async (params: {targetNumber: string; amount: number}) => {
      if (!user) return false;
      const targetNumber = params.targetNumber.replace(/\s+/g, '').trim().slice(0, 25);
      const amount = Math.floor(params.amount);

      if (!targetNumber || targetNumber.length < 10) {
        notify('Enter a valid JazzCash or Easypaisa number.', 'warning');
        return false;
      }
      if (!amount || amount < 50) {
        notify('Minimum withdrawal amount is Rs 50.', 'warning');
        return false;
      }
      if (amount > user.pkr) {
        notify(
          `Insufficient PKR winnings (Rs ${user.pkr} available).`,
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
      }
    },
    [notify, user],
  );

  const sendCoins = useCallback(
    async (params: {recipient: string; amount: number}) => {
      if (!user) return false;
      const recipient = params.recipient.trim().slice(0, 120);
      const amount = Math.floor(params.amount);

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
      if (amount > user.coins) {
        notify(
          `Sirf Top-Up Tokens (${user.coins} available) send ho sakte hain — Bonus Tokens withdraw/transfer nahi hote.`,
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
      }
    },
    [notify, user],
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
        : {};

      const defaultSlots =
        params.type === 'BR'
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
    async (tourId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'tournaments', tourId));
        notify('Tournament deleted.', 'info');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `tournaments/${tourId}`);
      }
    },
    [isAdmin, notify],
  );

  const adminApproveDeposit = useCallback(
    async (depositId: string) => {
      if (!isOwner) return;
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
    },
    [deps, isOwner, notify],
  );

  const adminRejectDeposit = useCallback(
    async (depositId: string) => {
      if (!isOwner) return;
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
    },
    [deps, isOwner, notify],
  );

  const adminApproveWithdraw = useCallback(
    async (withdrawId: string) => {
      if (!isOwner) return;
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
    },
    [isOwner, notify, wds],
  );

  const adminRejectWithdraw = useCallback(
    async (withdrawId: string) => {
      if (!isOwner) return;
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
    },
    [isOwner, notify, wds],
  );

  const buildMatchResultsArray = useCallback(
    (
      tourId: string,
      override?: {joinId: string; pkrWon: number; tokensSent: number},
    ): MatchResultEntry[] => {
      const matchJoins = joins.filter((j) => j.tourId === tourId).slice(0, 100);
      const entries = matchJoins.map((j) => {
        const isOverridden = override && override.joinId === j.id;
        const pkrWon = isOverridden
          ? override.pkrWon
          : j.settled
            ? Math.max(0, Math.floor(j.payoutAmount ?? 0))
            : 0;
        const tokensSent = isOverridden
          ? override.tokensSent
          : j.settled
            ? Math.max(0, Math.floor(j.payoutTokens ?? 0))
            : 0;
        const won = pkrWon > 0 || tokensSent > 0;
        return {
          joinId: j.id,
          playerName: j.playerName || 'Player',
          playerInGameUid: j.playerInGameUid || '',
          ...(j.partnerName ? {partnerName: j.partnerName} : {}),
          ...(j.partnerInGameUid ? {partnerInGameUid: j.partnerInGameUid} : {}),
          pkrWon,
          tokensSent,
          won,
        };
      });
      return entries.sort((a, b) => {
        if (a.won !== b.won) return a.won ? -1 : 1;
        return b.pkrWon + b.tokensSent - (a.pkrWon + a.tokensSent);
      });
    },
    [joins],
  );

  const adminSettleJoinWin = useCallback(
    async (joinId: string, customPkr?: number, customTokens?: number) => {
      if (!isAdmin) return;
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
      if (
        matchedTour &&
        (matchedTour.status || 'open') === 'open' &&
        matchedTour.slotsFilled < matchedTour.slotsTotal
      ) {
        notify(
          'Pehle match ki Registration Close karein ya Players Full hone dein, phir Result settle karein.',
          'warning',
        );
        return;
      }

      const awardPkr = Math.max(0, Math.floor(customPkr ?? 0));
      const awardTokens = Math.max(0, Math.floor(customTokens ?? 0));

      if (
        !isOwner &&
        matchedTour &&
        (awardPkr > matchedTour.prize ||
          awardTokens > matchedTour.prize ||
          awardPkr + awardTokens > matchedTour.prize)
      ) {
        notify(
          `Admin Prize Pool limit (Rs ${matchedTour.prize}) se zyada PKR ya Tokens send nahi kar sakta.`,
          'error',
        );
        return;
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
      }

      if (matchedTour) {
        const nextResults = buildMatchResultsArray(target.tourId, {
          joinId,
          pkrWon: awardPkr,
          tokensSent: awardTokens,
        });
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
          notify(`Winner settled: +${parts.join(' & ')} sent to ${target.playerName}!`, 'success');
        } else {
          notify(`${target.playerName} ko 0 (No Win) mark kar diya gaya.`, 'info');
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `joins/${joinId}`);
      }
    },
    [buildMatchResultsArray, isAdmin, isOwner, joins, notify, toursRaw, uid],
  );

  const adminPublishMatchResults = useCallback(
    async (tourId: string) => {
      if (!isAdmin) return false;
      const matchedTour = toursRaw.find((t) => t.id === tourId);
      if (
        matchedTour &&
        (matchedTour.status || 'open') === 'open' &&
        matchedTour.slotsFilled < matchedTour.slotsTotal
      ) {
        notify(
          'Pehle Registration Close karein ya Players Full hone dein, phir Results publish karein.',
          'warning',
        );
        return false;
      }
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
    [buildMatchResultsArray, isAdmin, notify, toursRaw],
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
        notify('Sahi Second Admin password darj karein (82600).', 'warning');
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

  const ownerAdjustPlayerCoins = useCallback(
    async (playerUid: string, deltaCoins: number) => {
      if (!isOwner) return false;
      const delta = Math.trunc(deltaCoins);
      if (!Number.isFinite(delta) || delta === 0) {
        notify('Coins ki sahi quantity likhein.', 'warning');
        return false;
      }

      const target = allPlayers.find((p) => p.uid === playerUid);
      let currentCoins = target?.coins;
      let targetName = target?.name || 'Player';

      if (currentCoins === undefined) {
        const snap = await getDoc(doc(db, 'players', playerUid));
        if (!snap.exists()) {
          notify('Player record nahi mila.', 'warning');
          return false;
        }
        currentCoins = Number(snap.data().coins ?? 0);
        targetName = String(snap.data().name || 'Player');
      }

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
      }
    },
    [allPlayers, isOwner, notify],
  );

  const adminProcessTransfer = useCallback(
    async (transferId: string, action: 'Completed' | 'Rejected') => {
      if (!isOwner) return;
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
    },
    [allPlayers, isOwner, notify, transfers],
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
    user,
    allPlayers,
    tours,
    deps,
    wds,
    transfers,
    joins,
    toast,
    dismissToast: () => setToast(null),
    notify,
    signInWithGoogle,
    completeOnboarding,
    logout,
    joinTournament,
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
    ownerAdjustPlayerCoins,
    adminSeedStarterTournaments,
    adminAddTournament,
    adminUpdateTournamentRoom,
    adminSetTournamentStatus,
    adminDeleteTournament,
    adminApproveDeposit,
    adminRejectDeposit,
    adminApproveWithdraw,
    adminRejectWithdraw,
    adminSettleJoinWin,
    adminPublishMatchResults,
    adminProcessTransfer,
  };
}

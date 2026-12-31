import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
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
  DEFAULT_ADMIN2_PASSCODE,
  DEFAULT_AVATAR_URL,
  DEFAULT_OWNER_PASSCODE,
  DEFAULT_SITE_SETTINGS,
  getGroupLabel,
  isScrimDocType,
  OWNER_EMAIL,
  SCRIM_MAX_GROUPS,
  STARTER_SCRIMS,
} from '../data/initialData';
import {auth, db, googleProvider} from '../firebase';
import type {
  AdminRecord,
  PlayerAccount,
  Scrim,
  ScrimGroupSlot,
  ScrimJoin,
  ScrimResultEntry,
  ScrimStatus,
  SiteSettings,
  ToastMessage,
} from '../types';

const OWNER_SESSION_KEY = 'zs_owner_unlocked_00786';
const ADMIN2_SESSION_KEY = 'zs_admin2_unlocked_00786';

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

function formatTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    try {
      return val.toDate().toLocaleString();
    } catch {
      return 'Just now';
    }
  }
  if (typeof val === 'string' && val.trim()) return val;
  return 'Just now';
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

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code)
      : '';
  if (code.includes('unauthorized-domain')) {
    return 'Is domain par Google Sign-In allow nahi hai. Official website link se open karein.';
  }
  if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) {
    return 'Google sign-in band kar diya gaya. Dobara try karein.';
  }
  if (code.includes('popup-blocked')) {
    return 'Popup block hua hai. Chrome ya Safari mein dobara try karein.';
  }
  if (code.includes('network-request-failed')) {
    return 'Internet connection check karein aur dobara try karein.';
  }
  if (code.includes('disallowed') || code.includes('useragent')) {
    return 'WhatsApp browser mein Google login block hai. Link copy karke Chrome ya Safari mein open karein.';
  }
  if (code.includes('web-storage-unsupported')) {
    return 'Browser cookies allow karein aur dobara open karein.';
  }
  return 'Google sign-in nahi ho saka. Chrome (Android) ya Safari (iOS) mein open karke dobara try karein.';
}

function mapPlayerDoc(uid: string, d: Record<string, unknown>, fallbackEmail = ''): PlayerAccount {
  return {
    uid: String(d.uid || uid),
    num: String(d.num || ''),
    name: String(d.name || 'Player'),
    gmail: String(d.gmail || fallbackEmail),
    coins: Math.max(0, Number(d.coins ?? 0)),
    bonusCoins: Math.max(0, Number(d.bonusCoins ?? 0)),
    pkr: Math.max(0, Number(d.pkr ?? 0)),
    xp: Math.max(0, Number(d.xp ?? 0)),
    inGameUid: String(d.inGameUid || ''),
    team: String(d.team || ''),
    pic: String(d.pic || DEFAULT_AVATAR_URL),
    wins: Math.max(0, Number(d.wins ?? 0)),
    joinsCount: Math.max(0, Number(d.joinsCount ?? 0)),
  };
}

function readSessionFlag(key: string, expectedUid: string): boolean {
  try {
    return window.sessionStorage.getItem(key) === expectedUid;
  } catch {
    return false;
  }
}

function writeSessionFlag(key: string, uid: string | null): void {
  try {
    if (uid) {
      window.sessionStorage.setItem(key, uid);
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage restrictions
  }
}

export function useScrimsStore() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [player, setPlayer] = useState<PlayerAccount | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [scrims, setScrims] = useState<Scrim[]>([]);
  const [scrimsLoaded, setScrimsLoaded] = useState(false);
  const [joins, setJoins] = useState<ScrimJoin[]>([]);
  const [allPlayers, setAllPlayers] = useState<PlayerAccount[]>([]);
  const [adminsList, setAdminsList] = useState<AdminRecord[]>([]);

  const [secondAdminBlocked, setSecondAdminBlocked] = useState(false);
  const [isSecondAdminDoc, setIsSecondAdminDoc] = useState(false);
  const [ownerUnlocked, setOwnerUnlocked] = useState(false);
  const [admin2Unlocked, setAdmin2Unlocked] = useState(false);
  const [ownerPasscode, setOwnerPasscode] = useState(DEFAULT_OWNER_PASSCODE);
  const [admin2Passcode, setAdmin2Passcode] = useState(DEFAULT_ADMIN2_PASSCODE);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const locksRef = useRef<Set<string>>(new Set());

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    setToast({id: Date.now(), text, tone});
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const runWithLock = useCallback(
    async <T,>(key: string, fn: () => Promise<T>): Promise<T | null> => {
      if (locksRef.current.has(key)) return null;
      locksRef.current.add(key);
      try {
        return await fn();
      } finally {
        locksRef.current.delete(key);
      }
    },
    [],
  );

  // Handle Google redirect sign-in results safely on mobile
  useEffect(() => {
    let active = true;
    void getRedirectResult(auth)
      .then((res) => {
        if (active && res?.user) {
          notify('Google account verified!', 'success');
        }
      })
      .catch((err) => {
        if (!active) return;
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as {code?: unknown}).code)
            : '';
        if (code) {
          notify(formatAuthError(err), 'warning');
        }
      });
    return () => {
      active = false;
    };
  }, [notify]);

  // Auth listener with safety fallback so the site never hangs on any device
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAuthReady(true);
      setProfileLoaded(true);
    }, 3500);

    const unsubscribe = onAuthStateChanged(
      auth,
      (fbUser) => {
        window.clearTimeout(timer);
        setFirebaseUser(fbUser);
        if (!fbUser) {
          setPlayer(null);
          setAllPlayers([]);
          setAdminsList([]);
          setIsSecondAdminDoc(false);
          setOwnerUnlocked(false);
          setAdmin2Unlocked(false);
          setProfileLoaded(true);
          setAuthReady(true);
          return;
        }
        setOwnerUnlocked(readSessionFlag(OWNER_SESSION_KEY, fbUser.uid));
        setAdmin2Unlocked(readSessionFlag(ADMIN2_SESSION_KEY, fbUser.uid));
        setProfileLoaded(false);
        setAuthReady(true);
      },
      (err) => {
        window.clearTimeout(timer);
        console.warn('Auth listener warning:', err);
        setPlayer(null);
        setProfileLoaded(true);
        setAuthReady(true);
      },
    );

    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  const uid = firebaseUser?.uid || '';
  const emailVerified = Boolean(
    firebaseUser &&
      (firebaseUser.emailVerified ||
        firebaseUser.providerData.some((p) => p.providerId === 'google.com')),
  );
  const isOwnerAccount = Boolean(
    firebaseUser?.emailVerified && firebaseUser.email?.toLowerCase() === OWNER_EMAIL,
  );
  const isOwnerSessionActive = Boolean(isOwnerAccount && ownerUnlocked);
  const isAdmin2Authorized = Boolean(isSecondAdminDoc && !secondAdminBlocked);
  const isAdmin2SessionActive = Boolean(isOwnerAccount || (isAdmin2Authorized && admin2Unlocked));
  const isAdmin = isOwnerAccount || isAdmin2Authorized;

  // 1) Public live WhatsApp & contact numbers (NO login required!)
  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'siteContact'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        setSiteSettings({
          jazzcashNumber:
            typeof d.jazzcashNumber === 'string' && d.jazzcashNumber.trim()
              ? d.jazzcashNumber.trim()
              : DEFAULT_SITE_SETTINGS.jazzcashNumber,
          jazzcashLabel:
            typeof d.jazzcashLabel === 'string' && d.jazzcashLabel.trim()
              ? d.jazzcashLabel.trim()
              : DEFAULT_SITE_SETTINGS.jazzcashLabel,
          easypaisaNumber:
            typeof d.easypaisaNumber === 'string' ? d.easypaisaNumber.trim() : '',
          whatsappPrimary:
            typeof d.whatsappPrimary === 'string' && d.whatsappPrimary.trim()
              ? d.whatsappPrimary.trim()
              : DEFAULT_SITE_SETTINGS.whatsappPrimary,
          whatsappPrimaryLabel:
            typeof d.whatsappPrimaryLabel === 'string' && d.whatsappPrimaryLabel.trim()
              ? d.whatsappPrimaryLabel.trim()
              : DEFAULT_SITE_SETTINGS.whatsappPrimaryLabel,
          whatsappSecondary:
            typeof d.whatsappSecondary === 'string' ? d.whatsappSecondary.trim() : '',
          whatsappSecondaryLabel:
            typeof d.whatsappSecondaryLabel === 'string' && d.whatsappSecondaryLabel.trim()
              ? d.whatsappSecondaryLabel.trim()
              : DEFAULT_SITE_SETTINGS.whatsappSecondaryLabel,
        });
      },
      (err) => {
        console.warn('Site contact listener warning:', err);
      },
    );
    return unsubscribe;
  }, []);

  // 2) Public live Daily Scrims list (NO login required — opens instantly on iOS/Android/Laptop!)
  useEffect(() => {
    const q = query(collection(db, 'tournaments'), limit(60));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: Scrim[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const rawType = String(d.type || 'Daily Scrims');
            if (!isScrimDocType(rawType)) return null;
            const rawResults = Array.isArray(d.results) ? d.results : [];
            const results: ScrimResultEntry[] = rawResults.map((r, idx) => {
              const item = (r || {}) as Record<string, unknown>;
              return {
                joinId: String(item.joinId || `res_${idx}`),
                groupNumber:
                  typeof item.groupNumber === 'number' && item.groupNumber >= 1
                    ? Math.floor(item.groupNumber)
                    : undefined,
                rank:
                  typeof item.rank === 'number' && item.rank >= 1
                    ? Math.floor(item.rank)
                    : idx + 1,
                teamName: String(item.teamName || item.playerName || 'Team'),
                playerName: String(item.playerName || 'IGL'),
                playerInGameUid: item.playerInGameUid
                  ? String(item.playerInGameUid)
                  : undefined,
                kills:
                  typeof item.kills === 'number' && Number.isFinite(item.kills)
                    ? Math.max(0, Math.floor(item.kills))
                    : undefined,
                pkrWon: Number(item.pkrWon ?? 0),
                tokensSent: Number(item.tokensSent ?? 0),
                won: Boolean(item.won),
              };
            });

            const statusRaw = String(d.status || 'open');
            const status: ScrimStatus =
              statusRaw === 'live' || statusRaw === 'closed' || statusRaw === 'ended'
                ? statusRaw
                : 'open';

            return {
              id: String(d.id || docSnap.id),
              name: String(d.name || 'Daily Scrims'),
              type: (rawType === 'League Room'
                ? 'League Room'
                : rawType === 'Scrim'
                  ? 'Scrim'
                  : 'Daily Scrims') as Scrim['type'],
              entry: Math.max(0, Number(d.entry ?? 0)),
              prize: Math.max(0, Number(d.prize ?? 0)),
              time: String(d.time || 'Today'),
              platform: String(d.platform || 'Bermuda · Mobile'),
              slotsTotal: SCRIM_MAX_GROUPS,
              slotsFilled: Math.max(0, Math.min(SCRIM_MAX_GROUPS, Number(d.slotsFilled ?? 0))),
              startAtMs: Number(d.startAtMs ?? Date.now()),
              roomId: String(d.roomId || ''),
              roomPass: String(d.roomPass || ''),
              status,
              results,
              resultsPublished: Boolean(d.resultsPublished),
            };
          })
          .filter((item): item is Scrim => item !== null)
          .sort((a, b) => {
            const rank = (s: ScrimStatus) =>
              s === 'live' ? 0 : s === 'open' ? 1 : s === 'closed' ? 2 : 3;
            const diff = rank(a.status) - rank(b.status);
            if (diff !== 0) return diff;
            return b.startAtMs - a.startAtMs;
          });
        setScrims(list);
        setScrimsLoaded(true);
      },
      (err) => {
        console.warn('Scrims listener warning:', err);
        setScrimsLoaded(true);
      },
    );
    return unsubscribe;
  }, []);

  // 3) Second Admin block status listener (signed-in users)
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setSecondAdminBlocked(false);
      return;
    }
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'secondAdminStatus'),
      (snap) => {
        setSecondAdminBlocked(Boolean(snap.exists() && snap.data().blocked));
      },
      () => {
        // Ignore non-fatal status read error
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified]);

  // 4) Second Admin membership listener
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setIsSecondAdminDoc(false);
      return;
    }
    const unsubscribe = onSnapshot(
      doc(db, 'admins', uid),
      (snap) => {
        setIsSecondAdminDoc(snap.exists());
      },
      () => {
        setIsSecondAdminDoc(false);
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified]);

  // 5) Owner-only secrets, players, and admins registry
  useEffect(() => {
    if (!authReady || !isOwnerAccount) return;

    const unsubOwnerSecret = onSnapshot(
      doc(db, 'settings', 'ownerSecret'),
      (snap) => {
        if (snap.exists() && typeof snap.data().passcode === 'string' && snap.data().passcode.trim()) {
          setOwnerPasscode(snap.data().passcode.trim());
        } else {
          setOwnerPasscode(DEFAULT_OWNER_PASSCODE);
        }
      },
      () => {
        setOwnerPasscode(DEFAULT_OWNER_PASSCODE);
      },
    );

    const unsubAdmin2Secret = onSnapshot(
      doc(db, 'settings', 'secondAdminSecret'),
      (snap) => {
        if (snap.exists() && typeof snap.data().passcode === 'string') {
          const val = snap.data().passcode.trim();
          // Migrate old legacy defaults cleanly to 00786
          if (val === '82600' || val === '123456' || !val) {
            setAdmin2Passcode(DEFAULT_ADMIN2_PASSCODE);
          } else {
            setAdmin2Passcode(val);
          }
        } else {
          setAdmin2Passcode(DEFAULT_ADMIN2_PASSCODE);
        }
      },
      () => {
        setAdmin2Passcode(DEFAULT_ADMIN2_PASSCODE);
      },
    );

    const unsubPlayers = onSnapshot(
      query(collection(db, 'players'), limit(100)),
      (snap) => {
        const list = snap.docs.map((docSnap) => mapPlayerDoc(docSnap.id, docSnap.data()));
        setAllPlayers(list);
      },
      () => {},
    );

    const unsubAdmins = onSnapshot(
      query(collection(db, 'admins'), limit(50)),
      (snap) => {
        setAdminsList(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              uid: String(d.uid || docSnap.id),
              email: String(d.email || ''),
              createdAt: formatTimestamp(d.createdAt),
            };
          }),
        );
      },
      () => {},
    );

    return () => {
      unsubOwnerSecret();
      unsubAdmin2Secret();
      unsubPlayers();
      unsubAdmins();
    };
  }, [authReady, isOwnerAccount]);

  // 6) Signed-in Player Profile listener (auto-creates on first Google sign-in!)
  useEffect(() => {
    if (!authReady || !uid) return;
    if (!emailVerified) {
      setPlayer(null);
      setProfileLoaded(true);
      return;
    }

    let active = true;
    const fallbackTimer = window.setTimeout(() => {
      if (active) setProfileLoaded(true);
    }, 4500);

    const playerRef = doc(db, 'players', uid);
    const unsubscribe = onSnapshot(
      playerRef,
      async (snap) => {
        if (!active) return;
        if (snap.exists()) {
          setPlayer(mapPlayerDoc(uid, snap.data(), firebaseUser?.email || ''));
          setProfileLoaded(true);
          return;
        }
        try {
          const serverSnap = await getDocFromServer(playerRef).catch(() => null);
          if (!active) return;
          if (serverSnap?.exists()) {
            setPlayer(mapPlayerDoc(uid, serverSnap.data(), firebaseUser?.email || ''));
            setProfileLoaded(true);
            return;
          }

          const email = (firebaseUser?.email || '').trim().slice(0, 120);
          const name =
            (firebaseUser?.displayName || email.split('@')[0] || 'IGL Player')
              .trim()
              .slice(0, 60) || 'IGL Player';
          if (email) {
            await setDoc(playerRef, {
              uid,
              num: '',
              name,
              gmail: email,
              coins: 0,
              bonusCoins: 15,
              pkr: 0,
              xp: 0,
              inGameUid: '',
              team: '',
              pic: DEFAULT_AVATAR_URL,
              streakDays: 0,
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
            notify(`Welcome ${name}!`, 'success');
            return;
          }
        } catch (err) {
          console.warn('Auto profile setup warning:', err);
        }
        if (active) {
          setProfileLoaded(true);
        }
      },
      (err) => {
        console.warn('Profile listener warning:', err);
        if (active) setProfileLoaded(true);
      },
    );

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, [authReady, uid, emailVerified, firebaseUser?.email, firebaseUser?.displayName, notify]);

  // 7) Joins listener (player sees own; admin sees all)
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setJoins([]);
      return;
    }
    const q = isAdmin
      ? query(collection(db, 'joins'), limit(200))
      : query(collection(db, 'joins'), where('playerUid', '==', uid), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: ScrimJoin[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            playerUid: String(d.playerUid || ''),
            num: String(d.num || ''),
            playerName: String(d.playerName || 'IGL'),
            playerInGameUid: d.playerInGameUid ? String(d.playerInGameUid) : undefined,
            teamName: String(d.teamName || 'Team'),
            teamKey: String(d.teamKey || ''),
            groupNumber:
              typeof d.groupNumber === 'number' && d.groupNumber >= 1
                ? Math.floor(d.groupNumber)
                : 0,
            tourId: String(d.tourId || ''),
            tour: String(d.tour || 'Daily Scrims'),
            type: (String(d.type || 'Daily Scrims') as ScrimJoin['type']),
            entry: Number(d.entry ?? 0),
            prize: Number(d.prize ?? 0),
            time: String(d.time || ''),
            roomId: String(d.roomId || ''),
            roomPass: String(d.roomPass || ''),
            settled: Boolean(d.settled),
            createdAt: formatTimestamp(d.createdAt),
          };
        });
        setJoins(list);
      },
      (err) => {
        console.warn('Joins listener warning:', err);
      },
    );
    return unsubscribe;
  }, [authReady, uid, emailVerified, isAdmin]);

  const visibleJoins = useMemo(() => {
    if (!scrimsLoaded) return joins;
    const ids = new Set(scrims.map((s) => s.id));
    return joins.filter((j) => ids.has(j.tourId));
  }, [joins, scrimsLoaded, scrims]);

  // Auth Actions
  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Google account verified!', 'success');
      return true;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as {code?: unknown}).code)
          : '';
      if (code.includes('popup-blocked') || code.includes('operation-not-supported')) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return true;
        } catch (rErr) {
          notify(formatAuthError(rErr), 'warning');
          return false;
        }
      }
      notify(formatAuthError(err), 'warning');
      return false;
    }
  }, [notify]);

  const logout = useCallback(async () => {
    writeSessionFlag(OWNER_SESSION_KEY, null);
    writeSessionFlag(ADMIN2_SESSION_KEY, null);
    setOwnerUnlocked(false);
    setAdmin2Unlocked(false);
    await signOut(auth);
    notify('Signed out.', 'info');
  }, [notify]);

  // Passcode Unlock for Owner Panel (default 00786)
  const unlockOwnerPanel = useCallback(
    async (passcodeInput: string): Promise<boolean> => {
      if (!firebaseUser || !isOwnerAccount) {
        notify('Owner Google account se login karein.', 'warning');
        return false;
      }
      const clean = passcodeInput.trim();
      const expected = ownerPasscode || DEFAULT_OWNER_PASSCODE;
      if (clean === expected) {
        writeSessionFlag(OWNER_SESSION_KEY, firebaseUser.uid);
        setOwnerUnlocked(true);
        notify('Owner Panel unlocked!', 'success');
        return true;
      }
      notify('Galat Owner password!', 'error');
      return false;
    },
    [firebaseUser, isOwnerAccount, ownerPasscode, notify],
  );

  // Passcode Unlock for Second Admin Panel (default 00786)
  const unlockAdmin2Panel = useCallback(
    async (passcodeInput: string): Promise<boolean> => {
      if (!firebaseUser) {
        notify('Pehle Google se sign in karein.', 'warning');
        return false;
      }
      if (isOwnerAccount) {
        writeSessionFlag(ADMIN2_SESSION_KEY, firebaseUser.uid);
        setAdmin2Unlocked(true);
        notify('Second Admin Panel opened as Owner.', 'success');
        return true;
      }
      if (secondAdminBlocked) {
        notify('Owner ne Second Admin Panel ko block kiya hua hai.', 'error');
        return false;
      }
      const clean = passcodeInput.trim();
      if (clean.length < 4 || clean.length > 20) {
        notify('Sahi password darj karein.', 'warning');
        return false;
      }
      try {
        await setDoc(doc(db, 'admins', firebaseUser.uid), {
          uid: firebaseUser.uid,
          email: (firebaseUser.email || 'admin@zeroesports.pk').slice(0, 120),
          passcode: clean,
          createdAt: serverTimestamp(),
        });
        writeSessionFlag(ADMIN2_SESSION_KEY, firebaseUser.uid);
        setAdmin2Unlocked(true);
        notify('Second Admin Panel unlocked!', 'success');
        return true;
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          notify('Galat password ya Owner ne admin access block kiya hai.', 'error');
          return false;
        }
        notify('Admin verify nahi ho saka. Dobara try karein.', 'error');
        return false;
      }
    },
    [firebaseUser, isOwnerAccount, secondAdminBlocked, notify],
  );

  // Player Profile update
  const saveProfile = useCallback(
    async (params: {name: string; inGameUid: string; team: string; num: string; pic?: string}) => {
      if (!player || !firebaseUser) return false;
      const name = params.name.trim().slice(0, 60);
      const inGameUid = params.inGameUid.trim().slice(0, 60);
      const team = params.team.trim().slice(0, 60);
      const num = params.num.replace(/\s+/g, '').trim().slice(0, 20);
      if (!name) {
        notify('IGL / Player Name zaroori hai.', 'warning');
        return false;
      }
      if (num && !/^[0-9+]{10,20}$/.test(num)) {
        notify('Sahi mobile number darj karein (e.g. 03001234567) ya khali chhor dein.', 'warning');
        return false;
      }
      try {
        const updatePayload: Record<string, unknown> = {
          name,
          inGameUid,
          team,
          num,
          updatedAt: serverTimestamp(),
        };
        if (params.pic && params.pic.length <= 45000) {
          updatePayload.pic = params.pic;
        }
        await updateDoc(doc(db, 'players', player.uid), updatePayload);
        notify('Profile saved!', 'success');
        return true;
      } catch (err) {
        console.warn('Profile save error:', err);
        notify('Profile save nahi ho saki. Dobara try karein.', 'error');
        return false;
      }
    },
    [player, firebaseUser, notify],
  );

  // Atomic 12-Group Booking (1 IGL = 1 Group, auto-close at 12)
  const bookGroup = useCallback(
    async (params: {
      scrimId: string;
      groupNumber: number;
      iglName: string;
      teamName: string;
      inGameUid: string;
    }): Promise<ScrimJoin | null> => {
      if (!firebaseUser || !player) {
        notify('Group book karne ke liye pehle Google se sign in karein.', 'warning');
        return null;
      }
      return await runWithLock(`book:${params.scrimId}`, async () => {
        const scrim = scrims.find((s) => s.id === params.scrimId);
        if (!scrim) {
          notify('Scrim nahi mila.', 'warning');
          return null;
        }

        const alreadyJoined = joins.find(
          (j) => j.playerUid === player.uid && j.tourId === scrim.id,
        );
        if (alreadyJoined) {
          notify(`Aap pehle hi ${getGroupLabel(alreadyJoined.groupNumber || 1)} mein join hain.`, 'info');
          return alreadyJoined;
        }

        if (scrim.status !== 'open' || scrim.slotsFilled >= SCRIM_MAX_GROUPS) {
          notify('Is scrim ke 12 Groups full / close ho chuke hain.', 'warning');
          return null;
        }

        const groupNumber = Math.floor(params.groupNumber);
        const iglName = params.iglName.trim().slice(0, 60);
        const teamName = params.teamName.trim().slice(0, 60);
        const inGameUid = params.inGameUid.trim().slice(0, 60);

        if (!Number.isInteger(groupNumber) || groupNumber < 1 || groupNumber > SCRIM_MAX_GROUPS) {
          notify('1st se 12th Group mein se koi khali group chunein.', 'warning');
          return null;
        }
        if (!iglName || !teamName || !inGameUid) {
          notify('IGL Name, Team Name aur Game UID zaroori hain.', 'warning');
          return null;
        }

        const teamKey = makeTeamLockKey(teamName);
        const participantRef = doc(db, 'tournaments', scrim.id, 'participants', teamKey);
        const groupLockRef = doc(db, 'tournaments', scrim.id, 'groups', `group_${groupNumber}`);
        const scrimRef = doc(db, 'tournaments', scrim.id);

        const [existingGroup, existingTeam, liveScrimSnap, playerSnap] = await Promise.all([
          getDocFromServer(groupLockRef).catch(() => null),
          getDocFromServer(participantRef).catch(() => null),
          getDocFromServer(scrimRef).catch(() => null),
          getDocFromServer(doc(db, 'players', player.uid)).catch(() => null),
        ]);

        if (existingGroup?.exists()) {
          notify(`${getGroupLabel(groupNumber)} pehle hi book ho chuka hai! Khali group chunein.`, 'error');
          return null;
        }
        if (existingTeam?.exists()) {
          notify(`Team "${teamName}" pehle hi register hai! Unique Team Name likhein.`, 'error');
          return null;
        }

        const liveFilled = liveScrimSnap?.exists()
          ? Number(liveScrimSnap.data().slotsFilled ?? scrim.slotsFilled)
          : scrim.slotsFilled;
        const liveStatus = liveScrimSnap?.exists()
          ? String(liveScrimSnap.data().status || 'open')
          : scrim.status;

        if (liveStatus !== 'open' || liveFilled >= SCRIM_MAX_GROUPS) {
          notify('12 Groups full / close ho chuke hain!', 'warning');
          return null;
        }

        const liveCoins = playerSnap?.exists()
          ? Math.max(0, Math.floor(Number(playerSnap.data().coins ?? 0)))
          : player.coins;
        const liveBonus = playerSnap?.exists()
          ? Math.max(0, Math.floor(Number(playerSnap.data().bonusCoins ?? 0)))
          : player.bonusCoins;
        if (scrim.entry > 0 && liveCoins + liveBonus < scrim.entry) {
          notify(`Insufficient balance (${scrim.entry} required).`, 'warning');
          return null;
        }

        const usedBonus = scrim.entry > 0 ? Math.min(liveBonus, scrim.entry) : 0;
        const usedMain = scrim.entry > 0 ? scrim.entry - usedBonus : 0;
        const shouldAutoClose = liveFilled + 1 >= SCRIM_MAX_GROUPS;
        const joinId = sanitizeId(`join_${player.uid.slice(0, 12)}_${Date.now()}`);

        const batch = writeBatch(db);
        batch.update(doc(db, 'players', player.uid), {
          ...(usedMain > 0 ? {coins: increment(-usedMain)} : {}),
          ...(usedBonus > 0 ? {bonusCoins: increment(-usedBonus)} : {}),
          xp: increment(25),
          joinsCount: increment(1),
          updatedAt: serverTimestamp(),
        });
        batch.update(scrimRef, {
          slotsFilled: increment(1),
          ...(shouldAutoClose ? {status: 'closed'} : {}),
          updatedAt: serverTimestamp(),
        });
        batch.set(participantRef, {
          teamKey,
          tourId: scrim.id,
          playerUid: player.uid,
          ign: iglName,
          teamName,
          groupNumber,
          playerInGameUid: inGameUid,
          createdAt: serverTimestamp(),
        });
        batch.set(groupLockRef, {
          groupNumber,
          tourId: scrim.id,
          playerUid: player.uid,
          teamKey,
          teamName,
          ign: iglName,
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'joins', joinId), {
          id: joinId,
          playerUid: player.uid,
          num: player.num,
          playerName: iglName,
          playerInGameUid: inGameUid,
          teamName,
          teamKey,
          groupNumber,
          tourId: scrim.id,
          tour: scrim.name,
          type: scrim.type,
          entry: scrim.entry,
          prize: scrim.prize,
          time: scrim.time,
          roomId: scrim.roomId,
          roomPass: scrim.roomPass,
          settled: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        try {
          await batch.commit();
          notify(
            shouldAutoClose
              ? `${getGroupLabel(groupNumber)} book ho gaya! 12 Groups complete — scrim close ho gayi.`
              : `${getGroupLabel(groupNumber)} "${teamName}" ke liye confirm ho gaya!`,
            'success',
          );
          return {
            id: joinId,
            playerUid: player.uid,
            num: player.num,
            playerName: iglName,
            playerInGameUid: inGameUid,
            teamName,
            teamKey,
            groupNumber,
            tourId: scrim.id,
            tour: scrim.name,
            type: scrim.type,
            entry: scrim.entry,
            prize: scrim.prize,
            time: scrim.time,
            roomId: scrim.roomId,
            roomPass: scrim.roomPass,
            settled: false,
            createdAt: 'Just now',
          };
        } catch (err) {
          if (isPermissionDeniedError(err)) {
            notify(
              `${getGroupLabel(groupNumber)} ya "${teamName}" pehle hi register ho chuki hai, ya scrim close hai.`,
              'error',
            );
            return null;
          }
          notify('Internet issue — dobara Join dabayein.', 'warning');
          return null;
        }
      });
    },
    [firebaseUser, player, scrims, joins, notify, runWithLock],
  );

  // Admin: Create Daily Scrim (always 12 Groups)
  const createScrim = useCallback(
    async (params: {
      name: string;
      time: string;
      platform: string;
      entry?: number;
      prize?: number;
      roomId?: string;
      roomPass?: string;
    }) => {
      if (!isAdmin) return false;
      const name = params.name.trim().slice(0, 100);
      const time = params.time.trim().slice(0, 60) || 'Today, 9:00 PM';
      const platform = params.platform.trim().slice(0, 40) || 'Bermuda · Mobile';
      const entry = Math.max(0, Math.min(10000, Math.floor(Number(params.entry ?? 0))));
      const prize = Math.max(
        0,
        Math.min(isOwnerAccount ? 1000000 : 10000, Math.floor(Number(params.prize ?? 0))),
      );
      if (!name) {
        notify('Scrim ka naam darj karein.', 'warning');
        return false;
      }
      const id = sanitizeId(`scrim_${Date.now()}`);
      try {
        await setDoc(doc(db, 'tournaments', id), {
          id,
          name,
          type: 'Daily Scrims',
          entry,
          prize,
          time,
          platform,
          slotsTotal: SCRIM_MAX_GROUPS,
          slotsFilled: 0,
          startAtMs: Date.now(),
          roomId: (params.roomId || '').trim().slice(0, 40),
          roomPass: (params.roomPass || '').trim().slice(0, 40),
          status: 'open',
          results: [],
          resultsPublished: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify(`"${name}" (12 Groups) create ho gaya!`, 'success');
        return true;
      } catch (err) {
        console.warn('Create scrim error:', err);
        notify('Scrim create nahi ho saka. Access check karein.', 'error');
        return false;
      }
    },
    [isAdmin, isOwnerAccount, notify],
  );

  const seedStarterScrims = useCallback(async () => {
    if (!isOwnerAccount) return;
    try {
      for (let i = 0; i < STARTER_SCRIMS.length; i += 1) {
        const s = STARTER_SCRIMS[i];
        const id = `daily_scrim_${i + 1}`;
        await setDoc(doc(db, 'tournaments', id), {
          ...s,
          id,
          results: [],
          resultsPublished: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      notify('2 Daily Scrims (12 Groups) add ho gaye!', 'success');
    } catch (err) {
      console.warn('Seed error:', err);
      notify('Starter scrims add nahi ho sake.', 'error');
    }
  }, [isOwnerAccount, notify]);

  const updateScrimRoom = useCallback(
    async (scrimId: string, roomId: string, roomPass: string) => {
      if (!isAdmin) return false;
      const cleanId = roomId.trim().slice(0, 40);
      const cleanPass = roomPass.trim().slice(0, 40);
      try {
        await updateDoc(doc(db, 'tournaments', scrimId), {
          roomId: cleanId,
          roomPass: cleanPass,
          updatedAt: serverTimestamp(),
        });
        // Sync Room ID & Password into all matching join docs
        const joinsSnap = await getDocs(
          query(collection(db, 'joins'), where('tourId', '==', scrimId), limit(50)),
        );
        if (!joinsSnap.empty) {
          const batch = writeBatch(db);
          joinsSnap.docs.forEach((docSnap) => {
            batch.update(docSnap.ref, {
              roomId: cleanId,
              roomPass: cleanPass,
              updatedAt: serverTimestamp(),
            });
          });
          await batch.commit();
        }
        notify('Room ID & Password live update ho gaya!', 'success');
        return true;
      } catch (err) {
        console.warn('Update room error:', err);
        notify('Room ID update nahi ho saka.', 'error');
        return false;
      }
    },
    [isAdmin, notify],
  );

  const setScrimStatus = useCallback(
    async (scrimId: string, status: ScrimStatus) => {
      if (!isAdmin) return false;
      try {
        await updateDoc(doc(db, 'tournaments', scrimId), {
          status,
          updatedAt: serverTimestamp(),
        });
        notify(`Scrim status: ${status.toUpperCase()}`, 'success');
        return true;
      } catch (err) {
        console.warn('Status update error:', err);
        notify('Status change nahi ho saka.', 'error');
        return false;
      }
    },
    [isAdmin, notify],
  );

  const deleteScrim = useCallback(
    async (scrimId: string) => {
      if (!isAdmin) return false;
      try {
        const [groupsSnap, partsSnap, joinsSnap] = await Promise.all([
          getDocs(query(collection(db, 'tournaments', scrimId, 'groups'), limit(50))),
          getDocs(query(collection(db, 'tournaments', scrimId, 'participants'), limit(50))),
          getDocs(query(collection(db, 'joins'), where('tourId', '==', scrimId), limit(100))),
        ]);
        const batch = writeBatch(db);
        groupsSnap.docs.forEach((d) => batch.delete(d.ref));
        partsSnap.docs.forEach((d) => batch.delete(d.ref));
        joinsSnap.docs.forEach((d) => batch.delete(d.ref));
        batch.delete(doc(db, 'tournaments', scrimId));
        await batch.commit();
        notify('Scrim aur iski saari history delete ho gayi.', 'success');
        return true;
      } catch (err) {
        console.warn('Delete scrim error:', err);
        notify('Scrim delete nahi ho saka.', 'error');
        return false;
      }
    },
    [isAdmin, notify],
  );

  const removeGroupBooking = useCallback(
    async (scrimId: string, slot: ScrimGroupSlot) => {
      if (!isAdmin) return false;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'tournaments', scrimId, 'groups', `group_${slot.groupNumber}`));
        if (slot.teamKey) {
          batch.delete(doc(db, 'tournaments', scrimId, 'participants', slot.teamKey));
        }
        const matchJoins = joins.filter(
          (j) =>
            j.tourId === scrimId &&
            (j.groupNumber === slot.groupNumber || j.teamKey === slot.teamKey),
        );
        matchJoins.forEach((j) => batch.delete(doc(db, 'joins', j.id)));

        const scrim = scrims.find((s) => s.id === scrimId);
        const nextFilled = Math.max(0, (scrim?.slotsFilled ?? 1) - 1);
        batch.update(doc(db, 'tournaments', scrimId), {
          slotsFilled: nextFilled,
          ...(scrim?.status === 'closed' && nextFilled < SCRIM_MAX_GROUPS ? {status: 'open'} : {}),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        notify(`${getGroupLabel(slot.groupNumber)} khali kar diya gaya.`, 'success');
        return true;
      } catch (err) {
        console.warn('Remove slot error:', err);
        notify('Group slot remove nahi ho saka.', 'error');
        return false;
      }
    },
    [isAdmin, joins, scrims, notify],
  );

  const publishScrimResults = useCallback(
    async (scrimId: string, results: ScrimResultEntry[]) => {
      if (!isAdmin) return false;
      try {
        const sanitized = results.map((r, idx) => ({
          joinId: String(r.joinId || `res_${idx + 1}`),
          ...(r.groupNumber ? {groupNumber: Math.floor(r.groupNumber)} : {}),
          rank: Math.max(1, Math.floor(Number(r.rank || idx + 1))),
          teamName: String(r.teamName || 'Team').slice(0, 60),
          playerName: String(r.playerName || 'IGL').slice(0, 60),
          playerInGameUid: String(r.playerInGameUid || '').slice(0, 60),
          kills: Math.max(0, Math.floor(Number(r.kills ?? 0))),
          pkrWon: Math.max(0, Math.floor(Number(r.pkrWon ?? 0))),
          tokensSent: 0,
          won: Boolean(r.won || r.rank === 1),
        }));
        await updateDoc(doc(db, 'tournaments', scrimId), {
          results: sanitized,
          resultsPublished: true,
          status: 'ended',
          updatedAt: serverTimestamp(),
        });
        notify('Scrim Results publish ho gaye!', 'success');
        return true;
      } catch (err) {
        console.warn('Publish results error:', err);
        notify('Results publish nahi ho sake.', 'error');
        return false;
      }
    },
    [isAdmin, notify],
  );

  // Owner-only Controls
  const ownerSetSecondAdminBlocked = useCallback(
    async (blocked: boolean) => {
      if (!isOwnerAccount) return false;
      try {
        await setDoc(doc(db, 'settings', 'secondAdminStatus'), {
          blocked,
          updatedAt: serverTimestamp(),
        });
        notify(
          blocked ? 'Second Admin Panel BLOCK ho gaya!' : 'Second Admin Panel UNBLOCK ho gaya!',
          blocked ? 'warning' : 'success',
        );
        return true;
      } catch (err) {
        console.warn('Block toggle error:', err);
        notify('Admin status change nahi ho saka.', 'error');
        return false;
      }
    },
    [isOwnerAccount, notify],
  );

  const ownerUpdateOwnerPasscode = useCallback(
    async (newPass: string) => {
      if (!isOwnerAccount) return false;
      const clean = newPass.trim();
      if (clean.length < 4 || clean.length > 20) {
        notify('Password kam az kam 4 characters ka hona chahiye.', 'warning');
        return false;
      }
      try {
        await setDoc(doc(db, 'settings', 'ownerSecret'), {
          passcode: clean,
          updatedAt: serverTimestamp(),
        });
        notify('Owner password update ho gaya!', 'success');
        return true;
      } catch (err) {
        console.warn('Owner passcode error:', err);
        notify('Owner password update nahi ho saka.', 'error');
        return false;
      }
    },
    [isOwnerAccount, notify],
  );

  const ownerUpdateAdmin2Passcode = useCallback(
    async (newPass: string) => {
      if (!isOwnerAccount) return false;
      const clean = newPass.trim();
      if (clean.length < 4 || clean.length > 20) {
        notify('Password kam az kam 4 characters ka hona chahiye.', 'warning');
        return false;
      }
      try {
        await setDoc(doc(db, 'settings', 'secondAdminSecret'), {
          passcode: clean,
          updatedAt: serverTimestamp(),
        });
        notify('Second Admin password update ho gaya!', 'success');
        return true;
      } catch (err) {
        console.warn('Admin2 passcode error:', err);
        notify('Admin 2 password update nahi ho saka.', 'error');
        return false;
      }
    },
    [isOwnerAccount, notify],
  );

  const ownerUpdateSiteSettings = useCallback(
    async (next: SiteSettings) => {
      if (!isOwnerAccount) return false;
      try {
        await setDoc(doc(db, 'settings', 'siteContact'), {
          jazzcashNumber: next.jazzcashNumber.trim().slice(0, 25),
          jazzcashLabel: next.jazzcashLabel.trim().slice(0, 60) || 'JazzCash / Easypaisa',
          easypaisaNumber: next.easypaisaNumber.trim().slice(0, 25),
          whatsappPrimary: next.whatsappPrimary.trim().slice(0, 25),
          whatsappPrimaryLabel: next.whatsappPrimaryLabel.trim().slice(0, 40) || 'Owner Support',
          whatsappSecondary: next.whatsappSecondary.trim().slice(0, 25),
          whatsappSecondaryLabel: next.whatsappSecondaryLabel.trim().slice(0, 40) || 'Admin 2 Support',
          updatedAt: serverTimestamp(),
        });
        notify('Numbers live update ho gaye!', 'success');
        return true;
      } catch (err) {
        console.warn('Update numbers error:', err);
        notify('Numbers update nahi ho sake.', 'error');
        return false;
      }
    },
    [isOwnerAccount, notify],
  );

  const ownerRevokeAdmin = useCallback(
    async (adminUid: string) => {
      if (!isOwnerAccount) return false;
      try {
        await deleteDoc(doc(db, 'admins', adminUid));
        notify('Admin access remove kar diya gaya.', 'success');
        return true;
      } catch (err) {
        console.warn('Revoke admin error:', err);
        notify('Admin remove nahi ho saka.', 'error');
        return false;
      }
    },
    [isOwnerAccount, notify],
  );

  return {
    authReady,
    firebaseUser,
    player,
    profileLoaded,
    siteSettings,
    scrims,
    scrimsLoaded,
    joins: visibleJoins,
    allPlayers,
    adminsList,
    isOwnerAccount,
    isOwnerSessionActive,
    isAdmin2SessionActive,
    isAdmin,
    secondAdminBlocked,
    ownerPasscode,
    admin2Passcode,
    toast,
    dismissToast,
    notify,
    signInWithGoogle,
    logout,
    unlockOwnerPanel,
    unlockAdmin2Panel,
    saveProfile,
    bookGroup,
    createScrim,
    seedStarterScrims,
    updateScrimRoom,
    setScrimStatus,
    deleteScrim,
    removeGroupBooking,
    publishScrimResults,
    ownerSetSecondAdminBlocked,
    ownerUpdateOwnerPasscode,
    ownerUpdateAdmin2Passcode,
    ownerUpdateSiteSettings,
    ownerRevokeAdmin,
  };
}

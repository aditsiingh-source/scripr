"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";

const STORAGE_KEY = "scripr_watchlist";
const WATCHLIST_EVENT = "scripr:watchlist-change";
const USER_KEY = "scripr_user";
const AUTH_EVENT = "scripr:auth-change";
export const SIGNUP_EVENT = "scripr:open-signup";

export interface ScriprUser {
  uid: string;
  name: string;
  email: string;
  photoURL?: string | null;
}

const MAX_SAVED_SYMBOLS = 200;
const SYMBOL_RE = /^[A-Z0-9&-]{1,20}$/;

function sanitizeList(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const sym = item.trim().toUpperCase();
    if (SYMBOL_RE.test(sym) && !seen.has(sym)) {
      seen.add(sym);
      out.push(sym);
      if (out.length >= MAX_SAVED_SYMBOLS) break;
    }
  }
  return out;
}

function readList(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return sanitizeList(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeList(list: string[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {}
  window.dispatchEvent(new Event(WATCHLIST_EVENT));
}

function clearList() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {}
  window.dispatchEvent(new Event(WATCHLIST_EVENT));
}

function readUser(): ScriprUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.uid === "string" && typeof parsed.email === "string") {
      return parsed as ScriprUser;
    }
    return null;
  } catch {
    return null;
  }
}

function writeUser(u: ScriprUser | null) {
  try {
    if (u) {
      window.localStorage.setItem(USER_KEY, JSON.stringify(u));
    } else {
      window.localStorage.removeItem(USER_KEY);
    }
  } catch {}
  window.dispatchEvent(new Event(AUTH_EVENT));
}

function toScriprUser(fbUser: User): ScriprUser {
  return {
    uid: fbUser.uid,
    name: fbUser.displayName || fbUser.email?.split("@")[0] || "Investor",
    email: fbUser.email || "",
    photoURL: fbUser.photoURL,
  };
}

export function requestSignUp(pendingSymbol?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ symbol?: string }>(SIGNUP_EVENT, {
      detail: { symbol: pendingSymbol },
    })
  );
}

// Lazy loaders so ~300KB Firebase SDK never blocks initial page hydration
async function loadFirebaseCore() {
  return import("@/lib/firebase");
}

async function loadFirebaseAuthMod() {
  return import("firebase/auth");
}

async function loadFirestoreMod() {
  return import("firebase/firestore");
}

export async function saveSymbolDirect(symbol: string, uid?: string) {
  const upper = symbol.trim().toUpperCase();
  if (!SYMBOL_RE.test(upper)) return;
  const current = readList();
  if (!current.includes(upper) && current.length < MAX_SAVED_SYMBOLS) {
    writeList([...current, upper]);
  }
  const [{ getFirebaseAuth, getFirebaseDb }, { arrayUnion, doc, setDoc }] =
    await Promise.all([loadFirebaseCore(), loadFirestoreMod()]);
  const db = getFirebaseDb();
  const activeUid = uid ?? getFirebaseAuth()?.currentUser?.uid;
  if (db && activeUid) {
    try {
      await setDoc(
        doc(db, "users", activeUid),
        { symbols: arrayUnion(upper) },
        { merge: true }
      );
    } catch (err) {
      console.error("[scripr] Firestore saveSymbolDirect failed:", err);
    }
  }
}

// Module-level single Firebase Auth listener — booted lazily so initial render & taps stay instant
let authBooted = false;
let authReadyState = false;

function scheduleIdle(fn: () => void) {
  if (typeof window === "undefined") return;
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
    .requestIdleCallback;
  if (typeof ric === "function") {
    ric(fn, { timeout: 1500 });
  } else {
    window.setTimeout(fn, 250);
  }
}

function ensureAuthListener(immediate = false) {
  if (authBooted || typeof window === "undefined") return;
  const hasCachedUser = Boolean(readUser());
  if (!immediate && !hasCachedUser) {
    // Signed-out visitor: mark ready immediately without downloading Firebase until sign-in is clicked
    authReadyState = true;
    return;
  }
  authBooted = true;

  const boot = async () => {
    try {
      const [{ getFirebaseAuth }, { onAuthStateChanged }] = await Promise.all([
        loadFirebaseCore(),
        loadFirebaseAuthMod(),
      ]);
      const auth = getFirebaseAuth();
      if (!auth) {
        authReadyState = true;
        window.dispatchEvent(new Event(AUTH_EVENT));
        return;
      }
      onAuthStateChanged(auth, (fbUser) => {
        authReadyState = true;
        if (fbUser) {
          writeUser(toScriprUser(fbUser));
        } else {
          writeUser(null);
          clearList();
        }
      });
    } catch {
      authReadyState = true;
      window.dispatchEvent(new Event(AUTH_EVENT));
    }
  };

  if (immediate) {
    void boot();
  } else {
    scheduleIdle(() => {
      void boot();
    });
  }
}

// Module-level single Firestore watchlist listener per UID
let activeWatchUid: string | null = null;
let watchUnsub: (() => void) | null = null;
let watchBootToken = 0;

function ensureWatchlistSync(uid: string | null) {
  if (typeof window === "undefined") return;
  if (uid === activeWatchUid) return;

  watchBootToken += 1;
  const token = watchBootToken;

  if (watchUnsub) {
    watchUnsub();
    watchUnsub = null;
  }
  activeWatchUid = uid;

  if (!uid) return;

  scheduleIdle(() => {
    void (async () => {
      if (token !== watchBootToken || activeWatchUid !== uid) return;
      try {
        const [{ getFirebaseDb }, { doc, onSnapshot }] = await Promise.all([
          loadFirebaseCore(),
          loadFirestoreMod(),
        ]);
        if (token !== watchBootToken || activeWatchUid !== uid) return;
        const db = getFirebaseDb();
        if (!db) return;

        const ref = doc(db, "users", uid);
        watchUnsub = onSnapshot(
          ref,
          (snap) => {
            if (!snap.exists()) return;
            const remote = sanitizeList(snap.data()?.symbols);
            const current = readList();
            const unchanged =
              remote.length === current.length &&
              remote.every((val, i) => val === current[i]);
            if (!unchanged) {
              writeList(remote);
            }
          },
          (err) => {
            console.error("[scripr] Firestore watchlist sync failed:", err);
          }
        );
      } catch (err) {
        console.error("[scripr] Failed to boot Firestore watchlist:", err);
      }
    })();
  });
}

export function useAuth() {
  const [user, setUser] = useState<ScriprUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Hydrate immediately from localStorage cache so there is zero signed-out flicker
    setUser(readUser());
    ensureAuthListener(false);
    setReady(authReadyState);

    const sync = () => {
      setUser(readUser());
      setReady(authReadyState);
    };
    window.addEventListener(AUTH_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AUTH_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<ScriprUser> => {
    ensureAuthListener(true);
    const [{ getFirebaseAuth, googleProvider }, { signInWithPopup }] =
      await Promise.all([loadFirebaseCore(), loadFirebaseAuthMod()]);
    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error("Firebase is not configured.");
    }
    const result = await signInWithPopup(auth, googleProvider);
    const mapped = toScriprUser(result.user);
    writeUser(mapped);
    return mapped;
  }, []);

  const signInWithGoogleCredential = useCallback(
    async (idToken: string): Promise<ScriprUser> => {
      ensureAuthListener(true);
      const [{ getFirebaseAuth }, { GoogleAuthProvider, signInWithCredential }] =
        await Promise.all([loadFirebaseCore(), loadFirebaseAuthMod()]);
      const auth = getFirebaseAuth();
      if (!auth) {
        throw new Error("Firebase is not configured.");
      }
      const credential = GoogleAuthProvider.credential(idToken);
      const result = await signInWithCredential(auth, credential);
      const mapped = toScriprUser(result.user);
      writeUser(mapped);
      return mapped;
    },
    []
  );

  const signOut = useCallback(async () => {
    watchBootToken += 1;
    if (watchUnsub) {
      watchUnsub();
      watchUnsub = null;
    }
    activeWatchUid = null;
    try {
      const [{ getFirebaseAuth }, { signOut: firebaseSignOut }] =
        await Promise.all([loadFirebaseCore(), loadFirebaseAuthMod()]);
      const auth = getFirebaseAuth();
      if (auth) {
        await firebaseSignOut(auth);
      }
    } catch {}
    clearList();
    writeUser(null);
  }, []);

  return { user, ready, signInWithGoogle, signInWithGoogleCredential, signOut };
}

export function useWatchlist() {
  const { user, ready } = useAuth();
  const [symbols, setSymbols] = useState<string[]>([]);

  useEffect(() => {
    setSymbols(readList());
    const sync = () => setSymbols(readList());
    window.addEventListener(WATCHLIST_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(WATCHLIST_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // Attach single shared Firestore listener when signed in (never wipe while loading)
  useEffect(() => {
    if (user?.uid) {
      ensureWatchlistSync(user.uid);
    } else if (ready) {
      ensureWatchlistSync(null);
      setSymbols([]);
    }
  }, [user?.uid, ready]);

  const toggle = useCallback(
    async (symbol: string) => {
      const upper = symbol.trim().toUpperCase();
      if (!SYMBOL_RE.test(upper)) return;
      const current = readList();
      const exists = current.includes(upper);
      if (!exists && current.length >= MAX_SAVED_SYMBOLS) return;
      const next = exists
        ? current.filter((s) => s !== upper)
        : [...current, upper];
      setSymbols(next);
      writeList(next);

      const [{ getFirebaseAuth, getFirebaseDb }, { arrayRemove, arrayUnion, doc, setDoc }] =
        await Promise.all([loadFirebaseCore(), loadFirestoreMod()]);
      const db = getFirebaseDb();
      const activeUid =
        user?.uid ?? readUser()?.uid ?? getFirebaseAuth()?.currentUser?.uid;
      if (db && activeUid) {
        try {
          await setDoc(
            doc(db, "users", activeUid),
            {
              symbols: exists ? arrayRemove(upper) : arrayUnion(upper),
            },
            { merge: true }
          );
        } catch (err) {
          console.error("[scripr] Firestore toggle failed:", err);
        }
      }
    },
    [user?.uid]
  );

  return { symbols, toggle };
}

/** Minimalist navbar / chapter-pill / search-card SVG matching the dovetail-notched save ribbon silhouette */
export function SaveRibbonIcon({
  className = "h-[15px] w-[12px]",
  filled = false,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 20 26"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M1.5 1.5H18.5V24L10 17.8L1.5 24V1.5Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

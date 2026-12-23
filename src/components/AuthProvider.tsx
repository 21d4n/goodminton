"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithCustomToken,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  getFirebaseAuth,
  googleAuthProvider,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";

export type UserRole = "host" | "guest" | null;

interface AuthContextValue {
  user: User | null;
  role: UserRole;
  guestLeagueId: string | null;
  loading: boolean;
  configured: boolean;
  signInHostWithGoogle: () => Promise<User>;
  signInGuestToken: (customToken: string) => Promise<void>;
  restoreGuestSession: (leagueId?: string) => Promise<string | null>;
  logoutHost: () => Promise<void>;
  logoutGuest: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isFirebaseClientConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>(null);
  const [guestLeagueId, setGuestLeagueId] = useState<string | null>(null);
  const [loading, setLoading] = useState(configured);

  useEffect(() => {
    if (!configured) return;
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!nextUser) {
        setUser(null);
        setRole(null);
        setGuestLeagueId(null);
        setLoading(false);
        return;
      }
      try {
        const tokenRes = await nextUser.getIdTokenResult();
        if (tokenRes.claims.role === "guest") {
          setUser(nextUser);
          setRole("guest");
          setGuestLeagueId((tokenRes.claims.leagueId as string) ?? null);
        } else {
          setUser(nextUser);
          setRole("host");
          setGuestLeagueId(null);
        }
      } catch {
        setUser(null);
        setRole(null);
        setGuestLeagueId(null);
      } finally {
        setLoading(false);
      }
    });
    return unsub;
  }, [configured]);

  const signInHostWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    const cred = await signInWithPopup(auth, googleAuthProvider);
    return cred.user;
  }, []);

  const signInGuestToken = useCallback(async (customToken: string) => {
    const auth = getFirebaseAuth();
    await signInWithCustomToken(auth, customToken);
  }, []);

  const restoreGuestSession = useCallback(
    async (leagueId?: string): Promise<string | null> => {
      if (!configured) return null;
      try {
        const res = await fetch("/api/guest/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ leagueId }),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as {
          leagueId: string;
          customToken: string;
        };
        await signInGuestToken(data.customToken);
        return data.leagueId;
      } catch {
        return null;
      }
    },
    [configured, signInGuestToken]
  );

  const logoutHost = useCallback(async () => {
    if (!configured) return;
    await signOut(getFirebaseAuth());
  }, [configured]);

  const logoutGuest = useCallback(async () => {
    // Sign out Firebase Auth FIRST so Firestore realtime listeners detach cleanly
    // before the backend revokes the guestSessions doc (prevents transient permission-denied flash).
    if (configured) {
      await signOut(getFirebaseAuth()).catch(() => {});
    }
    await fetch("/api/guest/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
  }, [configured]);

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        guestLeagueId,
        loading,
        configured,
        signInHostWithGoogle,
        signInGuestToken,
        restoreGuestSession,
        logoutHost,
        logoutGuest,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider.");
  return ctx;
}

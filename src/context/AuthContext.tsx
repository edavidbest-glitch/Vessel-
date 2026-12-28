import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  authPersistenceReady,
  db,
  googleProvider,
  testConnection,
} from '../lib/firebase';
import { ensureUserDocuments } from '../services/marketplaceService';
import type { UserProfile, UserSecret } from '../types/marketplace';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  secret: UserSecret | null;
  authReady: boolean;
  authRevision: number;
  authError: string | null;
  isAdmin: boolean;
  dbOnline: boolean;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<{ cancelled: boolean }>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshUserDocs: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [secret, setSecret] = useState<UserSecret | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authRevision, setAuthRevision] = useState(0);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [dbOnline, setDbOnline] = useState(true);

  // Deduplicate concurrent profile creation/loads (prevents race between onAuthStateChanged & signInWithPopup)
  const inflightLoadRef = useRef<Map<string, Promise<void>>>(new Map());

  const loadUserDocs = useCallback(async (u: User, force = false) => {
    if (!force) {
      const existingPromise = inflightLoadRef.current.get(u.uid);
      if (existingPromise) {
        return existingPromise;
      }
    }

    const work = (async () => {
      try {
        const docs = await ensureUserDocuments({
          uid: u.uid,
          displayName: u.displayName || u.email?.split('@')[0] || 'Vessel Member',
          email: u.email || '',
          photoURL: u.photoURL || undefined,
          emailVerified: u.emailVerified,
        });
        setProfile(docs.profile);
        setSecret(docs.secret);
        setAuthError(null);

        let adminFlag = false;
        if (u.emailVerified && u.email === ADMIN_EMAIL) {
          adminFlag = true;
        } else if (u.emailVerified) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', u.uid));
            adminFlag = adminSnap.exists();
          } catch {
            adminFlag = false;
          }
        }
        setIsAdmin(adminFlag);
      } catch (err) {
        console.error('Failed loading user profile:', err);
        setAuthError(
          'Signed in, but could not sync your profile to Firestore. Check your connection and Firestore rules.'
        );
      } finally {
        inflightLoadRef.current.delete(u.uid);
      }
    })();

    inflightLoadRef.current.set(u.uid, work);
    return work;
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    testConnection().then((ok) => {
      if (active) setDbOnline(ok);
    });

    authPersistenceReady.finally(() => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, async (u) => {
        setUser(u);
        setAuthRevision((r) => r + 1);
        if (u) {
          await loadUserDocs(u);
        } else {
          setProfile(null);
          setSecret(null);
          setIsAdmin(false);
          setAuthError(null);
        }
        if (active) setAuthReady(true);
      });
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [loadUserDocs]);

  const signInWithGoogle = useCallback(async (): Promise<{ cancelled: boolean }> => {
    setAuthError(null);
    await authPersistenceReady;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setUser(cred.user);
      setAuthRevision((r) => r + 1);
      await loadUserDocs(cred.user);
      return { cancelled: false };
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        return { cancelled: true };
      }
      throw err;
    }
  }, [loadUserDocs]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      await authPersistenceReady;
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setUser(cred.user);
      setAuthRevision((r) => r + 1);
      await loadUserDocs(cred.user);
    },
    [loadUserDocs]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      setAuthError(null);
      await authPersistenceReady;
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      await sendEmailVerification(cred.user);
      setUser(cred.user);
      setAuthRevision((r) => r + 1);
      await loadUserDocs(cred.user, true);
    },
    [loadUserDocs]
  );

  const sendResetEmail = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshUserDocs = useCallback(async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      // Never spread Firebase User class instance — keep prototype intact and trigger re-render with revision
      setUser(auth.currentUser);
      setAuthRevision((r) => r + 1);
      await loadUserDocs(auth.currentUser, true);
    }
  }, [loadUserDocs]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setProfile(null);
    setSecret(null);
    setIsAdmin(false);
    setAuthError(null);
    setAuthRevision((r) => r + 1);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        secret,
        authReady,
        authRevision,
        authError,
        isAdmin,
        dbOnline,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendResetEmail,
        resendVerification,
        refreshUserDocs,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

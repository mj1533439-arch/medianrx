import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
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
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserProfile, updateOwnProfile } from '../lib/pharmacyService';
import type { UserPrivateInfo, UserProfile } from '../types/pharmacy';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  profileLoading: boolean;
  profileError: string | null;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (name: string, email: string, password: string) => Promise<{ needsVerification: boolean }>;
  signInGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  saveOwnProfile: (displayName: string, phone: string, licenseNumber: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadUserRecord = useCallback(async (user: User, preferredName?: string) => {
    if (!user.emailVerified) {
      setProfile(null);
      setPrivateInfo(null);
      return;
    }
    setProfileLoading(true);
    setProfileError(null);
    try {
      const { profile: p, privateInfo: priv } = await ensureUserProfile(user, preferredName);
      setProfile(p);
      setPrivateInfo(priv);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to load account profile.');
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        await loadUserRecord(user);
      } else {
        setProfile(null);
        setPrivateInfo(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserRecord]);

  const signInEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        await loadUserRecord(cred.user);
      }
    },
    [loadUserRecord]
  );

  const signUpEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim().slice(0, 80) });
      }
      if (!cred.user.emailVerified) {
        await sendEmailVerification(cred.user);
        return { needsVerification: true };
      }
      await loadUserRecord(cred.user, name);
      return { needsVerification: false };
    },
    [loadUserRecord]
  );

  const signInGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    if (cred.user.emailVerified) {
      await loadUserRecord(cred.user);
    }
  }, [loadUserRecord]);

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) throw new Error('No signed-in account found.');
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshVerification = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setFirebaseUser({ ...refreshed } as User);
    if (refreshed.emailVerified) {
      await loadUserRecord(refreshed);
      return true;
    }
    return false;
  }, [loadUserRecord]);

  const saveOwnProfile = useCallback(
    async (displayName: string, phone: string, licenseNumber: string) => {
      if (!firebaseUser) throw new Error('Not signed in.');
      const email = privateInfo?.email || firebaseUser.email || '';
      await updateOwnProfile(firebaseUser.uid, displayName, phone, licenseNumber, email);
      await loadUserRecord(firebaseUser, displayName);
    },
    [firebaseUser, privateInfo, loadUserRecord]
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setPrivateInfo(null);
    setProfileError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        privateInfo,
        profileLoading,
        profileError,
        signInEmail,
        signUpEmail,
        signInGoogle,
        sendPasswordReset,
        resendVerification,
        refreshVerification,
        saveOwnProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

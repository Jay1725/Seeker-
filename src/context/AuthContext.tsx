import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  applyActionCode,
  browserLocalPersistence,
  browserSessionPersistence,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  User,
  verifyPasswordResetCode,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { deleteAllUserWorkspaceData, ensureUserDocuments } from '../lib/firestoreStore';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isVerified: boolean;
  signInWithGoogle: (rememberMe?: boolean) => Promise<void>;
  signInWithEmail: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<void>;
  registerWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  verifyResetCode: (oobCode: string) => Promise<string>;
  completePasswordReset: (oobCode: string, newPassword: string) => Promise<void>;
  applyEmailVerificationCode: (oobCode: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  changeUserPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<void>;
  signOutUser: () => Promise<void>;
  deleteCurrentAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email address or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Try signing in or resetting your password.';
    case 'auth/weak-password':
      return 'Please choose a stronger password with at least 8 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts were made. Please wait a few minutes before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in was cancelled before completion.';
    case 'auth/popup-blocked':
      return 'The sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/expired-action-code':
      return 'This link has expired. Please request a new one to continue.';
    case 'auth/invalid-action-code':
      return 'This link is invalid or has already been used. Please request a fresh link.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not yet enabled in the Firebase Console (Authentication > Sign-in method > Email/Password). You can use Continue with Google immediately, or enable Email/Password in Firebase Console.';
    case 'auth/requires-recent-login':
      return 'For your security, please sign out and sign back in before completing this action.';
    default:
      return error instanceof Error
        ? error.message
        : 'Unable to complete authentication. Please try again.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [, setVerificationTick] = useState(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser && firebaseUser.emailVerified) {
        void ensureUserDocuments(firebaseUser).catch((err) => {
          console.error('Failed to ensure user profile documents:', err);
        });
      }
    });

    return () => unsubscribe();
  }, []);

  const applySessionPersistence = async (rememberMe: boolean) => {
    await setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence
    );
  };

  const signInWithGoogle = async (rememberMe = true) => {
    await applySessionPersistence(rememberMe);
    const credential = await signInWithPopup(auth, googleProvider);
    if (credential.user.emailVerified) {
      await ensureUserDocuments(credential.user);
    }
  };

  const signInWithEmail = async (
    email: string,
    password: string,
    rememberMe = true
  ) => {
    await applySessionPersistence(rememberMe);
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (credential.user.emailVerified) {
      await ensureUserDocuments(credential.user);
    }
  };

  const registerWithEmail = async (fullName: string, email: string, password: string) => {
    await applySessionPersistence(true);
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (fullName.trim()) {
      await updateProfile(credential.user, { displayName: fullName.trim() });
    }
    await sendEmailVerification(credential.user);
    setUser(credential.user);
    setVerificationTick((t) => t + 1);
  };

  const requestPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const verifyResetCode = async (oobCode: string): Promise<string> => {
    return verifyPasswordResetCode(auth, oobCode);
  };

  const completePasswordReset = async (oobCode: string, newPassword: string) => {
    await confirmPasswordReset(auth, oobCode, newPassword);
  };

  const applyEmailVerificationCode = async (oobCode: string) => {
    await applyActionCode(auth, oobCode);
    if (auth.currentUser) {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const refreshed = auth.currentUser;
      setUser(refreshed);
      setVerificationTick((t) => t + 1);
      if (refreshed?.emailVerified) {
        await ensureUserDocuments(refreshed);
      }
    }
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) {
      throw new Error('No active user session found.');
    }
    await sendEmailVerification(auth.currentUser);
  };

  const refreshVerificationStatus = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const refreshed = auth.currentUser;
    setUser(refreshed);
    setVerificationTick((t) => t + 1);
    if (refreshed?.emailVerified) {
      await ensureUserDocuments(refreshed);
      return true;
    }
    return false;
  };

  const changeUserPassword = async (currentPassword: string, newPassword: string) => {
    const current = auth.currentUser;
    if (!current || !current.email) {
      throw new Error('No active email account found.');
    }
    const credential = EmailAuthProvider.credential(current.email, currentPassword);
    await reauthenticateWithCredential(current, credential);
    await updatePassword(current, newPassword);
  };

  const signOutUser = async () => {
    await signOut(auth);
  };

  const deleteCurrentAccount = async () => {
    const current = auth.currentUser;
    if (!current) return;
    await deleteAllUserWorkspaceData(current.uid);
    await deleteUser(current);
  };

  const value: AuthContextValue = {
    user,
    authReady,
    isVerified: Boolean(user?.emailVerified),
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    requestPasswordReset,
    verifyResetCode,
    completePasswordReset,
    applyEmailVerificationCode,
    resendVerificationEmail,
    refreshVerificationStatus,
    changeUserPassword,
    signOutUser,
    deleteCurrentAccount,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

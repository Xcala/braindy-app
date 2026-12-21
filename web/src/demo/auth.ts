// Demo build only: 'firebase/auth' answers with one visitor already signed in as the demo brand's owner. Sign-out does
// nothing (there is no other account to go to).
import { DEMO_USER } from './seed';

const user = { ...DEMO_USER, emailVerified: true, isAnonymous: false, providerData: [], getIdToken: async () => 'demo', getIdTokenResult: async () => ({ claims: {} }), reload: async () => undefined };
const auth = { currentUser: user, onAuthStateChanged: (f: (u: unknown) => void) => onAuthStateChanged(auth, f) };

export type User = typeof user;
export const getAuth = (..._a: unknown[]) => auth;
export const connectAuthEmulator = (..._a: unknown[]) => undefined;
export class GoogleAuthProvider { setCustomParameters() {} addScope() {} }
export function onAuthStateChanged(_a: unknown, f: (u: unknown) => void) { queueMicrotask(() => f(user)); return () => undefined; }
export const onIdTokenChanged = onAuthStateChanged;
const signedIn = async () => ({ user });
export const signOut = async (..._a: unknown[]) => undefined;
export const signInWithPopup = signedIn;
export const signInWithEmailAndPassword = signedIn;
export const signInWithCustomToken = signedIn;
export const signInWithEmailLink = signedIn;
export const sendSignInLinkToEmail = async (..._a: unknown[]) => undefined;
export const sendPasswordResetEmail = async (..._a: unknown[]) => undefined;
export const isSignInWithEmailLink = (..._a: unknown[]) => false;

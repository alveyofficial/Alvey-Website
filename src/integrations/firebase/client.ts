/**
 * Firebase client — primary backend integration for the Alvey website.
 *
 * Exposes a `firebase` object that routes and hooks use for auth, Firestore,
 * and Storage. Config values are VITE_-prefixed so Vite inlines them at build time.
 * They are safe to expose client-side; Firebase restricts access via Security Rules
 * and authorized domains, not by keeping the config secret.
 */

import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  getRedirectResult,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  confirmPasswordReset,
  updateProfile,
  updatePassword as firebaseUpdatePassword,
  sendEmailVerification,
  applyActionCode,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithRedirect,
  signInWithPopup,
  onAuthStateChanged,
  type User,
  type UserCredential,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";
import { getAnalytics, isSupported } from "firebase/analytics";

// ---------------------------------------------------------------------------
// Config — reads from VITE_ env vars, falls back to the project defaults.
// Override these in your .env file (never commit real secrets to git).
// ---------------------------------------------------------------------------

function readEnv(key: string, fallback = ""): string {
  try {
    const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
    if (viteEnv?.[key]) return viteEnv[key];
  } catch {
    // SSR / non-Vite context
  }
  try {
    const processEnv = (
      globalThis as typeof globalThis & { process?: { env?: Record<string, string | undefined> } }
    ).process?.env;
    if (processEnv?.[key]) return processEnv[key] as string;
  } catch {
    // ignore
  }
  return fallback;
}

const firebaseConfig = {
  apiKey: readEnv("VITE_FIREBASE_API_KEY", "AIzaSyD2wBtozKXsTu7UakF9_VxU6Vb2QDd_zfo"),
  authDomain: readEnv("VITE_FIREBASE_AUTH_DOMAIN", "alvey-website.firebaseapp.com"),
  projectId: readEnv("VITE_FIREBASE_PROJECT_ID", "alvey-website"),
  storageBucket: readEnv("VITE_FIREBASE_STORAGE_BUCKET", "alvey-website.firebasestorage.app"),
  messagingSenderId: readEnv("VITE_FIREBASE_MESSAGING_SENDER_ID", "1020096383368"),
  appId: readEnv("VITE_FIREBASE_APP_ID", "1:1020096383368:web:5aacf2315e30648042923d"),
  measurementId: readEnv("VITE_FIREBASE_MEASUREMENT_ID", "G-Y5V8ZFVPQ4"),
};

// ---------------------------------------------------------------------------
// Singleton app initialisation (safe to call multiple times in SSR contexts)
// ---------------------------------------------------------------------------

function getFirebaseApp(): FirebaseApp {
  const existing = getApps();
  if (existing.length > 0) return existing[0];
  return initializeApp(firebaseConfig);
}

export const app = getFirebaseApp();

export const auth = getAuth(app);

// Persist the auth session in the browser so OAuth/redirect flows and
// refreshes keep the user signed in. Skipped during SSR (no window).
if (typeof window !== "undefined") {
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn("Failed to set auth persistence:", err);
  });
}

export const db = getFirestore(app);

if (import.meta.env.DEV && import.meta.env.VITE_USE_FIRESTORE_EMULATOR === "true") {
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
export const storage = getStorage(app);
export const functions = getFunctions(app);

// Analytics is browser-only
export const analytics =
  typeof window !== "undefined"
    ? isSupported().then((yes) => (yes ? getAnalytics(app) : null))
    : Promise.resolve(null);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const AUTH_EVENT = "alvey-auth-change";

function emitAuthChange(user: User | null) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(AUTH_EVENT, { detail: user ? { user } : null }));
}

export type NormalizedUser = {
  id: string;
  email?: string | null;
  displayName?: string | null;
  name?: string | null;
  emailVerified: boolean;
  photoURL?: string | null;
};

function normalizeUser(user: User | null): NormalizedUser | null {
  if (!user) return null;
  return {
    id: user.uid,
    email: user.email,
    displayName: user.displayName,
    name: user.displayName,
    emailVerified: user.emailVerified,
    photoURL: user.photoURL,
  };
}

export async function getCurrentUser(): Promise<NormalizedUser | null> {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(normalizeUser(user));
    });
  });
}

// ---------------------------------------------------------------------------
// OAuth provider map
// ---------------------------------------------------------------------------

function getOAuthProvider(provider: "google" | "discord") {
  switch (provider) {
    case "google":
      return new GoogleAuthProvider();
    case "discord":
      // Discord sign-in goes through the auth-discord Cloud Function
      // (custom-token flow), not a built-in Firebase OAuth provider.
      return new OAuthProvider("discord.com");
    default:
      throw new Error(`Unsupported OAuth provider: ${provider}`);
  }
}

// ---------------------------------------------------------------------------
// Friendly auth error mapping
// ---------------------------------------------------------------------------

export function friendlyAuthError(error: unknown): string {
  const code =
    (error as { code?: string } | null)?.code ?? "";
  switch (code) {
    case "auth/unauthorized-domain":
      return "This domain isn't authorized in Firebase Auth yet.";
    case "auth/operation-not-allowed":
      return "This sign-in method isn't enabled in the Firebase console.";
    case "auth/invalid-oauth-provider":
      return "That provider isn't configured.";
    default:
      return error instanceof Error ? error.message : String(error);
  }
}

// ---------------------------------------------------------------------------
// OAuth redirect / custom-token flows
// ---------------------------------------------------------------------------

/**
 * Completes a `signInWithRedirect` flow (e.g. Google) if one is pending.
 * Returns the signed-in user, or an error — never throws.
 */
export async function completeOAuthRedirect(): Promise<{
  user: NormalizedUser | null;
  error: unknown;
}> {
  try {
    const credential = await getRedirectResult(auth);
    if (!credential) return { user: null, error: null };
    emitAuthChange(credential.user);
    return { user: normalizeUser(credential.user), error: null };
  } catch (error) {
    return { user: null, error };
  }
}

/**
 * Signs in with the custom token minted by the auth-discord Cloud Function
 * after a successful Discord OAuth callback (?dct= token).
 */
export async function signInWithDiscordToken(token: string): Promise<{
  user: NormalizedUser | null;
  error: unknown;
}> {
  try {
    const credential = await signInWithCustomToken(auth, token);
    emitAuthChange(credential.user);
    return { user: normalizeUser(credential.user), error: null };
  } catch (error) {
    return { user: null, error };
  }
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

export const firebase = {
  /** Raw Firebase services — use when you need direct Firestore / Storage access */
  app,
  db,
  storage,
  functions,

  auth: {
    async getUser(): Promise<{ data: { user: NormalizedUser | null } }> {
      const user = await getCurrentUser();
      return { data: { user } };
    },

    async getSession(): Promise<{ data: { session: { user: NormalizedUser } | null } }> {
      const user = await getCurrentUser();
      return { data: { session: user ? { user } : null } };
    },

    async signInWithPassword({ email, password }: { email: string; password: string }) {
      try {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        const user = normalizeUser(credential.user);
        emitAuthChange(credential.user);
        return { data: { session: user ? { user } : null }, error: null };
      } catch (error) {
        return { data: { session: null }, error };
      }
    },

    async signUp({
      email,
      password,
      options,
    }: {
      email: string;
      password: string;
      options?: {
        emailRedirectTo?: string;
        data?: Record<string, unknown>;
      };
    }) {
      try {
        const credential = await createUserWithEmailAndPassword(auth, email, password);

        const displayName = String(
          options?.data?.display_name ??
          options?.data?.name ??
          email.split("@")[0] ??
          "Alvey User",
        );

        await updateProfile(credential.user, { displayName });
        await sendEmailVerification(credential.user);

        // Create a Firestore users/{uid} document so the user has a role
        // and appears in admin searches. Non-blocking — failure here shouldn't
        // prevent signup from succeeding.
        try {
          await setDoc(doc(db, "users", credential.user.uid), {
            email: credential.user.email,
            displayName,
            role: "guest",
            createdAt: serverTimestamp(),
          });
        } catch (firestoreErr) {
          console.warn("Failed to create Firestore user document:", firestoreErr);
        }

        const user = normalizeUser(credential.user);
        emitAuthChange(credential.user);

        return { data: { session: user ? { user } : null }, error: null };
      } catch (error) {
        return {
          data: { session: null },
          error: error instanceof Error ? error : new Error(String(error)),
        };
      }
    },

    async signOut() {
      try {
        await firebaseSignOut(auth);
        emitAuthChange(null);
        return { error: null };
      } catch (error) {
        return { error: error instanceof Error ? error : new Error(String(error)) };
      }
    },

    async createRecovery(email: string, _redirectUrl: string) {
      try {
        await sendPasswordResetEmail(auth, email);
        return { error: null };
      } catch (error) {
        return { error: error instanceof Error ? error : new Error(String(error)) };
      }
    },

    async updateRecovery(_userId: string, oobCode: string, newPassword: string) {
      try {
        await confirmPasswordReset(auth, oobCode, newPassword);
        return { error: null };
      } catch (error) {
        return { error: error instanceof Error ? error : new Error(String(error)) };
      }
    },

    async updateName(name: string) {
      try {
        const user = auth.currentUser;
        if (!user) throw new Error("No authenticated user");
        await updateProfile(user, { displayName: name });
        return { error: null };
      } catch (error) {
        return { error: error instanceof Error ? error : new Error(String(error)) };
      }
    },

    async updatePassword(newPassword: string, _oldPassword: string) {
      try {
        const user = auth.currentUser;
        if (!user) throw new Error("No authenticated user");
        // Firebase requires recent sign-in for sensitive operations.
        // If this throws, prompt the user to re-authenticate.
        await firebaseUpdatePassword(user, newPassword);
        return { error: null };
      } catch (error) {
        return { error: error instanceof Error ? error : new Error(String(error)) };
      }
    },

    async updateVerification(_userId: string, oobCode: string) {
      try {
        await applyActionCode(auth, oobCode);
        return { error: null };
      } catch (error) {
        return {
          error: error instanceof Error ? error : new Error(String(error)),
        };
      }
    },

    async signInWithOAuth(
      provider: "google" | "discord",
      _opts?: { redirect_uri?: string; extraParams?: Record<string, string> },
    ): Promise<{ credential: UserCredential | null; error: unknown | null }> {
      try {
        const oauthProvider = getOAuthProvider(provider);

        if (provider === "google") {
          const credential = await signInWithPopup(auth, oauthProvider);
          return { credential, error: null };
        }

        await signInWithRedirect(auth, oauthProvider);
        return { credential: null, error: null };
      } catch (error) {
        return { credential: null, error };
      }
    },

    onAuthStateChange(
      callback: (_event: string, session: { user: NormalizedUser } | null) => void,
    ) {
      const listener = (event: Event) => {
        const session = (event as CustomEvent).detail ?? null;
        callback("change", session);
      };
      if (typeof window !== "undefined") {
        window.addEventListener(AUTH_EVENT, listener);
      }
      // Also wire up the native Firebase listener so we catch tab-switches etc.
      const unsubscribeFirebase = onAuthStateChanged(auth, (user) => {
        emitAuthChange(user);
      });
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              if (typeof window !== "undefined") {
                window.removeEventListener(AUTH_EVENT, listener);
              }
              unsubscribeFirebase();
            },
          },
        },
      };
    },
  },
} as const;

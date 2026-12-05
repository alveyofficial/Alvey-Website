import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  getCurrentUser,
  firebase,
  app,
  completeOAuthRedirect,
  signInWithDiscordToken,
  friendlyAuthError,
} from "@/integrations/firebase/client";
import type { NormalizedUser } from "@/integrations/firebase/client";
import { getFunctions, httpsCallable } from "firebase/functions";
import { DataStore } from "@/lib/data-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Eye, EyeOff, Sun, Moon, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in · Alvey" },
      { name: "description", content: "Sign in or create an account on Alvey." },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AuthPage,
});

async function ensureUserRecord(displayNameHint = "", authenticatedUser?: NormalizedUser) {
  const user: NormalizedUser | null = authenticatedUser ?? (await getCurrentUser());
  if (!user) return;
  const uid: string = user.id;
  const email: string = user.email ?? "";
  const name: string = user.displayName || user.name || displayNameHint || email.split("@")[0];
  const existing = await DataStore.getUserRecord(uid);

  await DataStore.saveUserRecord({
    id: uid,
    email,
    displayName: name,
    role: existing?.role ?? "guest",
  });
}

// ─── Theme Toggle ─────────────────────────────────────────────────────────────

function useTheme() {
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === "undefined") return false;
    const saved = localStorage.getItem("theme");
    if (saved === "dark") return true;
    if (saved === "light") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  const toggleTheme = () => {
    const newDark = !isDark;
    setIsDark(newDark);
    document.documentElement.classList.toggle("dark", newDark);
    localStorage.setItem("theme", newDark ? "dark" : "light");
  };

  // Sync the <html> class on first render
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  return { isDark, toggleTheme };
}

// ─── Views ────────────────────────────────────────────────────────────────────

type View = "auth" | "forgot" | "forgot-sent" | "verify-email";

// ─── Main Page ────────────────────────────────────────────────────────────────

type AuthAction = "sign-in" | "sign-up";

function getAuthErrorMessage(error: unknown, action: AuthAction): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  const messages: Record<string, string> = {
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/network-request-failed":
      "Network error. Check your internet connection and try again.",
    "auth/too-many-requests":
      "Too many attempts. Please wait a while before trying again.",
    "auth/user-disabled":
      "This account has been disabled. Please contact support.",
    "auth/operation-not-allowed":
      "This sign-in method is currently unavailable.",
    "auth/invalid-api-key":
      "Authentication is temporarily unavailable. Please contact support.",
    "auth/internal-error":
      "Something went wrong on our server. Please try again.",
    "auth/email-already-in-use":
      "An account with this email already exists. Try signing in instead.",
    "auth/weak-password":
      "Your password is too weak. Please choose a stronger password.",
    "auth/missing-password":
      "Please enter your password.",
    "auth/invalid-credential":
      "Incorrect email or password. Please check your credentials.",
    "auth/wrong-password":
      "Incorrect email or password. Please try again.",
    "auth/user-not-found":
      "Incorrect email or password. Please check your credentials.",
  };

  if (messages[code]) return messages[code];

  return action === "sign-in"
    ? "We couldn't sign you in. Please try again."
    : "We couldn't create your account. Please try again.";
}

function getGoogleAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";

  const messages: Record<string, string> = {
    "auth/popup-closed-by-user":
      "Google sign-in was cancelled before it finished. You can try again whenever you're ready.",
    "auth/cancelled-popup-request":
      "Another Google sign-in window was opened. Continue in that window or try again.",
    "auth/popup-blocked":
      "Your browser blocked the Google sign-in popup. Allow popups for Alvey, then try again.",
    "auth/unauthorized-domain":
      "Google sign-in is not enabled for this website domain. Please contact support.",
    "auth/operation-not-allowed":
      "Google sign-in is currently unavailable. Please try another sign-in method or contact support.",
    "auth/network-request-failed":
      "A network error interrupted Google sign-in. Check your connection and try again.",
    "auth/account-exists-with-different-credential":
      "An account already exists with this email using another sign-in method. Sign in with that method first.",
  };

  return (
    messages[code] ??
    "We couldn't complete Google sign-in. Please try again, or contact support if the problem continues."
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const [view, setView] = useState<View>("auth");
  const [loading, setLoading] = useState(false);

  // Shared fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);

  // Mount effect: finish OAuth/custom-token sign-ins, then fall back to a
  // plain already-logged-in redirect.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const params = new URLSearchParams(window.location.search);
      const dct = params.get("dct");
      const errorParam = params.get("error");

      if (errorParam) {
        toast.error(decodeURIComponent(errorParam));
        // Clean the query string so the toast doesn't re-fire on refresh.
        window.history.replaceState({}, "", window.location.pathname);
        return;
      }

      if (dct) {
        setPendingMessage("Completing sign-in…");
        try {
          const { user, error } = await signInWithDiscordToken(dct);
          if (error) throw error;
          if (!user) throw new Error("Discord sign-in returned no user.");
          if (cancelled) return;
          await ensureUserRecord(user.displayName ?? "");
          const roles = await DataStore.getUserRoles(user.id);
          redirectByRole(roles, navigate);
          toast.success("Welcome to Alvey!");
        } catch (err) {
          console.error(err);
          toast.error(friendlyAuthError(err));
        } finally {
          if (!cancelled) setPendingMessage(null);
        }
        return;
      }

      try {
        const { user, error } = await completeOAuthRedirect();
        if (error) {
          // Real OAuth failures (unauthorized domain, disabled provider, …)
          const code = (error as { code?: string }).code ?? "";
          if (
            code === "auth/unauthorized-domain" ||
            code === "auth/operation-not-allowed" ||
            code === "auth/invalid-oauth-provider" ||
            code === "auth/invalid-credential"
          ) {
            toast.error(friendlyAuthError(error));
          } else {
            console.warn("getRedirectResult:", error);
          }
        } else if (user) {
          setPendingMessage("Signing you in…");
          try {
            await ensureUserRecord(user.displayName ?? "");
            const roles = await DataStore.getUserRoles(user.id);
            redirectByRole(roles, navigate);
            toast.success("Welcome to Alvey!");
          } finally {
            if (!cancelled) setPendingMessage(null);
          }
          return;
        }
      } catch (err) {
        console.error(err);
        toast.error(friendlyAuthError(err));
      }

      // Plain already-logged-in redirect (only when nothing above handled it)
      const user = await getCurrentUser();
      if (user && !cancelled) {
        await ensureUserRecord();
        const roles = await DataStore.getUserRoles(user.id);
        redirectByRole(roles, navigate);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await firebase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      const user = await getCurrentUser();
      if (!user) throw new Error("Failed to load user.. this isnt supposed to happen..");
      await ensureUserRecord();

      const uid = user.id;
      const roles = await DataStore.getUserRoles(uid);
      redirectByRole(roles, navigate);
      toast.success("Yippiee Welcome backk!!");
    } catch (err: unknown) {
      console.error("Sign-in failed:", err);
      toast.error(getAuthErrorMessage(err, "sign-in"));
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const name = displayName.trim() || email.split("@")[0];

      const { error } = await firebase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: name },
          emailRedirectTo: `${window.location.origin}/verify-email`,
        },
      });

      if (error) throw error;

      await ensureUserRecord(name);

      toast.success("Account created! Check your email to verify your account.");
      setView("verify-email");
    } catch (err: unknown) {
      console.error("Sign-up failed:", err);
      toast.error(getAuthErrorMessage(err, "sign-up"));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    let authenticated = false;
    try {
      const { credential, error } = await firebase.auth.signInWithOAuth("google");
      if (error) throw error;
      if (!credential) throw new Error("Google sign-in returned no user credential.");

      authenticated = true;
      const user = credential.user;
      await ensureUserRecord("", {
        id: user.uid,
        email: user.email,
        displayName: user.displayName,
        name: user.displayName,
        emailVerified: user.emailVerified,
        photoURL: user.photoURL,
      });

      const roles = await DataStore.getUserRoles(user.uid);
      redirectByRole(roles, navigate);
      toast.success("Signed in with Google.");
    } catch (error: unknown) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : "unknown";
      // Log only the Firebase error code; provider errors may contain user data.
      console.error("Google sign-in failed:", code);
      toast.error(
        authenticated
          ? "You signed in, but we couldn't finish loading your Alvey profile. Refresh the page and try again."
          : getGoogleAuthErrorMessage(error),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDiscord = async () => {
    setLoading(true);
    try {
      // Callables live in us-central1 by default — keep it explicit.
      const discordFn = httpsCallable(getFunctions(app, "us-central1"), "discordAuthUrl");
      const res = await discordFn();
      const url = (res.data as { url?: string })?.url;
      if (!url) throw new Error("Discord sign-in is not configured.");
      window.location.assign(url);
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Couldn't start Discord sign-in.");
      setLoading(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-dvh flex items-center justify-center bg-background px-4 py-12 relative">
      {/* Pending OAuth / custom-token sign-in overlay */}
      {pendingMessage && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="text-center space-y-3">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-muted border-t-primary" />
            <p className="text-sm text-muted-foreground">{pendingMessage}</p>
          </div>
        </div>
      )}

      {/* Theme toggle — top-right corner */}
      <button
        onClick={toggleTheme}
        aria-label="Toggle theme"
        className="absolute top-4 right-4 p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
      >
        {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>

      {/* ── Forgot Password: enter email ── */}
      {view === "forgot" && (
        <ForgotPasswordForm
          loading={loading}
          setLoading={setLoading}
          onBack={() => setView("auth")}
          onSent={() => setView("forgot-sent")}
        />
      )}

      {/* ── Forgot Password: email sent confirmation ── */}
      {view === "forgot-sent" && (
        <ForgotSentCard onBack={() => setView("auth")} />
      )}

      {view === "verify-email" && (
        <VerifyEmailCard
          email={email}
          onBack={() => setView("auth")}
        />
      )}

      {/* ── Main auth card (sign in / sign up) ── */}
      {view === "auth" && (
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
              ← Alvey
            </Link>
            <CardTitle className="text-2xl mt-2">Welcome</CardTitle>
            <CardDescription>Sign in or create your account</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="signin" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Sign in</TabsTrigger>
                <TabsTrigger value="signup">Sign up</TabsTrigger>
              </TabsList>

              {/* ── Sign In ── */}
              <TabsContent value="signin">
                <form onSubmit={handleSignIn} className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="si-email">Email</Label>
                    <Input
                      id="si-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="si-pw">Password</Label>

                    </div>
                    <div className="relative">
                      <Input
                        id="si-pw"
                        type={showSignInPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignInPassword(!showSignInPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {showSignInPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setView("forgot")}
                      className="text-xs text-blue-600 hover:text-blue-700 hover:underline focus:outline-none"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Signing in…" : "Sign in"}
                  </Button>
                </form>
              </TabsContent>

              {/* ── Sign Up ── */}
              <TabsContent value="signup">
                <form onSubmit={handleSignUp} className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="su-name">Full name</Label>
                    <Input
                      id="su-name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="su-email">Email</Label>
                    <Input
                      id="su-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="su-pw">Password</Label>
                    <div className="relative">
                      <Input
                        id="su-pw"
                        type={showSignUpPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignUpPassword(!showSignUpPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {showSignUpPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Creating account…" : "Create account"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">or</span>
              </div>
            </div>

            <div className="space-y-3">
              <Button variant="outline" className="w-full" onClick={handleGoogle} disabled={loading}>
                <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </svg>
                Continue with Google
              </Button>

              <Button
                variant="outline"
                className="w-full"
                onClick={handleDiscord}
                disabled={loading}
              >
                <svg className="w-5 h-5 mr-2 text-[#5865F2]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.419-2.1569 2.419zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.419-2.1568 2.419z" />
                </svg>
                Continue with Discord
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Forgot Password Form ─────────────────────────────────────────────────────

function ForgotPasswordForm({
  loading,
  setLoading,
  onBack,
  onSent,
}: {
  loading: boolean;
  setLoading: (v: boolean) => void;
  onBack: () => void;
  onSent: () => void;
}) {
  const [email, setEmail] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const redirectUrl = `${window.location.origin}/reset-password`;
      const { error } = await firebase.auth.createRecovery(email, redirectUrl);
      if (error) throw error;
      onSent();
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to send recovery email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-2 w-fit"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to sign in
        </button>
        <CardTitle className="text-xl">Forgot your password? Really...?</CardTitle>
        <CardDescription>
          Enter the email address linked to your account and we'll send you a password reset link. ... maybe.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="forgot-email">Email address</Label>
            <Input
              id="forgot-email"
              type="email"
              required
              autoFocus
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// ─── Forgot Sent Confirmation ─────────────────────────────────────────────────

function ForgotSentCard({ onBack }: { onBack: () => void }) {
  return (
    <Card className="w-full max-w-md text-center">
      <CardHeader>
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950/30">
          <svg
            className="h-7 w-7 text-blue-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25H4.5a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0l-9.75 6.75L2.25 6.75"
            />
          </svg>
        </div>
        <CardTitle className="text-xl">Check your inbox</CardTitle>
        <CardDescription className="mt-1">
          Hmm Okay..We've sent a password reset link to your email. The link expires in 1 hour.
          <br />
          <span className="text-xs mt-2 block text-muted-foreground/70">
            Didn't receive it? Check your spam folder.
          </span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" className="w-full" onClick={onBack}>
          Back to sign in
        </Button>
      </CardContent>
    </Card>
  );
}

// ─── Shared helper ────────────────────────────────────────────────────────────

function redirectByRole(roles: string[], navigate: ReturnType<typeof useNavigate>) {
  if (roles.includes("admin") || roles.includes("website")) {
    navigate({ to: "/admin" });
  } else if (roles.includes("tutor") || roles.includes("tutors")) {
    navigate({ to: "/tutor" });
  } else if (roles.includes("recruitment") || roles.includes("staff_recruitment")) {
    navigate({ to: "/recruitment" });
  } else if (roles.includes("student") || roles.includes("Students")) {
    navigate({ to: "/student/dashboard" });
  } else {
    // guest, unrecognized role, or no role → public homepage
    navigate({ to: "/" });
  }
}

function VerifyEmailCard({
  email,
  onBack,
}: {
  email: string;
  onBack: () => void;
}) {
  return (
    <Card className="w-full max-w-md text-center">
      <CardHeader>
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950/30">
          <span className="text-2xl">✉️</span>
        </div>

        <CardTitle className="text-xl">Verify your email</CardTitle>

        <CardDescription className="mt-1">
          We've sent a verification email to{" "}
          <strong>{email}</strong>.
          <br />
          Open it and follow the verification link to activate your account.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Didn't receive it? Check your spam or junk folder.
        </p>

        <Button
          variant="outline"
          className="w-full"
          onClick={onBack}
        >
          Back to sign in
        </Button>
      </CardContent>
    </Card>
  );
}

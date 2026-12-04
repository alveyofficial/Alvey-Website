import { useEffect, useState } from "react";
import { Share, X, Download } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const DISMISS_KEY = "alvey-install-dismissed";
const DISMISS_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

type Platform = "android" | "ios" | null;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return true; // never render on server
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as any).standalone === true
  );
}

function isRecentlyDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const dismissedAt = Number(raw);
    if (!Number.isFinite(dismissedAt)) return false;
    return Date.now() - dismissedAt < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

export function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [platform, setPlatform] = useState<Platform>(null);
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (isStandalone() || isRecentlyDismissed()) return;

    const ua = navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua);
    setPlatform(ios ? "ios" : "android");

    let showTimer: number | undefined;

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);

    // iOS Safari never fires beforeinstallprompt — show the
    // Share → Add to Home Screen instructions instead.
    showTimer = window.setTimeout(() => {
      setVisible((alreadyVisible) => alreadyVisible || ios);
    }, 4000);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      if (showTimer) window.clearTimeout(showTimer);
    };
  }, []);

  if (!visible || !platform) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Storage can be unavailable in private browsing contexts.
    }
    setVisible(false);
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setVisible(false);
  };

  return (
    <div className="fixed bottom-0 inset-x-0 z-50 pb-safe px-4 select-none">
      <Card className="mx-auto flex max-w-md items-center gap-3 border-border/60 bg-card/95 p-4 shadow-lg backdrop-blur-md">
        <CardContent className="flex-1 p-0">
          {platform === "ios" ? (
            <p className="flex items-center gap-2 text-sm text-foreground">
              <Share className="h-4 w-4 shrink-0 text-muted-foreground" />
              Tap Share →{" "}
              <span className="font-semibold">Add to Home Screen</span> to
              install Alvey.
            </p>
          ) : (
            <p className="text-sm text-foreground">
              Install Alvey on your device for quick access.
            </p>
          )}
        </CardContent>
        {platform === "android" && (
          <Button size="sm" onClick={install}>
            <Download className="h-4 w-4" />
            Install
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
          onClick={dismiss}
          aria-label="Dismiss install prompt"
        >
          <X className="h-4 w-4" />
        </Button>
      </Card>
    </div>
  );
}

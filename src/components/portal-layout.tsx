import {
  useState,
  useEffect,
  useRef,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { DataStore } from "@/lib/data-store";
import {
  LogOut,
  Menu,
  X,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Sun,
  Moon,
  Bell,
} from "lucide-react";

export interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface PortalLayoutProps {
  email: string | null;
  userId: string;
  roleKey: string;
  notificationsHref: string;
  roleLabel: string;
  navItems: NavItem[];
  onSignOut: () => void;
  children: ReactNode;
}

const SIDEBAR_STATE_KEY = "alvey-sidebar-collapsed";

function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function getIsDarkTheme() {
  return document.documentElement.classList.contains("dark");
}

function getSavedTheme() {
  try {
    return localStorage.getItem("theme");
  } catch {
    return null;
  }
}

export function PortalLayout({
  email,
  userId,
  roleKey,
  notificationsHref,
  roleLabel,
  navItems,
  onSignOut,
  children,
}: PortalLayoutProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [orderedNavItems, setOrderedNavItems] = useState(navItems);
  const [draggedNavName, setDraggedNavName] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const isDark = useSyncExternalStore(
    subscribeToTheme,
    getIsDarkTheme,
    () => false,
  );
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerWasOpen = useRef(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(SIDEBAR_STATE_KEY) === "true";
    } catch {
      return false;
    }
  });

  const router = useRouterState();
  const currentPath = router.location.pathname;

  useEffect(() => {
    let active = true;
    DataStore.getPortalNavOrder(userId, roleKey).then((savedOrder) => {
      if (!active) return;
      const byName = new Map(navItems.map((item) => [item.name, item]));
      const savedItems = savedOrder.map((name) => byName.get(name)).filter(Boolean) as NavItem[];
      const missing = navItems.filter((item) => !savedOrder.includes(item.name));
      setOrderedNavItems([...savedItems, ...missing]);
    }).catch(() => active && setOrderedNavItems(navItems));
    return () => { active = false; };
  }, [navItems, roleKey, userId]);

  useEffect(() => {
    let active = true;
    DataStore.getNotifications(userId).then((items) => {
      if (active) setNotifications(items);
    }).catch(() => active && setNotifications([]));
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STATE_KEY, String(isCollapsed));
    } catch {
      // Storage can be unavailable in private browsing contexts.
    }
  }, [isCollapsed]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [currentPath]);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applySavedOrSystemTheme = () => {
      const preference = getSavedTheme();
      const dark = preference === "dark" || (preference !== "light" && media.matches);
      root.classList.toggle("dark", dark);
    };
    const updateFromSystem = () => {
      if (getSavedTheme() == null) {
        root.classList.toggle("dark", media.matches);
      }
    };
    const updateFromStorage = (event: StorageEvent) => {
      if (event.key === "theme") applySavedOrSystemTheme();
    };

    applySavedOrSystemTheme();
    media.addEventListener("change", updateFromSystem);
    window.addEventListener("storage", updateFromStorage);
    return () => {
      media.removeEventListener("change", updateFromSystem);
      window.removeEventListener("storage", updateFromStorage);
    };
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) {
      if (drawerWasOpen.current) menuButtonRef.current?.focus();
      drawerWasOpen.current = false;
      return;
    }

    drawerWasOpen.current = true;
    const firstFocusable = drawerRef.current?.querySelector<HTMLElement>(
      'a[href], button:not([disabled])',
    );
    (firstFocusable ?? drawerRef.current)?.focus();

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isMobileMenuOpen]);

  const keepFocusInDrawer = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab") return;

    const focusable = drawerRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled])',
    );
    if (!focusable?.length) {
      event.preventDefault();
      drawerRef.current?.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const isActive = (href: string) => {
    if (href === "/student/dashboard" || href === "/tutor/") {
      return currentPath === href;
    }
    return currentPath === href || currentPath.startsWith(href + "/");
  };

  const toggleTheme = () => {
    const nextIsDark = !getIsDarkTheme();
    try {
      localStorage.setItem("theme", nextIsDark ? "dark" : "light");
    } catch {
      // Keep the current page responsive when storage is unavailable.
    }
    document.documentElement.classList.toggle("dark", nextIsDark);
  };

  const reorderNavigation = (targetName: string) => {
    if (!draggedNavName || draggedNavName === targetName) return;
    setOrderedNavItems((current) => {
      const from = current.findIndex((item) => item.name === draggedNavName);
      const to = current.findIndex((item) => item.name === targetName);
      if (from < 0 || to < 0) return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      DataStore.savePortalNavOrder(userId, roleKey, next.map((item) => item.name)).catch(() => undefined);
      return next;
    });
    setDraggedNavName(null);
  };

  const notificationBell = (
    <div className="relative">
      <Button variant="ghost" size="icon" className="h-9 w-9 text-foreground hover:bg-muted" onClick={() => setNotificationsOpen((open) => !open)} aria-label="Notifications" aria-expanded={notificationsOpen}>
        <Bell className="h-5 w-5" />
        {notifications.some((item) => !item.is_read) && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive" />}
      </Button>
      {notificationsOpen && (
        <div className="absolute right-0 top-11 z-50 w-80 rounded-xl border border-border bg-card p-2 shadow-xl">
          <p className="px-2 py-1 text-sm font-semibold">Notifications</p>
          <div className="max-h-72 overflow-y-auto">
            {notifications.slice(0, 5).map((item) => (
              <Link key={item.id} to={notificationsHref} onClick={() => setNotificationsOpen(false)} className="block rounded-lg px-2 py-2 hover:bg-muted">
                <p className="text-sm font-medium">{item.title}</p><p className="text-xs text-muted-foreground line-clamp-2">{item.body}</p>
              </Link>
            ))}
            {notifications.length === 0 && <p className="px-2 py-4 text-center text-sm text-muted-foreground">No notifications yet.</p>}
          </div>
          <Link to={notificationsHref} onClick={() => setNotificationsOpen(false)} className="mt-1 block rounded-lg px-2 py-2 text-center text-sm font-medium text-primary hover:bg-muted">View all notifications</Link>
        </div>
      )}
    </div>
  );

  const displayName = email?.split("@")[0] ?? "";
  const navLinkClass = (active: boolean, compact: boolean) =>
    `flex items-center gap-3 rounded-md text-sm font-medium transition-colors duration-150 ${
      compact
        ? "mx-auto h-10 w-10 justify-center"
        : "px-3 py-2.5 md:mx-auto md:h-10 md:w-10 md:justify-center md:px-0 md:py-0 lg:mx-0 lg:h-auto lg:w-auto lg:justify-start lg:px-3 lg:py-2.5"
    } ${
      active
        ? "bg-sidebar-primary text-sidebar-primary-foreground"
        : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
    }`;

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      {/* Sidebar: compact icons on tablet, expandable on desktop. */}
      <aside
        aria-label="Portal navigation"
        className={`hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 md:flex select-none ${
          isCollapsed ? "w-[72px]" : "w-[72px] lg:w-64"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-center border-b border-sidebar-border px-3 lg:justify-between lg:px-4">
          <Link to="/" aria-label="Alvey home" className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
              <GraduationCap className="h-[18px] w-[18px]" />
            </span>
            <span className={`hidden truncate text-lg font-semibold tracking-tight text-sidebar-foreground ${isCollapsed ? "" : "lg:block"}`}>
              Alvey
            </span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className={`hidden h-8 w-8 shrink-0 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:inline-flex ${isCollapsed ? "absolute left-[54px] top-4 z-10 border border-sidebar-border bg-sidebar shadow-sm" : ""}`}
            onClick={() => setIsCollapsed((value) => !value)}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!isCollapsed}
          >
            {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        <div className="border-b border-sidebar-border px-3 py-3 text-center lg:px-5 lg:text-left">
          <span className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground lg:block">
            {roleLabel}
          </span>
          <span className="sr-only lg:hidden">{roleLabel}</span>
        </div>

        <nav aria-label="Main navigation" className="min-h-0 flex-1 space-y-1 overflow-y-auto py-4">
          <div className="space-y-1 px-2">
            {orderedNavItems.map((item) => {
              const active = isActive(item.href);
              const compact = isCollapsed;
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  title={item.name}
                  aria-current={active ? "page" : undefined}
                  className={navLinkClass(active, compact)}
                  draggable
                  onDragStart={() => setDraggedNavName(item.name)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => reorderNavigation(item.name)}
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" />
                  <span className={`hidden min-w-0 truncate ${compact ? "" : "lg:block"}`}>
                    {item.name}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>

        <footer className="shrink-0 space-y-1 border-t border-sidebar-border p-3">
          <div className={`mb-2 hidden truncate px-1 text-xs text-muted-foreground ${isCollapsed ? "" : "lg:block"}`} title={email ?? ""}>
            {email}
          </div>
          <Link
            to="/"
            title="Back to Alvey"
            className={`flex items-center gap-3 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground ${
              isCollapsed
                ? "mx-auto h-10 w-10 justify-center"
                : "px-3 py-2.5 md:mx-auto md:h-10 md:w-10 md:justify-center md:px-0 md:py-0 lg:mx-0 lg:h-auto lg:w-auto lg:justify-start lg:px-3 lg:py-2.5"
            }`}
          >
            <ExternalLink className="h-[18px] w-[18px] shrink-0" />
            <span className={`hidden truncate ${isCollapsed ? "" : "lg:block"}`}>Back to Alvey</span>
          </Link>
          <Button
            variant="outline"
            className={`h-10 border-border text-foreground hover:bg-muted hover:text-foreground ${
              isCollapsed ? "mx-auto w-10 p-0" : "w-10 justify-center px-0 lg:w-full lg:justify-start lg:px-3"
            }`}
            onClick={onSignOut}
            title={isCollapsed ? "Sign out" : undefined}
            aria-label={isCollapsed ? "Sign out" : undefined}
          >
            <LogOut className={`h-4 w-4 shrink-0 ${isCollapsed ? "" : "lg:mr-2"}`} />
            <span className={`hidden ${isCollapsed ? "" : "lg:inline"}`}>Sign out</span>
          </Button>
        </footer>
      </aside>

      <div className="flex h-dvh min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-border bg-card px-4 pt-safe select-none md:hidden">
          <Link to="/" aria-label="Alvey home" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
              <GraduationCap className="h-4 w-4" />
            </span>
            <span className="text-base font-semibold tracking-tight text-foreground">Alvey</span>
          </Link>
          <div className="flex min-w-0 items-center gap-2">
            <span className="max-w-32 truncate text-xs text-muted-foreground sm:max-w-48">{displayName}</span>
            {notificationBell}
            <Button
              variant="ghost"
              size="icon"
              ref={menuButtonRef}
              className="h-9 w-9 text-foreground hover:bg-muted"
              onClick={() => setIsMobileMenuOpen((open) => !open)}
              aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-portal-drawer"
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </header>

        {isMobileMenuOpen && (
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default bg-black/40 md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close navigation menu"
          />
        )}

        <aside
          ref={drawerRef}
          id="mobile-portal-drawer"
          aria-label="Mobile portal navigation"
          aria-modal={isMobileMenuOpen ? true : undefined}
          role={isMobileMenuOpen ? "dialog" : undefined}
          aria-hidden={!isMobileMenuOpen}
          inert={!isMobileMenuOpen}
          tabIndex={-1}
          onKeyDown={keepFocusInDrawer}
          className={`fixed bottom-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-50 flex w-[min(20rem,85vw)] flex-col border-r border-border bg-card text-card-foreground shadow-xl transition-transform duration-200 pb-safe select-none md:hidden ${
            isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="border-b border-border px-5 py-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{roleLabel}</p>
            <p className="mt-1 truncate text-sm font-medium text-card-foreground">{email}</p>
          </div>
          <nav aria-label="Main navigation" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {orderedNavItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  aria-current={active ? "page" : undefined}
                  className={navLinkClass(active, false)}
                  draggable
                  onDragStart={() => setDraggedNavName(item.name)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => reorderNavigation(item.name)}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </nav>
          <div className="space-y-1 border-t border-border px-3 py-3">
            <Link
              to="/"
              className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <ExternalLink className="h-[18px] w-[18px] shrink-0" />
              Back to Alvey
            </Link>
            <Button
              variant="outline"
              className="h-10 w-full justify-start border-border text-foreground hover:bg-muted hover:text-foreground"
              onClick={() => {
                setIsMobileMenuOpen(false);
                onSignOut();
              }}
            >
              <LogOut className="mr-3 h-4 w-4" /> Sign out
            </Button>
          </div>
        </aside>

        <main className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-background p-4 md:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-6xl">
            <div className="mb-3 flex justify-end gap-2">
              <div className="hidden md:block">{notificationBell}</div>
              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                aria-label="Dark mode"
                title={isDark ? "Switch to light mode" : "Switch to dark mode"}
                onClick={toggleTheme}
                className="inline-flex h-9 select-none items-center gap-2 rounded-md border border-border bg-card px-2.5 text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {isDark ? <Moon className="h-4 w-4" aria-hidden="true" /> : <Sun className="h-4 w-4" aria-hidden="true" />}
                <span
                  aria-hidden="true"
                  className={`relative h-5 w-9 rounded-full transition-colors ${
                    isDark ? "bg-primary" : "bg-muted-foreground/30"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-background shadow-sm transition-transform ${
                      isDark ? "translate-x-[18px]" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </button>
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

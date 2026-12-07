import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { firebase, getCurrentUser } from "@/integrations/firebase/client";
import { DataStore } from "@/lib/data-store";
import { PortalLayout, type NavItem } from "@/components/portal-layout";
import { PushNotificationPrompt } from "@/components/push-notification-prompt";

import {
  LayoutDashboard,
  Users,
  Calendar,
  Clock,
  Star,
  Bell,
  User,
  Settings,
  DollarSign,
  FileText,
  IdCard,
  Briefcase,
  GraduationCap,
  BookOpen,
  FileEdit,
  MessageSquare,
  Home,
  Newspaper,
  BookMarked,
  CreditCard,
  Inbox,
} from "lucide-react";

type Role =
  | "guest"
  | "student"
  | "tutor"
  | "tutors"
  | "recruitment"
  | "staff_recruitment"
  | "website"
  | "admin";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,

  beforeLoad: async () => {
    const { data } = await firebase.auth.getSession();

    if (!data.session) {
      throw redirect({ to: "/auth" });
    }
  },

  component: AuthLayout,
});

// ─────────────────────────────────────────────────────────────────────────────
// GUEST NAV
// ─────────────────────────────────────────────────────────────────────────────

const guestNav: NavItem[] = [
  {
    name: "Home",
    href: "/",
    icon: Home,
  },
  {
    name: "Reviews",
    href: "/reviews",
    icon: Star,
  },
  {
    name: "Profile",
    href: "/profile",
    icon: User,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// STUDENT NAV
// ─────────────────────────────────────────────────────────────────────────────

const studentNav: NavItem[] = [
  { name: "Dashboard",    href: "/student/dashboard",   icon: LayoutDashboard },
  { name: "My Tutors",    href: "/student/my-tutors",   icon: Users },
  { name: "Schedule",     href: "/student/schedule",    icon: Calendar },
  { name: "Bookings",     href: "/student/bookings",    icon: CreditCard },
  { name: "Homework",     href: "/student/homework",    icon: BookMarked },
  { name: "Chat",         href: "/student/chat",        icon: MessageSquare },
  { name: "Settings",     href: "/student/settings",    icon: Settings },
];

// ─────────────────────────────────────────────────────────────────────────────
// TUTOR NAV
// ─────────────────────────────────────────────────────────────────────────────

const tutorNav: NavItem[] = [
  { name: "Dashboard",    href: "/tutor/",              icon: LayoutDashboard },
  { name: "My Students",  href: "/tutor/students",      icon: Users },
  { name: "Schedule",     href: "/tutor/schedule",      icon: Calendar },
  { name: "Bookings",     href: "/tutor/bookings",      icon: CreditCard },
  { name: "Homework",     href: "/tutor/homework",      icon: BookMarked },
  { name: "Chat",         href: "/tutor/chat",          icon: MessageSquare },
  { name: "Availability", href: "/tutor/availability",  icon: Clock },
  { name: "Earnings",     href: "/tutor/earnings",      icon: DollarSign },
  { name: "Reviews",      href: "/tutor/reviews",       icon: Star },
  { name: "Public Profile",href: "/tutor/profile",      icon: IdCard },
  { name: "Settings",     href: "/tutor/settings",      icon: Settings },
];

// ─────────────────────────────────────────────────────────────────────────────
// RECRUITMENT NAV
// ─────────────────────────────────────────────────────────────────────────────

const recruitmentNav: NavItem[] = [
  { name: "Dashboard", href: "/recruitment", icon: LayoutDashboard },
  { name: "Applications", href: "/recruitment/applications", icon: FileText },
  { name: "Candidate Details", href: "/recruitment/candidates", icon: Users },
  { name: "Documents", href: "/recruitment/documents", icon: FileEdit },
  { name: "Internal Notes", href: "/recruitment/notes", icon: MessageSquare },
  { name: "Activity Log", href: "/recruitment/activity", icon: Clock },
];

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN NAV
// ─────────────────────────────────────────────────────────────────────────────

const adminNav: NavItem[] = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Students", href: "/admin/students", icon: Users },
  { name: "Tutors", href: "/admin/tutors", icon: GraduationCap },
  {
    name: "Tutor Applications",
    href: "/admin/tutor-applications",
    icon: FileText,
  },
  {
    name: "Course Requests",
    href: "/admin/course-requests",
    icon: Inbox,
  },
  {
    name: "Recruitment Applications",
    href: "/admin/recruitment-applications",
    icon: Briefcase,
  },
  { name: "Reviews", href: "/admin/reviews", icon: Star },
  { name: "Scheduling", href: "/admin/scheduling", icon: Calendar },
  { name: "Blogs", href: "/admin/blogs", icon: Newspaper },
  { name: "Chat Supervision", href: "/admin/chats", icon: MessageSquare },
  { name: "AI Assistant", href: "/admin/ai-assistant", icon: MessageSquare },
  { name: "Settings", href: "/admin/settings", icon: Settings },
];

const ownerNav: NavItem[] = [...adminNav];

// ─────────────────────────────────────────────────────────────────────────────
// AUTH LAYOUT
// ─────────────────────────────────────────────────────────────────────────────

function AuthLayout() {
  const navigate = useNavigate();

  const [email, setEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string>("");
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const { data: userData } = await firebase.auth.getUser();

        const uid = userData.user?.id;

        if (!uid) {
          if (mounted) setLoading(false);
          return;
        }

        if (mounted) {
          setEmail(userData.user?.email ?? null);
          setUserId(userData.user?.id ?? "");
        }

        const userRoles = (await DataStore.getUserRoles(uid)) as Role[];

        if (mounted) {
          setRoles(userRoles.length ? userRoles : ["guest"]);
          setLoading(false);
        }
      } catch (error) {
        console.error("Failed to load authenticated user:", error);

        if (mounted) {
          setRoles(["guest"]);
          setLoading(false);
        }
      }
    })();

    const { data: sub } = firebase.auth.onAuthStateChange(
      (_event, session) => {
        if (!session) {
          navigate({
            to: "/auth",
            replace: true,
          });

          return;
        }

        setEmail((session as any)?.user?.email ?? null);
        setUserId((session as any)?.user?.id ?? "");
      },
    );

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [navigate]);

  const signOut = async () => {
    try {
      await firebase.auth.signOut();

      navigate({
        to: "/auth",
        replace: true,
      });
    } catch (error) {
      console.error("Failed to sign out:", error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="relative">
          <div className="h-10 w-10 rounded-full border-4 border-blue-600/20" />
          <div className="absolute inset-0 h-10 w-10 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
        </div>
      </div>
    );
  }

  const isGuest = roles.includes("guest");
  const isTutor = roles.includes("tutor") || roles.includes("tutors");
  const isRecruitment = roles.includes("recruitment") || roles.includes("staff_recruitment");
  const isManager = roles.includes("website");
  const isOwner = roles.includes("admin");

  let navItems: NavItem[] = guestNav;
  let roleLabel = "Guest Account";
  let roleKey = "guest";
  let notificationsHref = "/notifications";

  if (isOwner) {
    navItems = ownerNav;
    roleLabel = "Owner Dashboard";
    roleKey = "admin";
    notificationsHref = "/admin/notifications";
  } else if (isManager) {
    navItems = adminNav;
    roleLabel = "Admin Dashboard";
    roleKey = "admin";
    notificationsHref = "/admin/notifications";
  } else if (isRecruitment) {
    navItems = recruitmentNav;
    roleLabel = "Recruitment Portal";
    roleKey = "recruitment";
    notificationsHref = "/recruitment/notifications";
  } else if (isTutor) {
    navItems = tutorNav;
    roleLabel = "Tutor Portal";
    roleKey = "tutor";
    notificationsHref = "/tutor/notifications";
  } else if (!isGuest) {
    navItems = studentNav;
    roleLabel = "Student Portal";
    roleKey = "student";
    notificationsHref = "/student/notifications";
  }

  return (
    <PortalLayout
      email={email}
      userId={userId}
      roleKey={roleKey}
      notificationsHref={notificationsHref}
      roleLabel={roleLabel}
      navItems={navItems}
      onSignOut={signOut}
    >
      <Outlet />
      <PushNotificationPrompt />
    </PortalLayout>
  );
}

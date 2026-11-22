
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Users,
  CalendarDays,
  Star,
  Bell,
  BookMarked,
  MessageCircle,
  Video,
  ChevronRight,
  Clock3,
  CreditCard,
  ArrowUpRight,
  Wallet,
  GraduationCap,
  BookOpen,
} from "lucide-react";
import {
  EmptyState,
  LoadingSpinner,
  StatusBadge,
  Avatar,
} from "@/components/portal-shared";
import { Button } from "@/components/ui/button";
import { DataStore } from "@/lib/data-store";
import { firebase } from "@/integrations/firebase/client";

export const Route = createFileRoute("/_authenticated/tutor/")({
  component: TutorDashboard,
});

function TutorDashboard() {
  const [loading, setLoading] = useState(true);
  const [tutorName, setTutorName] = useState("");
  const [stats, setStats] = useState({
    students: 0,
    upcomingLessons: 0,
    unreadMessages: 0,
    unreadNotifications: 0,
    avgRating: 0,
    pendingEarnings: 0,
    pendingBookings: 0,
  });
  const [upcomingLessons, setUpcomingLessons] = useState<any[]>([]);
  const [recentNotifications, setRecentNotifications] = useState<any[]>([]);
  const [pendingHomework, setPendingHomework] = useState(0);

  useEffect(() => {
    (async () => {
      const { data: userData } = await firebase.auth.getUser();
      const uid = userData.user?.id;

      if (!uid) {
        setLoading(false);
        return;
      }

      setTutorName(userData.user?.name || "Tutor");

      const [
        students,
        lessons,
        notifications,
        tutor,
        homework,
        payments,
        conversations,
        tutorBookings,
      ] = await Promise.all([
        DataStore.getStudentsForTutor(uid),
        DataStore.getLessonsForTutor(uid),
        DataStore.getNotifications(uid),
        DataStore.getTutorByUserId(uid),
        DataStore.getHomeworkForTutor(uid),
        DataStore.getPaymentsForTutor(uid),
        DataStore.getConversationsForTutor(uid),
        DataStore.getBookingsForTutor(uid),
      ]);

      const now = new Date();

      const upcoming = lessons
        .filter(
          (l: any) =>
            new Date(l.starts_at) > now && l.status !== "cancelled",
        )
        .slice(0, 5);

      const unreadMsgs = conversations.reduce(
        (sum: number, c: any) => sum + (c.tutorUnreadCount || 0),
        0,
      );

      const unreadNotifs = notifications.filter(
        (n: any) => !n.is_read,
      ).length;

      const pendingPay = payments
        .filter((p: any) => p.status === "pending")
        .reduce(
          (sum: number, p: any) => sum + (p.amountGbp || 0),
          0,
        );

      const submittedHw = homework.filter(
        (h: any) =>
          h.status === "submitted" || h.status === "late",
      ).length;

      const pendingBookingsCount = tutorBookings.filter(
        (bk) => bk.status === "pending_tutor",
      ).length;

      setStats({
        students: students.length,
        upcomingLessons: upcoming.length,
        unreadMessages: unreadMsgs,
        unreadNotifications: unreadNotifs,
        avgRating: tutor?.rating_avg || 0,
        pendingEarnings: pendingPay,
        pendingBookings: pendingBookingsCount,
      });

      setUpcomingLessons(upcoming);
      setRecentNotifications(notifications.slice(0, 5));
      setPendingHomework(submittedHw);
      setLoading(false);
    })();
  }, []);

  if (loading) return <LoadingSpinner />;

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const nextLesson = upcomingLessons[0];
  const otherLessons = upcomingLessons.slice(1);

  const firstName = tutorName.split(" ")[0];

  const metrics = [
    {
      label: "Active students",
      value: stats.students,
      icon: Users,
      detail: "Your learning community",
    },
    {
      label: "Upcoming lessons",
      value: stats.upcomingLessons,
      icon: CalendarDays,
      detail: "Scheduled sessions",
    },
    {
      label: "To review",
      value: pendingHomework,
      icon: BookMarked,
      detail: "Homework submissions",
    },
    {
      label: "Unread messages",
      value: stats.unreadMessages,
      icon: MessageCircle,
      detail: "Conversations waiting",
    },
  ];

  return (
    <div className="space-y-8 pb-8">
      {/* Welcome */}
      <section className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Your teaching space
          </p>
          <h1 className="font-manrope text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Welcome back, {firstName}.
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Here's what's happening with your classes.
          </p>
        </div>

        <Link
          to="/tutor/schedule"
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-primary/70"
        >
          Open schedule
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </section>

      {/* Featured next lesson */}
      <section className="relative overflow-hidden rounded-2xl bg-[#202D3D] p-6 text-white shadow-sm sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-4 -top-12 h-44 w-44 rounded-full border border-white/10" />

        <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="mb-5 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-white/65">
                Your next class
              </span>
            </div>

            {nextLesson ? (
              <>
                <h2 className="font-manrope text-2xl font-bold tracking-tight sm:text-3xl">
                  {nextLesson.subject || "Upcoming lesson"}
                </h2>

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/70">
                  <span className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4" />
                    {nextLesson.studentName || "Student"}
                  </span>

                  <span className="flex items-center gap-2">
                    <Clock3 className="h-4 w-4" />
                    {fmt(nextLesson.starts_at)}
                  </span>
                </div>

                {nextLesson.academic_level && (
                  <p className="mt-3 text-xs text-white/50">
                    {nextLesson.academic_level}
                  </p>
                )}
              </>
            ) : (
              <>
                <h2 className="font-manrope text-2xl font-bold sm:text-3xl">
                  A little breathing room.
                </h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-white/65">
                  You don't have any upcoming lessons. Your next scheduled
                  sessions will appear here.
                </p>
              </>
            )}
          </div>

          <div className="relative shrink-0">
            {nextLesson ? (
              <Button
                asChild
                className="h-11 rounded-lg bg-white px-5 font-semibold text-[#202D3D] hover:bg-white/90"
              >
                <Link
                  to="/tutor/classroom/$lessonId"
                  params={{ lessonId: nextLesson.id }}
                >
                  <Video className="mr-2 h-4 w-4" />
                  Start class
                  <ArrowUpRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <Button
                asChild
                variant="outline"
                className="h-11 border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white"
              >
                <Link to="/tutor/schedule">
                  View schedule
                  <ArrowUpRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Key numbers */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-manrope text-lg font-bold tracking-tight">
            Your overview
          </h2>
          <span className="text-xs text-muted-foreground">
            At a glance
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {metrics.map((metric) => {
            const Icon = metric.icon;

            return (
              <div
                key={metric.label}
                className="group rounded-xl border border-border/80 bg-card p-4 transition-colors hover:border-primary/30 sm:p-5"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    {metric.label}
                  </span>
                  <Icon className="h-4 w-4 text-primary/70" />
                </div>

                <p className="font-manrope text-3xl font-bold tracking-tight tabular-nums">
                  {metric.value}
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  {metric.detail}
                </p>
              </div>
            );
          })}
        </div>

        {/* Secondary figures */}
        <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-border/80 bg-card px-4 py-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">Average rating</p>
            <p className="mt-1 flex items-center gap-1.5 font-semibold">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {stats.avgRating ? stats.avgRating.toFixed(1) : "—"}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">Pending earnings</p>
            <p className="mt-1 font-semibold tabular-nums">
              £{stats.pendingEarnings.toFixed(2)}
            </p>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <p className="text-xs text-muted-foreground">Unread notifications</p>
            <p className="mt-1 font-semibold tabular-nums">
              {stats.unreadNotifications}
            </p>
          </div>
        </div>
      </section>

      {/* Pending booking requests */}
      {stats.pendingBookings > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-semibold">
                {stats.pendingBookings} pending demo request
                {stats.pendingBookings > 1 ? "s" : ""}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Review your booking requests and respond to students.
              </p>
            </div>
          </div>

          <Button asChild size="sm" variant="outline" className="shrink-0">
            <Link to="/tutor/bookings">
              Review requests
              <ChevronRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>
      )}

      {/* Schedule and notifications */}
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Upcoming schedule */}
        <section className="min-w-0">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Planning ahead
              </p>
              <h2 className="mt-1 font-manrope text-xl font-bold tracking-tight">
                Upcoming lessons
              </h2>
            </div>

            <Link
              to="/tutor/schedule"
              className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              View all
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="overflow-hidden rounded-xl border border-border/80 bg-card">
            {upcomingLessons.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={CalendarDays}
                  title="No upcoming lessons"
                  description="Your scheduled lessons will appear here."
                />
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {upcomingLessons.map((lesson: any, index: number) => (
                  <div
                    key={lesson.id}
                    className={`flex flex-col gap-3 p-4 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center ${
                      index === 0 ? "bg-primary/[0.025]" : ""
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar
                        name={lesson.studentName || "Student"}
                        size="sm"
                      />

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {lesson.studentName || "Student"}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {lesson.subject || "Lesson"}
                          {lesson.academic_level
                            ? ` · ${lesson.academic_level}`
                            : ""}
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Clock3 className="h-3 w-3" />
                          {fmt(lesson.starts_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <StatusBadge status={lesson.status || "scheduled"} />

                      <Button asChild size="sm" variant="outline">
                        <Link
                          to="/tutor/classroom/$lessonId"
                          params={{ lessonId: lesson.id }}
                        >
                          <Video className="mr-1.5 h-3.5 w-3.5" />
                          Join
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Notifications */}
        <section className="min-w-0">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Stay informed
              </p>
              <h2 className="mt-1 font-manrope text-xl font-bold tracking-tight">
                Recent activity
              </h2>
            </div>

            <Link
              to="/tutor/notifications"
              className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              All
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4">
            {recentNotifications.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="All caught up"
                description="New notifications will appear here."
              />
            ) : (
              <div className="space-y-0">
                {recentNotifications.map((notification: any) => (
                  <div
                    key={notification.id}
                    className="relative border-b border-border/70 py-3 last:border-0 last:pb-0 first:pt-1"
                  >
                    <div className="flex gap-3">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <Bell className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          <p className="min-w-0 flex-1 text-sm font-semibold leading-snug">
                            {notification.title}
                          </p>

                          {!notification.is_read && (
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                          )}
                        </div>

                        {notification.body && (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {notification.body}
                          </p>
                        )}

                        <p className="mt-2 text-[11px] text-muted-foreground">
                          {new Date(
                            notification.created_at,
                          ).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Quick navigation */}
      <section>
        <div className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Your workspace
          </p>
          <h2 className="mt-1 font-manrope text-xl font-bold tracking-tight">
            Pick up where you left off
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              label: "My students",
              description: "Manage your learners",
              href: "/tutor/students",
              icon: Users,
            },
            {
              label: "Homework",
              description: "Review submissions",
              href: "/tutor/homework",
              icon: BookOpen,
            },
            {
              label: "Messages",
              description: "Talk to students",
              href: "/tutor/chat",
              icon: MessageCircle,
            },
            {
              label: "Recordings",
              description: "Revisit past classes",
              href: "/tutor/recordings",
              icon: Video,
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                to={item.href}
                className="group rounded-xl border border-border/80 bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm"
              >
                <Icon className="mb-4 h-5 w-5 text-primary/75 transition-colors group-hover:text-primary" />
                <p className="text-sm font-semibold">{item.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.description}
                </p>
                <ArrowUpRight className="mt-3 h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

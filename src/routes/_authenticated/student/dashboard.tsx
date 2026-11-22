import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Calendar, BookMarked, MessageSquare, Bell, Users, ChevronRight, Clock, Star, CreditCard } from "lucide-react";
import { EmptyState, LoadingSpinner, StatusBadge, Avatar } from "@/components/portal-shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { DataStore } from "@/lib/data-store";
import { firebase } from "@/integrations/firebase/client";

export const Route = createFileRoute("/_authenticated/student/dashboard")({
  head: () => ({
    meta: [
      { title: "Student Dashboard · Alvey" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: StudentDashboard,
});

function StudentDashboard() {
  const [loading, setLoading] = useState(true);
  const [studentName, setStudentName] = useState("");
  const [stats, setStats] = useState({
    tutors: 0, upcomingLessons: 0, pendingHomework: 0, unreadMessages: 0, pendingBookings: 0,
  });
  const [upcomingLessons, setUpcomingLessons] = useState<any[]>([]);
  const [pendingHomework, setPendingHomework] = useState<any[]>([]);
  const [recentNotifications, setRecentNotifications] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);

  // Review state (preserved from original)
  const [reviewOpen, setReviewOpen] = useState(false);
  const [selectedTutor, setSelectedTutor] = useState<any | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [submittedReview, setSubmittedReview] = useState<{ id: string; rating: number; comment: string } | null>(null);
  const [editingReview, setEditingReview] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: userData } = await firebase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) { setLoading(false); return; }

      const [record, assigns, lessons, homework, notifications, conversations, studentBookings] =
        await Promise.all([
          DataStore.getUserRecord(uid),
          DataStore.getStudentAssignments(uid),
          DataStore.getLessonsForStudent(uid),
          DataStore.getHomeworkForStudent(uid),
          DataStore.getNotifications(uid),
          DataStore.getConversationsForStudent(uid),
          DataStore.getBookingsForStudent(uid),
        ]);

      setStudentName(record?.displayName || userData.user?.name || "");
      setAssignments(assigns);

      const now = new Date();
      const upcoming = lessons
        .filter(
          (l: any) =>
            new Date(l.starts_at) > now &&
            ["scheduled", "confirmed"].includes(l.status)
        )
        .slice(0, 5);
      const pendingHw = homework.filter((h: any) => h.status === "assigned" || h.status === "late");
      const unreadMsgs = conversations.reduce((s: number, c: any) => s + (c.studentUnreadCount || 0), 0);
      const pendingBookingsCount = studentBookings.filter(
        (bk) => bk.status === "pending_tutor" || bk.status === "awaiting_payment"
      ).length;

      setStats({
        tutors: assigns.length,
        upcomingLessons: upcoming.length,
        pendingHomework: pendingHw.length,
        unreadMessages: unreadMsgs,
        pendingBookings: pendingBookingsCount,
      });
      setUpcomingLessons(upcoming);
      setPendingHomework(pendingHw.slice(0, 3));
      setRecentNotifications(notifications.slice(0, 4));
      setLoading(false);
    })();
  }, []);

  const submitReview = async () => {
    if (!selectedTutor || rating < 1) return;
    const tutorId = selectedTutor.tutor?.id || selectedTutor.tutorId;
    if (!tutorId) return;
    setSubmittingReview(true);
    try {
      const { data: userData } = await firebase.auth.getUser();
      const user = userData.user;
      if (!user?.id) return;
      let reviewId: string;
      if (editingReview && submittedReview) {
        await DataStore.updateReview(submittedReview.id, { rating, comment });
        reviewId = submittedReview.id;
      } else {
        const rev = await DataStore.submitReview({
          student_id: user.id, student_name: user.name || "Student",
          tutor_id: tutorId, rating, comment,
        });
        reviewId = rev.id;
      }
      setSubmittedReview({ id: reviewId, rating, comment });
      setEditingReview(false);
      toast.success("Review submitted — pending approval.");
      setTimeout(() => setReviewOpen(false), 1500);
    } catch {
      toast.error("Failed to submit review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, {
      weekday: "long", month: "short", day: "numeric",
    });

  const fmtTime = (iso: string) =>
    new Date(iso).toLocaleTimeString(undefined, {
      hour: "2-digit", minute: "2-digit",
    });

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-8">
      <section className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Student portal</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Welcome back{studentName ? `, ${studentName.split(" ")[0]}` : ""}
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          Your learning at a glance. Keep up with upcoming lessons, homework, and messages.
        </p>
      </section>

      <section aria-labelledby="learning-overview-heading">
        <h2 id="learning-overview-heading" className="sr-only">Learning overview</h2>
        <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: "My Tutors", value: stats.tutors },
            { label: "Upcoming Lessons", value: stats.upcomingLessons },
            { label: "Pending Homework", value: stats.pendingHomework },
            { label: "Unread Messages", value: stats.unreadMessages },
            { label: "Active Bookings", value: stats.pendingBookings },
          ].map(({ label, value }) => (
            <div key={label} className="border-b border-r border-border px-4 py-3 last:border-r-0 sm:px-5 sm:py-4 lg:border-b-0">
              <dt className="text-xs leading-snug text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {stats.pendingBookings > 0 && (
        <div className="flex flex-col gap-3 border-l-2 border-primary bg-muted/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-sm text-foreground">
              You have {stats.pendingBookings} active demo booking{stats.pendingBookings > 1 ? "s" : ""} — check your Bookings page for next steps.
            </p>
          </div>
          <Button size="sm" variant="outline" asChild className="shrink-0 self-start sm:self-auto">
            <Link to="/student/bookings">View Bookings</Link>
          </Button>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12 lg:gap-7">
        <section className="min-w-0 space-y-4 lg:col-span-8" aria-labelledby="upcoming-lessons-heading">
          <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Your schedule</p>
              <h2 id="upcoming-lessons-heading" className="mt-1 text-lg font-semibold tracking-tight text-foreground">Upcoming Lessons</h2>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/student/schedule">View Schedule <ChevronRight className="ml-1 h-4 w-4" /></Link>
            </Button>
          </div>

          {upcomingLessons.length === 0 ? (
            <EmptyState icon={Calendar} title="No upcoming lessons" description="Your scheduled lessons will appear here." />
          ) : (
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              {upcomingLessons[0] && (
                <article className="border-b border-border bg-muted/30 p-4 sm:p-5">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-primary">Next lesson</p>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <Avatar name={upcomingLessons[0].tutorName || "Tutor"} src={upcomingLessons[0].tutorAvatar} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-semibold text-card-foreground">
                        {upcomingLessons[0].tutorName || "Tutor"}
                      </p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {upcomingLessons[0].subject || "Lesson"}{upcomingLessons[0].academic_level ? ` · ${upcomingLessons[0].academic_level}` : ""}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-foreground">
                        <span className="inline-flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                          {fmtDate(upcomingLessons[0].starts_at)}
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                          {fmtTime(upcomingLessons[0].starts_at)}
                        </span>
                      </div>
                    </div>
                    <StatusBadge status={upcomingLessons[0].status || "scheduled"} />
                  </div>
                </article>
              )}

              {upcomingLessons.slice(1).map((lesson: any) => (
                <article key={lesson.id} className="flex flex-col gap-3 border-b border-border p-4 last:border-b-0 sm:flex-row sm:items-center">
                  <Avatar name={lesson.tutorName || "Tutor"} src={lesson.tutorAvatar} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-card-foreground">{lesson.tutorName || "Tutor"}</p>
                    <p className="text-xs text-muted-foreground">
                      {lesson.subject || "Lesson"}{lesson.academic_level ? ` · ${lesson.academic_level}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground sm:justify-end">
                    <span>{fmtDate(lesson.starts_at)}</span>
                    <span>{fmtTime(lesson.starts_at)}</span>
                  </div>
                  <StatusBadge status={lesson.status || "scheduled"} />
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="min-w-0 space-y-7 lg:col-span-4">
          <section aria-labelledby="homework-heading">
            <div className="mb-3 flex items-center justify-between gap-3 border-b border-border pb-3">
              <h2 id="homework-heading" className="text-base font-semibold tracking-tight text-foreground">Homework Due</h2>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/student/homework">View all <ChevronRight className="ml-1 h-4 w-4" /></Link>
              </Button>
            </div>
            {pendingHomework.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">No pending homework.</p>
            ) : (
              <div className="divide-y divide-border">
                {pendingHomework.map((homework: any) => (
                  <div key={homework.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{homework.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {homework.tutorName}{homework.dueDate ? ` · Due ${new Date(homework.dueDate).toLocaleDateString()}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={homework.status} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="notifications-heading">
            <div className="mb-3 flex items-center justify-between gap-3 border-b border-border pb-3">
              <h2 id="notifications-heading" className="text-base font-semibold tracking-tight text-foreground">Recent Notifications</h2>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/student/notifications">View all <ChevronRight className="ml-1 h-4 w-4" /></Link>
              </Button>
            </div>
            {recentNotifications.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">You're all caught up.</p>
            ) : (
              <div className="divide-y divide-border/70">
                {recentNotifications.map((notification: any) => (
                  <article key={notification.id} className="flex gap-2.5 py-3 first:pt-0 last:pb-0">
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${notification.is_read ? "bg-transparent" : "bg-primary"}`}
                    />
                    <div className="min-w-0">
                      {!notification.is_read && <span className="sr-only">Unread notification: </span>}
                      <p className="text-sm font-medium leading-snug text-foreground">{notification.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{new Date(notification.created_at).toLocaleDateString()}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {assignments.length > 0 && (
        <section aria-label="Tutor review" className="border-t border-border pt-5">
          {submittedReview && !editingReview ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">Your review for {assignments[0]?.tutor?.name}</p>
                <div className="mt-1 flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className={`h-4 w-4 ${s <= submittedReview.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
                  ))}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Pending approval.</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => { setRating(submittedReview.rating); setComment(submittedReview.comment); setEditingReview(true); setSelectedTutor(assignments[0]); setReviewOpen(true); }}>
                Edit Review
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">How's learning with {assignments[0]?.tutor?.name || "your tutor"}?</p>
                <p className="mt-1 text-sm text-muted-foreground">Share your experience to help others.</p>
              </div>
              <Button size="sm" className="shrink-0 gap-2" onClick={() => { setSelectedTutor(assignments[0]); setRating(0); setComment(""); setEditingReview(false); setReviewOpen(true); }}>
                <Star className="h-4 w-4" /> Submit Review
              </Button>
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="quick-actions-heading" className="space-y-3 border-t border-border pt-5">
        <h2 id="quick-actions-heading" className="text-sm font-semibold text-foreground">Quick actions</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: "My Tutors", href: "/student/my-tutors", icon: Users },
            { label: "Homework", href: "/student/homework", icon: BookMarked },
            { label: "Chat", href: "/student/chat", icon: MessageSquare },
            { label: "Recordings", href: "/student/recordings", icon: Bell },
          ].map(({ label, href, icon: Icon }) => (
            <Button key={href} variant="outline" className="h-11 justify-start gap-2 text-sm" asChild>
              <Link to={href}><Icon className="h-4 w-4" />{label}</Link>
            </Button>
          ))}
        </div>
      </section>

      {/* Review dialog */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingReview ? "Edit Your Review" : "Submit a Review"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Reviewing <span className="font-medium text-foreground">{selectedTutor?.tutor?.name || "your tutor"}</span>
            </p>
            <div>
              <p className="text-sm font-medium mb-2">Rating</p>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button key={s} type="button" onClick={() => setRating(s)}>
                    <Star className={`h-7 w-7 transition-colors ${s <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground hover:text-amber-300"}`} />
                  </button>
                ))}
              </div>
            </div>
            <Textarea
              placeholder="Share your experience with this tutor…"
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <Button
              className="w-full"
              disabled={rating === 0 || submittingReview}
              onClick={submitReview}
            >
              {submittingReview ? "Submitting…" : editingReview ? "Update Review" : "Submit Review"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

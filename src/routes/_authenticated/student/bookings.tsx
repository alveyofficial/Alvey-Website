import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Calendar, Clock, CheckCircle, X, AlertCircle, CreditCard, Video,
} from "lucide-react";
import {
  PageHeader, EmptyState, LoadingSpinner, StatusBadge,
} from "@/components/portal-shared";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { DataStore, type Booking } from "@/lib/data-store";
import { firebase } from "@/integrations/firebase/client";
import { STCPayCheckoutModal } from "@/components/stc-pay-checkout-modal";

export const Route = createFileRoute("/_authenticated/student/bookings")({
  head: () => ({
    meta: [
      { title: "My Bookings · Alvey" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: StudentBookings,
});

function StudentBookings() {
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [checkoutModalBooking, setCheckoutModalBooking] = useState<Booking | null>(null);

  const loadBookings = async (uid: string) => {
    const result = await DataStore.getBookingsForStudent(uid);
    setBookings(result);
    return result;
  };

  useEffect(() => {
    (async () => {
      const { data: userData } = await firebase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) { setLoading(false); return; }
      setUserId(uid);
      const result = await loadBookings(uid);
      setLoading(false);
      // If any booking is awaiting_payment but has no total yet, auto-retry once after 4s
      const needsRetry = result.some(
        (b) => b.status === "awaiting_payment" && b.totalAmountSAR === null,
      );
      if (needsRetry) {
        setTimeout(() => loadBookings(uid), 4000);
      }
    })();
  }, []);

  const isEffatBooking = (b: Booking) => b.sessionFormat !== null || b.tenant !== "main";

  const fmt = (iso: string | null | undefined) => {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString(undefined, {
      weekday: "short", month: "short", day: "numeric", year: "numeric",
    });
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Bookings"
        description="Track your session requests and complete payment when accepted."
      />

      {bookings.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No bookings yet"
          description="Browse tutors and request a session to get started."
          action={<Link to="/find-a-tutor" search={{ level: undefined, subject: undefined, track: undefined }}><Button>Find a Tutor</Button></Link>}
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const isEffat = isEffatBooking(b);
            return (
            <Card key={b.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-semibold text-muted-foreground">
                      {b.referenceCode}
                    </p>
                    <CardTitle className="text-base mt-0.5">
                      {isEffat ? "Session" : "Demo"} with {b.tutorName}
                    </CardTitle>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
                <div className="flex flex-wrap gap-4 text-sm text-muted-foreground mt-1">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {b.preferredDate}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {b.preferredTime}
                  </span>
                </div>
              </CardHeader>

              {b.coverNote && (
                <>
                  <Separator />
                  <CardContent className="pt-3 pb-3">
                    <p className="text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">Cover note: </span>
                      {b.coverNote.length > 120 ? `${b.coverNote.slice(0, 120)}…` : b.coverNote}
                    </p>
                  </CardContent>
                </>
              )}

              {/* Status-specific UI */}
              {b.status === "pending_tutor" && (
                <CardContent className="pt-0">
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 text-sm text-blue-800 dark:text-blue-300">
                    <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>Waiting for {b.tutorName} to accept your request.</span>
                  </div>
                </CardContent>
              )}

              {b.status === "awaiting_payment" && (
                <CardContent className="pt-0 space-y-3">
                  {b.totalAmountSAR !== null && (
                    <div className="rounded-lg border p-4 space-y-1">
                      <p className="text-sm text-muted-foreground">Total amount due</p>
                      <p className="text-2xl font-bold">
                        SAR {b.totalAmountSAR.toFixed(2)}
                      </p>
                    </div>
                  )}
                  <Button
                    size="sm"
                    className="gap-2"
                    onClick={() => setCheckoutModalBooking(b)}
                  >
                    <CreditCard className="h-4 w-4" /> View Payment Instructions
                  </Button>
                  {b.totalAmountSAR === null && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Payment amount is being calculated.{" "}
                      <button
                        className="underline font-medium"
                        onClick={() => userId && loadBookings(userId)}
                      >
                        Refresh
                      </button>
                    </p>
                  )}
                </CardContent>
              )}

              {b.status === "verifying_receipt" && (
                <CardContent className="pt-0 space-y-3">
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 text-sm text-blue-800 dark:text-blue-300">
                    <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>Receipt submitted — awaiting admin verification.</span>
                  </div>
                  {b.receiptUrl && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">Submitted receipt:</p>
                      <a
                        href={b.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline"
                      >
                        View receipt
                      </a>
                    </div>
                  )}
                  {b.adminNote && (
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-300">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{b.adminNote}</span>
                    </div>
                  )}
                </CardContent>
              )}

              {b.status === "confirmed" && (
                <CardContent className="pt-0 space-y-3">
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-300">
                    <CheckCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <span>
                        Booking confirmed!{b.confirmedAt ? ` Confirmed on ${fmt(b.confirmedAt)}.` : ""}
                      </span>
                      {isEffat && (
                        <p className="mt-1 text-xs opacity-80">
                          Your session is confirmed. You can join at the scheduled time or whenever you're both ready.
                        </p>
                      )}
                    </div>
                  </div>
                  {b.demoLessonId && (
                    <Button size="sm" className="gap-2" asChild>
                      <Link to="/student/classroom/$lessonId" params={{ lessonId: b.demoLessonId }}>
                        <Video className="h-4 w-4" /> Join Session
                      </Link>
                    </Button>
                  )}
                </CardContent>
              )}

              {b.status === "declined" && (
                <CardContent className="pt-0 space-y-3">
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 text-sm text-red-800 dark:text-red-300">
                    <X className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>Your {isEffat ? "session" : "demo"} request with {b.tutorName} was declined.</span>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/find-a-tutor" search={{ level: undefined, subject: undefined, track: undefined }}>Find another tutor</Link>
                  </Button>
                </CardContent>
              )}
            </Card>
            );
          })}
        </div>
      )}

      {/* STC Pay checkout modal */}
      {checkoutModalBooking && (
        <STCPayCheckoutModal
          booking={checkoutModalBooking}
          tenant={checkoutModalBooking.tenant}
          sessionFormat={checkoutModalBooking.sessionFormat}
          open={!!checkoutModalBooking}
          onOpenChange={(isOpen) => { if (!isOpen) setCheckoutModalBooking(null); }}
          onUploadComplete={() => { if (userId) loadBookings(userId); }}
        />
      )}
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Calendar, Clock, CheckCircle, X, AlertCircle, Video,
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

export const Route = createFileRoute("/_authenticated/tutor/bookings")({
  head: () => ({
    meta: [
      { title: "Session Requests · Alvey" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: TutorBookings,
});

function TutorBookings() {
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [responding, setResponding] = useState<string | null>(null);

  const loadBookings = async (uid: string) => {
    const result = await DataStore.getBookingsForTutor(uid);
    setBookings(result);
  };

  useEffect(() => {
    (async () => {
      const { data: userData } = await firebase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) { setLoading(false); return; }
      setUserId(uid);
      await loadBookings(uid);
      setLoading(false);
    })();
  }, []);

  const isEffatBooking = (b: Booking) => b.sessionFormat !== null || b.tenant !== "main";

  const handleRespond = async (bookingId: string, response: "accept" | "decline", b: Booking) => {
    setResponding(bookingId);
    try {
      await DataStore.respondToBooking(bookingId, response);
      if (userId) await loadBookings(userId);
      if (response === "accept") {
        toast.success(`${isEffatBooking(b) ? "Session" : "Demo"} accepted — the student will be notified to complete payment.`);
      } else {
        toast.success(`${isEffatBooking(b) ? "Session" : "Demo"} declined.`);
      }
    } catch {
      toast.error("Failed to update booking. Please try again.");
    } finally {
      setResponding(null);
    }
  };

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
        title="Session Requests"
        description="Review and respond to student session requests."
      />

      {bookings.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No session requests"
          description="When students request a session with you, it will appear here."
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
                        {isEffat ? "Session" : "Demo"} request from {b.studentName}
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
                        <span className="font-medium text-foreground">What they want to cover: </span>
                        {b.coverNote}
                      </p>
                    </CardContent>
                  </>
                )}

                {/* Status-specific UI */}
                {b.status === "pending_tutor" && (
                  <CardContent className="pt-0">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Button
                        size="sm"
                        className="gap-2"
                        disabled={responding === b.id}
                        onClick={() => handleRespond(b.id, "accept", b)}
                      >
                        <CheckCircle className="h-4 w-4" />
                        {responding === b.id ? "Processing…" : "Accept"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        disabled={responding === b.id}
                        onClick={() => handleRespond(b.id, "decline", b)}
                      >
                        <X className="h-4 w-4" />
                        Decline
                      </Button>
                    </div>
                  </CardContent>
                )}

                {b.status === "awaiting_payment" && (
                  <CardContent className="pt-0 space-y-2">
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-300">
                      <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        {b.totalAmountSAR !== null
                          ? `Waiting for ${b.studentName} to upload their payment receipt. Amount: SAR ${b.totalAmountSAR}`
                          : `Payment terms are being calculated — please check back shortly.`}
                      </span>
                    </div>
                  </CardContent>
                )}

                {b.status === "verifying_receipt" && (
                  <CardContent className="pt-0">
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 text-sm text-blue-800 dark:text-blue-300">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>Receipt submitted by {b.studentName} — under admin review.</span>
                    </div>
                  </CardContent>
                )}

                {b.status === "confirmed" && (
                  <CardContent className="pt-0 space-y-3">
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-300">
                      <CheckCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        {isEffat ? "Session" : "Demo"} confirmed!{b.confirmedAt ? ` Confirmed on ${fmt(b.confirmedAt)}.` : ""}
                      </span>
                    </div>
                    {b.demoLessonId && (
                      <Button size="sm" variant="outline" className="gap-2" asChild>
                        <Link to="/tutor/classroom/$lessonId" params={{ lessonId: b.demoLessonId }}>
                          <Video className="h-4 w-4" /> Start Session
                        </Link>
                      </Button>
                    )}
                  </CardContent>
                )}

                {b.status === "declined" && (
                  <CardContent className="pt-0">
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-400">
                      <X className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>You declined this {isEffat ? "session" : "demo"} request.</span>
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

  const loadBookings = async (uid: string) => {
    const result = await DataStore.getBookingsForTutor(uid);
    setBookings(result);
  };

  useEffect(() => {
    (async () => {
      const { data: userData } = await firebase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) { setLoading(false); return; }
      setUserId(uid);
      await loadBookings(uid);
      setLoading(false);
    })();
  }, []);

  const isEffatBooking = (b: Booking) => b.sessionFormat !== null || b.tenant !== "main";

  const openTermsDialog = async (b: Booking) => {
    setTermsClassQty("");
    setTermsClassRateSAR("");
    setTermsLoadingRate(true);
    setTermsDialogBooking(b);

    let rate = b.classRateSAR != null ? String(b.classRateSAR) : "";
    if (!rate) {
      try {
        const profile = await DataStore.getTutorProfileById(b.tutorId);
        if (profile) {
          const r = b.sessionFormat === "group"
            ? (profile.groupEffatRateSar ?? profile.groupRateUsd ?? profile.effatRateSar ?? profile.hourly_rate)
            : (profile.effatRateSar ?? profile.oneOnOneRateUsd ?? profile.hourly_rate);
          rate = r != null ? String(r) : "";
        }
      } catch { /* ignore */ }
    }
    setTermsClassRateSAR(rate);
    setTermsClassQty(b.classQty != null ? String(b.classQty) : "");
    setTermsLoadingRate(false);
  };

  const handleSetTerms = async () => {
    if (!termsDialogBooking) return;
    const qty = Number(termsClassQty);
    const rate = Number(termsClassRateSAR);
    if (!qty || !rate) {
      toast.error("Class quantity and rate are required.");
      return;
    }
    setSettingTerms(true);
    try {
      await DataStore.setPaymentTerms(termsDialogBooking.id, {
        classQty: qty,
        classRateSAR: rate,
        discountSAR: 0,
        tenant: "main",
      });
      toast.success(`Payment terms set — ${termsDialogBooking.studentName} will be notified to complete payment.`);
      setTermsDialogBooking(null);
      if (userId) await loadBookings(userId);
    } catch {
      toast.error("Failed to set payment terms.");
    } finally {
      setSettingTerms(false);
    }
  };

  const termsTotal =
    termsClassQty && termsClassRateSAR
      ? Number(termsClassQty) * Number(termsClassRateSAR) + 5
      : null;

  const handleRespond = async (bookingId: string, response: "accept" | "decline", b: Booking) => {
    setResponding(bookingId);
    try {
      await DataStore.respondToBooking(bookingId, response);
      if (userId) await loadBookings(userId);
      if (response === "accept") {
        toast.success(`${isEffatBooking(b) ? "Session" : "Demo"} accepted — set payment terms so the student can pay.`);
      } else {
        toast.success(`${isEffatBooking(b) ? "Session" : "Demo"} declined.`);
      }
    } catch {
      toast.error("Failed to update booking. Please try again.");
    } finally {
      setResponding(null);
    }
  };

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
        title="Session Requests"
        description="Review and respond to student session requests."
      />

      {bookings.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No session requests"
          description="When students request a session with you, it will appear here."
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
                        {isEffat ? "Session" : "Demo"} request from {b.studentName}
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
                        <span className="font-medium text-foreground">What they want to cover: </span>
                        {b.coverNote}
                      </p>
                    </CardContent>
                  </>
                )}

                {/* Status-specific UI */}
                {b.status === "pending_tutor" && (
                  <CardContent className="pt-0">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Button
                        size="sm"
                        className="gap-2"
                        disabled={responding === b.id}
                        onClick={() => handleRespond(b.id, "accept", b)}
                      >
                        <CheckCircle className="h-4 w-4" />
                        {responding === b.id ? "Processing…" : "Accept"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        disabled={responding === b.id}
                        onClick={() => handleRespond(b.id, "decline", b)}
                      >
                        <X className="h-4 w-4" />
                        Decline
                      </Button>
                    </div>
                  </CardContent>
                )}

                {b.status === "awaiting_payment" && (
                  <CardContent className="pt-0 space-y-3">
                    {b.totalAmountSAR === null ? (
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-300 flex-1">
                          <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                          <span>Set payment terms so {b.studentName} can complete payment.</span>
                        </div>
                        <Button
                          size="sm"
                          className="gap-2 shrink-0"
                          disabled={termsLoadingRate && termsDialogBooking?.id === b.id}
                          onClick={() => openTermsDialog(b)}
                        >
                          {termsLoadingRate && termsDialogBooking?.id === b.id
                            ? <Loader2 className="h-4 w-4 animate-spin" />
                            : null}
                          Set Payment Terms
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-300">
                          <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                          <span>Waiting for {b.studentName} to upload their payment receipt.</span>
                        </div>
                        <p className="text-xs text-muted-foreground px-1">
                          Terms set: {b.classQty} session{b.classQty !== 1 ? "s" : ""} × SAR {b.classRateSAR} = SAR {b.totalAmountSAR}
                          {" "}<button className="underline" onClick={() => openTermsDialog(b)}>Update</button>
                        </p>
                      </div>
                    )}
                  </CardContent>
                )}

                {b.status === "verifying_receipt" && (
                  <CardContent className="pt-0">
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 text-sm text-blue-800 dark:text-blue-300">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>Receipt submitted by {b.studentName} — under admin review.</span>
                    </div>
                  </CardContent>
                )}

                {b.status === "confirmed" && (
                  <CardContent className="pt-0">
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-300">
                      <CheckCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        {isEffat ? "Session" : "Demo"} confirmed!{b.confirmedAt ? ` Confirmed on ${fmt(b.confirmedAt)}.` : ""}
                      </span>
                    </div>
                  </CardContent>
                )}

                {b.status === "declined" && (
                  <CardContent className="pt-0">
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-400">
                      <X className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>You declined this {isEffat ? "session" : "demo"} request.</span>
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Set Payment Terms dialog */}
      <Dialog open={!!termsDialogBooking} onOpenChange={(o) => { if (!o) setTermsDialogBooking(null); }}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Set Payment Terms</DialogTitle>
          </DialogHeader>
          {termsDialogBooking && (
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{termsDialogBooking.studentName}</span>
                {" "}· {termsDialogBooking.referenceCode}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Class Quantity</Label>
                  <Input
                    type="number"
                    min="1"
                    placeholder="e.g. 3"
                    value={termsClassQty}
                    onChange={(e) => setTermsClassQty(e.target.value)}
                    disabled={termsLoadingRate}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Rate per Class (SAR)</Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="e.g. 60"
                    value={termsLoadingRate ? "" : termsClassRateSAR}
                    onChange={(e) => setTermsClassRateSAR(e.target.value)}
                    disabled={termsLoadingRate}
                  />
                </div>
              </div>
              {termsTotal !== null && (
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg text-sm">
                  <span className="text-muted-foreground">Total (incl. SAR 5 platform fee)</span>
                  <span className="font-bold">SAR {termsTotal.toFixed(2)}</span>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setTermsDialogBooking(null)} disabled={settingTerms}>Cancel</Button>
            <Button onClick={handleSetTerms} disabled={settingTerms || termsLoadingRate}>
              {settingTerms ? <><Loader2 className="h-4 w-4 animate-spin mr-1" />Setting…</> : "Set Terms"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

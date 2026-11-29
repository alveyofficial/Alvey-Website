import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Calendar, CheckCircle2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { DataStore, Tutor } from "@/lib/data-store";
import { getCurrentUser } from "@/integrations/firebase/client";

interface BookingModalProps {
  tutor: Tutor;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  track?: "igcse" | "effat";
}

export function BookingModal({ tutor, open, onOpenChange, track }: BookingModalProps) {
  const navigate = useNavigate();

  const isEffat =
    track === "effat" || (tutor.tracks ?? ["igcse"]).includes("effat");

  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [coverNote, setCoverNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{ ref: string } | null>(null);
  const [weeklyAvailability, setWeeklyAvailability] = useState<any[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setAvailabilityLoading(true);
    void DataStore.getTutorAvailability(tutor.authUserId || tutor.id)
      .then((items) => { if (active) setWeeklyAvailability(items); })
      .catch(() => { if (active) setWeeklyAvailability([]); })
      .finally(() => { if (active) setAvailabilityLoading(false); });
    return () => { active = false; };
  }, [open, tutor.authUserId, tutor.id]);

  // Effat-specific state
  const [selectedCourse, setSelectedCourse] = useState("");
  const [sessionFormat, setSessionFormat] = useState<"one_on_one" | "group">("one_on_one");

  const today = new Date().toISOString().split("T")[0];

  const effatRate =
    sessionFormat === "group"
      ? (tutor.groupEffatRateSar ?? tutor.effatRateSar ?? 0)
      : (tutor.effatRateSar ?? 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isEffat && !selectedCourse) {
      toast.error("Please select a course.");
      return;
    }

    const user = await getCurrentUser();
    if (!user) {
      onOpenChange(false);
      navigate({ to: "/auth" });
      return;
    }

    setSubmitting(true);
    try {
      const mappedTutor = tutor.authUserId
        ? await DataStore.getTutorByUserId(tutor.authUserId)
        : null;
      const mappedTutorAuthUserId = mappedTutor?.authUserId;
      if (!mappedTutor || mappedTutor.id !== tutor.id || !mappedTutorAuthUserId || mappedTutorAuthUserId !== tutor.authUserId) {
        throw new Error("This tutor profile is not linked to a verified Firebase account yet. Please choose another tutor or contact support.");
      }

      const userRecord = await DataStore.getUserRecord(user.id);
      const studentName =
        userRecord?.name ?? userRecord?.displayName ?? user.email ?? "Student";

      const booking = await DataStore.createBooking({
        tutorId: tutor.id,
        tutorAuthUserId: mappedTutorAuthUserId,
        tutorName: tutor.name,
        studentId: user.id,
        studentName,
        preferredDate,
        preferredTime,
        coverNote,
        ...(isEffat ? { courseCode: selectedCourse, sessionFormat } : {}),
      });

      setSuccess({ ref: booking.referenceCode });
    } catch (err) {
      console.error("BookingModal: createBooking failed", err);
      toast.error(err instanceof Error ? err.message : "Failed to submit booking request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setPreferredDate("");
      setPreferredTime("");
      setCoverNote("");
      setSuccess(null);
      setSelectedCourse("");
      setSessionFormat("one_on_one");
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        {success ? (
          /* ── Success state ── */
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <div className="h-14 w-14 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
              <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Booking Submitted!</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Your reference code is{" "}
                <span className="font-mono font-semibold text-foreground">
                  {success.ref}
                </span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                The tutor will review your request and respond shortly.
              </p>
            </div>
            <Button
              className="mt-2 rounded-xl bg-[#164E5E] hover:bg-[#3D7F8F] text-white"
              onClick={() => handleOpenChange(false)}
            >
              Done
            </Button>
          </div>
        ) : isEffat ? (
          /* ── Effat booking form ── */
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                <Calendar className="h-5 w-5 text-[#3D7F8F]" />
                Book a Session with {tutor.name.split(" ")[0]}
              </DialogTitle>
            </DialogHeader>

            <div className="mt-5 space-y-4">
              {/* Course selection */}
              <div className="space-y-1.5">
                <Label htmlFor="bm-course">
                  Which course do you need help with?{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Select value={selectedCourse} onValueChange={setSelectedCourse} required>
                  <SelectTrigger id="bm-course">
                    <SelectValue placeholder="Select a course..." />
                  </SelectTrigger>
                  <SelectContent>
                    {(tutor.courses ?? []).map((c) => (
                      <SelectItem key={c.courseCode} value={c.courseCode}>
                        {c.courseCode} — {c.courseTitle}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Session type toggle — only when tutor offers groups */}
              {tutor.groups && (
                <div className="space-y-1.5">
                  <Label>Session Type</Label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={sessionFormat === "one_on_one" ? "default" : "outline"}
                      className={`flex-1 rounded-xl ${sessionFormat === "one_on_one" ? "bg-[#164E5E] text-white hover:bg-[#3D7F8F]" : ""}`}
                      onClick={() => setSessionFormat("one_on_one")}
                    >
                      1-on-1
                    </Button>
                    <Button
                      type="button"
                      variant={sessionFormat === "group" ? "default" : "outline"}
                      className={`flex-1 rounded-xl ${sessionFormat === "group" ? "bg-[#164E5E] text-white hover:bg-[#3D7F8F]" : ""}`}
                      onClick={() => setSessionFormat("group")}
                    >
                      Small Group (2–3)
                    </Button>
                  </div>
                </div>
              )}

              {/* Date & time */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="bm-date">Preferred Date</Label>
                  <Input
                    id="bm-date"
                    type="date"
                    min={today}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bm-time">Preferred Time</Label>
                  <Input
                    id="bm-time"
                    type="time"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Cover note */}
              <div className="space-y-1.5">
                <Label htmlFor="bm-note">What do you want to cover?</Label>
                <Textarea
                  id="bm-note"
                  rows={3}
                  placeholder="Topics, upcoming exam, specific concepts..."
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                />
              </div>

              {/* Pricing breakdown */}
              <div className="bg-muted/50 rounded-xl p-4 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Session rate</span>
                  <span className="font-semibold">{effatRate} SAR/hr</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Platform booking fee</span>
                  <span className="font-semibold">5 SAR</span>
                </div>
                <div className="border-t pt-1 mt-1 flex justify-between font-bold">
                  <span>Total per session</span>
                  <span>{effatRate + 5} SAR</span>
                </div>
                <p className="text-xs text-muted-foreground pt-1">
                  The 5 SAR booking fee goes to Alvey and does not affect the tutor's payout.
                </p>
              </div>
            </div>

            <DialogFooter className="mt-6">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => handleOpenChange(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-[#164E5E] hover:bg-[#3D7F8F] text-white"
                disabled={submitting || !preferredDate || !preferredTime || !selectedCourse}
              >
                {submitting ? "Submitting…" : "Request Booking"}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          /* ── Standard IGCSE booking form (unchanged) ── */
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                <Calendar className="h-5 w-5 text-emerald-600" />
                Book a Demo with {tutor.name.split(" ")[0]}
              </DialogTitle>
            </DialogHeader>

            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="bm-date">Preferred Date</Label>
                  <Input
                    id="bm-date"
                    type="date"
                    min={today}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bm-time">Preferred Time</Label>
                  <Input
                    id="bm-time"
                    type="time"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="rounded-lg border bg-muted/20 p-3">
                <p className="text-sm font-medium">Weekly availability</p>
                {availabilityLoading ? <p className="mt-1 text-xs text-muted-foreground">Loading available hours…</p>
                  : weeklyAvailability.length === 0 ? <p className="mt-1 text-xs text-muted-foreground">Contact the tutor to confirm a suitable time.</p>
                    : <ul className="mt-2 grid grid-cols-1 gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                      {weeklyAvailability.map((slot) => <li key={slot.id || `${slot.dayOfWeek}-${slot.startTime}`}>
                        {(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][slot.dayOfWeek] || "Day")}: {slot.startTime}–{slot.endTime} {slot.timezone ? `(${slot.timezone})` : ""}
                      </li>)}
                    </ul>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bm-note">What do you want to cover?</Label>
                <Textarea
                  id="bm-note"
                  rows={4}
                  placeholder="Tell the tutor what topics you want to focus on..."
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter className="mt-6">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => handleOpenChange(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-xl bg-[#164E5E] hover:bg-[#3D7F8F] text-white"
                disabled={submitting || !preferredDate || !preferredTime}
              >
                {submitting ? "Submitting…" : "Request Demo Booking"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

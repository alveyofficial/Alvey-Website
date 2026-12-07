import { createFileRoute, Link } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";
import {
  FileText,
  CheckCircle,
  XCircle,
  Eye,
  Archive,
  Search,
  Filter,
  X,
  Save,
  User,
  Mail,
  Phone,
  BookOpen,
  Globe,
  DollarSign,
  Clock,
  FileCheck,
  ExternalLink,
} from "lucide-react";
import { PageHeader, StatusBadge, EmptyState } from "@/components/portal-shared";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { DataStore, normalizeCourseCode } from "@/lib/data-store";
import type { TutorApplication } from "@/lib/data-store";
import { firebase, getCurrentUser, db } from "@/integrations/firebase/client";
import { doc, updateDoc, arrayUnion } from "firebase/firestore";

function getVerifiedApplicantUid(app: Record<string, unknown>): string | null {
  return app.identityVerified === true &&
    typeof app.applicantUserId === "string" &&
    app.applicantUserId.trim()
    ? app.applicantUserId.trim()
    : null;
}

export const Route = createFileRoute("/_authenticated/admin/tutor-applications")({
  component: AdminTutorApplications,
});

// ─── Review Modal ────────────────────────────────────────────────────────────

function ReviewModal({
  app,
  onClose,
  onAction,
}: {
  app: TutorApplication;
  onClose: () => void;
  onAction: () => void;
}) {
  const [notes, setNotes] = useState((app.internalNotes || app.internal_notes || "") as string);
  const [status, setStatus] = useState((app.status || "pending") as string);
  const [saving, setSaving] = useState(false);
  const [acting, setActing] = useState<"approve" | "reject" | null>(null);

  const id = (app.$id || app.id) as string;

  const appName =
    (app.full_name ||
      app.fullName ||
      app.email ||
      app.Email_address ||
      "Applicant") as string;

  const handleSaveNotes = async () => {
    setSaving(true);
    try {
      await DataStore.updateTutorApplicationNotes(id, notes);
      toast.success("Notes saved");
      onAction();
    } catch {
      toast.error("Failed to save notes");
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    setActing("approve");
    try {
      const userId = getVerifiedApplicantUid(app);
      if (!userId) {
        throw new Error("This applicant has not completed verified account linking. Ask them to sign in and link the application before approval.");
      }
      const name = (app.full_name || app.fullName || app.email || "New Tutor") as string;
      const email = (app.email || app.Email_address || "") as string;

      const subjects = Array.isArray(app.subjects)
        ? (app.subjects as string[])
        : app.subjectName
          ? [(app.subjectName as string)]
          : ["General"];

      const levels = Array.isArray(app.levels)
        ? (app.levels as string[])
        : app.teachingLevel
          ? [(app.teachingLevel as string)]
          : ["General"];

      const languages = Array.isArray(app.languagesSpoken)
        ? (app.languagesSpoken as string[])
        : Array.isArray(app.languages)
          ? (app.languages as string[])
          : ["English"];

      const existingTutor = await DataStore.getTutorProfileByUserId(userId);
      const tutorId = existingTutor?.id ?? userId;
      await DataStore.assignUserRole(userId, "tutor");
      await DataStore.saveTutor({
        id: tutorId,
        authUserId: userId || undefined,
        slug: name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),

        name,

        phone:
          (app.phoneNumber || app.phone) as string | undefined,

        discordUsername:
          (app.discordUsername || app.discord_username) as string | undefined,

        dateOfBirth:
          (app.dateOfBirth || app.date_of_birth) as string | undefined,

        countryOfResidence:
          (app.countryOfResidence || app.country_of_residence) as string | undefined,

        avatar_url:
          `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0f172a&color=ffffff&size=256`,

        headline:
          (app.headline as string) || "Professional Educator",

        about:
          ((app.teachingExperience || app.cover_letter || "") as string),

        hourly_rate:
          Number(app.oneOnOneRateUsd ?? app.hourlyRate ?? 40),

        rating_avg:
          5,

        rating_count:
          0,

        years_experience:
          Number(app.yearsExperience ?? app.years_experience ?? 0),

        languages,

        subjects,

        levels,

        availability:
          (app.availability as string) || "Contact for availability",

        // Qualifications
        highestQualification:
          (app.highestQualification || app.highest_qualification) as string | undefined,

        highestQualificationLink:
          (app.highestQualificationLink || app.qualification_link) as string | undefined,

        highestQualificationFileId:
          (app.highestQualificationFileId || app.highest_qualification_file_id) as string | undefined,

        highestQualificationFileName:
          (app.highestQualificationFileName || app.highest_qualification_file_name) as string | undefined,

        highestQualificationFileUrl:
          (app.highestQualificationFileUrl || app.highest_qualification_file_url) as string | undefined,

        examBoard:
          (app.examBoard || app.exam_board) as string | undefined,

        examResultSummary:
          (app.examResultSummary || app.exam_result_summary) as string | undefined,

        resultDocumentLink:
          (app.resultDocumentLink || app.result_document_link) as string | undefined,

        resultDocumentFileId:
          (app.resultDocumentFileId || app.result_document_file_id) as string | undefined,

        resultDocumentFileName:
          (app.resultDocumentFileName || app.result_document_file_name) as string | undefined,

        resultDocumentFileUrl:
          (app.resultDocumentFileUrl || app.result_document_file_url) as string | undefined,

        // Teaching
        teachingExperience:
          (app.teachingExperience || app.cover_letter) as string | undefined,

        teachingFormat:
          (app.teachingFormat || app.teaching_format) as string | undefined,

        // Pricing
        oneOnOneRateUsd:
          app.oneOnOneRateUsd != null
            ? Number(app.oneOnOneRateUsd)
            : undefined,

        groupRateUsd:
          app.groupRateUsd != null
            ? Number(app.groupRateUsd)
            : undefined,

        maxGroupStudents:
          app.maxGroupStudents != null
            ? Number(app.maxGroupStudents)
            : undefined,

        weeklyClassesPerStudent:
          app.weeklyClassesPerStudent != null
            ? Number(app.weeklyClassesPerStudent)
            : undefined,

        classDurationMinutes:
          app.classDurationMinutes != null
            ? Number(app.classDurationMinutes)
            : undefined,

        // Social
        videoLink:
          app.videoLink as string | undefined,

        instagramHandle:
          (app.instagramHandle || app.instagram_handle) as string | undefined,

        testimonial:
          app.testimonial as string | undefined,

        // Admin
        is_featured:
          false,

        is_verified:
          true,

        is_active:
          true,
      });

      // 4. Add to tutors team
      if (email) {
        await DataStore.addToTeam("tutors", email, userId);
      }
      await DataStore.updateTutorApplicationStatus(id, "approved", notes);

      toast.success(`${name} approved — tutor profile created and added to Tutors team`);
      onAction();
      onClose();
    } catch (e: any) {
      toast.error(e?.message || "Failed to approve application");
    } finally {
      setActing(null);
    }
  };

  const handleReject = async () => {
    setActing("reject");
    try {
      await DataStore.updateTutorApplicationStatus(id, "rejected", notes);
      toast.success("Application rejected and archived");
      onAction();
      onClose();
    } catch {
      toast.error("Failed to reject application");
    } finally {
      setActing(null);
    }
  };

  const field = (label: string, value: unknown, mono = false): ReactNode => {
    if (!value && value !== 0) return null;
    return (
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className={`text-sm ${mono ? "font-mono" : ""}`}>{String(value)}</p>
      </div>
    );
  };

  const arrayField = (label: string, value: unknown): ReactNode => {
    const arr = Array.isArray(value) ? value : value ? [value] : [];
    if (arr.length === 0) return null;
    return (
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {arr.map((v, i) => (
            <Badge key={i} variant="secondary">
              {String(v)}
            </Badge>
          ))}
        </div>
      </div>
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileCheck className="h-5 w-5 text-blue-600" /> Tutor Application — {appName}
          </DialogTitle>
        </DialogHeader>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* ── Left / main info ─────────────────────────────────────────── */}
          <div className="lg:col-span-2 space-y-5">
            {/* Personal */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <User className="h-4 w-4 text-blue-600" /> Personal Information
                </CardTitle>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-2 gap-4">
                {field("Full Name", app.full_name || app.fullName)}
                {field("Email", app.email || app.Email_address)}
                {field("Phone", app.phoneNumber || app.phone)}
                {field("Discord", app.discordUsername || app.discord_username)}
                {field("Instagram", app.instagramHandle || app.instagram_handle)}
                {field("Country", app.countryOfResidence || app.country_of_residence)}
                {field("Date of Birth", app.dateOfBirth || app.date_of_birth)}
                {arrayField("Languages", app.languagesSpoken || app.languagesFluent || app.languages)}
              </CardContent>
            </Card>

            {/* Qualifications */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-blue-600" /> Qualifications & Subject
                </CardTitle>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-2 gap-4">
                {field("Highest Qualification", app.highestQualification || app.highest_qualification)}
                {field("Subject Name", app.subjectName || app.subject_name)}
                {field("Subject Code", app.subjectCode || app.subject_code)}
                {field("Exam Board", app.examBoard || app.exam_board)}
                {field("Teaching Level", app.teachingLevel || app.teaching_level)}
                {field("Teaching Format", app.teachingFormat || app.teaching_format)}
                {field("Qualification Link", app.highestQualificationLink || app.qualification_link)}
              </CardContent>
            </Card>

            {/* Exam results */}
            {(app.examResultSummary || app.exam_result_summary) && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <FileCheck className="h-4 w-4 text-blue-600" /> Exam Result Summary
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {(app.examResultSummary || app.exam_result_summary) as string}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Teaching experience */}
            {(app.teachingExperience || app.cover_letter) && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Globe className="h-4 w-4 text-blue-600" /> Teaching Experience / Cover Letter
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {(app.teachingExperience || app.cover_letter) as string}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Rates */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-blue-600" /> Rates & Schedule
                </CardTitle>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-3 gap-4">
                {field("1-on-1 Rate (USD)", app.oneOnOneRateUsd != null ? `$${app.oneOnOneRateUsd}` : null)}
                {field("Group Rate (USD)", app.groupRateUsd != null ? `$${app.groupRateUsd}` : null)}
                {field("Max Group Students", app.maxGroupStudents)}
                {field("Weekly Classes / Student", app.weeklyClassesPerStudent)}
                {field("Class Duration (min)", app.classDurationMinutes)}
                {field("Years Experience", app.yearsExperience || app.years_experience)}
              </CardContent>
            </Card>
          </div>

          {/* ── Right / actions ──────────────────────────────────────────── */}
          <div className="space-y-4">
            {/* Status */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <StatusBadge status={(app.status || "pending") as string} />
                <div className="space-y-1.5">
                  <Label className="text-xs">Change Status</Label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="under_review">Under Review</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-xs text-muted-foreground">
                  <Clock className="inline h-3 w-3 mr-1" />
                  Applied{" "}
                  {new Date(
                    (app.$createdAt || app.createdAt || app.created_at || Date.now()) as string,
                  ).toLocaleDateString()}
                </p>
              </CardContent>
            </Card>

            {/* Actions */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(app.status === "pending" || app.status === "under_review" || !app.status) && (
                  <>
                    <Button
                      className="w-full bg-emerald-600 hover:bg-emerald-700 gap-2"
                      onClick={handleApprove}
                      disabled={acting !== null}
                    >
                      {acting === "approve" ? (
                        <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                      ) : (
                        <CheckCircle className="h-4 w-4" />
                      )}
                      Approve & Create Profile
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full text-red-600 gap-2"
                      onClick={handleReject}
                      disabled={acting !== null}
                    >
                      {acting === "reject" ? (
                        <span className="animate-spin h-4 w-4 border-2 border-red-600 border-t-transparent rounded-full" />
                      ) : (
                        <XCircle className="h-4 w-4" />
                      )}
                      Reject & Archive
                    </Button>
                  </>
                )}
                {app.status === "approved" && (
                  <Button
                    variant="outline"
                    className="w-full text-red-600 gap-2"
                    onClick={handleReject}
                    disabled={acting !== null}
                  >
                    <XCircle className="h-4 w-4" /> Revoke & Archive
                  </Button>
                )}
                {app.status === "rejected" && (
                  <Button
                    className="w-full bg-emerald-600 hover:bg-emerald-700 gap-2"
                    onClick={handleApprove}
                    disabled={acting !== null}
                  >
                    <CheckCircle className="h-4 w-4" /> Approve & Create Profile
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* Internal Notes */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Internal Notes</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Textarea
                  placeholder="Add reviewer notes…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={5}
                />
                <Button
                  size="sm"
                  className="w-full gap-1.5"
                  onClick={handleSaveNotes}
                  disabled={saving}
                >
                  <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save Notes"}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Effat Review Modal ───────────────────────────────────────────────────────

function EffatReviewModal({
  app,
  onClose,
  onApprove,
  onReject,
}: {
  app: any;
  onClose: () => void;
  onApprove: (app: any) => Promise<void>;
  onReject: (id: string, name: string) => Promise<void>;
}) {
  const id = (app.$id || app.id) as string;
  const name = (app.fullName || app.full_name || "Effat Tutor") as string;
  const [notes, setNotes] = useState((app.internalNotes || "") as string);
  const [savingNotes, setSavingNotes] = useState(false);
  const [acting, setActing] = useState<"approve" | "reject" | null>(null);

  const hasLinkedAccount =
    app.identityVerified === true &&
    typeof app.applicantUserId === "string" &&
    app.applicantUserId.trim();

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      await updateDoc(doc(db, "effat_tutor_applications", id), {
        internalNotes: notes,
        updatedAt: new Date().toISOString(),
      });
      toast.success("Notes saved");
    } catch {
      toast.error("Failed to save notes");
    } finally {
      setSavingNotes(false);
    }
  };

  const handleApprove = async () => {
    setActing("approve");
    try { await onApprove(app); } finally { setActing(null); }
  };

  const handleReject = async () => {
    setActing("reject");
    try { await onReject(id, name); } finally { setActing(null); }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#164E5E]" />
            Effat Application — {name}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-2">

          {/* Identity */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Identity</h3>
            {hasLinkedAccount ? (
              <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="h-4 w-4" />
                Firebase account linked: <span className="font-mono text-xs">{app.applicantUserId}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
                <span className="font-semibold">⚠ No Firebase account linked</span>
                <span className="text-muted-foreground">— booking will not work until set manually in Firestore.</span>
              </div>
            )}
          </div>

          {/* Personal Details */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Personal Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div><span className="text-muted-foreground">Full Name:</span> <strong>{name}</strong></div>
              <div><span className="text-muted-foreground">Personal Email:</span> {app.email || "—"}</div>
              <div><span className="text-muted-foreground">Effat Email:</span> {app.effatEmail || "—"}</div>
              <div><span className="text-muted-foreground">WhatsApp:</span> {app.whatsappNumber || "—"}</div>
              <div><span className="text-muted-foreground">Date of Birth:</span> {app.dateOfBirth || "—"}</div>
              <div><span className="text-muted-foreground">Languages:</span> {Array.isArray(app.languages) ? app.languages.join(", ") : (app.languagesSpoken || "—")}</div>
            </div>
          </div>

          {/* Courses */}
          {(app.courses ?? []).length > 0 && (
            <div className="rounded-xl border border-border p-4 space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Courses</h3>
              <div className="space-y-2">
                {(app.courses as any[]).map((c: any, i: number) => (
                  <div key={i} className="bg-muted/40 rounded-lg px-3 py-2 text-sm space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-semibold">{c.courseCode}</span>
                        <span className="text-muted-foreground"> — {c.courseTitle}</span>
                        <span className="text-xs text-muted-foreground ml-2">({c.college})</span>
                        {c.gradeAchieved && <span className="ml-2 font-semibold text-emerald-600">Grade: {c.gradeAchieved}</span>}
                      </div>
                      {c.proofUrl && (
                        <a href={c.proofUrl} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline flex items-center gap-1 shrink-0">
                          View Proof <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    {c.professorName && <div className="text-xs text-muted-foreground">Prof. {c.professorName}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Teaching */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Teaching</h3>
            {app.teachingExperience && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Teaching Experience</p>
                <p className="text-sm leading-6 whitespace-pre-line">{app.teachingExperience}</p>
              </div>
            )}
            {app.bio && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Bio</p>
                <p className="text-sm leading-6 whitespace-pre-line">{app.bio}</p>
              </div>
            )}
          </div>

          {/* Rates */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Rates</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div><span className="text-muted-foreground">Hourly Rate:</span> <strong>{app.sarRate ? `${app.sarRate} SAR/hr` : "—"}</strong></div>
              <div><span className="text-muted-foreground">Open to Groups:</span> {app.openToGroups ? "Yes" : "No"}</div>
              {app.openToGroups && app.groupSarRate && (
                <div><span className="text-muted-foreground">Group Rate:</span> <strong>{app.groupSarRate} SAR/person</strong></div>
              )}
            </div>
          </div>

          {/* Internal Notes */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Internal Notes</h3>
            <textarea
              className="w-full min-h-[80px] rounded-lg border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add internal notes…"
            />
            <Button size="sm" variant="outline" onClick={handleSaveNotes} disabled={savingNotes} className="gap-1.5">
              <Save className="h-4 w-4" />
              {savingNotes ? "Saving…" : "Save Notes"}
            </Button>
          </div>

          {/* Actions */}
          <div className="flex gap-3 flex-wrap pt-1">
            {app.status !== "approved" && (
              <Button
                className="bg-[#164E5E] hover:bg-[#3D7F8F] text-white gap-1.5"
                onClick={handleApprove}
                disabled={acting !== null}
              >
                {acting === "approve" ? <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" /> : <CheckCircle className="h-4 w-4" />}
                Approve & Create Profile
              </Button>
            )}
            {app.status !== "rejected" && (
              <Button variant="outline" className="text-red-600 gap-1.5" onClick={handleReject} disabled={acting !== null}>
                <XCircle className="h-4 w-4" /> Reject
              </Button>
            )}
            <Button variant="ghost" onClick={onClose}>Close</Button>
          </div>

        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

function AdminTutorApplications() {
  const [applications, setApplications] = useState<TutorApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("active"); // active = non-archived
  const [reviewing, setReviewing] = useState<TutorApplication | null>(null);

  // Effat tab state
  const [activeTab, setActiveTab] = useState<"igcse" | "effat">("igcse");
  const [effatApplications, setEffatApplications] = useState<any[]>([]);
  const [effatLoading, setEffatLoading] = useState(false);
  const [effatSearch, setEffatSearch] = useState("");
  const [approvingEffat, setApprovingEffat] = useState<string | null>(null);
  const [reviewingEffat, setReviewingEffat] = useState<any | null>(null);

  useEffect(() => {
    loadApplications();
  }, []);

  useEffect(() => {
    if (activeTab === "effat" && effatApplications.length === 0) {
      loadEffatApplications();
    }
  }, [activeTab]);

  const loadApplications = async () => {
    setLoading(true);
    const data = await DataStore.getTutorApplicationsFromDB();
    setApplications(data);
    setLoading(false);
  };

  const loadEffatApplications = async () => {
    setEffatLoading(true);
    const data = await DataStore.getEffatTutorApplicationsFromDB();
    setEffatApplications(data);
    setEffatLoading(false);
  };

  const handleApproveEffat = async (app: any) => {
    const id = (app.$id || app.id) as string;
    if (!id) return;
    setApprovingEffat(id);
    try {
      const name = (app.fullName || app.full_name || "Effat Tutor") as string;
      const email = (app.email || app.effatEmail || "") as string;
      const whatsapp = (app.whatsappNumber || app.phone || "") as string;
      const languages = Array.isArray(app.languages) ? app.languages : (app.languagesSpoken || "Arabic, English").split(",").map((s: string) => s.trim()).filter(Boolean);

      const applicantUserId = typeof app.applicantUserId === "string" && app.applicantUserId.trim()
        ? app.applicantUserId.trim()
        : null;

      if (!applicantUserId) {
        toast.warning("No verified Firebase account linked — authUserId not set. Booking will not work until set manually in Firestore.");
      } else {
        await DataStore.assignUserRole(applicantUserId, "tutor");
      }

      const effatCourses = ((app.courses ?? []) as any[]).map((c: any) => ({
        courseCode: normalizeCourseCode(c.courseCode ?? ""),
        courseTitle: c.courseTitle ?? "",
        college: c.college ?? "",
        gradeAchieved: c.gradeAchieved ?? "",
        professorName: c.professorName ?? "",
      }));

      const existing = await DataStore.findTutorProfileByEmail(email);

      if (existing) {
        // Merge effat into tracks and append new courses (dedup by code)
        const existingCodes = new Set((existing.courses ?? []).map((c: any) => c.courseCode));
        const newCourses = effatCourses.filter((c) => !existingCodes.has(c.courseCode));
        const profileId = existing.$id ?? existing.id;
        await updateDoc(doc(db, "tutor_profiles", profileId), {
          tracks: Array.from(new Set([...(existing.tracks ?? ["igcse"]), "effat"])),
          effatRateSar: app.sarRate ?? null,
          groupEffatRateSar: app.groupSarRate ?? null,
          groups: !!app.openToGroups,
          courses: [...(existing.courses ?? []), ...newCourses],
          ...(applicantUserId && !existing.authUserId ? { authUserId: applicantUserId } : {}),
        });
        toast.success(`Merged "effat" into ${name}'s existing profile.`);
      } else {
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        await DataStore.saveTutor({
          id: "effat_" + crypto.randomUUID().slice(0, 8),
          authUserId: applicantUserId ?? undefined,
          slug,
          name,
          email,
          phone: whatsapp,
          languages,
          subjects: [],
          levels: [],
          headline: "Effat University Tutor",
          about: (app.bio ?? app.teachingExperience ?? "") as string,
          avatar_url: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=164E5E&color=ffffff&size=256`,
          hourly_rate: 0,
          rating_avg: 5,
          rating_count: 0,
          years_experience: 0,
          availability: "Contact for availability",
          is_featured: false,
          is_verified: true,
          is_active: true,
          tracks: ["effat"],
          effatRateSar: app.sarRate ?? null,
          groupEffatRateSar: app.groupSarRate ?? null,
          groups: !!app.openToGroups,
          courses: effatCourses,
        });
        toast.success(`Draft Effat tutor profile created for ${name}.`);
      }

      await DataStore.updateEffatTutorApplicationStatus(id, "approved");
      await loadEffatApplications();
    } catch (err: any) {
      toast.error(err?.message || "Failed to approve application");
    } finally {
      setApprovingEffat(null);
    }
  };

  const handleRejectEffat = async (id: string, name: string) => {
    try {
      await DataStore.updateEffatTutorApplicationStatus(id, "rejected");
      toast.success(`${name} rejected and archived.`);
      await loadEffatApplications();
    } catch {
      toast.error("Failed to reject application.");
    }
  };

  const handleQuickApprove = async (app: Record<string, unknown>) => {
    const id = (app.$id || app.id) as string;
    const name = (app.full_name || app.fullName || "Applicant") as string;
    const email = (app.email || "") as string;
    const userId = getVerifiedApplicantUid(app);
    if (!userId) {
      toast.error("This applicant has not completed verified account linking. Ask them to sign in and link the application before approval.");
      return;
    }

    const subjects = Array.isArray(app.subjects)
      ? (app.subjects as string[])
      : app.subjectName
        ? [(app.subjectName as string)]
        : ["General"];
    const levels = Array.isArray(app.levels)
      ? (app.levels as string[])
      : app.teachingLevel
        ? [(app.teachingLevel as string)]
        : ["General"];
    const languages = Array.isArray(app.languagesSpoken)
      ? (app.languagesSpoken as string[])
      : Array.isArray(app.languages)
        ? (app.languages as string[])
        : ["English"];

    const existingTutor = await DataStore.getTutorProfileByUserId(userId);
    const tutorId = existingTutor?.id ?? userId;
    await DataStore.assignUserRole(userId, "tutor");
    await DataStore.saveTutor({
      id: tutorId,
      authUserId: userId || undefined,
      slug: name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
      name,

      phone:
        (app.phoneNumber || app.phone) as string | undefined,

      discordUsername:
        (app.discordUsername || app.discord_username) as string | undefined,

      dateOfBirth:
        (app.dateOfBirth || app.date_of_birth) as string | undefined,

      countryOfResidence:
        (app.countryOfResidence || app.country_of_residence) as string | undefined,

      avatar_url:
        `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0f172a&color=ffffff&size=256`,

      headline:
        (app.headline as string) || "Professional Educator",

      about:
        ((app.teachingExperience || app.cover_letter || "") as string),

      hourly_rate:
        Number(app.oneOnOneRateUsd ?? app.hourlyRate ?? 40),

      rating_avg:
        5,

      rating_count:
        0,

      years_experience:
        Number(app.yearsExperience ?? app.years_experience ?? 0),

      languages,

      subjects,

      levels,

      availability:
        (app.availability as string) || "Contact for availability",

      // Qualifications
      highestQualification:
        (app.highestQualification || app.highest_qualification) as string | undefined,

      highestQualificationLink:
        (app.highestQualificationLink || app.qualification_link) as string | undefined,

      highestQualificationFileId:
        (app.highestQualificationFileId || app.highest_qualification_file_id) as string | undefined,

      highestQualificationFileName:
        (app.highestQualificationFileName || app.highest_qualification_file_name) as string | undefined,

      highestQualificationFileUrl:
        (app.highestQualificationFileUrl || app.highest_qualification_file_url) as string | undefined,

      examBoard:
        (app.examBoard || app.exam_board) as string | undefined,

      examResultSummary:
        (app.examResultSummary || app.exam_result_summary) as string | undefined,

      resultDocumentLink:
        (app.resultDocumentLink || app.result_document_link) as string | undefined,

      resultDocumentFileId:
        (app.resultDocumentFileId || app.result_document_file_id) as string | undefined,

      resultDocumentFileName:
        (app.resultDocumentFileName || app.result_document_file_name) as string | undefined,

      resultDocumentFileUrl:
        (app.resultDocumentFileUrl || app.result_document_file_url) as string | undefined,

      // Teaching
      teachingExperience:
        (app.teachingExperience || app.cover_letter) as string | undefined,

      teachingFormat:
        (app.teachingFormat || app.teaching_format) as string | undefined,

      // Pricing
      oneOnOneRateUsd:
        app.oneOnOneRateUsd != null
          ? Number(app.oneOnOneRateUsd)
          : undefined,

      groupRateUsd:
        app.groupRateUsd != null
          ? Number(app.groupRateUsd)
          : undefined,

      maxGroupStudents:
        app.maxGroupStudents != null
          ? Number(app.maxGroupStudents)
          : undefined,

      weeklyClassesPerStudent:
        app.weeklyClassesPerStudent != null
          ? Number(app.weeklyClassesPerStudent)
          : undefined,

      classDurationMinutes:
        app.classDurationMinutes != null
          ? Number(app.classDurationMinutes)
          : undefined,

      // Social
      videoLink:
        app.videoLink as string | undefined,

      instagramHandle:
        (app.instagramHandle || app.instagram_handle) as string | undefined,

      testimonial:
        app.testimonial as string | undefined,

      // Admin
      is_featured:
        false,

      is_verified:
        true,

      is_active:
        true,
    });
    if (email) await DataStore.addToTeam("tutors", email, userId);
    await DataStore.updateTutorApplicationStatus(id, "approved");
    toast.success(`${name} approved — tutor profile created`);
    loadApplications();
  };

  const handleQuickReject = async (id: string) => {
    await DataStore.updateTutorApplicationStatus(id, "rejected");
    toast.success("Application rejected and archived");
    loadApplications();
  };



  // Active = not rejected/archived; archived = rejected
  const active = applications.filter(
    (a) => a.status !== "rejected",
  );
  const visible = (filterStatus === "active" ? active : applications).filter((a) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      String(a.full_name || a.fullName || "").toLowerCase().includes(q) ||
      String(a.email || "").toLowerCase().includes(q) ||
      String(a.subjectName || (Array.isArray(a.subjects) ? a.subjects[0] : "") || "")
        .toLowerCase()
        .includes(q)
    );
  });

  return (
    <div>
      <PageHeader
        title="Tutor Applications"
        description="Review and approve tutor applications."
        action={
          <Link to="/admin/tutor-applications-archived">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Archive className="h-4 w-4" /> View Archived
            </Button>
          </Link>
        }
      />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "igcse" | "effat")} className="mb-6">
        <TabsList>
          <TabsTrigger
            value="igcse"
            className="hover:bg-[#164E5E]/10 hover:text-[#164E5E] dark:hover:bg-[#164E5E]/30 dark:hover:text-[#6FD4D8]"
          >
            IGCSE / A-Level
          </TabsTrigger>
          <TabsTrigger value="effat" className="gap-1.5">
            Effat University
            {effatApplications.filter((a) => a.status === "pending").length > 0 && (
              <Badge className="ml-1 h-5 px-1.5 text-xs bg-[#164E5E] text-white">
                {effatApplications.filter((a) => a.status === "pending").length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ── IGCSE Tab ── */}
        <TabsContent value="igcse" className="mt-6">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, or subject…"
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              {["active", "all"].map((f) => (
                <Button
                  key={f}
                  variant={filterStatus === f ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFilterStatus(f)}
                  className="capitalize"
                >
                  {f === "active" ? "Active" : "All"}
                </Button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <div className="h-8 w-8 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
            </div>
          ) : visible.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No Applications"
              description="There are no tutor applications to review."
            />
          ) : (
            <div className="space-y-3">
              {visible.map((app) => {
                const id = (app.$id || app.id) as string;
                const name = (app.full_name || app.fullName || "Applicant") as string;
                const email = (app.email || "") as string;
                const subjects = Array.isArray(app.subjects)
                  ? (app.subjects as string[]).join(", ")
                  : String(app.subjectName || "");
                const appliedDate = new Date(
                  (app.$createdAt || app.createdAt || app.created_at || Date.now()) as string,
                ).toLocaleDateString();

                return (
                  <Card key={id}>
                    <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-950/30 flex items-center justify-center text-blue-700 dark:text-blue-400 font-bold text-sm shrink-0">
                          {name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-sm">{name}</p>
                          <p className="text-xs text-muted-foreground">
                            {email}{subjects ? ` · ${subjects}` : ""}
                          </p>
                          <p className="text-xs text-muted-foreground">Applied {appliedDate}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge status={(app.status || "pending") as string} />
                        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setReviewing(app)}>
                          <Eye className="h-4 w-4" /> Review
                        </Button>
                        {(app.status === "pending" || app.status === "under_review" || !app.status) && (
                          <>
                            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 gap-1.5" onClick={() => handleQuickApprove(app)}>
                              <CheckCircle className="h-4 w-4" /> Accept
                            </Button>
                            <Button variant="outline" size="sm" className="text-red-600 gap-1.5" onClick={() => handleQuickReject(id)}>
                              <XCircle className="h-4 w-4" /> Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ── Effat Tab ── */}
        <TabsContent value="effat" className="mt-6">
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, or course…"
              className="pl-9"
              value={effatSearch}
              onChange={(e) => setEffatSearch(e.target.value)}
            />
          </div>

          {effatLoading ? (
            <div className="flex justify-center py-12">
              <div className="h-8 w-8 rounded-full border-4 border-[#164E5E] border-t-transparent animate-spin" />
            </div>
          ) : effatApplications.filter((a) => {
            if (!effatSearch) return true;
            const q = effatSearch.toLowerCase();
            const name = (a.fullName || a.full_name || "").toLowerCase();
            const email = (a.email || a.effatEmail || "").toLowerCase();
            const courses = (a.courses ?? []).map((c: any) => `${c.courseCode} ${c.courseTitle}`).join(" ").toLowerCase();
            return name.includes(q) || email.includes(q) || courses.includes(q);
          }).length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No Effat Applications"
              description="No Effat University tutor applications yet."
            />
          ) : (
            <div className="space-y-4">
              {effatApplications
                .filter((a) => {
                  if (!effatSearch) return true;
                  const q = effatSearch.toLowerCase();
                  const name = (a.fullName || a.full_name || "").toLowerCase();
                  const email = (a.email || a.effatEmail || "").toLowerCase();
                  const courses = (a.courses ?? []).map((c: any) => `${c.courseCode} ${c.courseTitle}`).join(" ").toLowerCase();
                  return name.includes(q) || email.includes(q) || courses.includes(q);
                })
                .map((app) => {
                  const id = (app.$id || app.id) as string;
                  const name = (app.fullName || app.full_name || "Applicant") as string;
                  const email = (app.email || app.effatEmail || "") as string;
                  const appliedDate = new Date(
                    (app._createdAt || app.$createdAt || app.createdAt || Date.now()) as string,
                  ).toLocaleDateString();
                  const isPending = app.status === "pending" || !app.status;
                  const isApproved = app.status === "approved";
                  const isApproving = approvingEffat === id;

                  return (
                    <Card key={id} className="overflow-hidden">
                      <CardContent className="p-5 space-y-4">
                        {/* Header row */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-[#164E5E]/10 dark:bg-[#164E5E]/30 flex items-center justify-center text-[#164E5E] dark:text-[#6FD4D8] font-bold text-sm shrink-0">
                              {name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-sm">{name}</p>
                                <Badge className="bg-[#164E5E] text-white text-xs">Effat</Badge>
                              </div>
                              <p className="text-xs text-muted-foreground">{email}</p>
                              {app.whatsappNumber && (
                                <p className="text-xs text-muted-foreground">WhatsApp: {app.whatsappNumber}</p>
                              )}
                              <p className="text-xs text-muted-foreground">Applied {appliedDate}</p>
                            </div>
                          </div>
                          <StatusBadge status={(app.status || "pending") as string} />
                        </div>

                        {/* Courses */}
                        {(app.courses ?? []).length > 0 && (
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Courses</p>
                            <div className="space-y-2">
                              {(app.courses as any[]).map((c: any, i: number) => (
                                <div key={i} className="flex items-start justify-between gap-2 text-sm bg-muted/40 rounded-lg px-3 py-2">
                                  <div>
                                    <span className="font-mono font-semibold">{c.courseCode}</span>
                                    <span className="text-muted-foreground"> — {c.courseTitle}</span>
                                    <span className="text-xs text-muted-foreground ml-2">({c.college})</span>
                                    {c.gradeAchieved && <span className="ml-2 font-semibold text-emerald-600">Grade: {c.gradeAchieved}</span>}
                                    {c.professorName && <span className="text-xs text-muted-foreground ml-2">Prof. {c.professorName}</span>}
                                  </div>
                                  {c.proofUrl && (
                                    <a href={c.proofUrl} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline flex items-center gap-1 shrink-0">
                                      View Proof <ExternalLink className="h-3 w-3" />
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Rate */}
                        <div className="flex gap-4 text-sm">
                          {app.sarRate && (
                            <span className="text-muted-foreground">Rate: <strong>{app.sarRate} SAR/hr</strong></span>
                          )}
                          {app.openToGroups && app.groupSarRate && (
                            <span className="text-muted-foreground">Group: <strong>{app.groupSarRate} SAR/person</strong></span>
                          )}
                          {app.openToGroups && <Badge variant="outline" className="text-xs">Small Group Available</Badge>}
                        </div>

                        {/* Teaching experience */}
                        {app.teachingExperience && (
                          <p className="text-xs text-muted-foreground line-clamp-2">{app.teachingExperience}</p>
                        )}

                        {/* Actions */}
                        <div className="flex gap-2 pt-1 flex-wrap">
                          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setReviewingEffat(app)}>
                            <Eye className="h-4 w-4" /> View
                          </Button>
                          {isApproved ? (
                            <Button size="sm" disabled variant="outline" className="gap-1.5 text-emerald-600">
                              <CheckCircle className="h-4 w-4" /> Approved ✓
                            </Button>
                          ) : isPending ? (
                            <>
                              <Button
                                size="sm"
                                className="bg-[#164E5E] hover:bg-[#3D7F8F] text-white gap-1.5"
                                onClick={() => handleApproveEffat(app)}
                                disabled={isApproving}
                              >
                                {isApproving ? (
                                  <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                                ) : (
                                  <CheckCircle className="h-4 w-4" />
                                )}
                                Approve & Create Draft Profile
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-red-600 gap-1.5"
                                onClick={() => handleRejectEffat(id, name)}
                                disabled={isApproving}
                              >
                                <XCircle className="h-4 w-4" /> Reject
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-red-600 gap-1.5"
                              onClick={() => handleRejectEffat(id, name)}
                            >
                              <XCircle className="h-4 w-4" /> Reject
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {reviewing && (
        <ReviewModal
          app={reviewing}
          onClose={() => setReviewing(null)}
          onAction={loadApplications}
        />
      )}
      {reviewingEffat && (
        <EffatReviewModal
          app={reviewingEffat}
          onClose={() => setReviewingEffat(null)}
          onApprove={async (a) => { await handleApproveEffat(a); setReviewingEffat(null); }}
          onReject={async (id, name) => { await handleRejectEffat(id, name); setReviewingEffat(null); }}
        />
      )}
    </div>
  );
}

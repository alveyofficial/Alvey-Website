import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import {
  ArrowLeft,
  BookOpen,
  Upload,
  Trash2,
  Loader2,
  FileText,
  ExternalLink,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { DataStore, type EffatResource } from "@/lib/data-store";
import { getAdminStatus } from "@/hooks/use-admin";
import { firebase, auth } from "@/integrations/firebase/client";
import { EFFAT_COLLEGES } from "./_public.effat-resources.index";
import { DriveResourcesSection } from "@/features/classroom/components/drive-resources-section";
import { PdfViewer } from "@/features/classroom/components/pdf-viewer";

export const Route = createFileRoute("/_public/effat-resources/$college")({
  component: EffatResourcesCollege,
});

// ── PDF viewer modal ──────────────────────────────────────────────────────────

function PdfViewerModal({ resource, onClose }: { resource: EffatResource; onClose: () => void }) {
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-w-5xl w-full max-h-[95vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-5 py-4 border-b shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4 text-[#164E5E]" />
            {resource.courseCode} — {resource.courseTitle}
          </DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-hidden" style={{ minHeight: 0 }}>
          {/*
            sandbox="allow-scripts allow-same-origin" disables the browser's
            built-in PDF toolbar download/print buttons in Chromium-based browsers.
            The PDF is fully viewable but toolbar actions are suppressed.
          */}
          <iframe
            src={`${resource.pdfUrl}#toolbar=0&navpanes=0&scrollbar=1`}
            title={`${resource.courseCode} resource`}
            className="w-full h-full border-0"
            style={{ minHeight: "75vh" }}
            sandbox="allow-scripts allow-same-origin"
          />
        </div>
        <div className="px-5 py-3 border-t text-xs text-muted-foreground shrink-0">
          Viewing is for personal study only — downloading and printing are not permitted.
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Upload modal (admin only) ─────────────────────────────────────────────────

function UploadResourceModal({
  college,
  onClose,
  onUploaded,
}: {
  college: string;
  onClose: () => void;
  onUploaded: () => void;
}) {
  const [courseCode, setCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !courseCode.trim() || !courseTitle.trim()) {
      toast.error("Please fill in course code, title, and select a PDF.");
      return;
    }
    if (file.type !== "application/pdf") {
      toast.error("Only PDF files are accepted.");
      return;
    }
    setUploading(true);
    try {
      const { data: userData } = await firebase.auth.getUser();
      const uid = userData.user?.id ?? "admin";
      const { url, path } = await DataStore.uploadEffatResourcePdf(
        file,
        courseCode.trim().toUpperCase(),
      );
      await DataStore.createEffatResource({
        courseCode: courseCode.trim().toUpperCase(),
        courseTitle: courseTitle.trim(),
        college,
        pdfUrl: url,
        pdfPath: path,
        uploadedBy: uid,
        createdAt: new Date().toISOString(),
        description: description.trim(),
      });
      toast.success("Resource uploaded successfully.");
      onUploaded();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-[#164E5E]" />
            Upload Resource
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>
                Course Code <span className="text-destructive">*</span>
              </Label>
              <Input
                placeholder="e.g. MGMT 101"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                Course Title <span className="text-destructive">*</span>
              </Label>
              <Input
                placeholder="e.g. Principles of Management"
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Description (optional)</Label>
            <Input
              placeholder="e.g. Lecture notes, Chapters 1-5"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>
              PDF File <span className="text-destructive">*</span>
            </Label>
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              ref={fileRef}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <Button
              type="button"
              variant="outline"
              className="gap-2 w-full"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              {file ? file.name : "Choose PDF"}
            </Button>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={uploading}>
              Cancel
            </Button>
            <Button type="submit" disabled={uploading} className="gap-2">
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {uploading ? "Uploading…" : "Upload"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

function EffatResourcesCollege() {
  const { college: encodedCollege } = useParams({ from: "/_public/effat-resources/$college" });
  const college = decodeURIComponent(encodedCollege);
  const navigate = useNavigate();

  const [resources, setResources] = useState<EffatResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [viewing, setViewing] = useState<EffatResource | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  // Drive PDF viewer state
  const [drivePdf, setDrivePdf] = useState<{ fileId: string; userEmail: string } | null>(null);

  const collegeInfo = EFFAT_COLLEGES.find((c) => c.slug === college);

  const load = async () => {
    setLoading(true);
    const data = await DataStore.getEffatResources(college);
    setResources(data);
    setLoading(false);
  };

  useEffect(() => {
    load();
    getAdminStatus()
      .then(setIsAdmin)
      .catch(() => setIsAdmin(false));
  }, [college]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this resource?")) return;
    setDeleting(id);
    try {
      await DataStore.deleteEffatResource(id);
      toast.success("Resource deleted.");
      await load();
    } catch {
      toast.error("Failed to delete resource.");
    } finally {
      setDeleting(null);
    }
  };

  const handleViewDrivePdf = (fileId: string) => {
    const user = auth.currentUser;
    if (!user) {
      toast.info("Sign in to view study kits.");
      navigate({ to: "/auth" });
      return;
    }
    setDrivePdf({ fileId, userEmail: user.email ?? "student" });
  };

  // Group resources by courseCode
  const grouped = resources.reduce<Record<string, EffatResource[]>>((acc, r) => {
    const key = `${r.courseCode} — ${r.courseTitle}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(r);
    return acc;
  }, {});

  return (
    <main className="flex-1">
      {/* Header */}
      <section className="bg-gradient-to-r from-[#164E5E] to-[#3D7F8F] py-12 border-b border-[#164E5E]/30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-white">
          <Link
            to="/effat-resources/"
            className="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white mb-4 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            All Colleges
          </Link>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight">{college}</h1>
              <p className="mt-2 text-white/70 text-sm">{collegeInfo?.description}</p>
            </div>
            {isAdmin && (
              <Button
                onClick={() => setUploadOpen(true)}
                className="gap-2 bg-white text-[#164E5E] hover:bg-slate-100 font-semibold"
              >
                <Plus className="h-4 w-4" />
                Upload Resource
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Content */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        {/* ── Drive Study Kits (always shown if data exists) ───────────────── */}
        <DriveResourcesSection college={college} onViewPdf={handleViewDrivePdf} />

        {/* ── Admin-uploaded resources ─────────────────────────────────────── */}
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-[#164E5E]" />
          </div>
        ) : resources.length === 0 ? (
          isAdmin ? (
            <div className="text-center py-8 space-y-3">
              <BookOpen className="h-10 w-10 mx-auto text-muted-foreground/40" />
              <p className="text-muted-foreground font-medium text-sm">
                No uploaded resources yet for this college.
              </p>
              <Button onClick={() => setUploadOpen(true)} className="gap-2 mt-2">
                <Upload className="h-4 w-4" /> Upload the first resource
              </Button>
            </div>
          ) : null
        ) : (
          <div className="space-y-6">
            {/* Section heading for uploaded resources */}
            <div className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-[#164E5E] dark:text-[#6FD4D8]" />
              <h2 className="text-lg font-bold tracking-tight">Uploaded Resources</h2>
            </div>

            {Object.entries(grouped).map(([courseLabel, courseResources]) => (
              <div
                key={courseLabel}
                className="rounded-2xl border border-border/60 overflow-hidden"
              >
                {/* Course header */}
                <div className="bg-muted/40 px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-bold text-[#164E5E] dark:text-[#6FD4D8] shrink-0">
                      {courseResources[0].courseCode}
                    </span>
                    <span className="text-sm font-medium truncate">
                      {courseResources[0].courseTitle}
                    </span>
                  </div>
                  <Badge variant="secondary" className="shrink-0 text-xs">
                    {courseResources.length} resource{courseResources.length !== 1 ? "s" : ""}
                  </Badge>
                </div>

                {/* Resource rows */}
                <div className="divide-y divide-border/40">
                  {courseResources.map((r) => (
                    <div key={r.id} className="px-5 py-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {r.description || `${r.courseCode} Resource`}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Added{" "}
                            {new Date(r.createdAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5"
                          onClick={() => setViewing(r)}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          View
                        </Button>
                        {isAdmin && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-destructive gap-1.5"
                            disabled={deleting === r.id}
                            onClick={() => handleDelete(r.id)}
                          >
                            {deleting === r.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* PDF viewer (admin-uploaded resources — iframe) */}
      {viewing && <PdfViewerModal resource={viewing} onClose={() => setViewing(null)} />}

      {/* PDF viewer (Drive study kits — canvas-based) */}
      {drivePdf && (
        <PdfViewer
          fileId={drivePdf.fileId}
          userEmail={drivePdf.userEmail}
          onClose={() => setDrivePdf(null)}
        />
      )}

      {/* Upload modal */}
      {uploadOpen && (
        <UploadResourceModal
          college={college}
          onClose={() => setUploadOpen(false)}
          onUploaded={load}
        />
      )}
    </main>
  );
}

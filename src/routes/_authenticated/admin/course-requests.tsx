import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Inbox, Search } from "lucide-react";
import { PageHeader, EmptyState } from "@/components/portal-shared";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { DataStore } from "@/lib/data-store";

export const Route = createFileRoute("/_authenticated/admin/course-requests")({
  component: AdminCourseRequests,
});

function AdminCourseRequests() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      const data = await DataStore.getCourseRequestsFromDB();
      setRequests(data);
      setLoading(false);
    })();
  }, []);

  const filtered = requests.filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (r.courseCode ?? "").toLowerCase().includes(q) ||
      (r.courseTitle ?? "").toLowerCase().includes(q) ||
      (r.name ?? "").toLowerCase().includes(q) ||
      (r.email ?? "").toLowerCase().includes(q) ||
      (r.whatsapp ?? "").toLowerCase().includes(q) ||
      (r.contact ?? "").toLowerCase().includes(q)
    );
  });

  const formatDate = (val: any) => {
    if (!val) return "—";
    try {
      const d = val?.toDate ? val.toDate() : new Date(val);
      return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    } catch {
      return String(val);
    }
  };

  return (
    <div>
      <PageHeader
        title="Course Requests"
        description="Subject and course requests submitted by students."
      />

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by course, name, or contact…"
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 rounded-full border-4 border-[#164E5E] border-t-transparent animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No Course Requests"
          description="No course or subject requests have been submitted yet."
        />
      ) : (
        <div className="space-y-3">
          {/* Table header */}
          <div className="hidden md:grid grid-cols-[80px_120px_1fr_1fr_120px_120px] gap-3 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
            <span>Track</span>
            <span>Course Code</span>
            <span>Course / Subject</span>
            <span>Contact</span>
            <span>Exam Date</span>
            <span>Received</span>
          </div>

          {filtered.map((r, idx) => {
            const isEffat = r.track === "effat";
            const contact = r.contact ?? [r.name, r.email ?? r.whatsapp].filter(Boolean).join(" · ") ?? "—";

            return (
              <Card key={r.$id ?? r.id ?? idx}>
                <CardContent className="p-4">
                  {/* Mobile layout */}
                  <div className="md:hidden space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Badge className={isEffat ? "bg-[#164E5E] text-white" : "bg-slate-500 text-white"}>
                        {isEffat ? "Effat" : "IGCSE"}
                      </Badge>
                      <span className="font-mono font-semibold text-sm">{r.courseCode ?? "—"}</span>
                    </div>
                    <p className="text-sm">{r.courseTitle ?? r.subject ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">{contact}</p>
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      <span>Exam: {r.examDate ?? "—"}</span>
                      <span>Received: {formatDate(r.createdAt ?? r._createdAt)}</span>
                    </div>
                  </div>

                  {/* Desktop grid */}
                  <div className="hidden md:grid grid-cols-[80px_120px_1fr_1fr_120px_120px] gap-3 items-center text-sm">
                    <Badge className={isEffat ? "bg-[#164E5E] text-white w-fit" : "bg-slate-500 text-white w-fit"}>
                      {isEffat ? "Effat" : "IGCSE"}
                    </Badge>
                    <span className="font-mono font-semibold">{r.courseCode ?? "—"}</span>
                    <span>{r.courseTitle ?? r.subject ?? "—"}</span>
                    <span className="text-muted-foreground">{contact}</span>
                    <span className="text-muted-foreground">{r.examDate ?? "—"}</span>
                    <span className="text-muted-foreground">{formatDate(r.createdAt ?? r._createdAt)}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

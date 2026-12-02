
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
      try {
        const data = await DataStore.getCourseRequestsFromDB();
        setRequests(data);
      } catch (error) {
        console.error("[CourseRequests] Failed to load requests:", error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = requests.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;

    return [
      r.courseCode,
      r.courseTitle,
      r.subject,
      r.name,
      r.email,
      r.whatsapp,
      r.college,
      r.track,
    ].some((value) => String(value ?? "").toLowerCase().includes(q));
  });

  const formatDate = (val: any) => {
    if (!val) return "—";

    try {
      const date = val?.toDate ? val.toDate() : new Date(val);
      if (Number.isNaN(date.getTime())) return "—";

      return date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "—";
    }
  };

  const Detail = ({ label, value }: { label: string; value?: string | null }) => (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <p className="text-sm font-medium break-words">{value?.trim() || "—"}</p>
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Course Requests"
        description="Course and subject requests submitted by students."
      />

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by course, student, email, college…"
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
          description={
            search
              ? "No requests match your search."
              : "No course or subject requests have been submitted yet."
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((r, idx) => {
            const isEffat = r.track === "effat";

            return (
              <Card key={r.$id ?? r.id ?? idx}>
                <CardContent className="p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge
                        className={
                          isEffat
                            ? "bg-[#164E5E] text-white"
                            : "bg-slate-500 text-white"
                        }
                      >
                        {isEffat ? "Effat" : r.track?.toUpperCase() ?? "IGCSE"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Received {formatDate(r.createdAt ?? r._createdAt)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Course</p>
                    <p className="font-semibold">
                      {r.courseTitle ?? r.subject ?? "Untitled course"}
                    </p>
                    {r.courseCode && (
                      <p className="text-sm font-mono text-muted-foreground mt-1">
                        {r.courseCode}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border-t pt-4">
                    <Detail label="Student name" value={r.name} />
                    <Detail label="Email" value={r.email} />
                    <Detail label="WhatsApp" value={r.whatsapp} />
                    <Detail label="College" value={r.college} />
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

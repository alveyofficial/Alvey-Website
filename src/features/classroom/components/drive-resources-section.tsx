/**
 * DriveResourcesSection
 *
 * Fetches the Drive-backed study kits from /api/resources and renders a
 * "Study Kits" section filtered to the current college.
 *
 * College matching is fuzzy: both the route param and Drive folder names are
 * normalised (lowercase, trimmed, whitespace/hyphen-collapsed) so minor
 * naming differences never hide courses.
 */
import { useQuery } from "@tanstack/react-query";
import { BookOpen, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { DriveCollege, DriveCourse } from "@/routes/api/resources";

// Re-export for convenience
export type { DriveCollege, DriveCourse };

// ---------------------------------------------------------------------------
// College name normalisation
// ---------------------------------------------------------------------------

function normalizeCollegeName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[\s\-_]+/g, " ");
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface DriveResourcesSectionProps {
  /** Decoded college slug from the route param, e.g. "College of Business" */
  college: string;
  /** Called when the user clicks a View button — receives the Drive fileId and a label */
  onViewPdf: (fileId: string, label: string) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DriveResourcesSection({
  college,
  onViewPdf,
}: DriveResourcesSectionProps) {
  const { data, isLoading, isError } = useQuery<{ colleges: DriveCollege[] }>({
    queryKey: ["drive-resources"],
    queryFn: () => fetch("/api/resources").then((r) => r.json()),
    staleTime: 10 * 60 * 1000, // match server-side 10-min cache
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-[#164E5E]" />
      </div>
    );
  }

  // Silently hide the section on error — existing uploads remain visible
  if (isError || !data?.colleges) return null;

  const normalizedParam = normalizeCollegeName(college);
  const collegeData = data.colleges.find(
    (c) => normalizeCollegeName(c.name) === normalizedParam,
  );

  // No matching college or no courses with PDFs → render nothing
  if (!collegeData?.courses?.length) return null;

  return (
    <section className="mb-10">
      {/* Section heading */}
      <div className="flex items-center gap-2 mb-4">
        <BookOpen className="h-5 w-5 text-[#164E5E] dark:text-[#6FD4D8]" />
        <h2 className="text-lg font-bold tracking-tight">Study Kits</h2>
        <Badge variant="secondary" className="text-xs">
          From Google Drive
        </Badge>
      </div>

      {/* Course cards */}
      <div className="space-y-4">
        {collegeData.courses.map((course) => (
          <div
            key={course.id}
            className="rounded-2xl border border-border/60 overflow-hidden"
          >
            {/* Course header */}
            <div className="bg-muted/40 px-5 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-[#164E5E] dark:text-[#6FD4D8] shrink-0" />
                <span className="font-mono font-bold text-[#164E5E] dark:text-[#6FD4D8] shrink-0">
                  {course.courseCode}
                </span>
                <span className="text-sm font-medium truncate">
                  {course.courseName}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {course.notesPdf && (
                  <Badge variant="outline" className="text-xs">
                    Notes
                  </Badge>
                )}
                {course.practiceQuestionsPdf && (
                  <Badge variant="outline" className="text-xs">
                    PQ
                  </Badge>
                )}
              </div>
            </div>

            {/* PDF buttons */}
            <div className="px-5 py-4 flex items-center gap-3 flex-wrap">
              {course.notesPdf && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() =>
                    onViewPdf(course.notesPdf!.fileId, `${course.courseCode} — Notes`)
                  }
                >
                  <FileText className="h-3.5 w-3.5" />
                  View Notes
                </Button>
              )}
              {course.practiceQuestionsPdf && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() =>
                    onViewPdf(
                      course.practiceQuestionsPdf!.fileId,
                      `${course.courseCode} — Practice Questions`,
                    )
                  }
                >
                  <FileText className="h-3.5 w-3.5" />
                  View Practice Questions
                </Button>
              )}
              {course.notesPdf && (
                <span className="text-xs text-muted-foreground ml-auto">
                  Updated{" "}
                  {new Date(course.notesPdf.modifiedTime).toLocaleDateString(
                    undefined,
                    { month: "short", day: "numeric", year: "numeric" },
                  )}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

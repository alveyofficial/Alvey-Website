import { createFileRoute, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { onAuthStateChanged, getIdTokenResult } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/integrations/firebase/client";

export const Route = createFileRoute(
  "/_authenticated/tutor-applications/$applicationId"
)({
  head: () => ({
    meta: [
      { title: "Tutor Application · Alvey" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: TutorApplicationPage,
});

type PageState = "loading" | "denied" | "not-found" | "error" | "ready";

function formatLabel(key: string) {
  return key
    .replace(/^_/, "")
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(String).join(", ");
  if (typeof value === "object") {
    if ("toDate" in value && typeof value.toDate === "function") {
      return value.toDate().toLocaleString();
    }
    return JSON.stringify(value, null, 2);
  }
  return String(value);
}

function TutorApplicationPage() {
  const { applicationId } = useParams({
    from: "/_authenticated/tutor-applications/$applicationId",
  });

  const [pageState, setPageState] = useState<PageState>("loading");
  const [application, setApplication] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    let cancelled = false;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        if (!cancelled) setPageState("denied");
        return;
      }

      try {
        const token = await getIdTokenResult(user, true);
        const claims = token.claims;

        const roles = Array.isArray(claims.roles)
          ? claims.roles
          : [];

        const authorized =
          claims.admin === true ||
          claims.role === "recruitment" ||
          claims.role === "staff_recruitment" ||
          roles.includes("recruitment") ||
          roles.includes("staff_recruitment");

        if (!authorized) {
          if (!cancelled) setPageState("denied");
          return;
        }

        const snapshot = await getDoc(
          doc(db, "tutor_applications", applicationId)
        );

        if (cancelled) return;

        if (!snapshot.exists()) {
          setPageState("not-found");
          return;
        }

        setApplication(snapshot.data());
        setPageState("ready");
      } catch (error) {
        console.error("Failed to load tutor application:", error);
        if (!cancelled) setPageState("error");
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [applicationId]);

  if (pageState !== "ready") {
    const messages: Record<Exclude<PageState, "ready">, string> = {
      loading: "Checking access and loading application...",
      denied: "You do not have permission to view this application.",
      "not-found": "This application could not be found.",
      error: "Unable to load this application. Check your access and try again.",
    };

    return (
      <main className="min-h-screen bg-background p-6 flex items-center justify-center">
        <div className="max-w-lg w-full rounded-xl border border-border p-8 text-center space-y-3">
          <h1 className="text-xl font-semibold">
            {pageState === "denied" ? "Access Denied" :
              pageState === "not-found" ? "Not Found" :
                pageState === "error" ? "Something Went Wrong" :
                  "Loading Application"}
          </h1>
          <p className="text-muted-foreground">{messages[pageState]}</p>
          {pageState !== "loading" && (
            <a href="/" className="inline-block text-primary underline">
              Return to website
            </a>
          )}
        </div>
      </main>
    );
  }

  const entries = Object.entries(application ?? {});

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Alvey · Recruitment
          </p>
          <h1 className="text-3xl font-bold">Tutor Application</h1>
          <p className="text-sm text-muted-foreground break-all">
            Application ID: {applicationId}
          </p>
          <div className="inline-flex rounded-full bg-muted px-3 py-1 text-sm">
            Status: {formatValue(application?.status)}
          </div>
        </header>

        <section className="rounded-xl border border-border overflow-hidden">
          <div className="p-5 border-b border-border">
            <h2 className="font-semibold text-lg">Full Application Details</h2>
            <p className="text-sm text-muted-foreground">
              Read-only view for authorized Admin and Recruitment members.
            </p>
          </div>

          <div className="divide-y divide-border">
            {entries.map(([key, value]) => {
              const label = formatLabel(key);
              const displayValue = formatValue(value);
              const isUrl =
                typeof value === "string" &&
                /^https?:\/\//i.test(value) &&
                new URL(value).pathname !== "/apply";
              return (
                <div
                  key={key}
                  className="grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-2 p-4"
                >
                  <dt className="text-sm font-medium text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="text-sm whitespace-pre-wrap break-words">
                    {isUrl ? (
                      <a
                        href={value as string}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline"
                      >
                        Open {label}
                      </a>
                    ) : (
                      displayValue
                    )}
                  </dd>
                </div>
              );
            })}
          </div>
        </section>

        <p className="text-xs text-muted-foreground text-center">
          Confidential application information. Do not share outside the
          authorized recruitment team.
        </p>
      </div>
    </main>
  );
}

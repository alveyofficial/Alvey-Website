import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BookingModal } from "@/components/booking-modal";
import {
  Star,
  CheckCircle,
  ArrowLeft,
  Globe,
  MessageSquare,
  ShieldCheck,
  BookOpen,
  User,
  Users,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataStore, type Tutor, type Review } from "@/lib/data-store";
import { getCurrentUser } from "@/integrations/firebase/client";
import { toast } from "sonner";
import { seoMeta, seoLinks, SITE } from "@/lib/seo";

export const Route = createFileRoute("/_public/effat/tutors/$tutorSlug")({
  loader: async ({ params }) => {
    try {
      const tutor = await DataStore.getTutorBySlug(params.tutorSlug, "effat");
      return { tutor };
    } catch {
      return { tutor: null };
    }
  },

  head: ({ loaderData, params }) => {
    const tutor = loaderData?.tutor;
    const name = tutor?.name ?? "Effat Tutor";
    const slug = tutor?.slug ?? params.tutorSlug;
    const path = `/effat/tutors/${slug}`;
    const description = tutor
      ? `Book a session with ${name} on Alvey — verified Effat University tutor. ${tutor.courses?.map((c) => c.courseCode).join(", ") ?? ""}`
      : "Browse verified Effat University tutors on Alvey.";

    return {
      meta: seoMeta({
        title: `${name} — Effat Tutor | Alvey`,
        exactTitle: true,
        description,
        path,
        image: tutor?.avatar_url ?? SITE.ogImage,
        type: "profile",
      }),
      links: seoLinks(path),
    };
  },

  component: EffatTutorProfilePage,
});

function EffatTutorProfilePage() {
  const { tutorSlug } = useParams({ from: "/_public/effat/tutors/$tutorSlug" });
  const navigate = useNavigate();
  const { tutor: initialTutor } = Route.useLoaderData();

  const [tutor, setTutor] = useState<Tutor | null>(initialTutor ?? null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [allTutors, setAllTutors] = useState<Tutor[]>([]);
  const [loading, setLoading] = useState(!initialTutor);
  const [messagingTutor, setMessagingTutor] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);

  const handleMessage = async () => {
    if (!tutor) return;
    const user = await getCurrentUser();
    if (!user) {
      navigate({ to: "/auth" });
      return;
    }
    setMessagingTutor(true);
    try {
      await DataStore.getOrCreateConversation(user.id, tutor.id);
      navigate({ to: "/student/chat", search: { tutorId: tutor.id } });
    } catch {
      toast.error("Failed to open conversation. Please try again.");
    } finally {
      setMessagingTutor(false);
    }
  };

  useEffect(() => {
    (async () => {
      setLoading(true);
      const tRecord = initialTutor ?? await DataStore.getTutorBySlug(tutorSlug, "effat");

      if (!tRecord) {
        setTutor(null);
        setReviews([]);
        setLoading(false);
        return;
      }

      const [rList, tutors] = await Promise.all([
        DataStore.getReviews(tRecord.id),
        DataStore.getTutors(),
      ]);

      const liveRating =
        rList.length > 0
          ? Number(
              (rList.reduce((sum, r) => sum + Number(r.rating), 0) / rList.length).toFixed(2),
            )
          : 0;

      setTutor({ ...tRecord, rating_avg: liveRating, rating_count: rList.length });
      setReviews(rList);
      setAllTutors(tutors);
      setLoading(false);
    })();
  }, [tutorSlug, initialTutor]);

  // Similar tutors — other Effat tutors
  const similarTutors = useMemo(() => {
    if (!tutor) return [];
    return allTutors
      .filter(
        (t) =>
          t.id !== tutor.id &&
          (t.tracks ?? ["igcse"]).includes("effat"),
      )
      .sort(() => Math.random() - 0.5)
      .slice(0, 4);
  }, [allTutors, tutor]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-4 border-[#164E5E] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!tutor) {
    return (
      <div className="flex-1 max-w-md mx-auto text-center flex flex-col justify-center px-4 space-y-4">
        <h2 className="text-2xl font-bold">Tutor Profile Not Found</h2>
        <p className="text-muted-foreground text-sm">
          We couldn't locate a profile matching this ID. The tutor may be temporarily inactive.
        </p>
        <Button asChild className="rounded-xl bg-[#164E5E] hover:bg-[#3D7F8F] text-white">
          <Link to="/find-a-tutor" search={{ track: "effat", level: undefined, subject: undefined }}>
            Back to Effat Tutors
          </Link>
        </Button>
      </div>
    );
  }

  const courses = tutor.courses ?? [];

  return (
    <main className="flex-1 w-full">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Badge variant="outline" className="w-fit">Effat Tutor Profile</Badge>

        {/* Back */}
        <Link
          to="/find-a-tutor"
          search={{ track: "effat", level: undefined, subject: undefined }}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Effat Tutors
        </Link>

        {/* Hero */}
        <section className="rounded-3xl bg-gradient-to-br from-[#164E5E]/5 to-[#3D7F8F]/5 dark:from-[#164E5E]/20 dark:to-[#3D7F8F]/10 border border-[#164E5E]/20 p-3 sm:p-5">
          <div className="rounded-2xl bg-background border border-border/60 p-5 sm:p-8">
            <div className="flex flex-col md:flex-row gap-6 items-center md:items-start">
              <img
                src={tutor.avatar_url}
                alt={tutor.name}
                className="h-28 w-28 sm:h-36 sm:w-36 rounded-2xl object-cover shrink-0 border border-border shadow-sm"
              />

              <div className="flex-1 text-center md:text-left">
                <div className="flex flex-wrap justify-center md:justify-start items-center gap-2 mb-2">
                  <Badge className="rounded-full bg-[#164E5E]/10 text-[#164E5E] dark:bg-[#164E5E]/30 dark:text-[#6FD4D8] border-0">
                    <BookOpen className="h-3.5 w-3.5 mr-1" />
                    Effat University Tutor
                  </Badge>
                  {tutor.is_verified && (
                    <Badge className="rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                      <CheckCircle className="h-3.5 w-3.5 mr-1" />
                      Verified
                    </Badge>
                  )}
                  {tutor.groups && (
                    <Badge className="rounded-full bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300">
                      <Users className="h-3.5 w-3.5 mr-1" />
                      Small Groups
                    </Badge>
                  )}
                </div>

                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">{tutor.name}</h1>

                {tutor.headline && (
                  <p className="mt-2 text-base sm:text-lg text-[#164E5E] dark:text-[#6FD4D8] font-semibold">
                    {tutor.headline}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap justify-center md:justify-start items-center gap-x-5 gap-y-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    {tutor.rating_count > 0 ? (
                      <>
                        <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                        <strong className="text-foreground">{tutor.rating_avg.toFixed(2)}/5</strong>
                        <span>({tutor.rating_count} {tutor.rating_count === 1 ? "review" : "reviews"})</span>
                      </>
                    ) : (
                      <span>No reviews yet</span>
                    )}
                  </span>

                  {tutor.languages.length > 0 && (
                    <span className="flex items-center gap-1.5">
                      <Globe className="h-4 w-4" />
                      {tutor.languages.join(", ")}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

          {/* Left — single scroll, no tabs */}
          <div className="lg:col-span-8 space-y-5">

            {/* About */}
            <section className="rounded-2xl bg-background border border-border/60 p-5 sm:p-6">
              <h2 className="text-xl font-bold">About {tutor.name.split(" ")[0]}</h2>
              <p className="mt-4 text-sm leading-7 text-slate-700 dark:text-slate-300 whitespace-pre-line">
                {tutor.about || "This tutor hasn't added a bio yet."}
              </p>
            </section>

            {/* Courses */}
            {courses.length > 0 && (
              <section className="rounded-2xl bg-background border border-border/60 p-5 sm:p-6">
                <h2 className="text-xl font-bold">Courses I Can Teach</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Grades verified by Alvey.
                </p>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {courses.map((c) => (
                    <div
                      key={c.courseCode}
                      className="rounded-xl border border-border/60 bg-slate-50/50 dark:bg-slate-900/20 p-4 space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono font-bold text-[#164E5E] dark:text-[#6FD4D8] text-sm">
                          {c.courseCode}
                        </span>
                        {c.gradeAchieved && (
                          <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 text-[10px] px-1.5 py-0 shrink-0">
                            Grade: {c.gradeAchieved}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm font-medium leading-tight">{c.courseTitle}</p>
                      <p className="text-xs text-muted-foreground">{c.college}</p>
                      {c.professorName && (
                        <p className="text-xs text-muted-foreground">Dr./Instructor: {c.professorName}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Teaching Experience */}
            {tutor.teachingExperience && (
              <section className="rounded-2xl bg-background border border-border/60 p-5 sm:p-6">
                <h2 className="text-xl font-bold">Teaching Experience</h2>
                <p className="mt-4 text-sm leading-7 text-slate-700 dark:text-slate-300 whitespace-pre-line">
                  {tutor.teachingExperience}
                </p>
              </section>
            )}

            {/* Intro Video */}
            {tutor.videoLink && (
              <section className="rounded-2xl bg-background border border-border/60 p-5 sm:p-6">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Video className="h-5 w-5 text-[#164E5E]" />
                  Intro Video
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  A short teaching video recorded by {tutor.name.split(" ")[0]} so you can get a feel for their style before booking.
                </p>
                <a
                  href={tutor.videoLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#164E5E]/30 bg-[#164E5E]/5 px-4 py-2.5 text-sm font-medium text-[#164E5E] dark:text-[#6FD4D8] hover:bg-[#164E5E]/10 transition-colors"
                >
                  <Video className="h-4 w-4" />
                  Watch teaching video
                </a>
              </section>
            )}

            {/* Reviews */}
            <section className="rounded-2xl bg-background border border-border/60 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold">Reviews</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    What students say about {tutor.name.split(" ")[0]}.
                  </p>
                </div>
                {tutor.rating_count > 0 && (
                  <div className="hidden sm:flex items-center gap-1 text-sm">
                    <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                    <strong>{tutor.rating_avg.toFixed(2)}/5</strong>
                  </div>
                )}
              </div>

              <div className="mt-5 space-y-4">
                {tutor.testimonial && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-border/50 p-4">
                    <div className="flex gap-2">
                      <span className="text-2xl leading-none text-[#164E5E]">&#x201C;</span>
                      <p className="text-sm italic leading-6 text-muted-foreground">{tutor.testimonial}</p>
                    </div>
                  </div>
                )}

                {reviews.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    No reviews yet — be the first to leave one after your session!
                  </div>
                ) : (
                  reviews.map((review) => (
                    <div key={review.id} className="rounded-xl border border-border/60 p-4">
                      <div className="flex justify-between gap-4">
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            <User className="h-4 w-4 text-slate-500" />
                          </div>
                          <div>
                            <span className="text-xs font-bold block">{review.student_name}</span>
                            <span className="text-[10px] text-muted-foreground">
                              {new Date(review.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-0.5 text-amber-500">
                          {[...Array(review.rating)].map((_, i) => (
                            <Star key={i} className="h-3.5 w-3.5 fill-amber-500" />
                          ))}
                        </div>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 italic">
                        "{review.comment}"
                      </p>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Right sidebar */}
          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-6 rounded-2xl bg-background border border-border/60 p-5 sm:p-6 space-y-5">

              {/* Rate */}
              <div className="text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Per Session
                </p>
                <div className="mt-1 text-3xl font-black tracking-tight text-[#164E5E] dark:text-[#6FD4D8]">
                  {tutor.effatRateSar ? (
                    <>
                      {tutor.effatRateSar}
                      <span className="text-sm font-normal text-muted-foreground"> SAR</span>
                    </>
                  ) : (
                    <span className="text-xl">Contact for rate</span>
                  )}
                </div>
                {tutor.effatRateSar && (
                  <p className="text-xs text-muted-foreground mt-1">+ 5 SAR booking fee</p>
                )}
              </div>

              {/* Group rate */}
              {tutor.groups && tutor.groupEffatRateSar && (
                <div className="rounded-xl bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-800 p-3 text-center">
                  <Badge className="bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300 mb-1">
                    Small Group Available
                  </Badge>
                  <p className="text-sm font-bold">{tutor.groupEffatRateSar} SAR/person</p>
                </div>
              )}

              <div className="border-t border-border/60" />

              {/* Languages */}
              {tutor.languages.length > 0 && (
                <div className="flex items-start gap-2 text-sm">
                  <Globe className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">Languages</p>
                    <p>{tutor.languages.join(", ")}</p>
                  </div>
                </div>
              )}

              {/* CTAs */}
              <div className="grid gap-3">
                <Button
                  className="bg-[#164E5E] hover:bg-[#3D7F8F] text-white font-semibold rounded-xl h-11"
                  onClick={() => setBookingOpen(true)}
                >
                  Book a Session
                </Button>
                <BookingModal
                  tutor={tutor}
                  open={bookingOpen}
                  onOpenChange={setBookingOpen}
                  track="effat"
                />

                <Button
                  variant="outline"
                  className="rounded-xl h-11"
                  onClick={handleMessage}
                  disabled={messagingTutor}
                >
                  <MessageSquare className="h-4 w-4 mr-2" />
                  {messagingTutor ? "Opening…" : "Message"}
                </Button>
              </div>

              {/* Commission note */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-border/50 p-3">
                <div className="flex gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <p className="text-[11px] leading-5 text-muted-foreground">
                    <strong className="text-foreground">Payment 100% upfront</strong> and kept by Alvey.
                    Alvey charges a <strong className="text-foreground">25% platform commission</strong> on each session.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Similar tutors */}
        {similarTutors.length > 0 && (
          <section className="rounded-2xl bg-background border border-border/60 p-5 sm:p-6">
            <h2 className="text-xl font-bold">Other Effat Tutors</h2>
            <p className="mt-1 text-sm text-muted-foreground">More verified tutors from Effat University.</p>

            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
              {similarTutors.map((t) => (
                <Link
                  key={t.id}
                  to="/effat/tutors/$tutorSlug"
                  params={{ tutorSlug: t.slug }}
                  className="group rounded-xl border border-border/60 overflow-hidden hover:border-[#164E5E]/50 hover:shadow-sm transition-all"
                >
                  <img src={t.avatar_url} alt={t.name} className="w-full aspect-square object-cover" />
                  <div className="p-3">
                    <h3 className="font-bold text-sm group-hover:text-[#164E5E] dark:group-hover:text-[#6FD4D8] transition-colors">
                      {t.name}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {(t.courses ?? []).slice(0, 2).map((c) => c.courseCode).join(", ") || t.headline}
                    </p>
                    {t.effatRateSar && (
                      <p className="mt-2 text-sm font-bold text-[#164E5E] dark:text-[#6FD4D8]">
                        {t.effatRateSar} SAR
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

      </div>
    </main>
  );
}

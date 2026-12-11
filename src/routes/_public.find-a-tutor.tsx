import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useRef } from "react";
import { BookingModal } from "@/components/booking-modal";
import {
  Search,
  SlidersHorizontal,
  CheckCircle,
  Star,
  GraduationCap,
  X,
  ChevronDown,
  Award,
  Check,
  BookOpen,
  Users,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { DataStore, Tutor, normalizeCourseCode } from "@/lib/data-store";
import { seoMeta, seoLinks, jsonLdScript, serviceSchema } from "@/lib/seo";
import { toast } from "sonner";

export const Route = createFileRoute("/_public/find-a-tutor")({
  loader: async () => {
    // Pre-fetch all active tutors at the route level so:
    // 1. Content is available without waiting for client-side effects.
    // 2. The <noscript> fallback below can render crawlable <a> links.
    try {
      const tutors = await DataStore.getTutors();
      return { tutors };
    } catch {
      return { tutors: [] as Tutor[] };
    }
  },
  head: () => ({
    meta: seoMeta({
      title: "Find a Tutor",
      description:
        "Find an online tutor — a private tutor just for you! We have IGCSE Tutors, AS/A-Level Tutors, and much more!",
      path: "/find-a-tutor",
    }),
    links: seoLinks("/find-a-tutor"),
    scripts: [jsonLdScript(serviceSchema())],
  }),
  validateSearch: (search: Record<string, unknown>) => ({
    level: typeof search.level === "string" ? search.level : undefined,

    subject: typeof search.subject === "string" ? search.subject : undefined,

    track: typeof search.track === "string" ? search.track : undefined,
  }),
  component: FindATutorPage,
});

// ─── IGCSE "Don't see your subject?" inline form ────────────────────────────
function IgcseRequestForm({ prefill }: { prefill?: string }) {
  const [subjectValue, setSubjectValue] = useState(prefill ?? "");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Sync prefill when it changes (e.g. user typed a search, got 0 results)
  useEffect(() => {
    if (prefill) setSubjectValue(prefill);
  }, [prefill]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectValue.trim() || !name.trim() || !email.trim()) return;
    setSubmitting(true);
    try {
      await DataStore.submitCourseRequest({
        courseCode: "",
        courseTitle: subjectValue.trim(),
        name: name.trim(),
        email: email.trim(),
        whatsapp: whatsapp.trim() || undefined,
        track: "igcse",
      });
      toast.success("Request sent! We'll reach out when a matching tutor is available.");
      setSubjectValue("");
      setName("");
      setEmail("");
      setWhatsapp("");
    } catch (error) {
      console.error("[EffatRequestForm] Submission failed:", error);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border/80 bg-slate-50/60 dark:bg-slate-900/10 p-6 space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Don't see your subject?
        </h3>
        <p className="text-sm text-muted-foreground mt-0.5">
          Let us know what you need — we'll find the right tutor for you.
        </p>
      </div>
      <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <Input
            placeholder="Subject or course name *"
            value={subjectValue}
            onChange={(e) => setSubjectValue(e.target.value)}
            required
            className="rounded-xl"
          />
        </div>
        <Input
          placeholder="Your name *"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="rounded-xl"
        />
        <Input
          placeholder="Email address *"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="rounded-xl"
        />
        <Input
          placeholder="WhatsApp (optional)"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          className="rounded-xl"
        />
        <Button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-[#164E5E] hover:bg-[#3D7F8F] text-white"
        >
          {submitting ? "Sending…" : "Request a Tutor"}
        </Button>
      </form>
    </div>
  );
}

// ─── Effat course-request inline form ───────────────────────────────────────
function EffatRequestForm() {
  const colleges = DataStore.getEffatColleges();
  const [courseCode, setCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [college, setCollege] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim() || !name.trim() || !email.trim()) return;
    setSubmitting(true);
    try {
      await DataStore.submitCourseRequest({
        courseCode: courseCode.trim(),
        courseTitle: courseTitle.trim(),
        college: college || undefined,
        name: name.trim(),
        email: email.trim(),
        whatsapp: whatsapp.trim() || undefined,
        track: "effat",
      });
      toast.success("Request submitted! We'll find a tutor for that course soon.");
      setCourseCode("");
      setCourseTitle("");
      setCollege("");
      setName("");
      setEmail("");
      setWhatsapp("");
    } catch (error) {
      console.error("[EffatRequestForm] Submission failed:", error);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-3 mt-6">
      <Input
        placeholder="Course Code (e.g. ACCT 202)"
        value={courseCode}
        onChange={(e) => setCourseCode(e.target.value)}
        onBlur={(e) => setCourseCode(normalizeCourseCode(e.target.value))}
        className="rounded-xl bg-white/15 border-white/30 text-white placeholder:text-white/60 focus-visible:ring-white/40"
      />
      <Input
        placeholder="Course Title *"
        value={courseTitle}
        onChange={(e) => setCourseTitle(e.target.value)}
        required
        className="rounded-xl bg-white/15 border-white/30 text-white placeholder:text-white/60 focus-visible:ring-white/40"
      />
      <select
        value={college}
        onChange={(e) => setCollege(e.target.value)}
        className="rounded-xl bg-white/15 border border-white/30 text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
      >
        <option value="" className="text-slate-900">
          College (optional)
        </option>
        {colleges.map((c) => (
          <option key={c} value={c} className="text-slate-900">
            {c}
          </option>
        ))}
      </select>
      <Input
        placeholder="Your name *"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        className="rounded-xl bg-white/15 border-white/30 text-white placeholder:text-white/60 focus-visible:ring-white/40"
      />
      <Input
        placeholder="Email address *"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        className="rounded-xl bg-white/15 border-white/30 text-white placeholder:text-white/60 focus-visible:ring-white/40"
      />
      <Input
        placeholder="WhatsApp (optional)"
        value={whatsapp}
        onChange={(e) => setWhatsapp(e.target.value)}
        className="rounded-xl bg-white/15 border-white/30 text-white placeholder:text-white/60 focus-visible:ring-white/40"
      />
      <div className="sm:col-span-2 flex gap-3">
        <Button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-white text-[#164E5E] hover:bg-slate-100 font-semibold"
        >
          {submitting ? "Sending…" : "Request This Course"}
        </Button>
      </div>
    </form>
  );
}

// ─── Main page component ─────────────────────────────────────────────────────
function FindATutorPage() {
  const { tutors: loaderTutors } = Route.useLoaderData();

  const searchParams = useSearch({ from: "/_public/find-a-tutor" });

  // ── view state ──────────────────────────────────────────────────────────────
  const [view, setView] = useState<"chooser" | "igcse" | "effat">(() => {
    if (searchParams.track === "effat") return "effat";
    if (searchParams.track === "igcse" || searchParams.level || searchParams.subject)
      return "igcse";
    return "chooser";
  });

  // Keep view in sync when URL params change (e.g. browser back/forward)
  useEffect(() => {
    if (searchParams.track === "effat") {
      setView("effat");
    } else if (searchParams.track === "igcse" || searchParams.level || searchParams.subject) {
      setView("igcse");
    }
    // Don't auto-switch back to chooser on param removal — the user chose a view
  }, [searchParams]);

  // ── IGCSE state ─────────────────────────────────────────────────────────────
  const [isLoading, setIsLoading] = useState(!loaderTutors?.length);
  const [tutors, setTutors] = useState<Tutor[]>(loaderTutors ?? []);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [levels, setLevels] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [priceBounds, setPriceBounds] = useState({ min: 0, max: 0 });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(
    searchParams.subject ? [searchParams.subject] : [],
  );
  const [selectedLevels, setSelectedLevels] = useState<string[]>(
    searchParams.level ? [searchParams.level] : [],
  );
  const [selectedLanguage, setSelectedLanguage] = useState("All");
  const [languageOpen, setLanguageOpen] = useState(false);
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(0);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [sortBy, setSortBy] = useState("featured");
  const [bookingTutor, setBookingTutor] = useState<Tutor | null>(null);

  // Ref for scrolling to results when filters change
  const tutorGridRef = useRef<HTMLDivElement>(null);

  // ── Effat state ─────────────────────────────────────────────────────────────
  const [effatTutors, setEffatTutors] = useState<Tutor[]>([]);
  const [effatCourses, setEffatCourses] = useState<
    { courseCode: string; courseTitle: string; college: string }[]
  >([]);
  const [effatColleges] = useState<string[]>(DataStore.getEffatColleges());
  const [selectedEffatCourses, setSelectedEffatCourses] = useState<string[]>([]);
  const [selectedEffatColleges, setSelectedEffatColleges] = useState<string[]>([]);
  const [onlyGroupFriendly, setOnlyGroupFriendly] = useState(false);
  const [effatLoading, setEffatLoading] = useState(false);
  const [effatSearch, setEffatSearch] = useState("");
  const [effatSortBy, setEffatSortBy] = useState("featured");
  const [effatLanguage, setEffatLanguage] = useState("All");
  const [effatLanguageOpen, setEffatLanguageOpen] = useState(false);
  const [onlyEffatVerified, setOnlyEffatVerified] = useState(false);
  const [effatMinSar, setEffatMinSar] = useState(0);
  const [effatMaxSar, setEffatMaxSar] = useState(0);
  const [effatSarBounds, setEffatSarBounds] = useState({ min: 0, max: 0 });
  // ── IGCSE-only tutors (exclude effat-only) ──────────────────────────────────
  const igcseTutors = useMemo(
    () => tutors.filter((t) => (t.tracks ?? ["igcse"]).includes("igcse")),
    [tutors],
  );

  const visibleSubjects = useMemo(() => {
    if (selectedLevels.length === 0) return subjects;
    return Array.from(
      new Set(
        igcseTutors
          .filter((tutor) => selectedLevels.some((level) => tutor.levels.includes(level)))
          .flatMap((tutor) => tutor.subjects),
      ),
    ).sort((a, b) => a.localeCompare(b));
  }, [subjects, igcseTutors, selectedLevels]);

  useEffect(() => {
    if (selectedLevels.length === 0) return;
    setSelectedSubjects((current) =>
      current.filter((subject) => visibleSubjects.includes(subject)),
    );
  }, [selectedLevels, visibleSubjects]);

  const visibleEffatCourses = useMemo(() => {
    if (selectedEffatColleges.length === 0) return effatCourses;
    return effatCourses.filter((course) => selectedEffatColleges.includes(course.college));
  }, [effatCourses, selectedEffatColleges]);

  const effatLanguages = useMemo(
    () =>
      Array.from(new Set(effatTutors.flatMap((tutor) => tutor.languages))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [effatTutors],
  );

  useEffect(() => {
    if (selectedEffatColleges.length === 0) return;
    setSelectedEffatCourses((current) =>
      current.filter((courseCode) =>
        visibleEffatCourses.some((course) => course.courseCode === courseCode),
      ),
    );
  }, [selectedEffatColleges, visibleEffatCourses]);

  // ── Load IGCSE data ─────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      setIsLoading(true);
      try {
        const [tList, sList] = await Promise.all([
          loaderTutors?.length ? Promise.resolve(loaderTutors) : DataStore.getTutors(),
          DataStore.getSubjects(),
        ]);

        setTutors(tList);
        setSubjects(sList);

        const availableLevels = Array.from(new Set(tList.flatMap((tutor) => tutor.levels))).sort(
          (a, b) => a.localeCompare(b),
        );
        setLevels(availableLevels);

        const availableLanguages = Array.from(
          new Set(tList.flatMap((tutor) => tutor.languages)),
        ).sort((a, b) => a.localeCompare(b));
        setLanguages(availableLanguages);

        const rates = tList
          .map((tutor) => Number(tutor.hourly_rate))
          .filter((rate) => Number.isFinite(rate) && rate > 0);

        if (rates.length > 0) {
          const min = Math.min(...rates);
          const max = Math.max(...rates);
          setPriceBounds({ min, max });
          setMinPrice(min);
          setMaxPrice(max);
        }
      } catch (error) {
        console.error("FAILED TO LOAD PAGE DATA:", error);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  // ── Load Effat data when switching to effat view ────────────────────────────
  useEffect(() => {
    if (view !== "effat") return;
    if (effatTutors.length > 0) return; // already loaded
    (async () => {
      setEffatLoading(true);
      try {
        const [eTutors, eCourses] = await Promise.all([
          DataStore.getEffatTutors(),
          DataStore.getEffatCourses(),
        ]);
        setEffatTutors(eTutors);
        setEffatCourses(eCourses);
        // Compute SAR price bounds
        const sarRates = eTutors.map((t) => t.effatRateSar ?? 0).filter((r) => r > 0);
        if (sarRates.length > 0) {
          const mn = Math.min(...sarRates);
          const mx = Math.max(...sarRates);
          setEffatSarBounds({ min: mn, max: mx });
          setEffatMinSar(mn);
          setEffatMaxSar(mx);
        }
      } catch (error) {
        console.error("FAILED TO LOAD EFFAT DATA:", error);
      } finally {
        setEffatLoading(false);
      }
    })();
  }, [view]);

  // ── Sync search params → IGCSE filter state ─────────────────────────────────
  useEffect(() => {
    setSelectedLevels(searchParams.level ? [searchParams.level] : []);
    setSelectedSubjects(searchParams.subject ? [searchParams.subject] : []);
  }, [searchParams]);

  // ── IGCSE filter pipeline ───────────────────────────────────────────────────
  const filteredTutors = useMemo(() => {
    let result = [...igcseTutors];

    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.headline.toLowerCase().includes(q) ||
          t.about.toLowerCase().includes(q) ||
          t.subjects.some((s) => s.toLowerCase().includes(q)),
      );
    }

    if (selectedLevels.length > 0) {
      result = result.filter((t) => selectedLevels.some((level) => t.levels.includes(level)));
    }

    if (selectedSubjects.length > 0) {
      result = result.filter((t) =>
        selectedSubjects.some((subject) => t.subjects.includes(subject)),
      );
    }

    if (selectedLanguage !== "All") {
      const selected = selectedLanguage.toLowerCase();
      result = result.filter((t) =>
        t.languages.some((language) => language.toLowerCase() === selected),
      );
    }

    if (priceBounds.max > 0) {
      result = result.filter((t) => t.hourly_rate >= minPrice && t.hourly_rate <= maxPrice);
    }

    if (onlyVerified) {
      result = result.filter((t) => t.is_verified);
    }

    if (sortBy === "highest_rated") {
      result.sort((a, b) => b.rating_avg - a.rating_avg);
    } else if (sortBy === "lowest_price") {
      result.sort((a, b) => a.hourly_rate - b.hourly_rate);
    } else if (sortBy === "highest_price") {
      result.sort((a, b) => b.hourly_rate - a.hourly_rate);
    } else if (sortBy === "experience") {
      result.sort((a, b) => b.years_experience - a.years_experience);
    } else if (sortBy === "alphabetical") {
      result.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      result.sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
    }

    return result;
  }, [
    igcseTutors,
    searchQuery,
    selectedSubjects,
    selectedLevels,
    selectedLanguage,
    minPrice,
    maxPrice,
    priceBounds.max,
    onlyVerified,
    sortBy,
  ]);

  // ── Effat filter pipeline ───────────────────────────────────────────────────
  const filteredEffatTutors = useMemo(() => {
    let result = [...effatTutors];

    if (effatSearch.trim() !== "") {
      const query = effatSearch.toLowerCase();
      result = result.filter(
        (tutor) =>
          tutor.name.toLowerCase().includes(query) ||
          tutor.headline.toLowerCase().includes(query) ||
          tutor.about.toLowerCase().includes(query) ||
          (tutor.courses ?? []).some((course) => course.courseCode.toLowerCase().includes(query)),
      );
    }

    if (selectedEffatCourses.length > 0) {
      result = result.filter((tutor) =>
        (tutor.courses ?? []).some((course) => selectedEffatCourses.includes(course.courseCode)),
      );
    }

    if (selectedEffatColleges.length > 0) {
      result = result.filter((tutor) =>
        (tutor.courses ?? []).some((course) => selectedEffatColleges.includes(course.college)),
      );
    }

    if (effatLanguage !== "All") {
      const selected = effatLanguage.toLowerCase();
      result = result.filter((tutor) =>
        tutor.languages.some((language) => language.toLowerCase() === selected),
      );
    }

    if (effatSarBounds.max > 0) {
      result = result.filter((tutor) => {
        const rate = tutor.effatRateSar ?? 0;
        return rate >= effatMinSar && rate <= effatMaxSar;
      });
    }

    if (onlyEffatVerified) {
      result = result.filter((tutor) => tutor.is_verified);
    }

    if (onlyGroupFriendly) {
      result = result.filter((t) => t.groups);
    }

    if (effatSortBy === "highest_rated") {
      result.sort((a, b) => b.rating_avg - a.rating_avg);
    } else if (effatSortBy === "lowest_price") {
      result.sort((a, b) => (a.effatRateSar ?? 0) - (b.effatRateSar ?? 0));
    } else if (effatSortBy === "highest_price") {
      result.sort((a, b) => (b.effatRateSar ?? 0) - (a.effatRateSar ?? 0));
    } else if (effatSortBy === "experience") {
      result.sort((a, b) => b.years_experience - a.years_experience);
    } else if (effatSortBy === "alphabetical") {
      result.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      result.sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
    }

    return result;
  }, [
    effatTutors,
    effatSearch,
    selectedEffatCourses,
    selectedEffatColleges,
    effatLanguage,
    effatMinSar,
    effatMaxSar,
    effatSarBounds.max,
    onlyEffatVerified,
    onlyGroupFriendly,
    effatSortBy,
  ]);

  const handleResetEffatFilters = () => {
    setEffatSearch("");
    setSelectedEffatCourses([]);
    setSelectedEffatColleges([]);
    setEffatLanguage("All");
    setEffatMinSar(effatSarBounds.min || 0);
    setEffatMaxSar(effatSarBounds.max || 0);
    setOnlyEffatVerified(false);
    setOnlyGroupFriendly(false);
    setEffatSortBy("featured");
  };

  // ── Scroll to results when IGCSE filters change ─────────────────────────────
  useEffect(() => {
    if (view !== "igcse") return;
    if (!tutorGridRef.current) return;
    const timer = setTimeout(() => {
      tutorGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
    return () => clearTimeout(timer);
  }, [
    selectedLevels,
    selectedSubjects,
    selectedLanguage,
    minPrice,
    maxPrice,
    onlyVerified,
    sortBy,
    searchQuery,
  ]);

  // ── Scroll to results when Effat filters change ──────────────────────────────
  const effatGridRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (view !== "effat") return;
    if (!effatGridRef.current) return;
    const timer = setTimeout(() => {
      effatGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
    return () => clearTimeout(timer);
  }, [
    selectedEffatCourses,
    selectedEffatColleges,
    onlyGroupFriendly,
    effatSearch,
    effatLanguage,
    effatMinSar,
    effatMaxSar,
    onlyEffatVerified,
    effatSortBy,
  ]);

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedSubjects([]);
    setSelectedLevels([]);
    setSelectedLanguage("All");
    setMinPrice(priceBounds.min || 0);
    setMaxPrice(priceBounds.max || 0);
    setOnlyVerified(false);
    setSortBy("featured");
  };

  // ── CHOOSER VIEW ─────────────────────────────────────────────────────────────
  if (view === "chooser") {
    return (
      <>
        <section className="section-blend bg-slate-50 dark:bg-slate-900/10 py-8 border-b border-border/40 [--section-blend-color:#f8fafc] dark:[--section-blend-color:#0f172a1a]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight">Find the Right Tutor</h1>
            <p className="text-muted-foreground text-sm max-w-xl mx-auto">
              Choose your track to browse tutors tailored to your curriculum.
            </p>
          </div>
        </section>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1">
          <div className="alvey-card-grid grid sm:grid-cols-2 gap-6">
            {/* IGCSE / A-Level card */}
            <button
              type="button"
              onClick={() => setView("igcse")}
              className="alvey-interactive-card group text-left bg-background p-8 space-y-4"
            >
              <div className="alvey-card-icon h-12 w-12 rounded-2xl bg-[#164E5E]/10 flex items-center justify-center text-[#164E5E] dark:text-[#7FB4BE]">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  IGCSE / AS &amp; A-Level
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Find a tutor who knows your subject and exam board, and can help you feel more
                  confident heading into your exams.
                </p>
              </div>
              <span className="alvey-card-action inline-flex items-center gap-1.5 text-sm font-semibold text-[#164E5E] dark:text-[#7FB4BE]">
                Browse tutors →
              </span>
            </button>

            {/* Effat University card */}
            <button
              type="button"
              onClick={() => setView("effat")}
              className="alvey-interactive-card group text-left bg-background p-8 space-y-4"
            >
              <div className="alvey-card-icon h-12 w-12 rounded-2xl bg-[#164E5E]/10 flex items-center justify-center text-[#164E5E] dark:text-[#7FB4BE]">
                <BookOpen className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Effat University
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Taking an Effat course? Find someone who knows the course and can help make even
                  the trickiest topics easier to understand.
                </p>
              </div>
              <span className="alvey-card-action inline-flex items-center gap-1.5 text-sm font-semibold text-[#164E5E] dark:text-[#7FB4BE]">
                Browse Effat tutors →
              </span>
            </button>
          </div>

          {/* Full-width striped ALVEY wordmark — decorative, sits below content */}
          <div
            aria-hidden="true"
            className="pointer-events-none mt-8 w-full select-none flex items-center overflow-hidden px-2 sm:px-4 pb-4"
          >
            <span className="block w-full text-center whitespace-nowrap text-[clamp(4rem,16vw,13rem)] font-black italic leading-[0.85] tracking-[0.04em] text-transparent bg-clip-text bg-[repeating-linear-gradient(to_bottom,#164E5E_0px,#164E5E_1px,transparent_1px,transparent_9px)] dark:bg-[repeating-linear-gradient(to_bottom,#7FB4BE_0px,#7FB4BE_1px,transparent_1px,transparent_9px)] opacity-60">
              ALVEY
            </span>
          </div>
        </div>
      </>
    );
  }

  // ── EFFAT VIEW ───────────────────────────────────────────────────────────────
  if (view === "effat") {
    return (
      <>
        {/* Header */}
        <section className="section-blend bg-gradient-to-r from-[#164E5E] to-[#3D7F8F] py-12 border-b border-[#164E5E]/30 [--section-blend-color:#164E5E]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3 text-white md:flex md:items-center md:justify-between">
            <div>
              <button
                type="button"
                onClick={() => setView("chooser")}
                className="text-sm text-white/70 hover:text-white flex items-center gap-1 transition-colors mb-2"
              >
                ← Back to track selection
              </button>
              <h1 className="text-3xl font-extrabold tracking-tight">Effat University Tutors</h1>
              <p className="text-white/80 text-sm max-w-xl">
                Book a session with genius peer tutors, yes they can get you an A+
              </p>
            </div>
            <Button
              variant="outline"
              onClick={handleResetEffatFilters}
              className="text-xs h-9 rounded-xl border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              Reset Filters
            </Button>
          </div>
        </section>

        {/* Loading */}
        {effatLoading && (
          <div className="max-w-7xl mx-auto px-4 py-24 flex items-center justify-center">
            <div className="text-center space-y-4">
              <div className="mx-auto h-12 w-12 rounded-full border-4 border-[#164E5E]/20 border-t-[#164E5E] animate-spin" />
              <p className="text-muted-foreground">Loading Effat tutors…</p>
            </div>
          </div>
        )}

        {/* Empty state — no tutors yet */}
        {!effatLoading && effatTutors.length === 0 && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
            <div className="rounded-3xl bg-gradient-to-br from-[#164E5E] to-[#3D7F8F] p-10 md:p-14 text-white shadow-xl">
              <p className="text-xs font-bold uppercase tracking-widest text-white/60 mb-3">
                Coming Soon
              </p>
              <h2 className="text-2xl md:text-3xl font-extrabold leading-tight mb-3">
                Effat University tutoring is launching now — request your course to get matched
                first.
              </h2>
              <p className="text-white/75 text-sm max-w-xl mb-2">
                Fill in your course details and we'll notify you the moment a tutor is available.
              </p>

              <EffatRequestForm />

              <div className="mt-8 pt-6 border-t border-white/20 flex items-center gap-4">
                <span className="text-sm text-white/70">Are you an Effat student who tutors?</span>
                <Button
                  asChild
                  variant="outline"
                  className="rounded-xl border-white/40 text-white bg-white/10 hover:bg-white/20"
                >
                  <Link to="/apply" search={{ track: "effat" }}>
                    Apply as an Effat Tutor
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Effat tutor grid */}
        {!effatLoading && effatTutors.length > 0 && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 flex-1">
            <aside className="lg:col-span-3 space-y-6">
              <div className="bg-slate-50/50 dark:bg-slate-900/10 p-5 rounded-2xl border border-border/80 space-y-6">
                <h3 className="font-bold text-sm uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-primary" />
                  Filters
                </h3>

                <div className="space-y-3">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Colleges
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {effatColleges.map((college) => {
                      const selected = selectedEffatColleges.includes(college);
                      return (
                        <button
                          key={college}
                          type="button"
                          onClick={() =>
                            setSelectedEffatColleges((current) =>
                              selected
                                ? current.filter((item) => item !== college)
                                : [...current, college],
                            )
                          }
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                            selected
                              ? "border-[#164E5E] bg-[#164E5E] text-white dark:border-[#6FD4D8] dark:bg-[#6FD4D8] dark:text-[#0D2330]"
                              : "border-border bg-background text-muted-foreground hover:border-[#164E5E] hover:text-foreground",
                          )}
                        >
                          {college}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Courses
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {visibleEffatCourses.map((course) => {
                      const selected = selectedEffatCourses.includes(course.courseCode);
                      return (
                        <button
                          key={`${course.college}-${course.courseCode}`}
                          type="button"
                          onClick={() =>
                            setSelectedEffatCourses((current) =>
                              selected
                                ? current.filter((item) => item !== course.courseCode)
                                : [...current, course.courseCode],
                            )
                          }
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                            selected
                              ? "border-[#164E5E] bg-[#164E5E] text-white dark:border-[#6FD4D8] dark:bg-[#6FD4D8] dark:text-[#0D2330]"
                              : "border-border bg-background text-muted-foreground hover:border-[#164E5E] hover:text-foreground",
                          )}
                        >
                          {course.courseCode}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Tutor Language
                  </label>
                  <Popover open={effatLanguageOpen} onOpenChange={setEffatLanguageOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={effatLanguageOpen}
                        className="w-full justify-between rounded-xl font-normal"
                      >
                        {effatLanguage === "All" ? "All Languages" : effatLanguage}
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search languages..." />
                        <CommandList>
                          <CommandEmpty>No language found.</CommandEmpty>
                          <CommandGroup>
                            <CommandItem
                              value="All Languages"
                              onSelect={() => {
                                setEffatLanguage("All");
                                setEffatLanguageOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  effatLanguage === "All" ? "opacity-100" : "opacity-0",
                                )}
                              />
                              All Languages
                            </CommandItem>
                            {effatLanguages.map((language) => (
                              <CommandItem
                                key={language}
                                value={language}
                                onSelect={() => {
                                  setEffatLanguage(language);
                                  setEffatLanguageOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    effatLanguage === language ? "opacity-100" : "opacity-0",
                                  )}
                                />
                                {language}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-muted-foreground uppercase tracking-wider">
                      Hourly Rate
                    </span>
                    <span className="text-primary">
                      {effatMinSar} - {effatMaxSar} SAR/hr
                    </span>
                  </div>
                  <div className="relative h-6">
                    <div className="absolute top-1/2 left-0 right-0 h-2 -translate-y-1/2 rounded-full bg-muted" />
                    <div
                      className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-[#164E5E]"
                      style={{
                        left: `${effatSarBounds.max > effatSarBounds.min ? ((effatMinSar - effatSarBounds.min) / (effatSarBounds.max - effatSarBounds.min)) * 100 : 0}%`,
                        right: `${effatSarBounds.max > effatSarBounds.min ? 100 - ((effatMaxSar - effatSarBounds.min) / (effatSarBounds.max - effatSarBounds.min)) * 100 : 0}%`,
                      }}
                    />
                    <input
                      type="range"
                      min={effatSarBounds.min || 0}
                      max={effatSarBounds.max || 100}
                      step="1"
                      value={effatMinSar}
                      disabled={effatSarBounds.max <= 0}
                      onChange={(event) =>
                        setEffatMinSar(Math.min(Number(event.target.value), effatMaxSar))
                      }
                      className="absolute inset-0 w-full appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#164E5E] [&::-webkit-slider-thumb]:cursor-pointer"
                    />
                    <input
                      type="range"
                      min={effatSarBounds.min || 0}
                      max={effatSarBounds.max || 100}
                      step="1"
                      value={effatMaxSar}
                      disabled={effatSarBounds.max <= 0}
                      onChange={(event) =>
                        setEffatMaxSar(Math.max(Number(event.target.value), effatMinSar))
                      }
                      className="absolute inset-0 w-full appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#164E5E] [&::-webkit-slider-thumb]:cursor-pointer"
                    />
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{effatSarBounds.min} SAR</span>
                    <span>{effatSarBounds.max} SAR</span>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-3">
                    <input
                      id="onlyEffatVerifiedCheck"
                      type="checkbox"
                      checked={onlyEffatVerified}
                      onChange={(event) => setOnlyEffatVerified(event.target.checked)}
                      className="h-4.5 w-4.5 text-[#164E5E] rounded-md border-border cursor-pointer focus:ring-blue-500/20"
                    />
                    <label
                      htmlFor="onlyEffatVerifiedCheck"
                      className="text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      Verified Tutors Only
                    </label>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      id="onlyGroupFriendlyCheck"
                      type="checkbox"
                      checked={onlyGroupFriendly}
                      onChange={(event) => setOnlyGroupFriendly(event.target.checked)}
                      className="h-4.5 w-4.5 text-[#164E5E] rounded-md border-border cursor-pointer focus:ring-blue-500/20"
                    />
                    <label
                      htmlFor="onlyGroupFriendlyCheck"
                      className="text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer flex items-center gap-1.5"
                    >
                      <Users className="h-4 w-4" />
                      Small Group Available
                    </label>
                  </div>
                </div>
              </div>
            </aside>

            <main className="lg:col-span-9 space-y-6">
              <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
                <div className="relative w-full sm:max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
                  <Input
                    value={effatSearch}
                    onChange={(event) => setEffatSearch(event.target.value)}
                    placeholder="Search tutors or course codes..."
                    className="pl-10 pr-4 h-10 rounded-xl bg-white dark:bg-[#0D2330] border-slate-200 dark:border-[#264653] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:ring-[#6FD4D8]"
                  />
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                  <span className="text-xs text-muted-foreground uppercase font-semibold whitespace-nowrap">
                    Sort by
                  </span>
                  <select
                    value={effatSortBy}
                    onChange={(event) => setEffatSortBy(event.target.value)}
                    className="bg-background border border-border rounded-xl px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 w-full sm:w-auto"
                  >
                    <option value="featured">Featured First</option>
                    <option value="highest_rated">Highest Rated</option>
                    <option value="lowest_price">Lowest Price</option>
                    <option value="highest_price">Highest Price</option>
                    <option value="experience">Years Experience</option>
                    <option value="alphabetical">Alphabetical (A-Z)</option>
                  </select>
                </div>
              </div>

              {(selectedEffatCourses.length > 0 ||
                selectedEffatColleges.length > 0 ||
                effatLanguage !== "All" ||
                onlyEffatVerified ||
                onlyGroupFriendly ||
                effatSearch !== "") && (
                <div className="flex flex-wrap items-center gap-1.5 bg-blue-50/30 dark:bg-blue-950/10 p-3 rounded-xl border border-blue-100/30">
                  <span className="text-xs text-muted-foreground font-medium mr-1.5">
                    Active filters:
                  </span>
                  {effatSearch !== "" && (
                    <Badge variant="secondary" className="gap-1 rounded-md px-2 py-0.5">
                      Search: &quot;{effatSearch}&quot;
                      <X
                        className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                        onClick={() => setEffatSearch("")}
                      />
                    </Badge>
                  )}
                  {selectedEffatCourses.map((course) => (
                    <Badge
                      key={course}
                      variant="secondary"
                      className="gap-1 rounded-md px-2 py-0.5"
                    >
                      Course: {course}
                      <X
                        className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                        onClick={() =>
                          setSelectedEffatCourses((current) =>
                            current.filter((item) => item !== course),
                          )
                        }
                      />
                    </Badge>
                  ))}
                  {selectedEffatColleges.map((college) => (
                    <Badge
                      key={college}
                      variant="secondary"
                      className="gap-1 rounded-md px-2 py-0.5"
                    >
                      College: {college}
                      <X
                        className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                        onClick={() =>
                          setSelectedEffatColleges((current) =>
                            current.filter((item) => item !== college),
                          )
                        }
                      />
                    </Badge>
                  ))}
                  {effatLanguage !== "All" && (
                    <Badge variant="secondary" className="gap-1 rounded-md px-2 py-0.5">
                      Language: {effatLanguage}
                      <X
                        className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                        onClick={() => setEffatLanguage("All")}
                      />
                    </Badge>
                  )}
                  {onlyEffatVerified && (
                    <Badge variant="secondary" className="gap-1 rounded-md px-2 py-0.5">
                      Verified Only
                      <X
                        className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                        onClick={() => setOnlyEffatVerified(false)}
                      />
                    </Badge>
                  )}
                  {onlyGroupFriendly && (
                    <Badge variant="secondary" className="gap-1 rounded-md px-2 py-0.5">
                      Small Group Available
                      <X
                        className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                        onClick={() => setOnlyGroupFriendly(false)}
                      />
                    </Badge>
                  )}
                </div>
              )}

              <div ref={effatGridRef}>
                {filteredEffatTutors.length === 0 ? (
                  <div className="min-h-[40vh] flex items-center justify-center text-center">
                    <div>
                      <h2 className="text-xl font-bold">No tutors match these filters</h2>
                      <p className="mt-2 text-muted-foreground text-sm">
                        Try removing some filters above.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="alvey-card-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredEffatTutors.map((tutor) => (
                      <Card
                        key={tutor.id}
                        className="alvey-interactive-card overflow-hidden flex flex-col h-full bg-background"
                      >
                        <CardHeader className="flex flex-row gap-4 items-start p-5">
                          <img
                            src={tutor.avatar_url}
                            alt={tutor.name}
                            className="h-14 w-14 rounded-xl object-cover shrink-0 border border-slate-100 dark:border-slate-800"
                          />
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100 m-0">
                                {tutor.name}
                              </CardTitle>
                              {tutor.is_verified && (
                                <CheckCircle className="h-4 w-4 text-[#3D7F8F] fill-blue-50 shrink-0" />
                              )}
                              {tutor.groups && (
                                <Badge className="text-[9px] px-1.5 py-0 bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300 border-teal-200 dark:border-teal-800">
                                  Small Group
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-1 text-xs text-amber-500">
                              {tutor.rating_count > 0 ? (
                                <>
                                  <Star className="h-3.5 w-3.5 fill-amber-500" />
                                  <span className="font-semibold">
                                    {tutor.rating_avg.toFixed(2)}/5
                                  </span>
                                  <span className="text-muted-foreground font-normal">
                                    ({tutor.rating_count})
                                  </span>
                                </>
                              ) : (
                                <span className="text-muted-foreground">No reviews</span>
                              )}
                            </div>
                          </div>
                        </CardHeader>

                        <CardContent className="px-5 pb-5 pt-0 space-y-3 flex-1 flex flex-col justify-between">
                          <div className="space-y-2">
                            <h4 className="text-xs font-semibold text-[#164E5E] uppercase tracking-wider">
                              {tutor.headline}
                            </h4>

                            {/* Course chips — up to 3 */}
                            <div className="flex flex-wrap gap-1">
                              {(tutor.courses ?? []).slice(0, 3).map((c) => (
                                <Badge
                                  key={c.courseCode}
                                  variant="secondary"
                                  className="text-[10px] font-medium px-2 py-0.5 rounded-md"
                                >
                                  {c.courseCode}
                                </Badge>
                              ))}
                              {(tutor.courses ?? []).length > 3 && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-2 py-0.5 rounded-md"
                                >
                                  +{(tutor.courses ?? []).length - 3} more
                                </Badge>
                              )}
                            </div>
                          </div>

                          {/* Pricing */}
                          <div className="border-t border-slate-100 dark:border-slate-800/60 pt-3 space-y-1">
                            <div className="flex justify-between items-center text-sm">
                              <span className="text-muted-foreground text-xs">Rate</span>
                              <span className="font-extrabold text-slate-900 dark:text-slate-100">
                                {tutor.effatRateSar
                                  ? `${tutor.effatRateSar} SAR/hr`
                                  : "Contact for rate"}
                              </span>
                            </div>
                            {tutor.effatRateSar && (
                              <p className="text-[10px] text-muted-foreground text-right">
                                + 5 SAR booking fee
                              </p>
                            )}
                          </div>
                        </CardContent>

                        <CardFooter className="p-4 bg-slate-50/50 dark:bg-slate-900/10 border-t border-border/40 flex flex-col gap-2">
                          {tutor.videoLink && (
                            <a
                              href={tutor.videoLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full flex items-center justify-center gap-1.5 text-xs text-[#164E5E] dark:text-[#6FD4D8] font-medium hover:underline py-1"
                            >
                              <Video className="h-3.5 w-3.5" />
                              Intro video available
                            </a>
                          )}
                          <div className="grid grid-cols-2 gap-2 w-full">
                            <Button
                              asChild
                              variant="ghost"
                              size="sm"
                              className="w-full text-xs font-medium rounded-lg"
                            >
                              <Link
                                to="/effat/tutors/$tutorSlug"
                                params={{ tutorSlug: tutor.slug }}
                              >
                                View Profile
                              </Link>
                            </Button>
                            <Button
                              size="sm"
                              className="w-full bg-[#164E5E] hover:bg-[#3D7F8F] text-white text-xs font-semibold rounded-lg"
                              onClick={() => setBookingTutor(tutor)}
                            >
                              Book a Session
                            </Button>
                          </div>
                        </CardFooter>
                      </Card>
                    ))}
                  </div>
                )}

                {/* Apply CTA */}
                <div className="mt-10 text-center">
                  <p className="text-sm text-muted-foreground mb-3">
                    Are you an Effat University student who tutors?
                  </p>
                  <Button
                    asChild
                    variant="outline"
                    className="rounded-xl border-[#164E5E] text-[#164E5E]"
                  >
                    <Link to="/apply" search={{ track: "effat" }}>
                      Apply as an Effat Tutor
                    </Link>
                  </Button>
                </div>
              </div>
            </main>
          </div>
        )}

        {bookingTutor && (
          <BookingModal
            tutor={bookingTutor}
            open={!!bookingTutor}
            onOpenChange={(open) => !open && setBookingTutor(null)}
          />
        )}
      </>
    );
  }

  // ── IGCSE VIEW (default) ─────────────────────────────────────────────────────
  return (
    <>
      {/* Hero Header */}
      <section className="section-blend bg-slate-50 dark:bg-slate-900/10 py-12 border-b border-border/40 [--section-blend-color:#f8fafc] dark:[--section-blend-color:#0f172a1a]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3 text-center md:text-left md:flex md:items-center md:justify-between">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setView("chooser")}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 mb-1 transition-colors"
            >
              ← Back to track selection
            </button>
            <h1 className="text-3xl font-extrabold tracking-tight">Find the Right Tutor</h1>
            <p className="text-muted-foreground text-sm max-w-xl">
              Find qualified tutors across IGCSE, AS and A-Level — from recent top scorers to
              experienced teachers.
            </p>
          </div>
          <div className="flex gap-2 justify-center pt-3 md:pt-0">
            <Button
              variant="outline"
              onClick={handleResetFilters}
              className="text-xs h-9 rounded-xl border-border"
            >
              Reset Filters
            </Button>
          </div>
        </div>
      </section>

      {/* Main Grid content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 flex-1">
        {/* Filters Panel Left */}
        <aside className="lg:col-span-3 space-y-6">
          <div className="bg-slate-50/50 dark:bg-slate-900/10 p-5 rounded-2xl border border-border/80 space-y-6">
            <h3 className="font-bold text-sm uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-primary" />
              Filters
            </h3>

            {/* Academic Level Selector */}
            <div className="space-y-3">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Academic Level
              </label>
              <div className="flex flex-wrap gap-2">
                {levels.map((level) => {
                  const selected = selectedLevels.includes(level);
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => {
                        setSelectedLevels((current) =>
                          selected ? current.filter((item) => item !== level) : [...current, level],
                        );
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                        selected
                          ? "border-[#164E5E] bg-[#164E5E] text-white dark:border-[#6FD4D8] dark:bg-[#6FD4D8] dark:text-[#0D2330]"
                          : "border-border bg-background text-muted-foreground hover:border-[#164E5E] hover:text-foreground",
                      )}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subject Selector */}
            <div className="space-y-3">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Subjects
              </label>
              <div className="flex flex-wrap gap-2">
                {visibleSubjects.map((subject) => {
                  const selected = selectedSubjects.includes(subject);
                  return (
                    <button
                      key={subject}
                      type="button"
                      onClick={() => {
                        setSelectedSubjects((current) =>
                          selected
                            ? current.filter((item) => item !== subject)
                            : [...current, subject],
                        );
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                        selected
                          ? "border-[#164E5E] bg-[#164E5E] text-white dark:border-[#6FD4D8] dark:bg-[#6FD4D8] dark:text-[#0D2330]"
                          : "border-border bg-background text-muted-foreground hover:border-[#164E5E] hover:text-foreground",
                      )}
                    >
                      {subject}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Language Selector */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Tutor Language
              </label>
              <Popover open={languageOpen} onOpenChange={setLanguageOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={languageOpen}
                    className="w-full justify-between rounded-xl font-normal"
                  >
                    {selectedLanguage === "All" ? "All Languages" : selectedLanguage}
                    <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search languages..." />
                    <CommandList>
                      <CommandEmpty>No language found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="All Languages"
                          onSelect={() => {
                            setSelectedLanguage("All");
                            setLanguageOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedLanguage === "All" ? "opacity-100" : "opacity-0",
                            )}
                          />
                          All Languages
                        </CommandItem>
                        {languages.map((language) => (
                          <CommandItem
                            key={language}
                            value={language}
                            onSelect={() => {
                              setSelectedLanguage(language);
                              setLanguageOpen(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                selectedLanguage === language ? "opacity-100" : "opacity-0",
                              )}
                            />
                            {language}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {/* Pricing Slider */}
            <div className="space-y-3">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-muted-foreground uppercase tracking-wider">Hourly Rate</span>
                <span className="text-primary">
                  ${minPrice} - ${maxPrice}/hr
                </span>
              </div>
              <div className="relative h-6">
                <div className="absolute top-1/2 left-0 right-0 h-2 -translate-y-1/2 rounded-full bg-muted" />
                <div
                  className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-[#164E5E]"
                  style={{
                    left: `${
                      priceBounds.max > priceBounds.min
                        ? ((minPrice - priceBounds.min) / (priceBounds.max - priceBounds.min)) * 100
                        : 0
                    }%`,
                    right: `${
                      priceBounds.max > priceBounds.min
                        ? 100 -
                          ((maxPrice - priceBounds.min) / (priceBounds.max - priceBounds.min)) * 100
                        : 0
                    }%`,
                  }}
                />
                <input
                  type="range"
                  min={priceBounds.min || 0}
                  max={priceBounds.max || 100}
                  step="1"
                  value={minPrice}
                  disabled={priceBounds.max <= 0}
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    setMinPrice(Math.min(value, maxPrice));
                  }}
                  className="absolute inset-0 w-full appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#164E5E] [&::-webkit-slider-thumb]:cursor-pointer"
                />
                <input
                  type="range"
                  min={priceBounds.min || 0}
                  max={priceBounds.max || 100}
                  step="1"
                  value={maxPrice}
                  disabled={priceBounds.max <= 0}
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    setMaxPrice(Math.max(value, minPrice));
                  }}
                  className="absolute inset-0 w-full appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#164E5E] [&::-webkit-slider-thumb]:cursor-pointer"
                />
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>${priceBounds.min}</span>
                <span>${priceBounds.max}</span>
              </div>
            </div>

            {/* Verified only */}
            <div className="flex items-center gap-3 pt-2">
              <input
                type="checkbox"
                id="onlyVerifiedCheck"
                checked={onlyVerified}
                onChange={(e) => setOnlyVerified(e.target.checked)}
                className="h-4.5 w-4.5 text-[#164E5E] rounded-md border-border cursor-pointer focus:ring-blue-500/20"
              />
              <label
                htmlFor="onlyVerifiedCheck"
                className="text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Verified Tutors Only
              </label>
            </div>
          </div>
        </aside>

        {/* Search Results Right */}
        <main className="lg:col-span-9 space-y-6">
          {/* Search Inputs & Sort */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tutors..."
                className="pl-10 pr-4 h-10 rounded-xl bg-white dark:bg-[#0D2330] border-slate-200 dark:border-[#264653] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:ring-[#6FD4D8]"
              />
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <span className="text-xs text-muted-foreground uppercase font-semibold whitespace-nowrap">
                Sort by
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-background border border-border rounded-xl px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 w-full sm:w-auto"
              >
                <option value="featured">Featured First</option>
                <option value="highest_rated">Highest Rated</option>
                <option value="lowest_price">Lowest Price</option>
                <option value="highest_price">Highest Price</option>
                <option value="experience">Years Experience</option>
                <option value="alphabetical">Alphabetical (A-Z)</option>
              </select>
            </div>
          </div>

          {/* Active Applied Filters */}
          {(selectedSubjects.length > 0 ||
            selectedLevels.length > 0 ||
            selectedLanguage !== "All" ||
            onlyVerified ||
            searchQuery !== "") && (
            <div className="flex flex-wrap items-center gap-1.5 bg-blue-50/30 dark:bg-blue-950/10 p-3 rounded-xl border border-blue-100/30">
              <span className="text-xs text-muted-foreground font-medium mr-1.5">
                Active filters:
              </span>
              {searchQuery !== "" && (
                <Badge variant="secondary" className="gap-1 rounded-md px-2 py-0.5">
                  Search: "{searchQuery}"
                  <X
                    className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                    onClick={() => setSearchQuery("")}
                  />
                </Badge>
              )}
              {selectedSubjects.map((subject) => (
                <Badge key={subject} variant="secondary" className="gap-1 rounded-md px-2 py-0.5">
                  Subject: {subject}
                  <X
                    className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                    onClick={() =>
                      setSelectedSubjects((current) => current.filter((item) => item !== subject))
                    }
                  />
                </Badge>
              ))}
              {selectedLevels.map((level) => (
                <Badge key={level} variant="secondary" className="gap-1 rounded-md px-2 py-0.5">
                  Level: {level}
                  <X
                    className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                    onClick={() =>
                      setSelectedLevels((current) => current.filter((item) => item !== level))
                    }
                  />
                </Badge>
              ))}
              {selectedLanguage !== "All" && (
                <Badge variant="secondary" className="gap-1 rounded-md px-2 py-0.5">
                  Language: {selectedLanguage}
                  <X
                    className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                    onClick={() => setSelectedLanguage("All")}
                  />
                </Badge>
              )}
              {onlyVerified && (
                <Badge variant="secondary" className="gap-1 rounded-md px-2 py-0.5">
                  Verified Only
                  <X
                    className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                    onClick={() => setOnlyVerified(false)}
                  />
                </Badge>
              )}
            </div>
          )}

          {/* Tutors Grid Results */}
          <div ref={tutorGridRef}>
            {isLoading ? (
              <div className="min-h-[55vh] w-full flex items-center justify-center">
                <div className="text-center space-y-5">
                  <div className="mx-auto h-12 w-12 rounded-full border-4 border-[#164E5E]/20 border-t-[#164E5E] dark:border-[#6FD4D8]/20 dark:border-t-[#6FD4D8] animate-spin" />
                  <div>
                    <h2 className="text-2xl font-bold text-[#164E5E] dark:text-[#6FD4D8]">
                      Eeee please waittttt 😭
                    </h2>
                    <p className="mt-2 text-muted-foreground">
                      The tutors are loading... trust me!
                    </p>
                  </div>
                </div>
              </div>
            ) : filteredTutors.length === 0 ? (
              <div className="space-y-8">
                <div className="min-h-[30vh] w-full flex items-center justify-center">
                  <div className="text-center">
                    <h2 className="text-xl font-bold">No tutors found</h2>
                    <p className="mt-2 text-muted-foreground">
                      Try changing your search or filters.
                    </p>
                  </div>
                </div>
                {/* Inline request form — pre-fills search query */}
                <IgcseRequestForm prefill={searchQuery || undefined} />
              </div>
            ) : (
              <div className="space-y-8">
                <div className="alvey-card-grid grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredTutors.map((tutor) => (
                    <Card
                      key={tutor.id}
                      className="alvey-interactive-card overflow-hidden flex flex-col h-full bg-background"
                    >
                      <CardHeader className="flex flex-row gap-4 items-start p-5">
                        <img
                          src={tutor.avatar_url}
                          alt={tutor.name}
                          className="h-14 w-14 rounded-xl object-cover shrink-0 border border-slate-100 dark:border-slate-800"
                        />
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100 m-0">
                              {tutor.name}
                            </CardTitle>
                            {tutor.is_verified && (
                              <CheckCircle className="h-4 w-4 text-[#3D7F8F] fill-blue-50 shrink-0" />
                            )}
                            {tutor.is_featured && (
                              <Award className="h-4 w-4 text-amber-500 shrink-0" />
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-xs font-semibold">
                            <div className="flex items-center gap-1 text-amber-500">
                              {tutor.rating_count > 0 ? (
                                <>
                                  <Star className="h-3.5 w-3.5 fill-amber-500" />
                                  <span>{tutor.rating_avg.toFixed(2)}/5</span>
                                  <span className="text-muted-foreground font-normal">
                                    ({tutor.rating_count}{" "}
                                    {tutor.rating_count === 1 ? "review" : "reviews"})
                                  </span>
                                </>
                              ) : (
                                <span className="text-muted-foreground font-normal">
                                  No reviews
                                </span>
                              )}
                            </div>
                            <span className="text-muted-foreground">•</span>
                            <span className="text-[#164E5E] dark:text-[#6FD4D8]">
                              {tutor.years_experience} yrs experience
                            </span>
                          </div>
                        </div>
                      </CardHeader>

                      <CardContent className="px-5 pb-5 pt-0 space-y-4 flex-1 flex flex-col justify-between">
                        <div className="space-y-2">
                          <h4 className="text-xs font-semibold text-[#164E5E] uppercase tracking-wider">
                            {tutor.headline}
                          </h4>
                          <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed">
                            {tutor.about}
                          </p>
                        </div>
                        <div className="space-y-2 pt-2">
                          <div className="flex flex-wrap gap-1">
                            {tutor.subjects.map((sub) => (
                              <Badge
                                key={sub}
                                variant="secondary"
                                className="text-[10px] font-medium px-2 py-0.5 rounded-md"
                              >
                                {sub}
                              </Badge>
                            ))}
                            {tutor.levels.map((lvl) => (
                              <Badge
                                key={lvl}
                                variant="outline"
                                className="text-[10px] font-medium px-2 py-0.5 rounded-md"
                              >
                                {lvl}
                              </Badge>
                            ))}
                          </div>
                          <div className="flex justify-between items-center text-xs border-t border-slate-100 dark:border-slate-800/60 pt-3">
                            <span className="text-muted-foreground">
                              Languages: {tutor.languages.join(", ")}
                            </span>
                            <span className="font-extrabold text-slate-900 dark:text-slate-100 text-sm">
                              ${tutor.hourly_rate}/hr
                            </span>
                          </div>
                        </div>
                      </CardContent>

                      <CardFooter className="p-4 bg-slate-50/50 dark:bg-slate-900/10 border-t border-border/40 flex flex-col gap-2">
                        {tutor.videoLink && (
                          <a
                            href={tutor.videoLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full flex items-center justify-center gap-1.5 text-xs text-[#164E5E] dark:text-[#6FD4D8] font-medium hover:underline py-1"
                          >
                            <Video className="h-3.5 w-3.5" />
                            Intro video available
                          </a>
                        )}
                        <div className="grid grid-cols-2 gap-2 w-full">
                          <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="w-full text-xs font-medium rounded-lg"
                          >
                            <Link to="/tutors/$tutorSlug" params={{ tutorSlug: tutor.slug }}>
                              View Profile
                            </Link>
                          </Button>
                          <Button
                            size="sm"
                            className="w-full bg-[#164E5E] hover:bg-[#3D7F8F] text-white text-xs font-semibold rounded-lg"
                            onClick={() => setBookingTutor(tutor)}
                          >
                            Contact &amp; Book
                          </Button>
                        </div>
                      </CardFooter>
                    </Card>
                  ))}
                </div>

                {/* Don't see your subject? — always show below results */}
                <IgcseRequestForm />
              </div>
            )}
          </div>
        </main>
      </div>

      {bookingTutor && (
        <BookingModal
          tutor={bookingTutor}
          open={!!bookingTutor}
          onOpenChange={(open) => !open && setBookingTutor(null)}
        />
      )}

      {/*
        Crawler-accessible tutor directory.
        This <noscript> block is intentionally hidden from JS-enabled browsers
        but provides plain <a href> links that search engine crawlers use for
        link discovery and indexing of every tutor profile page.
      */}
      <noscript>
        <nav aria-label="Tutor profiles directory" style={{ display: "none" }}>
          <ul>
            {tutors.map((tutor) => (
              <li key={tutor.slug}>
                <a href={`/tutors/${tutor.slug}`}>
                  {tutor.name} – {tutor.headline}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </noscript>
    </>
  );
}

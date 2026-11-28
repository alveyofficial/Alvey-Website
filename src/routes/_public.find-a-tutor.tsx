import { Slider } from "@/components/ui/slider";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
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
  ArrowUpDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { DataStore, Tutor } from "@/lib/data-store";
import { seoMeta, seoLinks, jsonLdScript, serviceSchema } from "@/lib/seo";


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
    level:
      typeof search.level === "string"
        ? search.level
        : undefined,

    subject:
      typeof search.subject === "string"
        ? search.subject
        : undefined,
  }),
  component: FindATutorPage,
});

function FindATutorPage() {
  const { tutors: loaderTutors } = Route.useLoaderData();

  const searchParams = useSearch({ from: "/_public/find-a-tutor" });
  const [isLoading, setIsLoading] = useState(!loaderTutors?.length);
  const [tutors, setTutors] = useState<Tutor[]>(loaderTutors ?? []);
  const [filteredTutors, setFilteredTutors] = useState<Tutor[]>(loaderTutors ?? []);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [levels, setLevels] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [priceBounds, setPriceBounds] = useState({ min: 0, max: 0 });

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(
    searchParams.subject ? [searchParams.subject] : []
  );

  const [selectedLevels, setSelectedLevels] = useState<string[]>(
    searchParams.level
      ? [searchParams.level.toLowerCase() === "university"
        ? "Effat College"
        : searchParams.level]
      : []
  );
  const [selectedLanguage, setSelectedLanguage] = useState("All");
  const [languageOpen, setLanguageOpen] = useState(false);
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(0);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [sortBy, setSortBy] = useState("featured");
  const [bookingTutor, setBookingTutor] = useState<Tutor | null>(null);
  const normalizeLevel = (level: string) => {
    const normalized = level.trim().toLowerCase().replace(/[^a-z]/g, "");

    if (["alevel", "alevels", "asalevel", "asalevels", "aslevel"].includes(normalized)) return "alevel";
    if (["igcse", "gcse"].includes(normalized)) return "igcse";
    if (["university", "effatcollege"].includes(normalized)) return "university";

    return null;
  };
  const visibleSubjects = useMemo(() => {
    if (selectedLevels.length === 0) {
      return subjects;
    }

    const matchesLevel = (subject: string, level: string) => {
      const normalizedSubject = subject.toLowerCase();

      switch (normalizeLevel(level)) {
        case "alevel":
          return normalizedSubject.startsWith("as/al ");

        case "igcse":
          return normalizedSubject.startsWith("igcse/gcse ");

        case "university":
          return normalizedSubject.startsWith("university ");

        default:
          return false;
      }
    };

    return subjects
      .filter((subject) =>
        selectedLevels.some((level) => matchesLevel(subject, level))
      )
      .sort((a, b) => a.localeCompare(b));
  }, [subjects, selectedLevels]);

  useEffect(() => {
    if (selectedLevels.length === 0) return;

    setSelectedSubjects((current) =>
      current.filter((subject) => visibleSubjects.includes(subject))
    );
  }, [selectedLevels, visibleSubjects]);
  useEffect(() => {
    (async () => {
      setIsLoading(true);

      try {
        const [tList, sList] = await Promise.all([
          // Re-use loader data when available; only hit Firestore when missing.
          loaderTutors?.length ? Promise.resolve(loaderTutors) : DataStore.getTutors(),
          DataStore.getSubjects(),
        ]);

        console.log("TUTORS FROM DATABASE:", tList);

        setTutors(tList);
        setSubjects(sList);

        setLevels(["IGCSE", "A-Level", "Effat College"]);

        const availableLanguages = Array.from(
          new Set(tList.flatMap((tutor) => tutor.languages))
        ).sort((a, b) => a.localeCompare(b));

        setLanguages(availableLanguages);

        const rates = tList
          .map((tutor) => Number(tutor.hourly_rate))
          .filter((rate) => Number.isFinite(rate) && rate > 0);

        console.log("VALID RATES:", rates);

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

  useEffect(() => {
    setSelectedLevels(searchParams.level ? [searchParams.level] : []);
    setSelectedSubjects(searchParams.subject ? [searchParams.subject] : []);
  }, [searchParams]);

  useEffect(() => {
    let result = [...tutors];

    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();

      result = result.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.headline.toLowerCase().includes(q) ||
          t.about.toLowerCase().includes(q) ||
          t.subjects.some((s) => s.toLowerCase().includes(q))
      );
    }

    if (selectedLevels.length > 0) {
      result = result.filter((t) =>
        selectedLevels.some((level) =>
          t.levels.some(
            (tutorLevel) =>
              normalizeLevel(tutorLevel) === normalizeLevel(level)
          )
        )
      );
    }

    if (selectedSubjects.length > 0) {
      result = result.filter((t) =>
        selectedSubjects.some((subject) =>
          t.subjects.includes(subject)
        )
      );
    }

    if (selectedLanguage !== "All") {
      const selected = selectedLanguage.toLowerCase();

      result = result.filter((t) =>
        t.languages.some(
          (language) => language.toLowerCase() === selected
        )
      );
    }

    if (priceBounds.max > 0) {
      result = result.filter(
        (t) =>
          t.hourly_rate >= minPrice &&
          t.hourly_rate <= maxPrice
      );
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
      result.sort(
        (a, b) => b.years_experience - a.years_experience
      );
    } else if (sortBy === "alphabetical") {
      result.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      result.sort(
        (a, b) =>
          Number(b.is_featured) - Number(a.is_featured)
      );
    }

    console.log("FILTERED TUTORS:", result);

    setFilteredTutors(result);
  }, [
    tutors,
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

  return (
    <>
      {/* Hero Header */}
      <section className="section-blend bg-slate-50 dark:bg-slate-900/10 py-12 border-b border-border/40 [--section-blend-color:#f8fafc] dark:[--section-blend-color:#0f172a1a]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3 text-center md:text-left md:flex md:items-center md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-extrabold tracking-tight">Find the Right Tutor</h1>
            <p className="text-muted-foreground text-sm max-w-xl">
              Filter through our elite collection of fully-vetted PhD scholars, university teachers,
              and curriculum specialists.
            </p>
          </div>
        </div>
      </section>

      {/* Main Grid content */}
      <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-4 lg:px-5 py-8 grid grid-cols-1 lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)] gap-8 flex-1">
        {/* Filters Panel Left */}
        <aside className="lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto space-y-6">
          <div className="bg-transparent p-0 rounded-none border-0 shadow-none space-y-7">
            <div className="flex items-center justify-between border-b border-border/50 pb-5">
              <h3 className="font-bold text-lg tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                Filters
              </h3>

              <Button
                type="button"
                variant="ghost"
                onClick={handleResetFilters}
                className="h-8 px-2 text-xs text-muted-foreground hover:text-[#164E5E]"
              >
                Reset
              </Button>
            </div>

            {/* Academic Level Selector */}
            <div className="space-y-3.5">
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.12em]">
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
                          selected
                            ? current.filter((item) => item !== level)
                            : [...current, level]
                        );
                      }}
                      className={cn(
                        "rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all duration-200",
                        selected
                          ? "border-[#164E5E] bg-[#164E5E] text-white dark:border-[#6FD4D8] dark:bg-[#6FD4D8] dark:text-[#0D2330]"
                          : "border-border bg-background text-muted-foreground hover:border-[#164E5E] hover:text-foreground"
                      )}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>



            {/* Subject Selector */}
            {/* Subject Selector */}
            <div className="space-y-3.5 border-t border-border/50 pt-6">
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.12em]">
                Subjects
              </label>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-11 justify-between rounded-lg border-border/70 bg-white/70 text-sm shadow-sm transition-colors hover:border-[#164E5E]/50 dark:bg-[#102630]/40"
                  >
                    <span className="truncate">
                      {selectedSubjects.length === 0
                        ? "All Subjects"
                        : `${selectedSubjects.length} subject${selectedSubjects.length === 1 ? "" : "s"} selected`}
                    </span>
                    <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>

                <PopoverContent
                  className="w-[--radix-popover-trigger-width] p-0"
                  align="start"
                >
                  <Command>
                    <CommandInput placeholder="Search subjects..." />
                    <CommandList>
                      <CommandEmpty>No subjects found.</CommandEmpty>

                      <CommandGroup>
                        {visibleSubjects.map((subject) => {
                          const selected = selectedSubjects.includes(subject);

                          return (
                            <CommandItem
                              key={subject}
                              value={subject}
                              onSelect={() => {
                                setSelectedSubjects((current) =>
                                  selected
                                    ? current.filter((item) => item !== subject)
                                    : [...current, subject]
                                );
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  selected ? "opacity-100" : "opacity-0"
                                )}
                              />
                              {subject}
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>

                  {selectedSubjects.length > 0 && (
                    <div className="border-t border-border p-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSubjects([])}
                        className="w-full rounded-md px-2 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        Clear selected subjects
                      </button>
                    </div>
                  )}
                </PopoverContent>
              </Popover>

              {selectedSubjects.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedSubjects.map((subject) => (
                    <Badge
                      key={subject}
                      variant="secondary"
                      className="gap-1 rounded-md"
                    >
                      {subject}
                      <button
                        type="button"
                        aria-label={`Remove ${subject}`}
                        onClick={() =>
                          setSelectedSubjects((current) =>
                            current.filter((item) => item !== subject)
                          )
                        }
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* Language Selector */}
            <div className="space-y-3.5 border-t border-border/50 pt-6">
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.12em]">
                Tutor Language
              </label>
              <Popover open={languageOpen} onOpenChange={setLanguageOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={languageOpen}
                    className="w-full h-11 justify-between rounded-lg border-border/70 bg-white/70 text-sm shadow-sm transition-colors hover:border-[#164E5E]/50 dark:bg-[#102630]/40"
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

            {/* Hourly Rate */}
            <div className="space-y-4 border-t border-border/50 pt-6">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.12em]">
                  Hourly Rate
                </label>
                <span className="text-xs font-semibold text-[#164E5E] dark:text-[#6FD4D8]">
                  ${minPrice} – ${maxPrice}
                </span>
              </div>

              <Slider
                min={priceBounds.min}
                max={Math.max(priceBounds.max, priceBounds.min + 1)}
                step={1}
                value={[minPrice, maxPrice]}
                disabled={priceBounds.max <= 0}
                onValueChange={([min, max]) => {
                  setMinPrice(min);
                  setMaxPrice(max);
                }}
                className="py-2 [&>span>span]:bg-[#164E5E] [&>span>span]:dark:bg-[#6FD4D8] [&>span[role=slider]]:h-5 [&>span[role=slider]]:w-5 [&>span[role=slider]]:rounded-full [&>span[role=slider]]:border-2 [&>span[role=slider]]:border-[#164E5E] [&>span[role=slider]]:bg-white [&>span[role=slider]]:shadow-md [&>span[role=slider]]:dark:border-[#6FD4D8] [&>span[role=slider]]:dark:bg-white"
              />

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>${priceBounds.min}/hr</span>
                <span>${priceBounds.max}/hr</span>
              </div>
            </div>

            {/* Checkbox verification status */}
            <div className="flex items-center gap-3 border-t border-border/60 pt-5">
              <input
                type="checkbox"
                id="onlyVerifiedCheck"
                checked={onlyVerified}
                onChange={(e) => {
                  setOnlyVerified(e.target.checked);
                }}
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
        <main
          className="min-w-0 space-y-6 scroll-mt-24"
        >
          {/* Search Inputs & Sort */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing <span className="font-semibold text-foreground">{filteredTutors.length}</span>
                {" "}of <span className="font-semibold text-foreground">{tutors.length}</span> tutors
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
              <div className="relative w-full sm:max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 pointer-events-none" />

                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tutors..."
                  className="pl-10 pr-4 h-10 rounded-xl
      bg-white dark:bg-[#0D2330]
      border-slate-200 dark:border-[#264653]
      text-slate-900 dark:text-white
      placeholder:text-slate-400 dark:placeholder:text-slate-500
      focus-visible:ring-[#6FD4D8]"
                />
              </div>

              <div className="flex w-full sm:w-auto shrink-0 flex-col gap-1.5">
                <label
                  htmlFor="tutor-sort"
                  className="text-[10px] font-bold uppercase tracking-[0.13em] text-slate-500 dark:text-slate-400"
                >
                  Sort results by
                </label>

                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger
                    id="tutor-sort"
                    className="h-12 w-full rounded-xl border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 shadow-sm transition-all hover:border-[#164E5E]/50 hover:shadow-md focus:ring-4 focus:ring-[#164E5E]/10 sm:w-[230px] dark:border-[#294653] dark:bg-[#102630] dark:text-slate-100"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ArrowUpDown className="h-4 w-4 shrink-0 text-[#164E5E] dark:text-[#6FD4D8]" />
                      <SelectValue placeholder="Choose sorting" />
                    </div>
                  </SelectTrigger>

                  <SelectContent
                    position="popper"
                    align="end"
                    sideOffset={6}
                    className="z-[100] w-[230px] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-[#294653] dark:bg-[#102630]"
                  >
                    <SelectItem value="featured" className="rounded-lg py-2.5 text-sm font-medium focus:bg-[#EAF3F5] focus:text-[#164E5E] dark:focus:bg-[#193846] dark:focus:text-[#6FD4D8]">Featured First</SelectItem>
                    <SelectItem value="highest_rated" className="rounded-lg py-2.5 text-sm font-medium focus:bg-[#EAF3F5] focus:text-[#164E5E] dark:focus:bg-[#193846] dark:focus:text-[#6FD4D8]">Highest Rated</SelectItem>
                    <SelectItem value="lowest_price" className="rounded-lg py-2.5 text-sm font-medium focus:bg-[#EAF3F5] focus:text-[#164E5E] dark:focus:bg-[#193846] dark:focus:text-[#6FD4D8]">Lowest Price</SelectItem>
                    <SelectItem value="highest_price" className="rounded-lg py-2.5 text-sm font-medium focus:bg-[#EAF3F5] focus:text-[#164E5E] dark:focus:bg-[#193846] dark:focus:text-[#6FD4D8]">Highest Price</SelectItem>
                    <SelectItem value="experience" className="rounded-lg py-2.5 text-sm font-medium focus:bg-[#EAF3F5] focus:text-[#164E5E] dark:focus:bg-[#193846] dark:focus:text-[#6FD4D8]">Years Experience</SelectItem>
                    <SelectItem value="alphabetical" className="rounded-lg py-2.5 text-sm font-medium focus:bg-[#EAF3F5] focus:text-[#164E5E] dark:focus:bg-[#193846] dark:focus:text-[#6FD4D8]">Alphabetical (A–Z)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          {/* Active Applied Filters Badges row */}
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
                  <Badge
                    key={subject}
                    variant="secondary"
                    className="gap-1 rounded-md px-2 py-0.5"
                  >
                    Subject: {subject}
                    <X
                      className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        setSelectedSubjects((current) =>
                          current.filter((item) => item !== subject)
                        );
                      }}
                    />
                  </Badge>
                ))}

                {selectedLevels.map((level) => (
                  <Badge
                    key={level}
                    variant="secondary"
                    className="gap-1 rounded-md px-2 py-0.5"
                  >
                    Level: {level}
                    <X
                      className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        setSelectedLevels((current) =>
                          current.filter((item) => item !== level)
                        );
                      }}
                    />
                  </Badge>
                ))}
                {selectedLanguage !== "All" && (
                  <Badge variant="secondary" className="gap-1 rounded-md px-2 py-0.5">
                    Language: {selectedLanguage}
                    <X
                      className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        setSelectedLanguage("All");
                      }}
                    />
                  </Badge>
                )}
                {onlyVerified && (
                  <Badge variant="secondary" className="gap-1 rounded-md px-2 py-0.5">
                    Verified Only
                    <X
                      className="h-3 w-3 cursor-pointer text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        setOnlyVerified(false);
                      }}
                    />
                  </Badge>
                )}
              </div>
            )}

          {/* Tutors Grid Results */}
          {/* Tutors Grid Results */}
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
            <div className="min-h-[55vh] w-full flex items-center justify-center">
              <div className="text-center">
                <h2 className="text-xl font-bold">
                  No tutors found
                </h2>

                <p className="mt-2 text-muted-foreground">
                  Try changing your search or filters.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredTutors.map((tutor) => (
                <Card
                  key={tutor.id}
                  className="rounded-2xl overflow-hidden hover:shadow-lg hover:border-[#6FD4D8] transition-all duration-200 flex flex-col h-full bg-background border border-border/80"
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
                          <CheckCircle
                            className="h-4 w-4 text-[#3D7F8F] fill-blue-50 shrink-0"
                          />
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
                                ({tutor.rating_count} {tutor.rating_count === 1 ? "review" : "reviews"})
                              </span>
                            </>
                          ) : (
                            <span className="text-muted-foreground font-normal">
                              No reviews
                            </span>
                          )}
                        </div>

                        <span className="text-muted-foreground">
                          •
                        </span>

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

                  <CardFooter className="p-4 bg-slate-50/50 dark:bg-slate-900/10 border-t border-border/40 grid grid-cols-2 gap-2">
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs font-medium rounded-lg"
                    >
                      <Link
                        to="/tutors/$tutorSlug"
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
                      Contact & Book
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )
          }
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
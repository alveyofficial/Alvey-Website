import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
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

    track:
      typeof search.track === "string"
        ? search.track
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
    searchParams.level ? [searchParams.level] : []
  );
  const [selectedLanguage, setSelectedLanguage] = useState("All");
  const [languageOpen, setLanguageOpen] = useState(false);
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(0);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [sortBy, setSortBy] = useState("featured");
  const [bookingTutor, setBookingTutor] = useState<Tutor | null>(null);
  const visibleSubjects = useMemo(() => {
    if (selectedLevels.length === 0) {
      return subjects;
    }

    return Array.from(
      new Set(
        tutors
          .filter((tutor) =>
            selectedLevels.some((level) =>
              tutor.levels.includes(level)
            )
          )
          .flatMap((tutor) => tutor.subjects)
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [subjects, tutors, selectedLevels]);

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

        const availableLevels = Array.from(
          new Set(tList.flatMap((tutor) => tutor.levels))
        ).sort((a, b) => a.localeCompare(b));

        setLevels(availableLevels);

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
          t.levels.includes(level)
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
              Find qualified tutors across IGCSE, AS and A-Level — from recent top scorers to experienced teachers.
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
              <SlidersHorizontal className="h-4 w-4 text-primary" />Filters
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
                          selected
                            ? current.filter((item) => item !== level)
                            : [...current, level]
                        );
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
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
                            : [...current, subject]
                        );
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                        selected
                          ? "border-[#164E5E] bg-[#164E5E] text-white dark:border-[#6FD4D8] dark:bg-[#6FD4D8] dark:text-[#0D2330]"
                          : "border-border bg-background text-muted-foreground hover:border-[#164E5E] hover:text-foreground"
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
                <span className="text-muted-foreground uppercase tracking-wider">
                  Hourly Rate
                </span>

                <span className="text-primary">
                  ${minPrice} - ${maxPrice}/hr
                </span>
              </div>

              <div className="relative h-6">
                {/* Track */}
                <div className="absolute top-1/2 left-0 right-0 h-2 -translate-y-1/2 rounded-full bg-muted" />

                {/* Selected range */}
                <div
                  className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-[#164E5E]"
                  style={{
                    left: `${priceBounds.max > priceBounds.min
                      ? ((minPrice - priceBounds.min) /
                        (priceBounds.max - priceBounds.min)) *
                      100
                      : 0}%`,
                    right: `${priceBounds.max > priceBounds.min
                      ? 100 -
                      ((maxPrice - priceBounds.min) /
                        (priceBounds.max - priceBounds.min)) *
                      100
                      : 0}%`,
                  }}
                />

                {/* Minimum handle */}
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

                {/* Maximum handle */}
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

            {/* Checkbox verification status */}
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
                className="pl-10 pr-4 h-10 rounded-xl
      bg-white dark:bg-[#0D2330]
      border-slate-200 dark:border-[#264653]
      text-slate-900 dark:text-white
      placeholder:text-slate-400 dark:placeholder:text-slate-500
      focus-visible:ring-[#6FD4D8]"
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
                      onClick={() =>
                        setSelectedSubjects((current) =>
                          current.filter((item) => item !== subject)
                        )
                      }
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
                      onClick={() =>
                        setSelectedLevels((current) =>
                          current.filter((item) => item !== level)
                        )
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
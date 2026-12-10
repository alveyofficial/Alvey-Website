import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { DataStore, type PlatformReview } from "@/lib/data-store";
import { seoMeta, seoLinks, jsonLdScript, websiteSchema, organizationSchema, serviceSchema } from "@/lib/seo";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";

const HOME_DESCRIPTION =
  "Find an online tutor or find students — Alvey makes it easy for both! We connect students and tutors all over the world. Whether you're doing IGCSE or AS/A-Levels, Alvey has you covered. IGCSE Tutors, A-Level Tutors, we have it all!";

export const Route = createFileRoute("/_public/")({
  head: () => ({
    meta: seoMeta({
      title: "Alvey | Find the Right Tutor",
      description: HOME_DESCRIPTION,
      path: "/",
      exactTitle: true,
    }),
    links: seoLinks("/"),
    scripts: [
      jsonLdScript(websiteSchema()),
      jsonLdScript(organizationSchema()),
      jsonLdScript(serviceSchema()),
    ],
  }),
  component: Index,
});

const FALLBACK_LEVELS = [
  {
    name: "IGCSE",
    description: "High-school (Grades 9 & 10)",
    slug: "high school",
  },
  {
    name: "A-Levels",
    description: "Grades 11 & 12",
    slug: "College",
  },
  {
    name: "Effat",
    description: "Effat University courses",
    slug: "university",
  },
];
type Level = {
  name: string;
  description: string;
  slug: string;
};


function AcademicTrackCircuit({
  levels,
  loading,
}: {
  levels: Level[];
  loading: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(ref, { once: true, amount: 0.2 });
  const shouldReduceMotion = useReducedMotion();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!isInView) return;

    if (shouldReduceMotion) {
      setStep(7);
      return;
    }

    const delays = [200, 900, 1400, 1750, 2250, 2750, 3100];
    const timers = delays.map((delay, index) =>
      window.setTimeout(() => setStep(index + 1), delay)
    );

    return () => timers.forEach(window.clearTimeout);
  }, [isInView, shouldReduceMotion]);

  if (loading) {
    return (
      <div className="flex flex-col md:flex-row justify-center gap-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="h-44 w-full md:flex-1 rounded-2xl bg-muted animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className="mx-auto flex max-w-6xl flex-col items-stretch md:flex-row md:items-center"
    >
      {levels.map((level, index) => {
        const isEffat = level.slug.toLowerCase() === "university";
        const shellStep = [1, 3, 6][index] ?? 7;
        const textStep = [1, 4, 7][index] ?? 7;
        const lineStep = index === 0 ? 2 : 5;
        const revealed = step >= shellStep;
        const textVisible = step >= textStep;

        return (
          <div key={level.name} className="contents">
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.985 }}
              animate={{
                opacity: revealed ? 1 : 0,
                y: revealed ? 0 : 16,
                scale: revealed ? 1 : 0.985,
              }}
              transition={{
                duration: shouldReduceMotion ? 0 : 0.65,
                ease: [0.22, 1, 0.36, 1],
              }}
              whileHover={revealed && !shouldReduceMotion ? { y: -4 } : {}}
              className="min-w-0 w-full md:flex-1"
            >
              <Link
                to="/find-a-tutor"
                search={
                  isEffat
                    ? { track: "effat", level: undefined, subject: undefined }
                    : { level: level.slug, subject: "", track: "igcse" }
                }
                className="group block h-full"
              >
                <Card className="relative h-full min-h-[176px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-all duration-300 group-hover:border-[#3D7F8F]/60 group-hover:shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:group-hover:border-[#6FD4D8]/50">
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#164E5E]/[0.035] via-transparent to-[#3D7F8F]/[0.07] opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                  <CardContent className="relative flex min-h-[176px] flex-col justify-center px-7 py-7">
                    <motion.div
                      initial={{ opacity: 0, y: 7 }}
                      animate={{
                        opacity: textVisible ? 1 : 0,
                        y: textVisible ? 0 : 7,
                      }}
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.5,
                        ease: "easeOut",
                      }}
                    >

                      <h3 className="text-2xl font-bold tracking-tight text-slate-900 transition-colors duration-300 group-hover:text-[#164E5E] dark:text-white dark:group-hover:text-[#6FD4D8]">
                        {level.name}
                      </h3>

                      <p className="mt-2 text-sm leading-relaxed text-slate-500 transition-colors duration-300 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-300">
                        {level.description}
                      </p>
                    </motion.div>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>

            {index < 2 && (
              <>
                <div className="flex h-10 w-full items-center justify-center md:hidden">
                  <motion.div
                    className="h-full w-[2px] origin-top rounded-full bg-gradient-to-b from-[#164E5E] to-[#6FD4D8] shadow-[0_0_9px_rgba(61,127,143,0.3)]"
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: step >= lineStep ? 1 : 0 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.65,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />
                </div>

                <div className="hidden w-12 shrink-0 items-center md:flex lg:w-16">
                  <motion.div
                    className="h-[2px] w-full origin-left rounded-full bg-gradient-to-r from-[#164E5E] to-[#6FD4D8] shadow-[0_0_9px_rgba(61,127,143,0.3)]"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: step >= lineStep ? 1 : 0 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.65,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function AnimatedStat({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(ref, { once: true, amount: 0.5 });
  const shouldReduceMotion = useReducedMotion();
  const count = useMotionValue(0);
  const display = useTransform(count, (latest) =>
    Number.isInteger(value) ? Math.round(latest).toString() : latest.toFixed(1)
  );

  useEffect(() => {
    if (!isInView) return;

    if (shouldReduceMotion) {
      count.set(value);
      return;
    }

    const controls = animate(count, value, {
      duration: 1.15,
      ease: "easeOut",
    });

    return () => controls.stop();
  }, [isInView, shouldReduceMotion, count, value]);

  return (
    <div ref={ref} className="text-5xl font-extrabold text-[#164E5E] dark:text-[#6FD4D8]">
      <motion.span>{display}</motion.span>{suffix}
    </div>
  );
}

function AnimatedReviewContent({ review }: { review: PlatformReview }) {
  const text = review.body ?? "";
  const ref = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(ref, { once: true, amount: 0.55 });
  const shouldReduceMotion = useReducedMotion();

  const [displayedText, setDisplayedText] = useState("");
  const [isComplete, setIsComplete] = useState(!text);

  useEffect(() => {
    if (!isInView) return;

    if (shouldReduceMotion || !text) {
      setDisplayedText(text);
      setIsComplete(true);
      return;
    }

    setDisplayedText("");
    setIsComplete(false);

    let index = 0;
    const intervalMs = Math.max(5, Math.min(18, 900 / text.length));

    const timer = window.setInterval(() => {
      index = Math.min(index + 1, text.length);
      setDisplayedText(text.slice(0, index));

      if (index >= text.length) {
        window.clearInterval(timer);
        setIsComplete(true);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isInView, shouldReduceMotion, text]);

  return (
    <div ref={ref} className="flex flex-1 flex-col">
      {text && (
        <p
          aria-label={`“${text}”`}
          className="mt-7 text-lg leading-8 font-medium text-[#263B42] dark:text-gray-200"
        >
          “{displayedText}”
        </p>
      )}

      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{
          opacity: isComplete ? 1 : 0,
          y: isComplete ? 0 : 6,
        }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.25 }}
        className="mt-auto pt-8 flex items-center gap-3"
      >
        <div className="h-11 w-11 shrink-0 rounded-full bg-[#164E5E] text-white flex items-center justify-center font-bold">
          {review.authorInitials}
        </div>

        <div className="min-w-0">
          <p className="font-semibold text-[#164E5E] dark:text-white truncate">
            {review.authorName}
          </p>

          {review.title && (
            <p className="text-sm text-muted-foreground dark:text-slate-400 truncate">
              {review.title}
            </p>
          )}
        </div>
      </motion.div>
    </div>
  );
}



function HowItWorksCards() {
  const ref = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(ref, { once: true, amount: 0.2 });
  const shouldReduceMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");

    const update = () => setIsDesktop(media.matches);

    update();
    media.addEventListener("change", update);

    return () => media.removeEventListener("change", update);
  }, []);
  const [dealt, setDealt] = useState(false);

  useEffect(() => {
    if (!isInView) return;

    if (shouldReduceMotion) {
      setDealt(true);
      return;
    }

    const timer = window.setTimeout(() => setDealt(true), 300);
    return () => window.clearTimeout(timer);
  }, [isInView, shouldReduceMotion]);

  const steps = [
    {
      num: "01",
      title: "Find Tutors",
      desc: "Search tutors by subject and level. Its easy.. Trust me!",
    },
    {
      num: "02",
      title: "Compare Them!",
      desc: "Read tutor profiles and reviews. Be judgy, its fun!",
    },
    {
      num: "03",
      title: "Choose the Best One...",
      desc: "Contact us and schedule a demo. Test us and the tutor..",
    },
    {
      num: "04",
      title: "FLLLEXXX!!!",
      desc: "Now that you easily got a tutor, Flex to your friends about us!",
    },
  ];

  return (
    <div
      ref={ref}
      className="relative grid grid-cols-1 gap-6 md:grid-cols-4 md:gap-8"
    >
      {steps.map((step, index) => (
        <motion.div
          key={step.num}
          layout
          initial={false}
          animate={
            !isDesktop || dealt
              ? { x: 0, y: 0, rotate: 0, scale: 1 }
              : {
                x: 0,
                y: -index * 5,
                rotate: (index - 1.5) * 2,
                scale: 1 - index * 0.025,
              }
          }
          transition={{
            layout: {
              duration: shouldReduceMotion ? 0 : 0.85,
              delay: shouldReduceMotion ? 0 : index * 0.3,
              ease: [0.22, 1, 0.36, 1],
            },
            default: {
              duration: shouldReduceMotion ? 0 : 0.85,
              delay: shouldReduceMotion ? 0 : index * 0.3,
              ease: [0.22, 1, 0.36, 1],
            },
          }}
          style={{
            zIndex: isDesktop && !dealt ? 4 - index : 0,
            gridRow: isDesktop ? 1 : "auto",
            gridColumn: isDesktop
              ? dealt
                ? index + 1
                : 1
              : "auto",
          }}
          className="relative min-w-0"
        >
          <Card className="h-full min-h-[176px] rounded-3xl border-0 bg-white shadow-lg transition-shadow duration-300 hover:shadow-2xl dark:bg-slate-900">
            <CardContent className="p-10">
              <p className="text-5xl font-black text-[#3D7F8F] dark:text-[#6FD4D8]">
                {step.num}
              </p>

              <h3 className="mt-6 text-2xl font-bold text-[#164E5E] dark:text-white">
                {step.title}
              </h3>

              <p className="mt-4 leading-7 text-gray-700 dark:text-gray-300">
                {step.desc}
              </p>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}



function Index() {
  const [platformReviews, setPlatformReviews] = useState<PlatformReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const reviewsScrollRef = useRef<HTMLDivElement | null>(null);
  const [levels] = useState<Level[]>(FALLBACK_LEVELS);
  const levelsLoading = false;
  const [showAllStudentFaqs, setShowAllStudentFaqs] = useState(false);
  const [showAllTutorFaqs, setShowAllTutorFaqs] = useState(false);


  const fadeInUp = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" as const } }
  };

  const staggerContainer = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const [stats, setStats] = useState({
    tutors: 0,
    members: 0,
    subjects: 0,
    rating: 0,
  });

  useEffect(() => {
    DataStore.getHomepageStats().then(setStats);
  }, []);

  useEffect(() => {
    DataStore.getPlatformReviews()
      .then(setPlatformReviews)
      .finally(() => setReviewsLoading(false));
  }, []);

  useEffect(() => {
    if (platformReviews.length <= 1) return;

    const container = reviewsScrollRef.current;
    if (!container) return;

    const interval = window.setInterval(() => {
      const maxScroll = container.scrollWidth - container.clientWidth;

      if (container.scrollLeft >= maxScroll - 10) {
        container.scrollTo({
          left: 0,
          behavior: "smooth",
        });
      } else {
        container.scrollBy({
          left: 380,
          behavior: "smooth",
        });
      }
    }, 4000);

    return () => window.clearInterval(interval);
  }, [platformReviews]);

  return (
    <div className="w-full">
      {/* Hero Section */}
      {/* Hero */}
      <section className="relative overflow-hidden bg-[linear-gradient(180deg,#CFDFEF_0%,#F8FCFD_55%,white_100%)] dark:bg-[linear-gradient(180deg,#08131A_0%,#0D2330_55%,#111827_100%)]">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-56 -left-40 h-[700px] w-[700px] rounded-full bg-[#164E5E]/10 dark:bg-[#3D7F8F]/20 blur-[120px]" />
          <div className="absolute bottom-[-250px] right-[-150px] h-[600px] w-[600px] rounded-full bg-[#3D7F8F]/20 dark:bg-[#3D7F8F]/30 blur-[120px]" />
        </div>
        <div className="relative z-10 max-w-7xl mx-auto px-8 py-32 grid lg:grid-cols-[1.1fr_.9fr] items-center gap-10">


          <motion.div
            initial="hidden"
            animate="visible"
            variants={staggerContainer}
            className="space-y-10"
          >

            <motion.h1
              variants={fadeInUp}
              className="font-manrope text-5xl md:text-7xl xl:text-8xl font-extrabold leading-tight tracking-tight"
            >
              Find a tutor
              <br />

              <span className="text-[#164E5E] dark:text-[#6FD4D8]">
                that actually fits you.
              </span>
            </motion.h1>

            <motion.p
              variants={fadeInUp}
              className="text-xl text-muted-foreground dark:text-slate-300 max-w-xl leading-8"
            >
              Learning shouldn't feel stressful. We're here to prove that.
            </motion.p>

            <motion.div
              variants={fadeInUp}
              className="flex gap-4 flex-wrap"
            >

              <Button
                asChild
                className="
h-14
px-10
rounded-full
bg-[#164E5E]
text-white
font-semibold
shadow-[0_15px_35px_rgba(22,78,94,.28)]
hover:bg-[#3D7F8F]
hover:shadow-[0_20px_40px_rgba(61,127,143,.35)]
hover:-translate-y-1
transition-all
duration-300
"
              >
                <Link
                  to="/find-a-tutor"
                  search={{ level: undefined, subject: undefined, track: undefined }}
                >
                  Find Tutor
                </Link>
              </Button>

              <Button
                asChild
                variant="outline"
                className="
h-14
px-10
rounded-full
border-2
border-[#164E5E]
bg-white/80
backdrop-blur
text-[#164E5E]
font-semibold
shadow-lg
hover:bg-[#3D7F8F]
hover:border-[#3D7F8F]
hover:text-white
hover:border-[#164E5E]
hover:-translate-y-1
transition-all
duration-300
"
              >

                <Link to="/apply" search={{ track: undefined }}>

                  Become Tutor

                </Link>

              </Button>

            </motion.div>

          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="relative hidden lg:flex items-center justify-center"
          >
            <div>
              <img
                src="/logo.webp"
                className="w-64 md:w-80 lg:w-[490px] object-contain drop-shadow-[0_30px_50px_rgba(22,78,94,.25)] dark:[filter:brightness(0)_saturate(100%)_invert(90%)_sepia(30%)_saturate(684%)_hue-rotate(145deg)_brightness(102%)_contrast(101%)]"
              />
            </div>
          </motion.div>

        </div>

      </section>

      {/* Statistics Section */}
      <section className="section-blend py-20 bg-white dark:bg-[#08131A] [--section-blend-color:white] dark:[--section-blend-color:#08131A]">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[
            { value: stats.tutors, label: "Tutors" },
            { value: stats.members, label: "Members" },
            { value: stats.subjects, label: "Subjects" },
            { value: stats.rating, label: "Average Rating", suffix: "/5" },
          ].map((stat) => (
            <div key={stat.label} className="space-y-2">
              {stat.label === "Average Rating" && stat.value <= 0 ? (
                <div className="text-5xl font-extrabold text-[#164E5E] dark:text-[#6FD4D8]">
                  No reviews
                </div>
              ) : (
                <AnimatedStat value={stat.value} suffix={stat.suffix} />
              )}
              <div className="text-sm font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Browse by Academic Level */}
      <section className="py-24 px-4 max-w-7xl mx-auto">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={fadeInUp}
          className="text-center mb-16"
        >
          <h2 className="text-4xl font-bold mb-4 tracking-tight">
            Find a Tutor for{" "}
            <span className="text-striped">
              Your Level
            </span>
          </h2>
          <p className="text-lg text-muted-foreground">
            Explore tutors who can help you reach your academic goals.
          </p>
        </motion.div>
        <AcademicTrackCircuit levels={levels} loading={levelsLoading} />
      </section>

      {/* Effat University Section */}
      <section className="py-16 px-4">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="rounded-3xl bg-gradient-to-br from-[#164E5E] to-[#3D7F8F] p-10 md:p-14 text-white shadow-xl"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8">
              <div className="space-y-4 max-w-2xl">
                <span className="inline-flex items-center rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-widest">
                  We now have...
                </span>
                <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight leading-tight">
                  Tutoring for Effat University Students
                </h2>
                <p className="text-white/80 text-base md:text-lg leading-relaxed">
                  Hire a tutor now and make that difficult course super easy!
                </p>
                <p className="text-white/60 text-sm">
                  Think you can tutor Effat students?{" "}
                  <Link
                    to="/apply"
                    search={{ track: "effat" }}
                    className="underline hover:text-white transition-colors"
                  >
                    Apply here
                  </Link>
                </p>
              </div>
              <div className="shrink-0">
                <Button
                  asChild
                  className="h-12 px-8 rounded-full bg-white text-[#164E5E] hover:bg-slate-100 font-semibold shadow-lg hover:-translate-y-1 transition-all duration-300"
                >
                  <Link
                    to="/find-a-tutor"
                    search={{ track: "effat", level: undefined, subject: undefined }}
                  >
                    Browse Effat Tutors
                  </Link>
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>


      {/* How it Works */}
      <section className="section-blend py-32 bg-white dark:bg-[#08131A] [--section-blend-color:white] dark:[--section-blend-color:#08131A]">
        <div className="max-w-7xl mx-auto px-8">
          <div className="text-center mb-20">
            <h2 className="text-5xl font-black text-[#164E5E] dark:text-[#6FD4D8]">
              How Alvey works
            </h2>

            <p className="mt-5 text-xl text-gray-700 dark:text-gray-300">
              Getting started takes less than five minutes.
            </p>
          </div>

          <HowItWorksCards />
        </div>
      </section>

      {/* Platform Reviews */}
      <section className="section-blend py-28 bg-[#F8FCFD] dark:bg-[#0D2330] [--section-blend-color:#F8FCFD] dark:[--section-blend-color:#0D2330]">
        <div className="max-w-7xl mx-auto px-8">

          {/* Section heading */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={fadeInUp}
            className="text-center mb-16"
          >
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#3D7F8F] dark:text-[#6FD4D8]">
              What users say
            </p>

            <h2 className="mt-3 text-4xl md:text-5xl font-black tracking-tight text-[#164E5E] dark:text-white">
              Real experiences from Alvey users.
            </h2>

            <p className="mt-5 text-lg text-muted-foreground dark:text-slate-300 max-w-2xl mx-auto">
              See what students, tutors, and members think about their experience
              with Alvey.
            </p>
          </motion.div>

          {/* Loading */}
          {reviewsLoading ? (
            <div className="flex gap-6 overflow-hidden">
              {Array.from({ length: 3 }).map((_, i) => (
                <Card
                  key={i}
                  className="h-[300px] w-[85vw] sm:w-[420px] lg:w-[460px] shrink-0 rounded-3xl border border-[#D8E7EB] dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <CardContent className="p-8 flex flex-col h-full">
                    <div className="h-5 w-28 rounded-full bg-muted animate-pulse" />

                    <div className="mt-7 space-y-3">
                      <div className="h-4 w-full rounded bg-muted animate-pulse" />
                      <div className="h-4 w-full rounded bg-muted animate-pulse" />
                      <div className="h-4 w-4/5 rounded bg-muted animate-pulse" />
                    </div>

                    <div className="mt-auto flex items-center gap-3">
                      <div className="h-11 w-11 rounded-full bg-muted animate-pulse" />

                      <div className="space-y-2">
                        <div className="h-4 w-28 rounded bg-muted animate-pulse" />
                        <div className="h-3 w-36 rounded bg-muted animate-pulse" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : platformReviews.length === 0 ? (

            /* Empty state */
            <Card className="max-w-xl mx-auto rounded-3xl border border-dashed border-[#BFD4DA] dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 shadow-sm">
              <CardContent className="p-12 text-center">

                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#164E5E]/10 dark:bg-[#6FD4D8]/10">
                  <span className="text-2xl text-[#164E5E] dark:text-[#6FD4D8]">
                    ★
                  </span>
                </div>

                <h3 className="mt-5 text-xl font-bold text-[#164E5E] dark:text-white">
                  Be the first to review Alvey
                </h3>

                <p className="mt-2 text-muted-foreground dark:text-slate-300">
                  Share your experience and help others discover Alvey.
                </p>

              </CardContent>
            </Card>

          ) : (
            <div
              ref={reviewsScrollRef}
              className="
      flex
      gap-6
      overflow-x-auto
      pb-5
      snap-x
      snap-mandatory
      scroll-smooth
      [scrollbar-width:thin]
    "
            >
              {platformReviews.map((review) => (
                <motion.div
                  key={review.id}
                  variants={fadeInUp}
                  whileHover={{ y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="
          shrink-0
          w-[85vw]
          sm:w-[420px]
          lg:w-[460px]
          snap-center
        "
                >
                  <Card
                    className="
            group
            h-full
            min-h-[300px]
            rounded-3xl
            border
            border-[#D8E7EB]
            dark:border-slate-700
            bg-white
            dark:bg-slate-900
            shadow-md
            hover:shadow-xl
            transition-all
            duration-300
          "
                  >
                    <CardContent className="p-8 md:p-10 flex flex-col h-full">
                      {/* Rating */}
                      <div
                        className="flex gap-1"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {Array.from({ length: 5 }).map((_, index) => (
                          <span
                            key={index}
                            className={
                              index < review.rating
                                ? "text-[#F4B942] text-xl"
                                : "text-gray-300 dark:text-gray-600 text-xl"
                            }
                          >
                            ★
                          </span>
                        ))}
                      </div>

                      <AnimatedReviewContent review={review} />
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}

          {/* Review CTA */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mt-16 flex flex-col items-center text-center"
          >
            <p className="text-base font-medium text-muted-foreground dark:text-slate-400 mb-5">
              Have you used Alvey?
            </p>

            <Button
              asChild
              className="
    w-full
    max-w-xl
    h-16
    rounded-full
    bg-[#164E5E]
    px-10
    text-lg
    md:text-xl
    text-white
    font-bold
    shadow-[0_15px_35px_rgba(22,78,94,.25)]
    hover:bg-[#3D7F8F]
    hover:shadow-[0_20px_45px_rgba(61,127,143,.35)]
    hover:-translate-y-1
    transition-all
    duration-300
    dark:bg-[#6FD4D8]
    dark:text-[#08131A]
    dark:hover:bg-[#8BE4E7]
  "
            >
              <Link to="/reviews">
                Write your review
              </Link>
            </Button>
          </motion.div>


        </div >
      </section >


      {/* Call to Action */}
      <section className="px-4 py-16 sm:px-6 sm:py-20 bg-white dark:bg-[#08131A]">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col gap-8 rounded-2xl border border-[#D8E7EB] bg-[#F5FAFB] px-7 py-10 dark:border-[#294653] dark:bg-[#102630] sm:px-12 sm:py-12 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight text-[#164E5E] dark:text-white sm:text-4xl">
                Your next step starts with the right tutor.
              </h2>
              <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300">
                Whether you're looking for academic support or ready to share your expertise, Alvey helps you make the connection.
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row lg:min-w-[380px] lg:justify-end">
              <Button
                asChild
                className="h-12 rounded-lg bg-[#164E5E] px-7 font-semibold text-white shadow-sm transition-colors hover:bg-[#205F70] dark:bg-[#6FD4D8] dark:text-[#08131A] dark:hover:bg-[#8BE4E7]"
              >
                <Link
                  to="/find-a-tutor"
                  search={{ level: "", subject: "", track: "igcse" }}
                >
                  Find a Tutor
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-12 rounded-lg border-[#164E5E] px-7 font-semibold text-[#164E5E] transition-colors hover:bg-[#164E5E] hover:text-white dark:border-[#6FD4D8] dark:text-[#6FD4D8] dark:hover:bg-[#6FD4D8] dark:hover:text-[#08131A]"
              >
                <Link to="/apply" search={{ track: undefined }}>
                  Become a Tutor
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-24 bg-slate-50 dark:bg-[#08131A] border-t border-border/40">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
          className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8"
        >
          <div className="text-center mb-14">
            <h2 className="text-4xl font-bold tracking-tight text-[#164E5E] dark:text-[#6FD4D8]">
              Frequently Asked Questions
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Everything you need to know about Alvey
            </p>
          </div>

          {/* Students */}
          <div className="mb-12">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#164E5E] dark:text-[#6FD4D8] mb-5 px-1">
              For Students
            </h3>
            <div className="rounded-2xl border border-border/60 bg-white dark:bg-[#0D2330] overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => setShowAllStudentFaqs((prev) => !prev)}
                className="mb-3 px-4 pt-3 text-sm text-[#164E5E] dark:text-[#6FD4D8] hover:underline block"
              >
                {showAllStudentFaqs ? "Show less" : "Click to reveal the rest"}
              </button>
              <Accordion type="single" collapsible className="divide-y divide-border/60">
                <AccordionItem value="s1" className="border-none px-6">
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    Is Alvey free for students?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Yes. Students only pay the tutor's listed fees. Alvey does not charge students any additional platform fees.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="s2" className="border-none px-6">
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    How much do tutors cost?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Tutors set their own prices. Lessons cannot be free, and Alvey may introduce minimum pricing guidelines in the future.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="s3" className="border-none px-6">
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    Can I speak to a tutor before paying?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Yes. Students can communicate with tutors anonymously through Alvey without sharing personal contact information.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="s4" className={`border-none px-6 ${!showAllStudentFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    Can I have a trial or demo lesson?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Yes. All Alvey tutors offer free demo lessons.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="s5" className={`border-none px-6 ${!showAllStudentFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    How does payment work?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Students pay Alvey 100% upfront for the selected month or package. Tutors receive their earnings at the end of the month, after Alvey's 20% commission and any applicable refund considerations.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="s6" className={`border-none px-6 ${!showAllStudentFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    What happens if I'm not satisfied with my tutor?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Students can contact Alvey with concerns, leave a review, and may be eligible for a refund or tutor change depending on the situation.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="s7" className={`border-none px-6 ${!showAllStudentFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    Which subjects and exam boards does Alvey support?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Alvey currently supports IGCSE, AS &amp; A Level, and Checkpoint courses across Cambridge (CIE), Pearson Edexcel, and AQA, as well as university-level courses for Effat University students.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="s8" className={`border-none px-6 ${!showAllStudentFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    How do students book lessons?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Visit a tutor's profile and select Book a Demo. You'll then be guided through the process of contacting the tutor and arranging your lesson.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="s9" className={`border-none px-6 ${!showAllStudentFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    Are lessons recorded?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Yes. Alvey is working on recorded lessons. Recordings will be available for viewing for a limited period and will not be downloadable.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>

          {/* Tutors */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#164E5E] dark:text-[#6FD4D8] mb-5 px-1">
              For Tutors
            </h3>
            <div className="rounded-2xl border border-border/60 bg-white dark:bg-[#0D2330] overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => setShowAllTutorFaqs((prev) => !prev)}
                className="mb-3 px-4 pt-3 text-sm text-[#164E5E] dark:text-[#6FD4D8] hover:underline block"
              >
                {showAllTutorFaqs ? "Show less" : "Click to reveal the rest"}
              </button>
              <Accordion type="single" collapsible className="divide-y divide-border/60">
                <AccordionItem value="t1" className="border-none px-6">
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    How do I become an Alvey tutor?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Complete the Alvey tutor application form. Our team reviews each application and decides whether to accept or reject it.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="t2" className="border-none px-6">
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    Are tutors paid a salary?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    No. Tutors are independent and earn based on the students they teach and the prices they set. Alvey takes a 20% commission from monthly fees.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="t3" className="border-none px-6">
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    How much can tutors earn?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    There is no fixed earning limit. Earnings depend on your rates and the number of students who choose to learn with you.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="t4" className={`border-none px-6 ${!showAllTutorFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    When do tutors receive their payments?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Tutors are currently paid at the end of each month.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="t5" className={`border-none px-6 ${!showAllTutorFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    Can tutors set their own tutoring rates?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Yes. Tutors set their own prices per class. Alvey has not yet established specific pricing limits, but tutors are expected to set reasonable rates.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="t6" className={`border-none px-6 ${!showAllTutorFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    What qualifications do I need to become a tutor?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Tutors must have completed the subject at the level they wish to teach and normally achieve an A or A*. Alternatively, applicants may demonstrate their teaching ability through evidence such as testimonials, teaching videos, or past-paper results.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="t7" className={`border-none px-6 ${!showAllTutorFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    Does Alvey take a commission?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Yes. Alvey takes a 20% commission from tutors' monthly fees.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="t8" className={`border-none px-6 ${!showAllTutorFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    Can tutors choose their availability?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Yes. Tutors can choose and manage their own availability.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="t9" className={`border-none px-6 ${!showAllTutorFaqs ? "hidden" : ""}`}>
                  <AccordionTrigger className="text-sm font-semibold text-left py-5 hover:no-underline hover:text-[#164E5E] dark:hover:text-[#6FD4D8] transition-colors [&>svg]:text-[#164E5E] dark:[&>svg]:text-[#6FD4D8]">
                    What tools does Alvey provide tutors?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-7 pb-5">
                    Alvey provides tools for lesson recordings, student communication, homework uploads, and earnings tracking. An integrated Alvey classroom is also planned.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>

        </motion.div>
      </section>

      <footer className="section-blend border-t bg-white dark:bg-[#08131A] dark:border-slate-800 [--section-blend-color:white] dark:[--section-blend-color:#08131A]">

        <div className="max-w-7xl mx-auto px-8 py-16">

          <div className="grid md:grid-cols-4 gap-12">

            {/* Brand */}

            <div>

              <h2 className="text-3xl font-black text-[#164E5E]">
                Alvey
              </h2>

              <p className="mt-4 text-gray-700 dark:text-gray-300 dark:text-slate-400 leading-7">
                Helping students connect with trusted tutors across every subject.
              </p>

            </div>

            {/* Platform */}

            <div>

              <h3 className="font-bold text-[#164E5E] dark:text-white mb-6">
                Platform
              </h3>

              <div className="space-y-3 text-gray-700 dark:text-gray-300">

                <Link
                  to="/find-a-tutor"
                  search={{
                    level: "",
                    subject: "",
                    track: "igcse",
                  }}
                  className="block hover:text-[#3D7F8F] dark:hover:text-[#6FD4D8] transition-colors"
                >
                  Find Tutor
                </Link>

                <Link
                  to="/apply"
                  search={{ track: undefined }}
                  className="block hover:text-[#3D7F8F] dark:hover:text-[#6FD4D8] transition-colors"
                >
                  Become Tutor
                </Link>

              </div>

            </div>

            {/* Support */}

            <div>

              <h3 className="font-bold text-[#164E5E] mb-6">
                Support
              </h3>

              <div className="space-y-3 text-gray-700 dark:text-gray-300">

                <Link
                  to="/contact"
                  className="block hover:text-[#3D7F8F] dark:hover:text-[#6FD4D8] transition-colors"
                >
                  Contact Us
                </Link>

                <a
                  href="mailto:support@alvey.study"
                  className="block hover:text-[#3D7F8F] dark:hover:text-[#6FD4D8] transition-colors"
                >
                  support@alvey.study
                </a>

                <Link
                  to="/privacy-policy"
                  className="block hover:text-[#3D7F8F] dark:hover:text-[#6FD4D8] transition-colors"
                >
                  Privacy Policy
                </Link>

                <Link
                  to="/terms-of-service"
                  className="block hover:text-[#3D7F8F] dark:hover:text-[#6FD4D8] transition-colors"
                >
                  Terms of Service
                </Link>

                <Link
                  to="/credits"
                  className="block hover:text-[#3D7F8F] dark:hover:text-[#6FD4D8] transition-colors"
                >
                  Credits
                </Link>

              </div>

            </div>

            {/* Social */}

            <div>

              <h3 className="font-bold text-[#164E5E] mb-6">
                Follow Us
              </h3>

              <div className="space-y-3 text-gray-700 dark:text-gray-300">

                <a
                  href="https://www.instagram.com/alveyofficial/"
                  target="_blank"
                  rel="noreferrer"
                  className="block hover:text-[#3D7F8F] dark:hover:text-[#6FD4D8] transition-colors"
                >
                  Instagram
                </a>

                <a
                  href="https://www.tiktok.com/@alveyofficialtt"
                  target="_blank"
                  rel="noreferrer"
                  className="block hover:text-[#3D7F8F] dark:hover:text-[#6FD4D8] transition-colors"
                >
                  TikTok
                </a>

                <a
                  href="https://www.linkedin.com/company/alveyofficial"
                  target="_blank"
                  rel="noreferrer"
                  className="block hover:text-[#3D7F8F] dark:hover:text-[#6FD4D8] transition-colors"
                >
                  LinkedIn
                </a>

              </div>

            </div>

          </div>

          <hr className="my-10 border-gray-200" />

          <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-gray-700 dark:text-gray-300 text-sm">

            <p>
              © {new Date().getFullYear()} Alvey. All rights reserved.
            </p>

          </div>

        </div>

      </footer>
    </div >
  );
}

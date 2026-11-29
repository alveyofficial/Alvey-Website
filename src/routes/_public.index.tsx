import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { DataStore, type PlatformReview } from "@/lib/data-store";
import { seoMeta, seoLinks, jsonLdScript, websiteSchema, organizationSchema, serviceSchema } from "@/lib/seo";
import { motion } from "framer-motion";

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
    description: "IGCSE and GCSE curriculum subjects",
    slug: "IGCSE",
  },
  {
    name: "A-Levels",
    description: "AS and A-Level curriculum subjects",
    slug: "A-Level",
  },
  {
    name: "Effat College",
    description: "Bachelor's-level subjects at Effat College",
    slug: "University",
  },
];

const normalizeAcademicLevel = (value: string) => {
  const normalized = value.trim().toLowerCase().replace(/[^a-z]/g, "");

  if (["igcse", "gcse"].includes(normalized)) return "IGCSE";
  if (["alevel", "alevels", "asalevel", "asalevels", "aslevel"].includes(normalized)) return "A-Levels";
  if (["university", "effatcollege"].includes(normalized)) return "Effat College";

  return null;
};
type Level = {
  name: string;
  description: string;
  slug: string;
};
function Index() {
  const [platformReviews, setPlatformReviews] = useState<PlatformReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const reviewsScrollRef = useRef<HTMLDivElement | null>(null);
  const [levels, setLevels] = useState<Level[]>([]);
  const [levelsLoading, setLevelsLoading] = useState(true);
  const [showAllStudentFaqs, setShowAllStudentFaqs] = useState(false);
  const [showAllTutorFaqs, setShowAllTutorFaqs] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const docs = await DataStore.getSubjectCategories();
        console.log(docs);
        if (docs.length > 0) {
          const categories = docs
            .map((doc) => {
              const supportedLevel = normalizeAcademicLevel(doc.name);
              if (!supportedLevel) return null;

              return {
                name: supportedLevel,
                description: doc.description,
                slug:
                  supportedLevel === "A-Levels"
                    ? "A-Level"
                    : supportedLevel === "Effat College"
                      ? "University"
                      : "IGCSE",
              };
            })
            .filter((level): level is Level => level !== null)
            .filter((level, index, all) =>
              all.findIndex((candidate) => candidate.name === level.name) === index
            );

          setLevels(
            FALLBACK_LEVELS.map((fallback) => {
              const existing = categories.find(
                (category) => category.name === fallback.name
              );

              return existing
                ? { ...fallback, description: existing.description || fallback.description }
                : fallback;
            })
          );
        } else {
          setLevels(FALLBACK_LEVELS);
        }
      } catch {
        setLevels(FALLBACK_LEVELS);
      } finally {
        setLevelsLoading(false);
      }
    })();
  }, []);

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
h-12 sm:h-14
w-full sm:w-auto
px-7 sm:px-10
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
                  search={{ level: "", subject: "", track: "igcse" }}
                >
                  Find Tutor
                </Link>
              </Button>

              <Button
                asChild
                variant="outline"
                className="
h-12 sm:h-14
w-full sm:w-auto
px-7 sm:px-10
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
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8 }}
            className="relative hidden lg:flex items-center justify-center"
          >
            <div>
              <img
                src="/logo.webp"
                className="w-64 md:w-80 lg:w-[490px] object-contain drop-shadow-[0_30px_50px_rgba(22,78,94,.25)] animate-float dark:[filter:brightness(0)_saturate(100%)_invert(90%)_sepia(30%)_saturate(684%)_hue-rotate(145deg)_brightness(102%)_contrast(101%)]"
              />
            </div>
          </motion.div>

        </div>

      </section>

      {/* Effat University Section */}
      <section className="py-16 px-4">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={fadeInUp}
            className="rounded-3xl bg-gradient-to-br from-[#164E5E] to-[#3D7F8F] p-10 md:p-14 text-white shadow-xl"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8">
              <div className="space-y-4 max-w-2xl">
                <span className="inline-flex items-center rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-widest">
                  Now Available
                </span>
                <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight leading-tight">
                  Tutoring for Effat University Students
                </h2>
                <p className="text-white/80 text-base md:text-lg leading-relaxed">
                  Get matched with verified tutors who know your exact courses — sessions priced in SAR.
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

      {/* Statistics Section */}
      <section className="section-blend py-20 bg-white dark:bg-[#08131A] [--section-blend-color:white] dark:[--section-blend-color:#08131A]">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={staggerContainer}
          className="max-w-7xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[
            {
              value: `${stats.tutors}`,
              label: "Tutors",
            },
            {
              value: `${stats.members}`,
              label: "Members",
            },
            {
              value: `${stats.subjects}`,
              label: "Subjects",
            },
            {
              value: stats.rating > 0 ? `${stats.rating}/5` : "No reviews",
              label: "Average Rating",
            },
          ].map((stat, i) => (
            <motion.div key={i} variants={fadeInUp} className="space-y-2">
              <div className="text-5xl font-extrabold text-[#164E5E] dark:text-[#6FD4D8]">{stat.value}</div>
              <div className="text-sm font-semibold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                {stat.label}
              </div>
            </motion.div>
          ))}
        </motion.div>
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
          <h2 className="text-4xl font-bold mb-4 tracking-tight">Browse by Academic Level</h2>
          <p className="text-lg text-muted-foreground">
            Find specialists for your specific educational journey
          </p>
        </motion.div>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-50px" }}
          variants={staggerContainer}
          className="flex flex-wrap justify-center gap-4 md:gap-6"
        >
          {levelsLoading
            ? Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-24 w-full sm:w-[calc(50%-0.5rem)] md:w-[calc(25%-1.125rem)] max-w-sm rounded-2xl bg-muted animate-pulse"
              />
            ))
            : levels.map((level) => (
              <motion.div
                key={level.name}
                variants={fadeInUp}
                whileHover={{ y: -5 }}
                className="w-full sm:w-[calc(50%-0.5rem)] md:w-[280px] lg:w-[300px] max-w-sm flex"
              >
                {level.slug.toLowerCase() === "university" ? (
                  <Link
                    to="/find-a-tutor"
                    search={{ track: "effat", level: undefined, subject: undefined }}
                    className="w-full"
                  >
                    <Card
                      className="h-full w-full rounded-3xl border border-[#262345] border-b-[3px] border-b-[#D1D5DB] dark:border-b-[#1F2937] bg-white dark:bg-slate-900 shadow-md hover:bg-gradient-to-br hover:from-[#164E5E] hover:to-[#3D7F8F] hover:text-white hover:shadow-2xl hover:-translate-y-2 transition-all duration-300"
                    >
                      <CardContent className="py-8 px-6 flex flex-col items-center text-center">
                        <h3 className="font-semibold text-lg">
                          {level.name}
                        </h3>

                        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 transition-colors">
                          {level.description}
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                ) : (
                  <Link
                    to="/find-a-tutor"
                    search={{
                      level: level.slug,
                      subject: "",
                      track: "igcse",
                    }}
                    className="w-full"
                  >
                    <Card
                      className="h-full w-full rounded-3xl border border-[#262345] border-b-[3px] border-b-[#D1D5DB] dark:border-b-[#1F2937] bg-white dark:bg-slate-900 shadow-md hover:bg-gradient-to-br hover:from-[#164E5E] hover:to-[#3D7F8F] hover:text-white hover:shadow-2xl hover:-translate-y-2 transition-all duration-300"
                    >
                      <CardContent className="py-8 px-6 flex flex-col items-center text-center">
                        <h3 className="font-semibold text-lg">
                          {level.name}
                        </h3>

                        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 transition-colors">
                          {level.description}
                        </p>
                      </CardContent>
                    </Card>
                  </Link>
                )}
              </motion.div>
            ))}
        </motion.div>
      </section>

      {/* How it Works */}
      <section className="section-blend py-32 bg-white dark:bg-[#08131A] [--section-blend-color:white] dark:[--section-blend-color:#08131A]">

        <div className="max-w-7xl mx-auto px-8">

          <div className="text-center mb-20">
            <h2 className="text-5xl font-black text-[#164E5E]">
              How Alvey works
            </h2>

            <p className="mt-5 text-xl text-gray-700 dark:text-gray-300">
              Getting started takes less than five minutes.
            </p>
          </div>

          <div className="grid lg:grid-cols-4 gap-8">

            {[
              {
                num: "01",
                title: "Browse",
                desc: "Search tutors by subject and level. Its easy.. Trust me!"
              },
              {
                num: "02",
                title: "Compare",
                desc: "Read tutor profiles and reviews. Be judgy, its fun!"
              },
              {
                num: "03",
                title: "Connect",
                desc: "Contact us and schedule a demo. Test us and the tutor.."
              },
              {
                num: "04",
                title: "Flex",
                desc: "Now that you easily got a tutor, Flex to your friends know about us!"
              }
            ].map((step) => (
              <Card
                key={step.num}
                className="rounded-3xl border-0 bg-white dark:bg-slate-900 shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-3">

                <CardContent className="p-10">

                  <p className="text-5xl font-black text-[#3D7F8F] dark:text-[#6FD4D8]">
                    {step.num}
                  </p>

                  <h3 className="mt-6 text-2xl font-bold text-[#164E5E]">
                    {step.title}
                  </h3>

                  <p className="mt-4 text-gray-700 dark:text-gray-300 leading-7">
                    {step.desc}
                  </p>

                </CardContent>

              </Card>
            ))}

          </div>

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

                      {/* Review body */}
                      {review.body && (
                        <p className="mt-7 text-lg leading-8 font-medium text-[#263B42] dark:text-gray-200">
                          “{review.body}”
                        </p>
                      )}

                      {/* Author */}
                      <div className="mt-auto pt-8 flex items-center gap-3">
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
                      </div>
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

            {/* Text */}
            <div className="max-w-2xl">
              <h2 className="text-3xl font-bold tracking-tight text-[#164E5E] dark:text-white sm:text-4xl">
                Your next step starts with the right tutor.
              </h2>
              <p className="text-white/80 text-xl mt-6 max-w-2xl mx-auto">
                Students and parents across the region trust Alvey for structured, stress-free tutoring.
              </p>
            </div>

            {/* Actions */}
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row lg:min-w-[380px] lg:justify-end">
              <Button
                asChild
                className="h-12 rounded-lg bg-[#164E5E] px-7 font-semibold text-white shadow-sm transition-colors hover:bg-[#205F70] dark:bg-[#6FD4D8] dark:text-[#08131A] dark:hover:bg-[#8BE4E7]"
              >
                <Link
                  to="/find-a-tutor"
                  search={{ level: "", subject: "" }}
                >
                  <Link
                    to="/find-a-tutor"
                    search={{ level: "", subject: "", track: "igcse" }}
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

              </div>

              <Button
                asChild
                variant="outline"
                className="h-12 rounded-lg border-[#164E5E]/30 bg-white px-7 font-semibold text-[#164E5E] transition-colors hover:border-[#164E5E] hover:bg-[#EAF3F5] dark:border-[#6FD4D8]/40 dark:bg-transparent dark:text-[#6FD4D8] dark:hover:bg-[#6FD4D8]/10"
              >
                <Link to="/apply">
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
                className="mb-3 px-1 text-sm text-[#164E5E] dark:text-[#6FD4D8] hover:underline"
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
                className="mb-3 px-1 text-sm text-[#164E5E] dark:text-[#6FD4D8] hover:underline"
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

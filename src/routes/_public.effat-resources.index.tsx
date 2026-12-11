import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, GraduationCap, Building2, Palette, Users } from "lucide-react";
import { seoMeta, seoLinks } from "@/lib/seo";

export const Route = createFileRoute("/_public/effat-resources/")({
  head: () => ({
    meta: seoMeta({
      title: "Effat University Resources — Alvey",
      description: "Free study resources for Effat University students across all 4 colleges.",
      path: "/effat-resources",
    }),
    links: seoLinks("/effat-resources"),
  }),
  component: EffatResourcesIndex,
});

export const EFFAT_COLLEGES = [
  {
    slug: "College of Business",
    name: "College of Business",
    description: "Finance, Management, Accounting, Marketing and more",
    icon: Building2,
  },
  {
    slug: "College of Engineering",
    name: "College of Engineering",
    description: "Computer Science, Electrical, Civil and more",
    icon: GraduationCap,
  },
  {
    slug: "College of Architecture & Design",
    name: "College of Architecture & Design",
    description: "Architecture, Interior Design, Visual Communication",
    icon: Palette,
  },
  {
    slug: "College of Humanities",
    name: "College of Humanities",
    description: "Languages, Psychology, Social Sciences and more",
    icon: Users,
  },
];

function EffatResourcesIndex() {
  return (
    <main className="flex-1">
      {/* Header */}
      <section className="bg-gradient-to-r from-[#164E5E] to-[#3D7F8F] py-16 border-b border-[#164E5E]/30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-white text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-widest mb-4">
            <BookOpen className="h-3.5 w-3.5" />
            Effat University
          </div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight">Study Resources</h1>
          <p className="mt-4 text-white/80 text-lg max-w-xl mx-auto">
            Free course materials for Effat University students. Select your college to browse
            available resources.
          </p>
        </div>
      </section>

      {/* College cards */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
        <div className="alvey-card-grid grid sm:grid-cols-2 gap-6">
          {EFFAT_COLLEGES.map((college) => {
            const Icon = college.icon;
            return (
              <Link
                key={college.slug}
                to="/effat-resources/$college"
                params={{ college: encodeURIComponent(college.slug) }}
                className="group block"
              >
                <div className="alvey-interactive-card overflow-hidden">
                  <div className="p-8 flex items-center gap-4">
                    <div className="alvey-card-icon rounded-2xl bg-[#164E5E]/10 p-3 shrink-0 text-[#164E5E] dark:text-[#7FB4BE]">
                      <Icon className="h-7 w-7" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold leading-tight text-foreground">
                        {college.name}
                      </h2>
                      <p className="text-muted-foreground text-sm mt-1">{college.description}</p>
                    </div>
                  </div>
                  <div className="p-5 flex items-center justify-between text-sm text-muted-foreground">
                    <span>Browse course resources</span>
                    <span className="alvey-card-action text-lg text-[#164E5E] dark:text-[#7FB4BE]">
                      →
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}

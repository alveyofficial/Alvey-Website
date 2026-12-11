import { createFileRoute, useSearch, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { getCurrentUser, storage } from "@/integrations/firebase/client";
import { Loader2, X, Plus, ArrowLeft, CheckCircle2, GraduationCap, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { seoMeta, seoLinks } from "@/lib/seo";
import { normalizeCourseCode } from "@/lib/data-store";
import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";

export const Route = createFileRoute("/_public/apply")({
  validateSearch: (search: Record<string, unknown>) => ({
    track: typeof search.track === "string" ? search.track : undefined,
  }),
  head: () => ({
    meta: seoMeta({
      title: "Apply as a Tutor",
      description:
        "Join the Alvey tutoring platform as a private tutor and find students online! Apply with your academic credentials, subject specialties, and teaching experience.",
      path: "/apply",
    }),
    links: seoLinks("/apply"),
  }),
  component: Apply,
});

type View = "chooser" | "igcse" | "effat";

// ── Effat course block ────────────────────────────────────────────────────────
interface CourseBlock {
  courseCode: string;
  courseTitle: string;
  college: string;
  gradeAchieved: string;
  professorName: string;
  proofFile: File | null;
  proofUrl: string | null;
  uploading: boolean;
}

function emptyBlock(): CourseBlock {
  return {
    courseCode: "",
    courseTitle: "",
    college: "",
    gradeAchieved: "",
    professorName: "",
    proofFile: null,
    proofUrl: null,
    uploading: false,
  };
}

const EFFAT_COLLEGES = [
  "College of Business",
  "College of Engineering",
  "College of Architecture & Design",
  "College of Humanities",
];

const GRADES = ["A+", "A", "B+", "B", "B-", "C+", "C"];

// ── Main component ────────────────────────────────────────────────────────────
function Apply() {
  const searchParams = useSearch({ from: "/_public/apply" });
  const navigate = useNavigate();
  const [authChecked, setAuthChecked] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    getCurrentUser().then((user) => {
      setIsLoggedIn(!!user);
      setAuthChecked(true);
    });
  }, []);

  const [view, setView] = useState<View>(() => {
    if (searchParams.track === "effat") return "effat";
    if (searchParams.track === "igcse") return "igcse";
    return "chooser";
  });

  const [igcseSuccess, setIgcseSuccess] = useState(false);
  const [effatSuccess, setEffatSuccess] = useState(false);

  // ── Shared personal fields (survive back/forth between tracks) ──────────────
  const [sharedEmail, setSharedEmail] = useState("");
  const [sharedFullName, setSharedFullName] = useState("");
  const [sharedDateOfBirth, setSharedDateOfBirth] = useState("");
  const [sharedLanguagesSpoken, setSharedLanguagesSpoken] = useState("");
  const [sharedTeachingExperience, setSharedTeachingExperience] = useState("");
  const [sharedBio, setSharedBio] = useState("");
  const [sharedAgreedToTerms, setSharedAgreedToTerms] = useState(false);

  // ── IGCSE-specific fields ───────────────────────────────────────────────────
  const [igcsePhoneNumber, setIgcsePhoneNumber] = useState("");
  const [igcseDiscordUsername, setIgcseDiscordUsername] = useState("");
  const [igcseHighestQualification, setIgcseHighestQualification] = useState("");
  const [igcseHighestQualificationLink, setIgcseHighestQualificationLink] = useState("");
  const [igcseCountryOfResidence, setIgcseCountryOfResidence] = useState("");
  const [igcseSubjectName, setIgcseSubjectName] = useState("");
  const [igcseSubjectCode, setIgcseSubjectCode] = useState("");
  const [igcseExamBoard, setIgcseExamBoard] = useState("");
  const [igcseTeachingLevel, setIgcseTeachingLevel] = useState("");
  const [igcseExamResultSummary, setIgcseExamResultSummary] = useState("");
  const [igcseResultDocumentLink, setIgcseResultDocumentLink] = useState("");
  const [igcseTeachingFormat, setIgcseTeachingFormat] = useState("online");
  const [igcseOneOnOneRateUsd, setIgcseOneOnOneRateUsd] = useState("0");
  const [igcseGroupRateUsd, setIgcseGroupRateUsd] = useState("0");
  const [igcseMaxGroupStudents, setIgcseMaxGroupStudents] = useState("0");
  const [igcseWeeklyClassesPerStudent, setIgcseWeeklyClassesPerStudent] = useState("0");
  const [igcseClassDurationMinutes, setIgcseClassDurationMinutes] = useState("60");
  const [igcseTestimonial, setIgcseTestimonial] = useState("");
  const [igcseVideoLink, setIgcseVideoLink] = useState("");

  // ── Effat-specific fields ───────────────────────────────────────────────────
  const [effatWhatsappNumber, setEffatWhatsappNumber] = useState("");
  const [effatEmail, setEffatEmail] = useState("");
  const [effatEmailError, setEffatEmailError] = useState("");
  const [effatCourses, setEffatCourses] = useState<CourseBlock[]>([emptyBlock()]);
  const [effatSarRate, setEffatSarRate] = useState("");
  const [effatOpenToGroups, setEffatOpenToGroups] = useState(false);
  const [effatGroupSarRate, setEffatGroupSarRate] = useState("");

  if (!authChecked) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-32 text-center">
        <div className="mx-auto h-10 w-10 rounded-full border-4 border-[#164E5E]/20 border-t-[#164E5E] animate-spin" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="max-w-xl mx-auto px-4 py-32 text-center space-y-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="h-16 w-16 rounded-full bg-[#164E5E]/10 flex items-center justify-center mx-auto mb-6">
            <GraduationCap className="h-8 w-8 text-[#164E5E]" />
          </div>
          <h1 className="text-3xl font-extrabold mb-3 tracking-tight">Sign in to apply</h1>
          <p className="text-muted-foreground mb-8">
            You need to be signed in to submit a tutor application.
          </p>
          <Button
            className="h-12 px-10 rounded-full bg-[#164E5E] hover:bg-[#3D7F8F] text-white font-semibold"
            onClick={() => navigate({ to: "/auth" })}
          >
            Sign In
          </Button>
        </motion.div>
      </div>
    );
  }

  if (igcseSuccess) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-32 text-center">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
          <h1 className="text-4xl font-bold mb-6 text-emerald-600 dark:text-emerald-500">
            Application Submitted!
          </h1>
          <p className="text-xl text-muted-foreground mb-8">
            Thank you for your interest in joining Alvey. We will review your application and get
            back to you soon.
          </p>
        </motion.div>
      </div>
    );
  }

  if (effatSuccess) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-32 text-center">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
          <div className="flex justify-center mb-6">
            <div className="h-16 w-16 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <h1 className="text-4xl font-bold mb-6 text-emerald-600 dark:text-emerald-500">
            Effat Application Submitted!
          </h1>
          <p className="text-xl text-muted-foreground mb-8">
            Your Effat tutor application has been submitted! We'll review your courses and get back
            to you on WhatsApp.
          </p>
        </motion.div>
      </div>
    );
  }

  if (view === "chooser") {
    return <TrackChooser onSelect={setView} />;
  }

  if (view === "igcse") {
    return (
      <IgcseForm
        onBack={() => setView("chooser")}
        onSuccess={() => setIgcseSuccess(true)}
        // shared
        email={sharedEmail}
        setEmail={setSharedEmail}
        fullName={sharedFullName}
        setFullName={setSharedFullName}
        dateOfBirth={sharedDateOfBirth}
        setDateOfBirth={setSharedDateOfBirth}
        languagesSpoken={sharedLanguagesSpoken}
        setLanguagesSpoken={setSharedLanguagesSpoken}
        teachingExperience={sharedTeachingExperience}
        setTeachingExperience={setSharedTeachingExperience}
        bio={sharedBio}
        setBio={setSharedBio}
        agreedToTerms={sharedAgreedToTerms}
        setAgreedToTerms={setSharedAgreedToTerms}
        // igcse-specific
        phoneNumber={igcsePhoneNumber}
        setPhoneNumber={setIgcsePhoneNumber}
        discordUsername={igcseDiscordUsername}
        setDiscordUsername={setIgcseDiscordUsername}
        highestQualification={igcseHighestQualification}
        setHighestQualification={setIgcseHighestQualification}
        highestQualificationLink={igcseHighestQualificationLink}
        setHighestQualificationLink={setIgcseHighestQualificationLink}
        countryOfResidence={igcseCountryOfResidence}
        setCountryOfResidence={setIgcseCountryOfResidence}
        subjectName={igcseSubjectName}
        setSubjectName={setIgcseSubjectName}
        subjectCode={igcseSubjectCode}
        setSubjectCode={setIgcseSubjectCode}
        examBoard={igcseExamBoard}
        setExamBoard={setIgcseExamBoard}
        teachingLevel={igcseTeachingLevel}
        setTeachingLevel={setIgcseTeachingLevel}
        examResultSummary={igcseExamResultSummary}
        setExamResultSummary={setIgcseExamResultSummary}
        resultDocumentLink={igcseResultDocumentLink}
        setResultDocumentLink={setIgcseResultDocumentLink}
        teachingFormat={igcseTeachingFormat}
        setTeachingFormat={setIgcseTeachingFormat}
        oneOnOneRateUsd={igcseOneOnOneRateUsd}
        setOneOnOneRateUsd={setIgcseOneOnOneRateUsd}
        groupRateUsd={igcseGroupRateUsd}
        setGroupRateUsd={setIgcseGroupRateUsd}
        maxGroupStudents={igcseMaxGroupStudents}
        setMaxGroupStudents={setIgcseMaxGroupStudents}
        weeklyClassesPerStudent={igcseWeeklyClassesPerStudent}
        setWeeklyClassesPerStudent={setIgcseWeeklyClassesPerStudent}
        classDurationMinutes={igcseClassDurationMinutes}
        setClassDurationMinutes={setIgcseClassDurationMinutes}
        testimonial={igcseTestimonial}
        setTestimonial={setIgcseTestimonial}
        videoLink={igcseVideoLink}
        setVideoLink={setIgcseVideoLink}
      />
    );
  }

  return (
    <EffatForm
      onBack={() => setView("chooser")}
      onSuccess={() => setEffatSuccess(true)}
      // shared
      email={sharedEmail}
      setEmail={setSharedEmail}
      fullName={sharedFullName}
      setFullName={setSharedFullName}
      dateOfBirth={sharedDateOfBirth}
      setDateOfBirth={setSharedDateOfBirth}
      languagesSpoken={sharedLanguagesSpoken}
      setLanguagesSpoken={setSharedLanguagesSpoken}
      teachingExperience={sharedTeachingExperience}
      setTeachingExperience={setSharedTeachingExperience}
      bio={sharedBio}
      setBio={setSharedBio}
      agreedToTerms={sharedAgreedToTerms}
      setAgreedToTerms={setSharedAgreedToTerms}
      // effat-specific
      whatsappNumber={effatWhatsappNumber}
      setWhatsappNumber={setEffatWhatsappNumber}
      effatEmail={effatEmail}
      setEffatEmail={setEffatEmail}
      effatEmailError={effatEmailError}
      setEffatEmailError={setEffatEmailError}
      courses={effatCourses}
      setCourses={setEffatCourses}
      sarRate={effatSarRate}
      setSarRate={setEffatSarRate}
      openToGroups={effatOpenToGroups}
      setOpenToGroups={setEffatOpenToGroups}
      groupSarRate={effatGroupSarRate}
      setGroupSarRate={setEffatGroupSarRate}
    />
  );
}

// ── Track chooser ─────────────────────────────────────────────────────────────
function TrackChooser({ onSelect }: { onSelect: (v: "igcse" | "effat") => void }) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-24">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="text-center mb-12"
      >
        <h1 className="text-4xl font-extrabold mb-4 tracking-tight">Apply as a Tutor</h1>
        <p className="text-lg text-muted-foreground">
          Choose the type of tutoring you want to apply for.
        </p>
      </motion.div>

      {/* IGCSE card */}
      <div className="alvey-card-grid grid sm:grid-cols-2 gap-6">
        <button
          onClick={() => onSelect("igcse")}
          className="alvey-interactive-card group w-full text-left bg-card text-foreground p-8"
        >
          <div className="alvey-card-icon h-12 w-12 rounded-2xl bg-[#164E5E]/10 flex items-center justify-center mb-5 text-[#164E5E] dark:text-[#7FB4BE]">
            <GraduationCap className="h-6 w-6" />
          </div>

          <h2 className="text-xl font-bold mb-2">IGCSE / A-Level Tutor</h2>

          <p className="text-muted-foreground text-sm leading-relaxed">
            Teach the subjects you excelled in, IGCSE, AS, and A-Level curricula across Cambridge,
            Edexcel, and AQA.
          </p>

          <div className="alvey-card-action mt-6 text-sm font-semibold text-[#164E5E] dark:text-[#7FB4BE]">
            Apply now →
          </div>
        </button>

        {/* Effat card */}
        <button
          onClick={() => onSelect("effat")}
          className="alvey-interactive-card group w-full text-left bg-card text-foreground p-8"
        >
          <div className="alvey-card-icon h-12 w-12 rounded-2xl bg-[#164E5E]/10 flex items-center justify-center mb-5 text-[#164E5E] dark:text-[#7FB4BE]">
            <BookOpen className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold mb-2">Effat University Tutor</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Help fellow Effat students in courses you aced, sessions booked per-session in SAR, no
            monthly commitments.
          </p>
          <div className="alvey-card-action mt-6 text-sm font-semibold text-[#164E5E] dark:text-[#7FB4BE]">
            Apply now →
          </div>
        </button>
      </div>
    </div>
  );
}

// ── IGCSE form props ──────────────────────────────────────────────────────────
interface IgcseFormProps {
  onBack: () => void;
  onSuccess: () => void;
  // shared
  email: string;
  setEmail: (v: string) => void;
  fullName: string;
  setFullName: (v: string) => void;
  dateOfBirth: string;
  setDateOfBirth: (v: string) => void;
  languagesSpoken: string;
  setLanguagesSpoken: (v: string) => void;
  teachingExperience: string;
  setTeachingExperience: (v: string) => void;
  bio: string;
  setBio: (v: string) => void;
  agreedToTerms: boolean;
  setAgreedToTerms: (v: boolean) => void;
  // igcse-specific
  phoneNumber: string;
  setPhoneNumber: (v: string) => void;
  discordUsername: string;
  setDiscordUsername: (v: string) => void;
  highestQualification: string;
  setHighestQualification: (v: string) => void;
  highestQualificationLink: string;
  setHighestQualificationLink: (v: string) => void;
  countryOfResidence: string;
  setCountryOfResidence: (v: string) => void;
  subjectName: string;
  setSubjectName: (v: string) => void;
  subjectCode: string;
  setSubjectCode: (v: string) => void;
  examBoard: string;
  setExamBoard: (v: string) => void;
  teachingLevel: string;
  setTeachingLevel: (v: string) => void;
  examResultSummary: string;
  setExamResultSummary: (v: string) => void;
  resultDocumentLink: string;
  setResultDocumentLink: (v: string) => void;
  teachingFormat: string;
  setTeachingFormat: (v: string) => void;
  oneOnOneRateUsd: string;
  setOneOnOneRateUsd: (v: string) => void;
  groupRateUsd: string;
  setGroupRateUsd: (v: string) => void;
  maxGroupStudents: string;
  setMaxGroupStudents: (v: string) => void;
  weeklyClassesPerStudent: string;
  setWeeklyClassesPerStudent: (v: string) => void;
  classDurationMinutes: string;
  setClassDurationMinutes: (v: string) => void;
  testimonial: string;
  setTestimonial: (v: string) => void;
  videoLink: string;
  setVideoLink: (v: string) => void;
}

// ── IGCSE form ────────────────────────────────────────────────────────────────
function IgcseForm({
  onBack,
  onSuccess,
  email,
  setEmail,
  fullName,
  setFullName,
  dateOfBirth,
  setDateOfBirth,
  languagesSpoken,
  setLanguagesSpoken,
  teachingExperience,
  setTeachingExperience,
  bio,
  setBio,
  agreedToTerms,
  setAgreedToTerms,
  phoneNumber,
  setPhoneNumber,
  discordUsername,
  setDiscordUsername,
  highestQualification,
  setHighestQualification,
  highestQualificationLink,
  setHighestQualificationLink,
  countryOfResidence,
  setCountryOfResidence,
  subjectName,
  setSubjectName,
  subjectCode,
  setSubjectCode,
  examBoard,
  setExamBoard,
  teachingLevel,
  setTeachingLevel,
  examResultSummary,
  setExamResultSummary,
  resultDocumentLink,
  setResultDocumentLink,
  teachingFormat,
  setTeachingFormat,
  oneOnOneRateUsd,
  setOneOnOneRateUsd,
  groupRateUsd,
  setGroupRateUsd,
  maxGroupStudents,
  setMaxGroupStudents,
  weeklyClassesPerStudent,
  setWeeklyClassesPerStudent,
  classDurationMinutes,
  setClassDurationMinutes,
  testimonial,
  setTestimonial,
  videoLink,
  setVideoLink,
}: IgcseFormProps) {
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreedToTerms) {
      toast.error("You must agree to the commission terms to apply.");
      return;
    }
    if (!highestQualification) {
      toast.error("Please select your highest qualification.");
      return;
    }

    setLoading(true);
    try {
      const languages = languagesSpoken
        .split(",")
        .map((l) => l.trim())
        .filter(Boolean);
      const currentUser = await getCurrentUser();

      const payload = {
        applicantUserId: currentUser?.id ?? null,
        track: "igcse",
        email,
        fullName,
        dateOfBirth,
        phoneNumber,
        discordUsername,
        highestQualification,
        highestQualificationLink: highestQualificationLink || undefined,
        countryOfResidence,
        languagesSpoken: languages.length > 0 ? languages : [languagesSpoken],
        subjectName,
        subjectCode: subjectCode || undefined,
        examBoard: examBoard || undefined,
        teachingLevel,
        examResultSummary,
        resultDocumentLink: resultDocumentLink || undefined,
        teachingExperience,
        teachingFormat,
        oneOnOneRateUsd: parseFloat(oneOnOneRateUsd) || 0,
        groupRateUsd: parseFloat(groupRateUsd) || 0,
        maxGroupStudents: parseInt(maxGroupStudents) || 0,
        weeklyClassesPerStudent: parseInt(weeklyClassesPerStudent) || 0,
        classDurationMinutes: parseInt(classDurationMinutes) || 60,
        testimonial: testimonial || undefined,
        videoLink: videoLink || undefined,
        bio: bio || undefined,
        agreedToTerms,
        status: "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isDeleted: false,
      };

      // Submit via server API endpoint (admin SDK writes to tutor_applications)
      const idToken = await (
        await import("firebase/auth")
      ).getIdToken((await import("@/integrations/firebase/client")).auth.currentUser!);
      const res = await fetch("/api/public/tutor-application", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ action: "submit", application: payload }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to submit application");
      }

      onSuccess();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to submit application");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-24">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to track selection
      </button>

      <div className="text-center mb-12">
        <h1 className="text-4xl font-extrabold mb-4 tracking-tight">
          IGCSE / A-Level Tutor Application
        </h1>
        <p className="text-lg text-muted-foreground">
          Thank you for your interest in joining Alvey as a tutor! This form will collect your
          teaching details as part of the application process.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-12">
        {/* Section 1: Personal Details */}
        <div className="bg-card border rounded-2xl p-8 shadow-sm space-y-6">
          <h2 className="text-2xl font-semibold border-b pb-4">1. Personal Details</h2>
          <div className="space-y-4">
            <div>
              <Label>
                Email <span className="text-destructive">*</span>
              </Label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <Label>
                What is your full name? <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                To be shown on your profile once you're accepted as a tutor.
              </p>
              <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <Label>
                What is your date of birth? <span className="text-destructive">*</span>
              </Label>
              <Input
                type="date"
                required
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
              />
            </div>
            <div>
              <Label>
                What is your phone number? <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                To help us contact you in case you aren't responding on discord.
              </p>
              <Input
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </div>
            <div>
              <Label>
                What is your discord username? <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                Kindly try not to change your username after submitting this form.
              </p>
              <Input
                required
                value={discordUsername}
                onChange={(e) => setDiscordUsername(e.target.value)}
              />
            </div>
            <div>
              <Label>
                What is your highest qualification? <span className="text-destructive">*</span>
              </Label>
              <Select value={highestQualification} onValueChange={setHighestQualification}>
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="Select qualification" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="High School / IGCSE / O Levels">
                    High School / IGCSE / O Levels
                  </SelectItem>
                  <SelectItem value="A Levels / AS Levels">A Levels / AS Levels</SelectItem>
                  <SelectItem value="Bachelor's Degree">Bachelor's Degree</SelectItem>
                  <SelectItem value="Master's Degree">Master's Degree</SelectItem>
                  <SelectItem value="PhD / Doctorate">PhD / Doctorate</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>
                Please add a link to a picture or screenshot of your highest qualification (PDF or
                Image link)
              </Label>
              <Input
                type="url"
                placeholder="https://..."
                value={highestQualificationLink}
                onChange={(e) => setHighestQualificationLink(e.target.value)}
              />
            </div>
            <div>
              <Label>
                Which country are you currently based in?{" "}
                <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                To help us identify your time zone.
              </p>
              <Input
                required
                value={countryOfResidence}
                onChange={(e) => setCountryOfResidence(e.target.value)}
              />
            </div>
            <div>
              <Label>
                Which languages do you speak fluently? <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                To help us understand your language proficiency (comma separated).
              </p>
              <Input
                required
                placeholder="English, Spanish"
                value={languagesSpoken}
                onChange={(e) => setLanguagesSpoken(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Subject Details */}
        <div className="bg-card border rounded-2xl p-8 shadow-sm space-y-6">
          <h2 className="text-2xl font-semibold border-b pb-4">2. Subject Details</h2>
          <p className="text-sm text-muted-foreground mb-4">
            The details of the subject you wish to teach.
          </p>
          <div className="space-y-4">
            <div>
              <Label>
                What subject do you wish to teach? <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">For example: Accounting</p>
              <Input
                required
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
              />
            </div>
            <div>
              <Label>
                What is the subject code? <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">For example: 0452</p>
              <Input
                required
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
              />
            </div>
            <div>
              <Label>
                Which examination board is this subject linked to?{" "}
                <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                For example: Cambridge, Edexcel, AQA, etc.
              </p>
              <Input required value={examBoard} onChange={(e) => setExamBoard(e.target.value)} />
            </div>
            <div>
              <Label>
                What level will you be teaching for this subject?{" "}
                <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                For example: IGCSE, A Level, AS Level, etc.
              </p>
              <Input
                required
                value={teachingLevel}
                onChange={(e) => setTeachingLevel(e.target.value)}
              />
            </div>
            <div>
              <Label>
                Please share the academic result you achieved in this subject and the year and
                session you took the exam. <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                For example: A*/9, May June, 2022 etc
              </p>
              <Input
                required
                value={examResultSummary}
                onChange={(e) => setExamResultSummary(e.target.value)}
              />
            </div>
            <div>
              <Label>
                Please share a link to an image or PDF of your academic results for this subject.
              </Label>
              <Input
                type="url"
                placeholder="https://..."
                value={resultDocumentLink}
                onChange={(e) => setResultDocumentLink(e.target.value)}
              />
            </div>
            <div>
              <Label>
                Can you briefly describe your previous teaching or tutoring experience?{" "}
                <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                Include years of experience, student ages, and levels if possible. If none, please
                mention that.
              </p>
              <Textarea
                required
                className="min-h-[100px]"
                value={teachingExperience}
                onChange={(e) => setTeachingExperience(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Section 3: Classes & Commission */}
        <div className="bg-card border rounded-2xl p-8 shadow-sm space-y-6">
          <h2 className="text-2xl font-semibold border-b pb-4">3. Classes & Commission Policies</h2>
          <p className="text-sm text-muted-foreground mb-4">
            Details of the classes and Alvey's commission policies.
          </p>
          <div className="space-y-6">
            <div>
              <Label>
                Will you be teaching one-on-one, group classes, or both?{" "}
                <span className="text-destructive">*</span>
              </Label>
              <RadioGroup
                value={teachingFormat}
                onValueChange={setTeachingFormat}
                className="mt-2 space-y-2"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="one_on_one" id="fmt-1" />
                  <Label htmlFor="fmt-1">One-on-one</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="group" id="fmt-2" />
                  <Label htmlFor="fmt-2">Group classes</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="both" id="fmt-3" />
                  <Label htmlFor="fmt-3">Both</Label>
                </div>
              </RadioGroup>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label>
                  Rates for One-on-one (USD) <span className="text-destructive">*</span>
                </Label>
                <p className="text-xs text-muted-foreground mb-2">Enter 0 if only group</p>
                <Input
                  type="number"
                  required
                  min="0"
                  step="0.5"
                  value={oneOnOneRateUsd}
                  onChange={(e) => setOneOnOneRateUsd(e.target.value)}
                />
              </div>
              <div>
                <Label>
                  Rates for Group classes (USD) <span className="text-destructive">*</span>
                </Label>
                <p className="text-xs text-muted-foreground mb-2">Enter 0 if only one-on-one</p>
                <Input
                  type="number"
                  required
                  min="0"
                  step="0.5"
                  value={groupRateUsd}
                  onChange={(e) => setGroupRateUsd(e.target.value)}
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <Label>
                  Students per group class <span className="text-destructive">*</span>
                </Label>
                <Input
                  type="number"
                  required
                  min="0"
                  value={maxGroupStudents}
                  onChange={(e) => setMaxGroupStudents(e.target.value)}
                />
              </div>
              <div>
                <Label>
                  Classes per week/month <span className="text-destructive">*</span>
                </Label>
                <Input
                  type="number"
                  required
                  min="0"
                  value={weeklyClassesPerStudent}
                  onChange={(e) => setWeeklyClassesPerStudent(e.target.value)}
                />
              </div>
              <div>
                <Label>
                  Class duration (minutes) <span className="text-destructive">*</span>
                </Label>
                <Input
                  type="number"
                  required
                  min="0"
                  value={classDurationMinutes}
                  onChange={(e) => setClassDurationMinutes(e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label>
                If available, please provide a reference or testimonial from a former student.
              </Label>
              <Textarea value={testimonial} onChange={(e) => setTestimonial(e.target.value)} />
            </div>
            <div>
              <Label>
                Please insert a link of a 10-15 minute video of you teaching your subject.{" "}
                <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                Can be a class recording or a normal recording of you teaching a difficult topic
                (YouTube or Drive link).
              </p>
              <Input
                type="url"
                required
                placeholder="https://..."
                value={videoLink}
                onChange={(e) => setVideoLink(e.target.value)}
              />
            </div>
            <div>
              <Label>
                Please provide a short professional bio about yourself and why a student should
                choose you. <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                This will be included in your ad. (under 60 words)
              </p>
              <Textarea
                required
                className="min-h-[100px]"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>
            <div className="p-6 bg-muted/30 rounded-xl space-y-4 border">
              <h3 className="font-semibold text-lg">Alvey Commission Terms</h3>
              <p className="text-sm text-muted-foreground">
                Alvey keeps a 20% commission from the fees you receive through our platform every
                month. This money is used for maintaining and improving Alvey, including platform
                management, community support and growth, and advertising tutors like you!
              </p>
              <div className="flex items-center space-x-2 pt-2">
                <Checkbox
                  id="terms"
                  checked={agreedToTerms}
                  onCheckedChange={(c) => setAgreedToTerms(c === true)}
                />
                <label
                  htmlFor="terms"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Yes, I agree to the terms
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-6">
          <Button
            type="submit"
            size="lg"
            disabled={loading}
            className="w-full sm:w-auto px-12 text-lg rounded-xl"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Submitting...
              </>
            ) : (
              "Submit Application"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

// ── Effat form props ──────────────────────────────────────────────────────────
interface EffatFormProps {
  onBack: () => void;
  onSuccess: () => void;
  // shared
  email: string;
  setEmail: (v: string) => void;
  fullName: string;
  setFullName: (v: string) => void;
  dateOfBirth: string;
  setDateOfBirth: (v: string) => void;
  languagesSpoken: string;
  setLanguagesSpoken: (v: string) => void;
  teachingExperience: string;
  setTeachingExperience: (v: string) => void;
  bio: string;
  setBio: (v: string) => void;
  agreedToTerms: boolean;
  setAgreedToTerms: (v: boolean) => void;
  // effat-specific
  whatsappNumber: string;
  setWhatsappNumber: (v: string) => void;
  effatEmail: string;
  setEffatEmail: (v: string) => void;
  effatEmailError: string;
  setEffatEmailError: (v: string) => void;
  courses: CourseBlock[];
  setCourses: Dispatch<SetStateAction<CourseBlock[]>>;
  sarRate: string;
  setSarRate: (v: string) => void;
  openToGroups: boolean;
  setOpenToGroups: (v: boolean) => void;
  groupSarRate: string;
  setGroupSarRate: (v: string) => void;
}

// ── Effat form ────────────────────────────────────────────────────────────────
function EffatForm({
  onBack,
  onSuccess,
  email,
  setEmail,
  fullName,
  setFullName,
  dateOfBirth,
  setDateOfBirth,
  languagesSpoken,
  setLanguagesSpoken,
  teachingExperience,
  setTeachingExperience,
  bio,
  setBio,
  agreedToTerms,
  setAgreedToTerms,
  whatsappNumber,
  setWhatsappNumber,
  effatEmail,
  setEffatEmail,
  effatEmailError,
  setEffatEmailError,
  courses,
  setCourses,
  sarRate,
  setSarRate,
  openToGroups,
  setOpenToGroups,
  groupSarRate,
  setGroupSarRate,
}: EffatFormProps) {
  const [loading, setLoading] = useState(false);

  const effatEmailPattern = /@effat\.edu\.sa$|@effatuniversity\.edu\.sa$/i;

  const validateEffatEmail = (val: string) => {
    if (!val) {
      setEffatEmailError("Effat University email is required.");
      return false;
    }
    if (!effatEmailPattern.test(val)) {
      setEffatEmailError("Must be an @effat.edu.sa or @effatuniversity.edu.sa email address.");
      return false;
    }
    setEffatEmailError("");
    return true;
  };

  const updateCourse = (idx: number, field: keyof CourseBlock, value: any) => {
    setCourses((currentCourses) =>
      currentCourses.map((c, i) => (i === idx ? { ...c, [field]: value } : c)),
    );
  };
  const uploadProof = async (idx: number, file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File must be under 5 MB.");
      return;
    }

    updateCourse(idx, "proofFile", file);
    updateCourse(idx, "uploading", true);

    try {
      const user = await getCurrentUser();

      if (!user) {
        throw new Error("User must be signed in to upload proof.");
      }

      const path = `effat_proofs/${user.id}/${crypto.randomUUID()}-${file.name}`;
      const ref = storageRef(storage, path);

      await uploadBytes(ref, file);
      const url = await getDownloadURL(ref);

      updateCourse(idx, "proofUrl", url);
    } catch (err) {
      console.error("Effat proof upload failed:", err);
      toast.error("Upload failed. Please try again.");
    } finally {
      updateCourse(idx, "uploading", false);
    }
  };

  const addCourse = () => {
    if (courses.length < 4) setCourses([...courses, emptyBlock()]);
  };

  const removeCourse = (idx: number) => {
    setCourses(courses.filter((_, i) => i !== idx));
  };

  const sarRateNum = parseFloat(sarRate) || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateEffatEmail(effatEmail)) return;

    const completeCourses = courses.filter(
      (c) => c.courseCode && c.courseTitle && c.college && c.gradeAchieved,
    );
    if (completeCourses.length === 0) {
      toast.error("Please complete at least one course block.");
      return;
    }
    if (completeCourses.some((c) => !c.proofUrl && !c.uploading)) {
      toast.error("Please upload grade proof for each course.");
      return;
    }
    if (completeCourses.some((c) => c.uploading)) {
      toast.error("Please wait for file uploads to finish.");
      return;
    }

    setLoading(true);
    try {
      const languages = languagesSpoken
        .split(",")
        .map((l) => l.trim())
        .filter(Boolean);

      const payload = {
        track: "effat",
        email,
        fullName,
        dateOfBirth,
        whatsappNumber,
        effatEmail,
        languages,
        courses: completeCourses.map((c) => ({
          courseCode: normalizeCourseCode(c.courseCode),
          courseTitle: c.courseTitle,
          college: c.college,
          gradeAchieved: c.gradeAchieved,
          professorName: c.professorName || undefined,
          proofUrl: c.proofUrl,
        })),
        teachingExperience,
        bio: bio || undefined,
        sarRate: sarRateNum,
        openToGroups,
        groupSarRate: openToGroups ? parseFloat(groupSarRate) || 0 : undefined,
        agreedToTerms,
      };

      // Submit via server API endpoint (admin SDK writes to effat_tutor_applications)
      const { getIdToken } = await import("firebase/auth");
      const { auth: _auth } = await import("@/integrations/firebase/client");
      const idToken = await getIdToken(_auth.currentUser!);
      const res = await fetch("/api/public/tutor-application", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ action: "submit", application: payload }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to submit application");
      }

      onSuccess();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to submit application");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-24">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to track selection
      </button>

      <div className="text-center mb-12">
        <div className="inline-flex items-center gap-2 bg-[#164E5E]/10 dark:bg-[#164E5E]/30 text-[#164E5E] dark:text-[#6FD4D8] px-4 py-1.5 rounded-full text-sm font-semibold mb-4">
          <BookOpen className="h-4 w-4" />
          Effat University Tutor
        </div>
        <h1 className="text-4xl font-extrabold mb-4 tracking-tight">Effat Tutor Application</h1>
        <p className="text-lg text-muted-foreground">
          Help fellow Effat students in courses you aced. Sessions are booked per-session, no
          monthly commitments.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-12">
        {/* Section 1: Personal Details */}
        <div className="bg-card border rounded-2xl p-8 shadow-sm space-y-6">
          <h2 className="text-2xl font-semibold border-b pb-4">1. Personal Details</h2>
          <div className="space-y-4">
            <div>
              <Label>
                Email <span className="text-destructive">*</span>
              </Label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <Label>
                Full Name <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                Shown on your profile once accepted.
              </p>
              <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <Label>
                Date of Birth <span className="text-destructive">*</span>
              </Label>
              <Input
                type="date"
                required
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
              />
            </div>
            <div>
              <Label>
                WhatsApp Number <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                We use WhatsApp for tutor coordination.
              </p>
              <Input
                type="tel"
                required
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+966 5X XXX XXXX"
              />
            </div>
            <div>
              <Label>
                Effat University Email <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                Your @effat.edu.sa or @effatuniversity.edu.sa email for verification.
              </p>
              <Input
                type="email"
                required
                value={effatEmail}
                onChange={(e) => {
                  setEffatEmail(e.target.value);
                  setEffatEmailError("");
                }}
                onBlur={(e) => validateEffatEmail(e.target.value)}
                placeholder="student@effat.edu.sa"
                className={effatEmailError ? "border-destructive" : ""}
              />
              {effatEmailError && (
                <p className="text-xs text-destructive mt-1">{effatEmailError}</p>
              )}
            </div>
            <div>
              <Label>
                Languages Spoken <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                Comma separated, e.g. Arabic, English
              </p>
              <Input
                required
                placeholder="Arabic, English"
                value={languagesSpoken}
                onChange={(e) => setLanguagesSpoken(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Course Details */}
        <div className="bg-card border rounded-2xl p-8 shadow-sm space-y-6">
          <h2 className="text-2xl font-semibold border-b pb-4">2. Course Details</h2>
          <p className="text-sm text-muted-foreground">
            Add up to 4 courses you want to tutor. You must have achieved at least a B in each.
          </p>

          <div className="space-y-8">
            {courses.map((course, idx) => (
              <div key={idx} className="border rounded-2xl p-6 space-y-4 relative">
                {courses.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeCourse(idx)}
                    className="absolute top-4 right-4 text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <p className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                  Course {idx + 1}
                </p>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label>
                      Course Code <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      required
                      placeholder="e.g. ACCT 202"
                      value={course.courseCode}
                      onChange={(e) => updateCourse(idx, "courseCode", e.target.value)}
                      onBlur={(e) =>
                        updateCourse(idx, "courseCode", normalizeCourseCode(e.target.value))
                      }
                    />
                  </div>
                  <div>
                    <Label>
                      Course Title <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      required
                      placeholder="e.g. Managerial Accounting"
                      value={course.courseTitle}
                      onChange={(e) => updateCourse(idx, "courseTitle", e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label>
                      College / Department <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={course.college}
                      onValueChange={(v) => updateCourse(idx, "college", v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select college" />
                      </SelectTrigger>
                      <SelectContent>
                        {EFFAT_COLLEGES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>
                      Grade Achieved <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={course.gradeAchieved}
                      onValueChange={(v) => updateCourse(idx, "gradeAchieved", v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select grade" />
                      </SelectTrigger>
                      <SelectContent>
                        {GRADES.map((g) => (
                          <SelectItem key={g} value={g}>
                            {g}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Professor / Instructor (optional)</Label>
                  <Input
                    placeholder="e.g. Dr. Al-Rashidi"
                    value={course.professorName}
                    onChange={(e) => updateCourse(idx, "professorName", e.target.value)}
                  />
                </div>
                <div>
                  <Label>
                    Grade Proof (transcript or result screenshot){" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <p className="text-xs text-muted-foreground mb-2">
                    Open Banner → Student Services → Student Records → Final Grades → select the
                    semester you took the course → screenshot the full page showing your name,
                    student ID, semester, and your grade in the course row. Example: for Financial
                    Accounting, the screenshot should show your name top-right, your student ID, the
                    semester, and the grade (e.g. A+) next to the course. PDF or image, max 5 MB.
                  </p>
                  {course.proofUrl ? (
                    <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      {course.proofFile?.name ?? "Uploaded"}
                    </div>
                  ) : course.uploading ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Uploading...
                    </div>
                  ) : (
                    <Input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) uploadProof(idx, file);
                      }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          {courses.length < 4 && (
            <Button
              type="button"
              variant="outline"
              onClick={addCourse}
              className="rounded-xl gap-2"
            >
              <Plus className="h-4 w-4" />
              Add another course
            </Button>
          )}
        </div>

        {/* Section 3: Teaching Details */}
        <div className="bg-card border rounded-2xl p-8 shadow-sm space-y-6">
          <h2 className="text-2xl font-semibold border-b pb-4">3. Teaching Details</h2>
          <div className="space-y-4">
            <div>
              <Label>
                Teaching / Tutoring Experience <span className="text-destructive">*</span>
              </Label>
              <p className="text-xs text-muted-foreground mb-2">
                Any previous tutoring, study groups, or academic support experience. If none, say
                so.
              </p>
              <Textarea
                required
                className="min-h-[100px]"
                value={teachingExperience}
                onChange={(e) => setTeachingExperience(e.target.value)}
              />
            </div>
            <div>
              <Label>Short Bio (optional)</Label>
              <p className="text-xs text-muted-foreground mb-2">
                Why should a student choose you? Under 60 words.
              </p>
              <Textarea
                className="min-h-[80px]"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Section 4: Rates */}
        <div className="bg-card border rounded-2xl p-8 shadow-sm space-y-6">
          <h2 className="text-2xl font-semibold border-b pb-4">4. Rates</h2>
          <div className="space-y-4">
            <div>
              <Label>
                Hourly Rate (SAR) <span className="text-destructive">*</span>
              </Label>
              <Input
                type="number"
                required
                min="1"
                step="1"
                placeholder="e.g. 60"
                value={sarRate}
                onChange={(e) => setSarRate(e.target.value)}
              />
            </div>

            {/* Live payout preview */}
            {sarRateNum > 0 && (
              <div className="bg-muted/50 rounded-xl p-4 text-sm space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Your listed rate</span>
                  <span className="font-medium">{sarRateNum} SAR/hr</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Platform commission (25%)</span>
                  <span className="font-medium text-destructive">
                    −{Math.floor(sarRateNum * 0.25)} SAR
                  </span>
                </div>
                <div className="border-t pt-1.5 flex justify-between font-bold">
                  <span>You receive per hour</span>
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {Math.floor(sarRateNum * 0.75)} SAR
                  </span>
                </div>
                <p className="text-xs text-muted-foreground pt-1">
                  The 25% commission covers platform maintenance, payment processing, and tutor
                  support.
                </p>
              </div>
            )}

            <div className="flex items-center space-x-2 pt-2">
              <Checkbox
                id="groups"
                checked={openToGroups}
                onCheckedChange={(c) => setOpenToGroups(c === true)}
              />
              <label htmlFor="groups" className="text-sm font-medium">
                I'm open to small group sessions (2–3 students)
              </label>
            </div>

            {openToGroups && (
              <div>
                <Label>
                  Group Rate per person (SAR) <span className="text-destructive">*</span>
                </Label>
                <p className="text-xs text-muted-foreground mb-2">
                  How much do you charge per student for a group session?
                </p>
                <Input
                  type="number"
                  required={openToGroups}
                  min="1"
                  step="1"
                  placeholder="e.g. 40"
                  value={groupSarRate}
                  onChange={(e) => setGroupSarRate(e.target.value)}
                />
                {/* Group payout preview */}
                {parseFloat(groupSarRate) > 0 && (
                  <div className="bg-muted/50 rounded-xl p-4 text-sm space-y-1.5 mt-3">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Group rate per person</span>
                      <span className="font-medium">{parseFloat(groupSarRate)} SAR/hr</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Platform commission (25%)</span>
                      <span className="font-medium text-destructive">
                        −{Math.floor(parseFloat(groupSarRate) * 0.25)} SAR
                      </span>
                    </div>
                    <div className="border-t pt-1.5 flex justify-between font-bold">
                      <span>You receive per person</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {Math.floor(parseFloat(groupSarRate) * 0.75)} SAR
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Section 5: Terms */}
        <div className="bg-card border rounded-2xl p-8 shadow-sm space-y-6">
          <h2 className="text-2xl font-semibold border-b pb-4">5. Terms & Agreement</h2>
          <div className="p-6 bg-muted/30 rounded-xl space-y-4 border">
            <h3 className="font-semibold text-lg">Alvey Effat Tutoring Terms</h3>
            <ul className="text-sm text-muted-foreground space-y-2 list-none">
              <li>
                • Alvey charges a <strong>25% platform commission</strong> on each session.
              </li>
              <li>
                • Payments will be received from the student 100% beforehand, and given to the tutor
                after the session ends.
              </li>
              <li>
                • Attempting to avoid the platform fees by taking students off platform is not
                allowed.
              </li>
            </ul>
            <p className="text-sm text-muted-foreground pt-1">
              Please also review the{" "}
              <a
                href="/terms-of-service"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-foreground"
              >
                Alvey Terms of Service
              </a>{" "}
              and{" "}
              <a
                href="/privacy-policy"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-foreground"
              >
                Privacy Policy
              </a>
              .
            </p>
            <div className="flex items-center space-x-2 pt-2">
              <Checkbox
                id="effat-terms"
                checked={agreedToTerms}
                onCheckedChange={(c) => setAgreedToTerms(c === true)}
              />
              <label
                htmlFor="effat-terms"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                Yes, I agree to Alvey's Effat tutoring terms
              </label>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-6">
          <Button
            type="submit"
            size="lg"
            disabled={loading || !agreedToTerms}
            className="w-full sm:w-auto px-12 text-lg rounded-xl bg-[#164E5E] hover:bg-[#3D7F8F] text-white"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Submitting...
              </>
            ) : (
              "Submit Effat Application"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

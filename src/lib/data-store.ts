/* eslint-disable @typescript-eslint/no-explicit-any, no-empty */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  runTransaction,
  writeBatch,
  serverTimestamp,
  increment,
  onSnapshot,
  QueryConstraint,
  DocumentData,
} from "firebase/firestore";
import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  getBlob,
  deleteObject,
} from "firebase/storage";
import { db, storage, auth, getCurrentUser } from "@/integrations/firebase/client";
import type { UserRole } from "@/lib/user-role";
import type { BlogPostingSlots } from "@/lib/blog-slots";

export interface BlogPostingSlotsConfig extends BlogPostingSlots {
  updatedAt?: string;
}


export interface Tutor {
  id: string;
  authUserId?: string;
  slug: string;

  // Basic information
  name: string;
  phone?: string | null;
  email?: string | null;
  discordUsername?: string | null;
  dateOfBirth?: string | null;
  countryOfResidence?: string | null;

  // Public profile
  avatar_url: string;
  headline: string;
  about: string;

  // Stats
  hourly_rate: number;
  rating_avg: number;
  rating_count: number;
  years_experience: number;

  // Teaching
  languages: string[];
  subjects: string[];
  levels: string[];
  availability: string;

  // Qualification
  highestQualification?: string | null;
  highestQualificationLink?: string | null;
  highestQualificationFileId?: string | null;
  highestQualificationFileName?: string | null;
  highestQualificationFileUrl?: string | null;
  examBoard?: string | null;
  examResultSummary?: string | null;
  resultDocumentLink?: string | null;
  resultDocumentFileId?: string | null;
  resultDocumentFileName?: string | null;
  resultDocumentFileUrl?: string | null;
  teachingExperience?: string | null;
  teachingFormat?: string | null;

  // Pricing
  oneOnOneRateUsd?: number | null;
  groupRateUsd?: number | null;
  maxGroupStudents?: number | null;
  weeklyClassesPerStudent?: number | null;
  classDurationMinutes?: number | null;

  // Public/social
  videoLink?: string | null;
  instagramHandle?: string | null;
  testimonial?: string | null;
  responseTime?: string;

  // Optional profile contact links
  contactUrl?: string | null;
  inquiryUrl?: string | null;

  // Status
  is_featured: boolean;
  is_verified: boolean;
  is_active?: boolean;

  // Effat University track
  tracks?: string[];                    // e.g. ['igcse'] or ['effat'] or ['igcse','effat']
  effatRateSar?: number | null;
  groupEffatRateSar?: number | null;    // per-person group rate in SAR
  groups?: boolean;                      // tutor offers small-group Effat sessions
  courses?: { courseCode: string; courseTitle: string; college: string; gradeAchieved?: string; professorName?: string }[];
  effatEmail?: string | null;           // Effat University email address
  internalNotes?: string | null;        // Admin-only internal notes
}

export interface BlogPost {
  $id?: string;
  $createdAt?: string;
  $updatedAt?: string;

  title: string;
  slug: string;
  content: string;
  image?: string;
  category: string;
  readTime: string;

  status: "draft" | "scheduled" | "published";
  publishedAt?: string;
  scheduledAt?: string;

  authorId: string;
  authorName: string;

  isFeatured: boolean;
}

export interface Review {
  id: string;
  student_name: string;
  rating: number;
  comment: string;
  created_at: string;
  tutor_id: string;
  status: "pending" | "approved" | "rejected";
  tutor_response?: string;
}

export interface PlatformReview {
  id: string;
  authorName: string;
  authorInitials: string;
  title: string;
  body: string;
  rating: number;
  authorid: string;
  isPublic: boolean;
  isDeleted: boolean;
  helpfulCount: number;
  createdAt: string;
  status?: string;
}

export interface Testimonial {
  id: string;
  name: string;
  rating: number;
  comment: string;
  role: string;
  is_featured: boolean;
}

export interface EffatResource {
  id: string;
  courseCode: string;
  courseTitle: string;
  college: string;
  pdfUrl: string;
  pdfPath: string;
  uploadedBy: string;
  createdAt: string;
  description?: string;
}

export interface CMSContent {
  homepage: {
    hero: {
      headline: string;
      subheadline: string;
      ctaPrimary: string;
      ctaSecondary: string;
    };
    stats: {
      tutors: number;
      students: number;
      lessons: number;
      subjects: number;
      rating: number;
    };
  };
  about: {
    mission: string;
    vision: string;
    values: { title: string; description: string }[];
  };
  faqs: { question: string; answer: string; category: string }[];
}


const defaultTutors: Tutor[] = [
  {
    id: "tutor_1",
    slug: "test-tutor",
    name: "Ghost tutor",
    avatar_url:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    headline: "A test tutor, the headline shows here.",
    about:
      "I am not a tutor, this profile is fake. and this section is my about.",
    hourly_rate: 67,
    rating_avg: 6.7,
    rating_count: 69,
    years_experience: 67,
    languages: ["English", "Languages show here"],
    subjects: ["Mathematics", "Subjects show here", "Calculus"],
    levels: ["A-Level", "Levels show here", "IGCSE"],
    is_featured: true,
    is_verified: true,
    availability: "availability shows here",
  },
];

const defaultTestimonials: Testimonial[] = [
  {
    id: "test_1",
    name: "Fake testimonial (Name shows here)",
    rating: 5,
    comment:
      "Dr ghost helped me alot... the message shows here",
    role: "role of the person that wrote this review shows here. usually the student or thier parent",
    is_featured: true,
  },
];

const defaultCMS: CMSContent = {
  homepage: {
    hero: {
      headline: "Find a private tutor and get your A* easier than ever!",
      subheadline:
        "Connect with online tutors for multiple subjects across multiple boards, get the grades you deserve!",
      ctaPrimary: "Find the Perfect Tutor",
      ctaSecondary: "Be the Perfect Tutor",
    },
    stats: {
      tutors: 18,
      students: 4,
      lessons: 0,
      subjects: 20,
      rating: 4.7,
    },
  },
  about: {
    mission:
      "To democratize elite, bespoke education and bridge the gap between world-class educators and ambitious students globally.",
    vision:
      "To become the global standard for premium, high-trust academic mentorship and personal tutoring.",
    values: [
      {
        title: "Academic Rigor",
        description:
          "We hold our tutors and curriculum to the highest global educational standards.",
      },
      {
        title: "Personalized Care",
        description:
          "No two students learn the same way. We structure custom pathways for every mind.",
      },
      {
        title: "Uncompromising Integrity",
        description:
          "Clear, transparent communication, vetted safety, and professional excellence.",
      },
    ],
  },
  faqs: [
    {
      category: "General",
      question: "How does Alvey match students with tutors?",
      answer:
        "We analyze the student's subject requirements, academic level, timezone, and budget, then recommend 3 certified tutors who best fit their criteria. Our team also reviews each connection for optimal alignment.",
    },
    {
      category: "Billing",
      question: "How do payments and lesson scheduling work?",
      answer:
        "Once a tutor is assigned, lesson packages can be purchased. All payments are securely processed, and lessons are logged automatically. Remaining balance is tracked in the Student Portal in real-time.",
    },
    {
      category: "Tutors",
      question: "Are Alvey tutors fully vetted?",
      answer:
        "Absolutely. Every tutor undergoes a strict verification process, including identity verification, academic credential audits, a live teaching interview, and a background check.",
    },
  ],
};

const defaultSubjects = [
  "IGCSE/GCSE Accounting",
  "IGCSE/GCSE Physics",
  "IGCSE/GCSE Maths",
  "IGCSE/GCSE Add Maths",
  "IGCSE/GCSE Computer Science",
  "IGCSE/GCSE Biology",
  "IGCSE/GCSE Arabic",
  "IGCSE/GCSE Art And Design",
  "IGCSE/GCSE Business Studies",
  "IGCSE/GCSE Chemistry",
  "IGCSE/GCSE Combined Coordinate Sciences",
  "IGCSE/GCSE Design And Technology",
  "IGCSE/GCSE Economics",
  "IGCSE/GCSE English Literature",
  "IGCSE/GCSE English Second Language",
  "IGCSE/GCSE Environmental Management",
  "IGCSE/GCSE First Language English",
  "IGCSE/GCSE French",
  "IGCSE/GCSE Geography",
  "IGCSE/GCSE German",
  "IGCSE/GCSE Global Perspectives",
  "IGCSE/GCSE Hindi",
  "IGCSE/GCSE History",
  "IGCSE/GCSE ICT",
  "IGCSE/GCSE Islamiyat",
  "IGCSE/GCSE Malay",
  "IGCSE/GCSE Mandarin Chinese",
  "IGCSE/GCSE Music",
  "IGCSE/GCSE Other Languages",
  "IGCSE/GCSE Pakistan Studies",
  "IGCSE/GCSE Physical Education",
  "IGCSE/GCSE Psychology",
  "IGCSE/GCSE Sociology",
  "IGCSE/GCSE Travel And Tourism",
  "IGCSE/GCSE Urdu",
  "AS/AL Accounting",
  "AS/AL Biology",
  "AS/AL Business",
  "AS/AL Chemistry",
  "AS/AL Computer Science",
  "AS/AL Economics",
  "AS/AL Further Maths",
  "AS/AL History",
  "AS/AL Information Technology",
  "AS/AL Law",
  "AS/AL Maths",
  "AS/AL Other Subjects",
  "AS/AL Physics",
  "AS/AL Psychology",
  "University Chemistry",
  "University Biology",
  "Arabic",
  "Quran",
];
const defaultLevels = [
  "IGCSE",
  "A-Level",
  "University",
];

const KEYS = {
  TUTORS: "tl_tutors",
  TESTIMONIALS: "tl_testimonials",
  CMS: "tl_cms",
  REVIEWS: "tl_reviews",
  APPLICATIONS: "tl_applications",
  RECRUITMENT: "tl_recruitment",
  ASSIGNMENTS: "tl_assignments",
  LESSONS: "tl_lessons",
  NOTIFICATIONS: "tl_notifications",
};

const COLLECTIONS = {
  USERS: "users",
  STUDENTS: "students",
  TUTOR_PROFILES: "tutor_profiles",
  TUTOR_APPLICATIONS: "tutor_applications",
  RECRUITMENT_APPLICATIONS: "volunteer_applications",
  SUBJECTS: "subjects",
  SUBJECT_CATEGORIES: "subject_categories",
  REVIEWS: "tutor_reviews",
  PLATFORM_REVIEWS: "Platform_reviews",
  LESSONS: "lessons",
  NOTIFICATIONS: "notifications",
  PAGES: "pages",
  HOMEPAGE: "homepage_content",
  AUDIT_LOGS: "audit_logs",
  PLATFORM_SETTINGS: "platform_settings",
  NOTIFICATION_PREFERENCES: "notification_preferences",
  DISCORD_LINKS: "discord_links",
  SCHEDULES: "schedules",
  ASSIGNMENTS: "student_tutor_assignments",
  BLOG_POSTS: "blog_posts",
  BLOG_SETTINGS: "blog_settings",
  BOOKINGS: "bookings",
  PAYMENTS: "payments",
  EFFAT_TUTOR_APPLICATIONS: 'effat_tutor_applications',
  COURSE_REQUESTS: 'course_requests',
  EFFAT_RESOURCES: 'effat_resources',
};

export async function grantUserRoleClaim(
  uid: string,
  role: "tutor" | "website" | "recruitment" | "staff_recruitment"
) {
  const adminUser = auth.currentUser;
  if (!adminUser) throw new Error("No authenticated user");

  const idToken = await adminUser.getIdToken();

  const response = await fetch("/api/admin/set-admin-claim", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ uid, grant: true, role }),
  });

  const result = await response.json();
  if (!response.ok) throw new Error(JSON.stringify(result));

  return result;
}

export async function checkTutorClaim() {
  const user = auth.currentUser;
  if (!user) throw new Error("No authenticated user");

  const token = await user.getIdTokenResult(true);

  return {
    uid: user.uid,
    role: token.claims.role,
  };
}

function getLocal<T>(key: string, defaultValue: T): T {
  if (typeof window === "undefined") return defaultValue;
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
}

function setLocal(key: string, data: any) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error("Local storage save error", error);
  }
}

function safeString(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function safeBool(value: unknown): boolean {
  return value === true;
}

function safeNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Converts a tutor's display name into a URL-safe slug.
 * e.g. "Dr. Mohammed Sobhy" → "mohammed-sobhy"
 */
function nameToSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")   // strip punctuation / special chars
    .trim()
    .replace(/\s+/g, "-")            // spaces → hyphens
    .replace(/-+/g, "-");            // collapse repeated hyphens
}

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("")
      .slice(0, 2) || "TL"
  );
}


function avatarFor(name: string): string {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0f172a&color=ffffff&size=256`;
}

// ---------------------------------------------------------------------------
// Query shim — produces the same string format that parseQueryConstraints()
// understands, preserving all call-sites in this file unchanged.
// ---------------------------------------------------------------------------
const Query = {
  equal: (field: string, value: unknown) => `equal("${field}",${JSON.stringify(value)})`,
  orderDesc: (field: string) => `orderDesc("${field}")`,
  orderAsc: (field: string) => `orderAsc("${field}")`,
  limit: (n: number) => `limit(${n})`,
};

// ID shim — Firestore auto-generates IDs, but some call-sites pass ID.unique()
// explicitly. We fall back to a UUID so those paths still work.
const ID = {
  unique: () => crypto.randomUUID(),
};

// ---------------------------------------------------------------------------
// Firestore query helper — converts the Query shim strings into Firestore
// QueryConstraints.
function parseQueryConstraints(queries: string[]): QueryConstraint[] {
  const constraints: QueryConstraint[] = [];
  for (const q of queries) {
    try {
      // equal("field",value)
      const equalMatch = q.match(/^equal\("([^"]+)",(.+)\)$/);
      if (equalMatch) {
        const field = equalMatch[1];
        let val: any;
        try { val = JSON.parse(equalMatch[2]); } catch { val = equalMatch[2]; }
        if (Array.isArray(val)) {
          constraints.push(where(field, "in", val));
        } else {
          constraints.push(where(field, "==", val));
        }
        continue;
      }
      // orderDesc("field")
      const orderDescMatch = q.match(/^orderDesc\("([^"]+)"\)$/);
      if (orderDescMatch) {
        constraints.push(orderBy(orderDescMatch[1], "desc"));
        continue;
      }
      // orderAsc("field")
      const orderAscMatch = q.match(/^orderAsc\("([^"]+)"\)$/);
      if (orderAscMatch) {
        constraints.push(orderBy(orderAscMatch[1], "asc"));
        continue;
      }
      // limit(n)
      const limitMatch = q.match(/^limit\((\d+)\)$/);
      if (limitMatch) {
        constraints.push(limit(Number(limitMatch[1])));
        continue;
      }
    } catch {
      // Ignore unparseable queries
    }
  }
  return constraints;
}

// ---------------------------------------------------------------------------
// Core Firestore CRUD helpers
// ---------------------------------------------------------------------------

async function listDocuments(collectionId: string, queries: string[] = []): Promise<any[]> {
  try {
    const constraints = parseQueryConstraints(queries);
    const colRef = collection(db, collectionId);
    const q = constraints.length > 0 ? query(colRef, ...constraints) : query(colRef);
    const snap = await getDocs(q);

    return snap.docs.map((d) => ({
      $id: d.id,
      id: d.id,
      $createdAt: d.data()._createdAt ?? null,
      ...d.data(),
    }));
  } catch (error) {
    const code = (error as { code?: string })?.code ?? "";
    const isPermissionDenied =
      typeof code === "string" && code.includes("permission-denied");

    // Expected for signed-out visitors on collections restricted by rules —
    // not an actionable error, so don't spam the console or force a token
    // refresh (which adds latency) for it.
    if (isPermissionDenied) {
      console.debug("[DataStore] Firestore read skipped (permission-denied):", {
        collection: collectionId,
        signedIn: !!auth.currentUser,
      });
      return [];
    }

    const user = auth.currentUser;
    let adminClaim: boolean | null = null;

    if (user) {
      try {
        const token = await user.getIdTokenResult(false);
        adminClaim = token.claims.admin === true;
      } catch (tokenError) {
        console.debug("Auth claim diagnostic failed:", tokenError);
      }
    }

    console.debug("[DataStore] Firestore read diagnostic:", {
      collection: collectionId,
      projectId: db.app.options.projectId,
      signedIn: !!user,
      adminClaim,
      errorCode: (error as { code?: string })?.code,
      errorMessage: (error as Error)?.message,
    });

    return [];
  }
}

async function getDocument(collectionId: string, documentId: string): Promise<any | null> {
  try {
    const snap = await getDoc(doc(db, collectionId, documentId));
    if (!snap.exists()) return null;
    return { $id: snap.id, id: snap.id, $createdAt: snap.data()._createdAt ?? null, ...snap.data() };
  } catch {
    return null;
  }
}

async function upsertDocument(collectionId: string, documentId: string, data: Record<string, any>): Promise<any> {
  const docRef = doc(db, collectionId, documentId);
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    await updateDoc(docRef, data);
  } else {
    await setDoc(docRef, { _createdAt: new Date().toISOString(), ...data });
  }
  const updated = await getDoc(docRef);
  return { $id: updated.id, id: updated.id, ...updated.data() };
}

async function deleteDocument(collectionId: string, documentId: string): Promise<void> {
  await deleteDoc(doc(db, collectionId, documentId));
}

async function createDocument(
  collectionId: string,
  data: Record<string, any>,
  documentId?: string,
): Promise<any> {
  const payload = { _createdAt: new Date().toISOString(), ...data };
  if (documentId) {
    const docRef = doc(db, collectionId, documentId);
    await setDoc(docRef, payload);
    return { $id: documentId, id: documentId, ...payload };
  }
  const docRef = await addDoc(collection(db, collectionId), payload);
  return { $id: docRef.id, id: docRef.id, ...payload };
}

export function normalizeCourseCode(code: string): string {
  return code.trim().toUpperCase().replace(/([A-Z]+)\s*(\d.*)/, '$1 $2').trim();
}

function asCourses(value: unknown): { courseCode: string; courseTitle: string; college: string; gradeAchieved?: string; professorName?: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is Record<string, unknown> => v !== null && typeof v === 'object')
    .map(v => ({
      courseCode: normalizeCourseCode(safeString(v.courseCode ?? v.course_code, '')),
      courseTitle: safeString(v.courseTitle ?? v.course_title, ''),
      college: safeString(v.college, '') === 'College of Humanities & Social Sciences'
        ? 'College of Humanities'
        : safeString(v.college, ''),
      gradeAchieved: safeString(v.gradeAchieved ?? v.grade_achieved, '') || undefined,
      professorName: safeString(v.professorName ?? v.professor_name, '') || undefined,
    }));
}

function mapTutorDoc(doc: any): Tutor {
  const name = safeString(
    doc.displayName || doc.name || doc.fullName,
    "Certified Tutor",
  );

  // Prefer an explicit slug stored in Firestore, then fall back to
  // generating one from the tutor's display name so the URL is always
  // human-readable and stable.
  const slug =
    safeString(doc.slug, "") ||
    nameToSlug(name) ||
    (doc.$id as string);

  return {
    id: doc.$id || doc.id,
    authUserId: safeString(doc.authUserId) || undefined,
    slug,

    name,

    avatar_url:
      doc.avatarUrl ||
      avatarFor(doc.displayName || doc.name || "Tutor"),

    headline: safeString(doc.headline),

    about: safeString(
      doc.fullBio || doc.shortBio,
    ),

    hourly_rate: safeNumber(
      doc.hourlyRate ?? doc.hourly_rate,
    ),

    rating_avg: safeNumber(
      doc.rating ?? doc.rating_avg,
    ),

    rating_count: safeNumber(
      doc.reviewCount ?? doc.rating_count,
    ),

    years_experience: safeNumber(
      doc.experienceYears ?? doc.years_experience,
    ),

    languages: asArray(doc.languages || doc.languagesSpoken),
    subjects: asArray(doc.subjects),
    levels: supportedAcademicLevels(doc.levels || doc.teachingLevel),

    availability: safeString(
      doc.availability,
      "Contact tutor",
    ),

    is_featured: safeBool(doc.featured),
    is_verified: safeBool(doc.verified),

    highestQualification: safeString(doc.highestQualification),
    highestQualificationLink: safeString(doc.highestQualificationLink),
    highestQualificationFileId: safeString(doc.highestQualificationFileId),
    highestQualificationFileName: safeString(doc.highestQualificationFileName),
    highestQualificationFileUrl: safeString(doc.highestQualificationFileUrl),

    examBoard: safeString(doc.examBoard),
    examResultSummary: safeString(doc.examResultSummary),

    resultDocumentLink: safeString(doc.resultDocumentLink),
    resultDocumentFileId: safeString(doc.resultDocumentFileId),
    resultDocumentFileName: safeString(doc.resultDocumentFileName),
    resultDocumentFileUrl: safeString(doc.resultDocumentFileUrl),

    teachingExperience: safeString(doc.teachingExperience),
    teachingFormat: safeString(doc.teachingFormat),

    oneOnOneRateUsd: doc.oneOnOneRateUsd == null ? null : safeNumber(doc.oneOnOneRateUsd),
    groupRateUsd: safeNumber(doc.groupRateUsd),
    maxGroupStudents: safeNumber(doc.maxGroupStudents),
    weeklyClassesPerStudent: safeNumber(doc.weeklyClassesPerStudent),
    testimonial: safeString(doc.testimonial),
    responseTime: safeString(doc.responseTime),

    tracks: Array.isArray(doc.tracks) ? doc.tracks.map(String) : ['igcse'],
    effatRateSar: doc.effatRateSar != null ? safeNumber(doc.effatRateSar) : null,
    groupEffatRateSar: doc.groupEffatRateSar != null ? safeNumber(doc.groupEffatRateSar) : null,
    groups: safeBool(doc.groups),
    courses: asCourses(doc.courses),
    effatEmail: safeString(doc.effatEmail) || null,
    internalNotes: safeString(doc.internalNotes) || null,
  };
}


function mapReviewDoc(doc: any): Review {
  return {
    id: doc.$id || doc.id,
    student_name: safeString(doc.authorName || doc.student_name, "Anonymous Student"),
    rating: safeNumber(doc.rating, 5),
    comment: safeString(doc.body || doc.comment, ""),
    created_at: doc.$createdAt || doc.createdAt || doc.created_at || new Date().toISOString(),
    tutor_id: doc.tutor?.$id || doc.tutor_id || doc.tutorId || "",
    status: safeString(doc.status, "pending") as Review["status"],
  };
}

function mapPageDoc(doc: any) {
  return {
    id: doc.$id || doc.id,
    title: safeString(doc.title, ""),
    slug: safeString(doc.slug, ""),
    content: safeString(doc.content, ""),
    seo_title: safeString(doc.seoTitle || doc.seo_title, ""),
    seo_description: safeString(doc.seoDescription || doc.seo_description, ""),
    status: safeString(doc.status, "draft"),
    published_at: doc.publishedAt || doc.published_at || null,
    updated_at: doc.updatedAt || doc.updated_at || doc.$updatedAt || new Date().toISOString(),
    is_deleted: safeBool(doc.isDeleted ?? doc.is_deleted),
  };
}

function mapLessonDoc(doc: any) {
  return {
    id: doc.$id || doc.id,
    student_id: doc.studentId || doc.student_id || "",
    tutor_id: doc.tutorId || doc.tutor_id || "",
    tutor_auth_user_id: doc.tutorAuthUserId || doc.tutor_auth_user_id || "",
    subject: doc.subject || "",
    academic_level: doc.academicLevel || doc.academic_level || "",
    starts_at: doc.startsAt || doc.starts_at || "",
    ends_at: doc.endsAt || doc.ends_at || "",
    status: safeString(doc.status, "scheduled"),
    notes: doc.notes || "",
    created_by: doc.createdBy || doc.created_by || null,
    is_deleted: safeBool(doc.isDeleted ?? doc.is_deleted),
    student: doc.student,
    tutor: doc.tutor,
  };
}

function mapNotificationDoc(doc: any) {
  return {
    id: doc.$id || doc.id,
    user_id: doc.userId || doc.user_id || "",
    type: safeString(doc.type, "info"),
    title: safeString(doc.title, ""),
    body: safeString(doc.body, ""),
    link: safeString(doc.link, ""),
    is_read: safeBool(doc.isRead ?? doc.is_read),
    is_deleted: safeBool(doc.isDeleted ?? doc.is_deleted),
    created_at: doc.createdAt || doc.created_at || doc.$createdAt || new Date().toISOString(),
  };
}

function asArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item));
  if (typeof value === "string" && value.trim()) return [value];
  return [];
}

function supportedAcademicLevels(value: unknown): string[] {
  const normalized: (string | null)[] = asArray(value).map((level) => {
    const key = level.trim().toLowerCase().replace(/[^a-z]/g, "");
    if (["igcse", "gcse"].includes(key)) return "IGCSE";
    if (["alevel", "alevels", "asalevel", "asalevels", "aslevel"].includes(key)) return "A-Level";
    if (key === "university") return "University";
    return null;
  });

  return Array.from(new Set(normalized.filter((level): level is string => level !== null)));
}

function asObject<T extends Record<string, any>>(value: unknown, fallback: T): T {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as T;
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as T;
    } catch { }
  }
  return fallback;
}

function parseJson(value: unknown) {
  if (typeof value === "string" && value.trim()) {
    try {
      return JSON.parse(value);
    } catch { }
  }
  return value;
}

// ---------------------------------------------------------------------------
// Exported typed interfaces — used by route files for useState type annotations
// ---------------------------------------------------------------------------

export interface AppNotification {
  id: string;
  user_id?: string;
  type?: string;
  title: string;
  body: string;
  link?: string;
  is_read: boolean;
  is_deleted?: boolean;
  created_at: string;
  [key: string]: unknown;
}

export interface TutorApplication {
  id: string;
  $id?: string;
  $createdAt?: string;
  full_name?: string;
  fullName?: string;
  email?: string;
  Email_address?: string;
  phone?: string;
  phoneNumber?: string;
  subjects?: string[];
  subjectName?: string;
  subject_name?: string;
  subjectCode?: string;
  subject_code?: string;
  levels?: string[];
  teachingLevel?: string;
  teaching_level?: string;
  teachingFormat?: string;
  teaching_format?: string;
  examBoard?: string;
  exam_board?: string;
  examResultSummary?: string;
  exam_result_summary?: string;
  teachingExperience?: string;
  cover_letter?: string;
  headline?: string;
  highestQualification?: string;
  highest_qualification?: string;
  highestQualificationLink?: string;
  qualification_link?: string;
  highestQualificationFileId?: string;
  highest_qualification_file_id?: string;
  highestQualificationFileName?: string;
  highest_qualification_file_name?: string;
  highestQualificationFileUrl?: string;
  highest_qualification_file_url?: string;
  resultDocumentLink?: string;
  result_document_link?: string;
  resultDocumentFileId?: string;
  result_document_file_id?: string;
  resultDocumentFileName?: string;
  result_document_file_name?: string;
  resultDocumentFileUrl?: string;
  result_document_file_url?: string;
  oneOnOneRateUsd?: number;
  hourlyRate?: number;
  groupRateUsd?: number;
  maxGroupStudents?: number;
  weeklyClassesPerStudent?: number;
  classDurationMinutes?: number;
  yearsExperience?: number;
  years_experience?: number;
  languages?: string[];
  languagesSpoken?: string;
  languagesFluent?: string;
  discordUsername?: string;
  discord_username?: string;
  instagramHandle?: string;
  instagram_handle?: string;
  dateOfBirth?: string;
  date_of_birth?: string;
  countryOfResidence?: string;
  country_of_residence?: string;
  availability?: string;
  videoLink?: string;
  testimonial?: string;
  internalNotes?: string;
  internal_notes?: string;
  applicantUserId?: string;
  applicant_user_id?: string;
  identityVerified?: boolean;
  status?: string;
  track?: 'igcse' | 'effat';
  created_at?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface RecruitmentApplication {
  id: string;
  $id?: string;
  $createdAt?: string;
  full_name?: string;
  Full_name?: string;
  fullName?: string;
  email?: string;
  Email_address?: string;
  phone?: string;
  phoneNumber?: string;
  discord_username?: string;
  Discord_username?: string;
  instagram_handle?: string;
  Instagram_handle?: string;
  country_of_residence?: string;
  Country_of_residence?: string;
  current_education_level?: string;
  Current_education_level?: string;
  languages_fluent_in?: string;
  Languages_fluent_in?: string;
  languages?: string[];
  role_applied_for?: string;
  Role_you_want_to_apply_for?: string;
  reason_to_apply?: string;
  Reason_to_apply?: string;
  experience?: string;
  Experience?: string;
  why_good_fit?: string;
  Why_good_fit?: string;
  cover_letter?: string;
  hoursPerWeek?: string | number;
  projectLinks?: string;
  internalNotes?: string;
  internal_notes?: string;
  applicantUserId?: string;
  applicant_user_id?: string;
  status?: string;
  created_at?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface Page {
  id: string;
  title?: string;
  slug?: string;
  status?: string;
  content?: string;
  seo_title?: string;
  seo_description?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface LessonRecord {
  id: string;
  starts_at?: string;
  ends_at?: string;
  status?: string;
  subject?: string;
  academic_level?: string;
  student_id?: string;
  tutor_id?: string;
  notes?: string;
  is_deleted?: boolean;
  student?: Record<string, unknown>;
  tutor?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ReviewRecord {
  id: string;
  rating?: number;
  comment?: string;
  status?: string;
  created_at?: string;
  student_name?: string;
  tutor_response?: string;
  authorName?: string;
  title?: string;
  body?: string;
  tutorId?: string;
  tutor_id?: string;
  [key: string]: unknown;
}

export interface UserRecord {
  id: string;
  $id?: string;
  userId?: string;
  authUserId?: string;
  email?: string;
  displayName?: string;
  name?: string;
  role?: UserRole;
  avatar_url?: string;
  active?: boolean;
  discordId?: string | null;
  [key: string]: unknown;
}

export type BookingStatus =
  | 'pending_tutor'
  | 'awaiting_payment'
  | 'verifying_receipt'
  | 'confirmed'
  | 'declined';

export interface Booking {
  id: string;
  studentId: string;
  tutorId: string;
  tutorAuthUserId: string;
  tutorName: string;
  studentName: string;
  requestedAt: string;           // ISO string
  preferredDate: string;         // ISO date string
  preferredTime: string;         // "HH:MM"
  coverNote: string;
  status: BookingStatus;
  referenceCode: string;         // "ALV-XXXX-XXXX"
  receiptUrl: string | null;
  receiptPath: string | null;
  receiptUploadedAt: string | null;  // ISO string | null
  adminNote: string | null;
  confirmedAt: string | null;    // ISO string | null
  meetingRoomUrl: string | null;
  isDeleted: boolean;
  // Payment & tenant fields
  classQty: number | null;
  classRateSAR: number | null;
  platformFeesSAR: number;
  discountSAR: number;
  totalAmountSAR: number | null;
  tenant: "main" | "effat";
  sessionFormat: "one_on_one" | "group" | null;
  courseCode: string | null;
  demoLessonId?: string | null;
  geminiVerification: {
    extractedAmount: number;
    referenceNumber: string;
    transactionDate: string;
    recipientMatch: boolean;
    confidenceStatus: "100% Match" | "Partial Match" | "No Match" | "Unable to Extract";
    rawJson: string;
    analyzedAt: string;
    documentStatus: "receipt" | "not_receipt" | "unreadable";
  } | null;
}

// ---------------------------------------------------------------------------
// Payment
// ---------------------------------------------------------------------------

export interface Payment {
  id: string;
  bookingId: string;
  studentId: string;
  studentName: string;
  tenant: "main" | "effat";
  source: string;
  lineItems: Array<{
    description: string;
    accountId: string;
    quantity: number;
    rateSAR: number;
    amountSAR: number;
  }>;
  subtotalSAR: number;
  discountSAR: number;
  platformFeesSAR: number;
  totalSAR: number;
  tutorId: string;
  tutorName: string;
  commissionRatePct: number;
  tutorPayoutSAR: number;
  stcPayReference: string;
  receiptUrl: string;
  zohoContactId: string;
  zohoInvoiceId: string;
  zohoPaymentId: string;
  status: "pending" | "approved" | "rejected" | "zoho_synced" | "zoho_error";
  zohoError: string | null;
  createdAt: string;
  approvedAt: string | null;
  zohoSyncedAt: string | null;
}

// ---------------------------------------------------------------------------
// Booking helpers
// ---------------------------------------------------------------------------

function generateBookingRef(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no ambiguous chars
  const seg = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `ALV-${seg()}-${seg()}`;
}

async function shouldSendBookingEmail(userId: string): Promise<boolean> {
  try {
    const prefs = await getDocument(COLLECTIONS.NOTIFICATION_PREFERENCES, userId);
    return (prefs?.bookingEmails ?? true) && (prefs?.emailNotifications ?? true);
  } catch {
    return true;
  }
}

// ---------------------------------------------------------------------------
// Identity-mapping helpers — resolve auth-UID mismatches between Firestore
// document IDs and the Firebase Auth UID stored in the authUserId field.
// ---------------------------------------------------------------------------

async function getCurrentAuthIdentity(): Promise<{ id: string; email: string } | null> {
  try {
    const user = await getCurrentUser();
    if (!user) return null;
    return { id: user.id, email: user.email ?? "" };
  } catch { return null; }
}

async function resolveTutorIdCandidates(tutorId: string): Promise<string[]> {
  const ids = new Set<string>([tutorId]);
  try {
    const directDoc = await getDocument(COLLECTIONS.TUTOR_PROFILES, tutorId);
    const linkedAuthUserId = safeString(directDoc?.authUserId);
    if (linkedAuthUserId) ids.add(linkedAuthUserId);
  } catch { }
  const identity = await getCurrentAuthIdentity();
  if (!identity || identity.id !== tutorId) return [...ids];
  const [byAuthUserId, byEmail] = await Promise.all([
    listDocuments(COLLECTIONS.TUTOR_PROFILES, [Query.equal("authUserId", identity.id), Query.limit(20)]),
    identity.email
      ? listDocuments(COLLECTIONS.TUTOR_PROFILES, [Query.equal("contactEmail", identity.email), Query.limit(20)])
      : Promise.resolve([]),
  ]);
  for (const doc of [...byAuthUserId, ...byEmail]) {
    ids.add(safeString(doc.id || doc.$id));
    const linked = safeString(doc.authUserId);
    if (linked) ids.add(linked);
  }
  return [...ids];
}

async function assertTutorProfileIdentity(
  tutorProfileId: string,
  tutorAuthUserId: string,
): Promise<void> {
  if (!tutorProfileId || !tutorAuthUserId) {
    throw new Error("Select a tutor profile linked to a Firebase account.");
  }

  const profile = await getDocument(COLLECTIONS.TUTOR_PROFILES, tutorProfileId);
  if (safeString(profile?.authUserId) !== tutorAuthUserId) {
    throw new Error("The selected tutor profile is not linked to that account.");
  }
}

async function resolveStudentIdCandidates(studentId: string): Promise<string[]> {
  const ids = new Set<string>([studentId]);
  try {
    const directDoc = await getDocument(COLLECTIONS.USERS, studentId);
    const linkedAuthUserId = safeString(directDoc?.authUserId);
    if (linkedAuthUserId) ids.add(linkedAuthUserId);
  } catch { }
  const identity = await getCurrentAuthIdentity();
  if (!identity || identity.id !== studentId) return [...ids];
  const [byAuthUserId, byEmail] = await Promise.all([
    listDocuments(COLLECTIONS.USERS, [Query.equal("authUserId", identity.id), Query.limit(20)]),
    identity.email
      ? listDocuments(COLLECTIONS.USERS, [Query.equal("email", identity.email), Query.limit(20)])
      : Promise.resolve([]),
  ]);
  for (const doc of [...byAuthUserId, ...byEmail]) {
    ids.add(safeString(doc.id || doc.$id));
    const linked = safeString(doc.authUserId);
    if (linked) ids.add(linked);
  }
  return [...ids];
}

export const DataStore = {
  saveUserRecord: async (user: {
    id: string;
    email?: string;
    displayName?: string;
    role?: UserRole;
  }) => {
    const existing = await DataStore.getUserRecord(user.id);

    await upsertDocument(COLLECTIONS.USERS, user.id, {
      authUserId: user.id,
      email: safeString(
        user.email,
        existing?.email ?? `${user.id}@tutorslink.local`
      ),
      displayName: safeString(
        user.displayName,
        existing?.displayName ??
        user.email?.split("@")[0] ??
        "Alvey User"
      ),

      // KEEP THE EXISTING ROLE
      role: existing?.role ?? safeString(user.role, "guest"),

      discordId: existing?.discordId ?? null,
      active: existing?.active ?? true,

      // Email subscription defaults — only set on first create (existing values preserved)
      emailSubscriptions: existing?.emailSubscriptions ?? {
        newsletter: false,
        lessonReminders: true,
        announcements: true,
      },
    });
  },
  getUserRecord: async (userId: string): Promise<any | null> => {
    try {
      return await getDocument(COLLECTIONS.USERS, userId);
    } catch {
      return null;
    }
  },

  getPortalNavOrder: async (userId: string, role: string): Promise<string[]> => {
    const user = await DataStore.getUserRecord(userId);
    const orders = user?.portalNavOrder;
    return Array.isArray(orders?.[role]) ? orders[role].filter((item: unknown): item is string => typeof item === "string") : [];
  },

  savePortalNavOrder: async (userId: string, role: string, order: string[]): Promise<void> => {
    const user = await DataStore.getUserRecord(userId);
    await upsertDocument(COLLECTIONS.USERS, userId, {
      ...(user ?? {}),
      portalNavOrder: { ...(user?.portalNavOrder ?? {}), [role]: order },
    });
  },

  // --- TUTORS ---
  getTutors: async (): Promise<Tutor[]> => {
    try {
      const docs = await listDocuments(
        COLLECTIONS.TUTOR_PROFILES,
        [Query.equal("active", true)]
      );

      console.log("FIRESTORE TUTOR DOCS:", docs);
      console.log("FIRESTORE TUTOR COUNT:", docs.length);

      return docs.map(mapTutorDoc);
    } catch (error) {
      console.error("FAILED TO LOAD TUTORS FROM FIRESTORE:", error);

      return getLocal<Tutor[]>(KEYS.TUTORS, defaultTutors);
    }
  },



  getTutorById: async (id: string): Promise<Tutor | null> => {
    const tutors = await DataStore.getTutors();
    return tutors.find((t) => t.id === id) || null;
  },

  /**
   * Look up a tutor by their URL slug.
   * Falls back to matching by id so old bookmarks still resolve.
   */
  getTutorBySlug: async (slug: string, track?: "igcse" | "effat"): Promise<Tutor | null> => {
    const tutors = await DataStore.getTutors();
    const matchingTrack = (tutor: Tutor) => !track || (tutor.tracks ?? ["igcse"]).includes(track);
    return tutors.find((t) => matchingTrack(t) && (t.slug === slug || t.id === slug)) || null;
  },

  /**
   * Look up a tutor by their Firebase Auth UID (stored in authUserId field).
   * Never treats a profile document ID as an Auth UID. Legacy profiles need an
   * explicit verified authUserId mapping before they resolve here.
   */
  getTutorByUserId: async (uid: string): Promise<Tutor | null> => {
    if (!uid) return null;
    try {
      const docs = await listDocuments(COLLECTIONS.TUTOR_PROFILES, [
        Query.equal("authUserId", uid),
        Query.equal("active", true),
        Query.limit(1),
      ]);
      if (docs.length > 0) {
        const tutor = mapTutorDoc(docs[0]);
        return tutor.authUserId === uid ? tutor : null;
      }
    } catch { /* fall through */ }
    return null;
  },

  /** Lists every active public profile owned by a tutor account. */
  getTutorProfilesByUserId: async (uid: string): Promise<Tutor[]> => {
    if (!uid) return [];
    try {
      const docs = await listDocuments(COLLECTIONS.TUTOR_PROFILES, [
        Query.equal("authUserId", uid),
        Query.limit(20),
      ]);
      return docs
        .filter((doc: any) => safeString(doc.authUserId) === uid && doc.active !== false)
        .map(mapTutorDoc);
    } catch {
      return [];
    }
  },

  /** Retrieves the concrete public profile for one marketplace track. */
  getTutorProfileForTrack: async (uid: string, track: "igcse" | "effat"): Promise<Tutor | null> => {
    const profiles = await DataStore.getTutorProfilesByUserId(uid);
    return profiles.find((profile) => (profile.tracks ?? ["igcse"]).includes(track)) ?? null;
  },

  getTutorProfileById: async (profileId: string): Promise<Tutor | null> => {
    if (!profileId) return null;
    const profile = await getDocument(COLLECTIONS.TUTOR_PROFILES, profileId);
    return profile ? mapTutorDoc(profile) : null;
  },



  saveTutor: async (tutor: Tutor): Promise<void> => {
    const existingProfileSnapshot = await getDoc(
      doc(db, COLLECTIONS.TUTOR_PROFILES, tutor.id),
    );
    const existingProfile = existingProfileSnapshot.exists()
      ? existingProfileSnapshot.data()
      : null;
    const existingAuthUserId = safeString(existingProfile?.authUserId);
    const requestedAuthUserId = safeString(tutor.authUserId);

    if (
      existingAuthUserId &&
      requestedAuthUserId &&
      existingAuthUserId !== requestedAuthUserId
    ) {
      throw new Error("A tutor profile cannot be reassigned to another account.");
    }

    const verifiedAuthUserId = existingAuthUserId || requestedAuthUserId;
    const payload = {
      slug: safeString(existingProfile?.slug) || nameToSlug(tutor.name) || tutor.id,
      displayName: tutor.name,
      ...(verifiedAuthUserId ? { authUserId: verifiedAuthUserId } : {}),
      phone: tutor.phone ?? null,
      discordUsername: tutor.discordUsername ?? null,
      dateOfBirth: tutor.dateOfBirth ?? null,
      countryOfResidence: tutor.countryOfResidence ?? null,

      // Profile
      headline: tutor.headline,
      shortBio: tutor.about?.slice(0, 240) ?? "",
      fullBio: tutor.about ?? "",
      avatarInitials: initials(tutor.name),
      avatarUrl: tutor.avatar_url ?? null,

      // Stats
      rating: tutor.rating_avg ?? 0,
      reviewCount: tutor.rating_count ?? 0,
      hourlyRate: Math.round(tutor.hourly_rate ?? 0),
      experienceYears: tutor.years_experience ?? 0,

      // Teaching
      languages: tutor.languages ?? [],
      subjects: tutor.subjects ?? [],
      levels: tutor.levels ?? [],

      // Qualification
      highestQualification:
        tutor.highestQualification ?? null,

      highestQualificationLink:
        tutor.highestQualificationLink ?? null,

      highestQualificationFileId:
        tutor.highestQualificationFileId ?? null,

      highestQualificationFileName:
        tutor.highestQualificationFileName ?? null,

      highestQualificationFileUrl:
        tutor.highestQualificationFileUrl?.trim() || null,

      examBoard:
        tutor.examBoard ?? null,

      examResultSummary:
        tutor.examResultSummary ?? null,

      resultDocumentLink:
        tutor.resultDocumentLink?.trim() || null,

      resultDocumentFileId:
        tutor.resultDocumentFileId ?? null,

      resultDocumentFileName:
        tutor.resultDocumentFileName ?? null,

      resultDocumentFileUrl:
        tutor.resultDocumentFileUrl?.trim() || null,

      teachingExperience:
        tutor.teachingExperience ?? null,

      teachingFormat:
        tutor.teachingFormat ?? "online",

      // Pricing
      oneOnOneRateUsd:
        tutor.oneOnOneRateUsd ??
        tutor.hourly_rate ??
        0,

      groupRateUsd:
        tutor.groupRateUsd ?? 0,

      maxGroupStudents:
        tutor.maxGroupStudents ?? 1,

      weeklyClassesPerStudent:
        tutor.weeklyClassesPerStudent ?? 1,

      classDurationMinutes:
        tutor.classDurationMinutes ?? 60,

      // Extra profile
      videoLink:
        tutor.videoLink?.trim() || null,

      instagramHandle:
        tutor.instagramHandle ?? null,

      testimonial:
        tutor.testimonial ?? null,

      responseTime:
        tutor.responseTime ?? "Within 24 hours",

      availability:
        tutor.availability ?? "",

      // Status
      publicBadges:
        tutor.is_verified ? ["Verified"] : [],

      featured:
        tutor.is_featured ?? false,

      verified:
        tutor.is_verified ?? false,

      active:
        tutor.is_active ?? true,

      // Effat University track
      tracks: tutor.tracks ?? ['igcse'],
      effatRateSar: tutor.effatRateSar ?? null,
      groupEffatRateSar: tutor.groupEffatRateSar ?? null,
      groups: tutor.groups ?? false,
      courses: (tutor.courses ?? []).map(c => ({
        courseCode: normalizeCourseCode(c.courseCode),
        courseTitle: c.courseTitle ?? "",
        college: c.college === "College of Humanities & Social Sciences"
          ? "College of Humanities"
          : (c.college ?? ""),
        gradeAchieved: c.gradeAchieved ?? null,
        professorName: c.professorName ?? null,
      })),
    };

    await upsertDocument(
      COLLECTIONS.TUTOR_PROFILES,
      tutor.id,
      payload
    );

    const tutors = await DataStore.getTutors();

    const idx = tutors.findIndex(
      (t) => t.id === tutor.id
    );

    if (idx !== -1) {
      tutors[idx] = tutor;
    } else {
      tutors.push(tutor);
    }

    setLocal(KEYS.TUTORS, tutors);
  },


  updateTutorProfile: async (
    tutor: Partial<Tutor> & { id: string }
  ): Promise<void> => {
    const existing = (await DataStore.getAllTutors()).find(
      (t) => t.id === tutor.id
    );

    const merged: Tutor = {
      id: tutor.id,

      name:
        tutor.name ??
        existing?.name ??
        "Certified Tutor",

      avatar_url:
        tutor.avatar_url ??
        existing?.avatar_url ??
        avatarFor(tutor.name || "Tutor"),

      headline:
        tutor.headline ??
        existing?.headline ??
        "Alvey Educator",

      about:
        tutor.about ??
        existing?.about ??
        "",

      hourly_rate:
        tutor.hourly_rate ??
        existing?.hourly_rate ??
        40,

      rating_avg:
        tutor.rating_avg ??
        existing?.rating_avg ??
        5,

      rating_count:
        tutor.rating_count ??
        existing?.rating_count ??
        0,

      years_experience:
        tutor.years_experience ??
        existing?.years_experience ??
        0,

      languages:
        tutor.languages ??
        existing?.languages ??
        ["English"],

      subjects:
        tutor.subjects ??
        existing?.subjects ??
        [],

      levels:
        tutor.levels ??
        existing?.levels ??
        [],

      is_featured:
        tutor.is_featured ??
        existing?.is_featured ??
        false,

      is_verified:
        tutor.is_verified ??
        existing?.is_verified ??
        false,

      slug:
        tutor.slug ??
        existing?.slug ??
        tutor.id,

      availability:
        tutor.availability ??
        existing?.availability ??
        "Flexible schedule (contact us)",
    };

    const payload = {
      // ─────────────────────────────────────────────
      // Public profile
      // ─────────────────────────────────────────────

      slug:
        tutor.slug ??
        existing?.slug ??
        merged.id,

      displayName:
        merged.name,

      headline:
        merged.headline,

      shortBio:
        merged.about.slice(0, 240),

      fullBio:
        merged.about,

      avatarInitials:
        initials(merged.name),

      avatarUrl:
        merged.avatar_url || null,

      education:
        [],

      subjects:
        merged.subjects,

      levels:
        merged.levels,

      languages:
        merged.languages,

      publicBadges:
        merged.is_verified
          ? ["Verified"]
          : [],

      responseTime:
        tutor.responseTime ??
        existing?.responseTime ??
        "Within 24 hours",

      availability:
        merged.availability,

      // ─────────────────────────────────────────────
      // Contact
      // ─────────────────────────────────────────────

      contactEmail:
        tutor.email ??
        existing?.email ??
        null,

      contactUrl:
        tutor.contactUrl ??
        existing?.contactUrl ??
        null,

      inquiryUrl:
        tutor.inquiryUrl ??
        existing?.inquiryUrl ??
        null,

      phone:
        tutor.phone ??
        existing?.phone ??
        null,

      discordUsername:
        tutor.discordUsername ??
        existing?.discordUsername ??
        null,

      countryOfResidence:
        tutor.countryOfResidence ??
        existing?.countryOfResidence ??
        null,

      // ─────────────────────────────────────────────
      // Personal
      // ─────────────────────────────────────────────

      dateOfBirth:
        tutor.dateOfBirth ??
        existing?.dateOfBirth ??
        null,

      // ─────────────────────────────────────────────
      // Qualifications
      // ─────────────────────────────────────────────

      highestQualification:
        tutor.highestQualification ??
        existing?.highestQualification ??
        null,

      highestQualificationLink:
        tutor.highestQualificationLink ??
        existing?.highestQualificationLink ??
        null,

      highestQualificationFileId:
        tutor.highestQualificationFileId ??
        existing?.highestQualificationFileId ??
        null,

      highestQualificationFileName:
        tutor.highestQualificationFileName ??
        existing?.highestQualificationFileName ??
        null,

      highestQualificationFileUrl:
        tutor.highestQualificationFileUrl ??
        existing?.highestQualificationFileUrl ??
        null,

      examBoard:
        tutor.examBoard ??
        existing?.examBoard ??
        null,

      examResultSummary:
        tutor.examResultSummary ??
        existing?.examResultSummary ??
        null,

      resultDocumentLink:
        tutor.resultDocumentLink ??
        existing?.resultDocumentLink ??
        null,

      resultDocumentFileId:
        tutor.resultDocumentFileId ??
        existing?.resultDocumentFileId ??
        null,

      resultDocumentFileName:
        tutor.resultDocumentFileName ??
        existing?.resultDocumentFileName ??
        null,

      resultDocumentFileUrl:
        tutor.resultDocumentFileUrl ??
        existing?.resultDocumentFileUrl ??
        null,

      // ─────────────────────────────────────────────
      // Teaching
      // ─────────────────────────────────────────────

      teachingExperience:
        tutor.teachingExperience ??
        existing?.teachingExperience ??
        null,

      teachingFormat:
        tutor.teachingFormat ??
        existing?.teachingFormat ??
        null,

      // ─────────────────────────────────────────────
      // Pricing / scheduling
      // ─────────────────────────────────────────────

      oneOnOneRateUsd:
        tutor.oneOnOneRateUsd ??
        existing?.oneOnOneRateUsd ??
        null,

      groupRateUsd:
        tutor.groupRateUsd ??
        existing?.groupRateUsd ??
        null,

      maxGroupStudents:
        tutor.maxGroupStudents ??
        existing?.maxGroupStudents ??
        null,

      weeklyClassesPerStudent:
        tutor.weeklyClassesPerStudent ??
        existing?.weeklyClassesPerStudent ??
        null,

      classDurationMinutes:
        tutor.classDurationMinutes ??
        existing?.classDurationMinutes ??
        null,

      // ─────────────────────────────────────────────
      // Public/social
      // ─────────────────────────────────────────────

      videoLink:
        tutor.videoLink ??
        existing?.videoLink ??
        null,

      instagramHandle:
        tutor.instagramHandle ??
        existing?.instagramHandle ??
        null,

      testimonial:
        tutor.testimonial ??
        existing?.testimonial ??
        null,

      // ─────────────────────────────────────────────
      // Stats / admin state
      // ─────────────────────────────────────────────

      rating:
        merged.rating_avg,

      reviewCount:
        merged.rating_count,

      hourlyRate:
        Math.round(merged.hourly_rate),

      experienceYears:
        merged.years_experience,

      featured:
        merged.is_featured,

      verified:
        merged.is_verified,

      active:
        existing?.is_active ??
        true,

      // Marketplace track data belongs to this concrete profile only.
      tracks: tutor.tracks ?? existing?.tracks ?? ["igcse"],
      effatRateSar: tutor.effatRateSar ?? existing?.effatRateSar ?? null,
      groupEffatRateSar: tutor.groupEffatRateSar ?? existing?.groupEffatRateSar ?? null,
      groups: tutor.groups ?? existing?.groups ?? false,
      courses: (tutor.courses ?? existing?.courses ?? []).map((course) => ({
        courseCode: normalizeCourseCode(course.courseCode),
        courseTitle: course.courseTitle ?? "",
        college: course.college === "College of Humanities & Social Sciences"
          ? "College of Humanities"
          : (course.college ?? ""),
        gradeAchieved: course.gradeAchieved ?? null,
        professorName: course.professorName ?? null,
      })),
      effatEmail: tutor.effatEmail ?? existing?.effatEmail ?? null,
      internalNotes: tutor.internalNotes ?? existing?.internalNotes ?? null,
    };

    await upsertDocument(
      COLLECTIONS.TUTOR_PROFILES,
      tutor.id,
      payload
    );

    const tutors = await DataStore.getTutors();

    const index = tutors.findIndex(
      (t) => t.id === tutor.id
    );

    if (index !== -1) {
      tutors[index] = merged;
    } else {
      tutors.push(merged);
    }

    setLocal(KEYS.TUTORS, tutors);
  },

  archiveTutor: async (id: string): Promise<void> => {
    await upsertDocument(COLLECTIONS.TUTOR_PROFILES, id, { active: false });
    const tutors = getLocal<Tutor[]>(KEYS.TUTORS, defaultTutors).filter((t) => t.id !== id);
    setLocal(KEYS.TUTORS, tutors);
  },

  getHomepageStats: async function () {
    try {
      const response = await fetch("/api/public/stats", {
        headers: {
          accept: "application/json",
        },
      });

      if (response.ok) {
        return await response.json();
      }
    } catch { }

    const tutors = await this.getAllTutors();
    const docs = await listDocuments(COLLECTIONS.USERS, [Query.equal("active", true)]);
    const subjectSet = new Set<string>();

    tutors.forEach((t: any) => {
      (t.subjects || []).forEach((s: string) => subjectSet.add(s));
    });

    const rated = tutors.filter((t: any) => typeof t.rating_avg === "number");

    const rating =
      rated.length > 0
        ? rated.reduce((sum: number, t: Tutor) => sum + t.rating_avg, 0) / rated.length
        : 0;

    return {
      tutors: tutors.length,
      members: docs.length,
      subjects: subjectSet.size,
      rating: Number(rating.toFixed(1)),
    };

  },

  // --- SUBJECTS & LEVELS ---
  getSubjects: async (): Promise<string[]> => {
    try {
      const tutors = await DataStore.getTutors();
      const tutorSubjects = Array.from(
        new Set(
          tutors.flatMap((tutor) => tutor.subjects || []).filter((subject) => subject.trim()),
        ),
      ).sort((a, b) => a.localeCompare(b));

      if (tutorSubjects.length > 0) return tutorSubjects;
    } catch { }

    try {
      const docs = await listDocuments(COLLECTIONS.SUBJECTS, [Query.equal("active", true)]);
      if (docs.length > 0) return docs.map((d) => safeString(d.name)).filter(Boolean);
    } catch { }
    return defaultSubjects;
  },

  getLevels: async (): Promise<string[]> => defaultLevels,

  // --- TESTIMONIALS ---
  getTestimonials: async (): Promise<Testimonial[]> =>
    getLocal<Testimonial[]>(KEYS.TESTIMONIALS, defaultTestimonials),

  saveTestimonial: async (test: Testimonial): Promise<void> => {
    const testimonials = await DataStore.getTestimonials();
    const idx = testimonials.findIndex((t) => t.id === test.id);
    if (idx !== -1) testimonials[idx] = test;
    else testimonials.push(test);
    setLocal(KEYS.TESTIMONIALS, testimonials);
  },

  deleteTestimonial: async (id: string): Promise<void> => {
    const testimonials = await DataStore.getTestimonials();
    setLocal(
      KEYS.TESTIMONIALS,
      testimonials.filter((t) => t.id !== id),
    );
  },

  // --- CREDITS ---

  getCredits: async (): Promise<Credit[]> => {
    try {
      const docs = await listDocuments("credits", ['orderAsc("order")']);
      return docs.map((doc: any) => ({
        id: doc.$id,
        name: safeString(doc.name, "Unknown"),
        role: safeString(doc.role, ""),
        contribution: safeString(doc.contribution, ""),
        order: safeNumber(doc.order, 0),
      }));
    } catch (error) {
      console.error("Failed to load credits:", error);
      return [];
    }
  },

  getCreditById: async (id: string): Promise<Credit | null> => {
    try {
      const docData = await getDocument("credits", id);
      if (!docData) return null;
      return {
        id: docData.$id,
        name: safeString(docData.name, "Unknown"),
        role: safeString(docData.role, ""),
        contribution: safeString(docData.contribution, ""),
        order: safeNumber(docData.order, 0),
      };
    } catch (error) {
      console.error("Failed to load credit:", error);
      return null;
    }
  },

  createCredit: async (
    credit: Omit<Credit, "id">,
  ): Promise<Credit | null> => {
    try {
      const docData = await createDocument("credits", {
        name: credit.name,
        role: credit.role,
        contribution: credit.contribution,
        order: credit.order,
      });

      return {
        id: docData.$id,
        name: safeString(docData.name, "Unknown"),
        role: safeString(docData.role, ""),
        contribution: safeString(docData.contribution, ""),
        order: safeNumber(docData.order, 0),
      };
    } catch (error) {
      console.error("Failed to create credit:", error);
      return null;
    }
  },

  updateCredit: async (
    id: string,
    credit: Partial<Omit<Credit, "id">>,
  ): Promise<Credit | null> => {
    try {
      const docData = await upsertDocument("credits", id, {
        ...(credit.name !== undefined && { name: credit.name }),
        ...(credit.role !== undefined && { role: credit.role }),
        ...(credit.contribution !== undefined && { contribution: credit.contribution }),
        ...(credit.order !== undefined && { order: credit.order }),
      });

      return {
        id: docData.$id,
        name: safeString(docData.name, "Unknown"),
        role: safeString(docData.role, ""),
        contribution: safeString(docData.contribution, ""),
        order: safeNumber(docData.order, 0),
      };
    } catch (error) {
      console.error("Failed to update credit:", error);
      return null;
    }
  },

  deleteCredit: async (id: string): Promise<boolean> => {
    try {
      await deleteDocument("credits", id);

      return true;
    } catch (error) {
      console.error("Failed to delete credit:", error);
      return false;
    }
  },

  // --- CMS ---
  getCMS: async (): Promise<CMSContent> => {
    const stored = getLocal<CMSContent>(KEYS.CMS, defaultCMS);
    try {
      const doc = await getDocument(COLLECTIONS.HOMEPAGE, "homepage");
      if (!doc) return stored;
      const stats = asObject(doc.stats, stored.homepage.stats);
      return {
        homepage: {
          hero: {
            headline: safeString(doc.heroHeadline, stored.homepage.hero.headline),
            subheadline: safeString(doc.heroSubheadline, stored.homepage.hero.subheadline),
            ctaPrimary: safeString(doc.ctaPrimary, stored.homepage.hero.ctaPrimary),
            ctaSecondary: safeString(doc.ctaSecondary, stored.homepage.hero.ctaSecondary),
          },
          stats: {
            tutors: safeNumber(stats.tutors, stored.homepage.stats.tutors),
            students: safeNumber(stats.students, stored.homepage.stats.students),
            lessons: safeNumber(stats.lessons, stored.homepage.stats.lessons),
            subjects: safeNumber(stats.subjects, stored.homepage.stats.subjects),
            rating: safeNumber(stats.rating, stored.homepage.stats.rating),
          },
        },
        about: {
          mission: safeString(doc.aboutMission, stored.about.mission),
          vision: safeString(doc.aboutVision, stored.about.vision),
          values: Array.isArray(parseJson(doc.aboutValues))
            ? (parseJson(doc.aboutValues) as any)
            : stored.about.values,
        },
        faqs: Array.isArray(parseJson(doc.faqs)) ? (parseJson(doc.faqs) as any) : stored.faqs,
      };
    } catch {
      return stored;
    }
  },

  saveCMS: async (cms: CMSContent): Promise<void> => {
    setLocal(KEYS.CMS, cms);
    await upsertDocument(COLLECTIONS.HOMEPAGE, "homepage", {
      heroHeadline: cms.homepage.hero.headline,
      heroSubheadline: cms.homepage.hero.subheadline,
      ctaPrimary: cms.homepage.hero.ctaPrimary,
      ctaSecondary: cms.homepage.hero.ctaSecondary,
      stats: JSON.stringify(cms.homepage.stats),
      aboutMission: cms.about.mission,
      aboutVision: cms.about.vision,
      aboutValues: JSON.stringify(cms.about.values),
      faqs: JSON.stringify(cms.faqs),
      isPublished: true,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
  },

  // --- APPLICATIONS (TUTOR) ---
  submitTutorApplication: async (app: {
    name: string;
    email: string;
    phone: string;
    bio?: string;
    expected_rate?: number;
    subjects: string[];
    levels: string[];
    languages?: string[];
    years_experience?: number;
    cover_letter?: string;
    cv_name?: string;
    userId?: string;
  }) => {
    const id = "app_" + Math.random().toString(36).slice(2, 11);
    const newApp = {
      id,
      applicant_user_id: app.userId || null,
      full_name: app.name,
      email: app.email,
      phone: app.phone,
      subjects: app.subjects,
      levels: app.levels,
      languages: app.languages || ["English"],
      years_experience: app.years_experience || 0,
      cover_letter: app.cover_letter || app.bio || "",
      internal_notes: null as string | null,
      status: "pending" as const,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      reviewed_at: null as string | null,
      reviewed_by: null as string | null,
    };

    const list = getLocal<any[]>(KEYS.APPLICATIONS, []);
    list.push(newApp);
    setLocal(KEYS.APPLICATIONS, list);

    await createDocument(
      COLLECTIONS.TUTOR_APPLICATIONS,
      {
        email: app.email,
        dateOfBirth: new Date().toISOString().slice(0, 10),
        phoneNumber: app.phone,
        discordUsername: app.email.split("@")[0],
        highestQualificationLink: null,
        highestQualificationFileId: null,
        highestQualificationFileName: app.cv_name || null,
        highestQualificationFileUrl: null,
        countryOfResidence: "Unknown",
        languagesSpoken: app.languages || ["English"],
        subjectName: app.subjects[0] || "General",
        subjectCode: app.subjects[0] || null,
        examBoard: null,
        teachingLevel: app.levels[0] || "General",
        examResultSummary: app.cover_letter || app.bio || "",
        resultDocumentLink: null,
        resultDocumentFileId: null,
        resultDocumentFileName: null,
        resultDocumentFileUrl: null,
        teachingExperience: app.cover_letter || app.bio || "",
        teachingFormat: "online",
        oneOnOneRateUsd: safeNumber(app.expected_rate, 0),
        groupRateUsd: safeNumber(app.expected_rate, 0),
        maxGroupStudents: 1,
        weeklyClassesPerStudent: 1,
        applicantUserId: app.userId || null,
        status: "pending",
        internalNotes: null,
        reviewedAt: null,
        reviewedBy: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      id,
    );

    return newApp;
  },

  submitContactInquiry: async (inquiry: {
    name: string;
    email: string;
    phone: string;
    subject?: string;
    level?: string;
    tutor_id?: string;
    message: string;
  }) => {
    const id = "inquiry_" + Math.random().toString(36).slice(2, 11);
    const newInquiry = {
      id,
      ...inquiry,
      status: "new" as const,
      created_at: new Date().toISOString(),
    };
    const list = getLocal<any[]>("tl_contact_inquiries", []);
    list.push(newInquiry);
    setLocal("tl_contact_inquiries", list);
    return newInquiry;
  },

  updateApplicationStatus: async (id: string, status: string) => {
    const list = getLocal<any[]>(KEYS.APPLICATIONS, []);
    const idx = list.findIndex((a) => a.id === id);
    if (idx !== -1) {
      list[idx].status = status;
      setLocal(KEYS.APPLICATIONS, list);
    }
    await upsertDocument(COLLECTIONS.TUTOR_APPLICATIONS, id, {
      status,
      reviewedAt: new Date().toISOString(),
    });
  },

  updateRecruitmentStatus: async (id: string, status: string) => {
    const list = getLocal<any[]>(KEYS.RECRUITMENT, []);
    const idx = list.findIndex((a) => a.id === id);
    if (idx !== -1) {
      list[idx].status = status;
      setLocal(KEYS.RECRUITMENT, list);
    }
    await upsertDocument(COLLECTIONS.RECRUITMENT_APPLICATIONS, id, {
      status,
      reviewedAt: new Date().toISOString(),
    });
  },

  getTutorApplications: async (): Promise<any[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.TUTOR_APPLICATIONS, [
        Query.orderDesc("$createdAt"),
      ]);
      if (docs.length > 0) return docs;
    } catch { }
    return getLocal<any[]>(KEYS.APPLICATIONS, []);
  },

  updateTutorApplicationStatus: async (
    id: string,
    status: "pending" | "under_review" | "approved" | "rejected",
    notes?: string,
  ) => {
    const list = getLocal<any[]>(KEYS.APPLICATIONS, []);
    const idx = list.findIndex((x) => x.id === id);
    if (idx !== -1) {
      list[idx].status = status;
      if (notes) list[idx].internal_notes = notes;
      setLocal(KEYS.APPLICATIONS, list);
    }

    await upsertDocument(COLLECTIONS.TUTOR_APPLICATIONS, id, {
      status,
      internalNotes: notes || null,
      reviewedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  },

  updateTutorApplicationNotes: async (id: string, notes: string) => {
    await updateDoc(doc(db, COLLECTIONS.TUTOR_APPLICATIONS, id), {
      internalNotes: notes,
      updatedAt: new Date().toISOString(),
    });
  },

  // --- RECRUITMENT APPLICATIONS ---
  submitRecruitmentApplication: async (app: {
    fullName: string;
    email: string;
    phone: string;
    roleAppliedFor: string;
    coverLetter: string;
    userId?: string;
  }) => {
    const id = "rec_" + Math.random().toString(36).slice(2, 11);
    const newApp = {
      id,
      applicant_user_id: app.userId || null,
      full_name: app.fullName,
      email: app.email,
      phone: app.phone,
      role_applied_for: app.roleAppliedFor,
      cover_letter: app.coverLetter,
      status: "pending" as const,
      created_at: new Date().toISOString(),
    };

    const list = getLocal<any[]>(KEYS.RECRUITMENT, []);
    list.push(newApp);
    setLocal(KEYS.RECRUITMENT, list);

    await createDocument(
      COLLECTIONS.RECRUITMENT_APPLICATIONS,
      {
        Full_name: app.fullName,
        Discord_username: app.email.split("@")[0],
        Instagram_handle: app.email.split("@")[0],
        Email_address: app.email,
        Country_of_residence: "Unknown",
        Languages_fluent_in: ["English"],
        Current_education_level: "Unknown",
        Role_you_want_to_apply_for: app.roleAppliedFor,
        Reason_to_apply: app.coverLetter,
        Experience: app.coverLetter,
        Why_good_fit: app.coverLetter,
        status: "pending",
        applicantUserId: app.userId || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      id,
    );

    return newApp;
  },

  getRecruitmentApplications: async (): Promise<any[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.RECRUITMENT_APPLICATIONS, [
        Query.orderDesc("$createdAt"),
      ]);
      if (docs.length > 0) return docs;
    } catch { }
    return getLocal<any[]>(KEYS.RECRUITMENT, []);
  },

  updateRecruitmentApplicationStatus: async (
    id: string,
    status: "pending" | "under_review" | "approved" | "rejected",
    notes?: string,
  ) => {
    const list = getLocal<any[]>(KEYS.RECRUITMENT, []);
    const idx = list.findIndex((x) => x.id === id);
    if (idx !== -1) {
      list[idx].status = status;
      if (notes) list[idx].internal_notes = notes;
      setLocal(KEYS.RECRUITMENT, list);
      if (status === "approved" && list[idx].applicant_user_id) {
        await DataStore.assignUserRole(list[idx].applicant_user_id, "recruitment");
      }
    }

    await upsertDocument(COLLECTIONS.RECRUITMENT_APPLICATIONS, id, {
      status,
      internalNotes: notes || null,
      reviewedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  },

  // --- USER ROLES & PROFILES ---
  getUserRoles: async (userId: string): Promise<string[]> => {
    try {
      // Primary lookup: document ID should equal the Firebase Auth UID.
      let userDoc = await getDocument(COLLECTIONS.USERS, userId);

      // Fallback: if no document found by ID, search by authUserId field.
      // This handles legacy documents created with a mismatched document ID.
      if (!userDoc) {
        const results = await listDocuments(COLLECTIONS.USERS, [
          Query.equal("authUserId", userId),
          Query.limit(1),
        ]);
        if (results.length > 0) userDoc = results[0];
      }

      if (!userDoc) return [];
      const role = safeString(userDoc.role, "");
      return role ? [role] : [];
    } catch (err) {
      console.error(err);
      return [];
    }
  },

  assignUserRole: async (userId: string, role: UserRole): Promise<void> => {
    if (
      role === "tutor" ||
      role === "website" ||
      role === "recruitment" ||
      role === "staff_recruitment"
    ) {
      await grantUserRoleClaim(userId, role);
    }
    const user = await getCurrentUser();

    await upsertDocument(COLLECTIONS.USERS, userId, {
      authUserId: userId,
      email: safeString(user?.email, `${userId}@tutorslink.local`),
      displayName: safeString(
        user?.displayName,
        user?.email?.split("@")[0] || userId
      ),
      role,
      discordId: null,
      active: true,
    });
    const mockRoles = getLocal<Record<string, string[]>>(
      "user_roles_map",
      {}
    );
    if (!mockRoles[userId]) mockRoles[userId] = ["guest"];

    if (!mockRoles[userId].includes(role)) {
      mockRoles[userId].push(role);
    }

    setLocal("user_roles_map", mockRoles);
  },

  removeUserRole: async (userId: string, role: UserRole): Promise<void> => {
    try {
      const doc = await getDocument(COLLECTIONS.USERS, userId);
      if (doc?.role === role) {
        await upsertDocument(COLLECTIONS.USERS, userId, { ...doc, role: "guest" });
      }
    } catch { }

    const mockRoles = getLocal<Record<string, string[]>>("user_roles_map", {});
    if (mockRoles[userId]) {
      mockRoles[userId] = mockRoles[userId].filter((r) => r !== role);
      setLocal("user_roles_map", mockRoles);
    }
  },
  getStudentAssignments: async (studentId: string): Promise<any[]> => {
    const tutors = await DataStore.getTutors();

    try {
      const [canonicalDocs, legacyDocs] = await Promise.all([
        listDocuments(COLLECTIONS.ASSIGNMENTS, [
          Query.equal("studentId", studentId),
          Query.equal("isActive", true),
        ]),
        listDocuments(COLLECTIONS.ASSIGNMENTS, [
          Query.equal("student_id", studentId),
          Query.equal("isActive", true),
        ]),
      ]);
      const docs = [...new Map(
        [...canonicalDocs, ...legacyDocs].map((item) => [item.$id || item.id, item]),
      ).values()];

      console.log("=== STUDENT ASSIGNMENT DEBUG ===");
      console.log("Student ID:", studentId);
      console.log("Assignments:", docs);

      return await Promise.all(docs.map(async (a) => {
        const tutorId = safeString(a.tutorId || a.tutor_id);
        const tutorAuthUserId = safeString(a.tutorAuthUserId);

        let tutor = tutorAuthUserId
          ? tutors.find((t) => t.id === tutorId && t.authUserId === tutorAuthUserId)
          : tutors.find((t) => t.id === tutorId || t.authUserId === tutorId);
        if (!tutor && tutorAuthUserId && tutorId === tutorAuthUserId) {
          tutor = tutors.find((t) => t.authUserId === tutorAuthUserId);
        }
        if (!tutor && tutorId) {
          tutor = await DataStore.getTutorProfileById(tutorId) || undefined;
        }
        if (!tutor && tutorAuthUserId) {
          tutor = (await DataStore.getTutorProfilesByUserId(tutorAuthUserId))[0] || undefined;
        }
        if (tutor && tutorAuthUserId && tutor.authUserId !== tutorAuthUserId) {
          tutor = undefined;
        }

        return {
          ...a,
          tutorProfileId: tutor?.id || tutorId,
          tutor: tutor || {
            name: "Unassigned Tutor",
            headline: "Professional Tutor",
            avatar_url: avatarFor("Unassigned Tutor"),
            hourly_rate: 40,
            rating_avg: 5.0,
            rating_count: 0,
          },
        };
      }));
    } catch (error) {
      console.error("Failed to load student assignments:", error);
      return [];
    }
  },

  scheduleLesson: async (lesson: {
    student_id: string;
    tutor_id: string;
    tutor_auth_user_id: string;
    starts_at: string;
    ends_at: string;
    notes?: string;
    subject: string;
  }) => {
    await assertTutorProfileIdentity(lesson.tutor_id, lesson.tutor_auth_user_id);
    const list = getLocal<any[]>(KEYS.LESSONS, []);
    const newLess = {
      id: "less_" + Math.random().toString(36).slice(2, 11),
      ...lesson,
      status: "scheduled",
    };
    list.push(newLess);
    setLocal(KEYS.LESSONS, list);
    await createDocument(
      COLLECTIONS.LESSONS,
      {
        studentId: lesson.student_id,
        tutorId: lesson.tutor_id,
        tutorAuthUserId: lesson.tutor_auth_user_id,
        startsAt: lesson.starts_at,
        endsAt: lesson.ends_at,
        subject: lesson.subject,
        academicLevel: null,
        notes: lesson.notes || "",
        createdBy: null,
        status: "scheduled",
        isDeleted: false,
      },
      newLess.id,
    );
    return newLess;
  },

  createStudentAssignment: async (
    studentId: string,
    tutorId: string,
    tutorAuthUserId: string,
  ): Promise<void> => {
    await assertTutorProfileIdentity(tutorId, tutorAuthUserId);
    await createDocument(COLLECTIONS.ASSIGNMENTS, {
      studentId,
      tutorId,
      tutorAuthUserId,
      createdAt: new Date().toISOString(),
      remainingClasses: 0,
      isActive: true,
    });
  },

  getStudentAssignment: async (
    studentId: string
  ): Promise<any | null> => {
    try {
      const [canonicalDocs, legacyDocs] = await Promise.all([
        listDocuments(COLLECTIONS.ASSIGNMENTS, [
          Query.equal("studentId", studentId),
          Query.equal("isActive", true),
        ]),
        listDocuments(COLLECTIONS.ASSIGNMENTS, [
          Query.equal("student_id", studentId),
          Query.equal("isActive", true),
        ]),
      ]);
      const docs = [...new Map(
        [...canonicalDocs, ...legacyDocs].map((item) => [item.$id || item.id, item]),
      ).values()];

      const assignment = docs[0] || null;

      console.log("=== ASSIGNMENT LOOKUP ===");
      console.log("studentId:", studentId);
      console.log("assignment:", assignment);
      console.log("assignment $id:", assignment?.$id);
      console.log("assignment tutorId:", assignment?.tutorId);

      return assignment;
    } catch (error) {
      console.error("Failed to load student assignment:", error);
      return null;
    }
  },

  updateStudentAssignment: async (
    assignmentId: string,
    tutorId: string,
    tutorAuthUserId: string,
  ): Promise<void> => {
    console.log("=== UPDATE ASSIGNMENT DEBUG ===");
    console.log("assignmentId:", assignmentId);
    console.log("assignmentId length:", assignmentId?.length);
    console.log("assignmentId JSON:", JSON.stringify(assignmentId));
    console.log("tutorId:", tutorId);

    if (!assignmentId || assignmentId.length > 36) {
      throw new Error(
        `Invalid assignment document ID: ${assignmentId}`
      );
    }

    await assertTutorProfileIdentity(tutorId, tutorAuthUserId);

    await upsertDocument(COLLECTIONS.ASSIGNMENTS, assignmentId, {
      tutorId,
      tutorAuthUserId,
    });
  },
  // --- BLOGSS ---
  getBlogPosts: async (publishedOnly = false): Promise<BlogPost[]> => {
    try {
      const queries = publishedOnly
        ? [Query.equal("status", "published")]
        : [];

      const docs = await listDocuments(COLLECTIONS.BLOG_POSTS, queries);
      return docs as unknown as BlogPost[];
    } catch (err) {
      console.error("Failed to get blog posts:", err);
      return [];
    }
  },

  getBlogPost: async (id: string): Promise<BlogPost | null> => {
    try {
      const doc = await getDocument(COLLECTIONS.BLOG_POSTS, id);
      return doc as unknown as BlogPost | null;
    } catch (err) {
      console.error("Failed to get blog post:", err);
      return null;
    }
  },

  createBlogPost: async (
    post: Omit<BlogPost, "$id" | "$createdAt" | "$updatedAt">
  ): Promise<BlogPost> => {
    const doc = await createDocument(
      COLLECTIONS.BLOG_POSTS,
      post
    );

    return doc as unknown as BlogPost;
  },

  updateBlogPost: async (
    id: string,
    post: Partial<Omit<BlogPost, "$id" | "$createdAt" | "$updatedAt">>
  ): Promise<BlogPost> => {
    const doc = await upsertDocument(
      COLLECTIONS.BLOG_POSTS,
      id,
      post
    );

    return doc as unknown as BlogPost;
  },

  deleteBlogPost: async (id: string): Promise<void> => {
    await deleteDocument(COLLECTIONS.BLOG_POSTS, id);
  },

  getScheduledBlogPosts: async (): Promise<BlogPost[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.BLOG_POSTS, [
        Query.equal("status", "scheduled"),
      ]);
      return docs as unknown as BlogPost[];
    } catch (err) {
      console.error("Failed to get scheduled blog posts:", err);
      return [];
    }
  },

  getBlogPostingSlots: async (): Promise<BlogPostingSlotsConfig | null> => {
    try {
      const doc = await getDocument(COLLECTIONS.BLOG_SETTINGS, "posting_slots");
      if (!doc) return null;

      const slots = Array.isArray(doc.slots)
        ? doc.slots
            .map((slot: any) => ({
              day: safeNumber(slot?.day, 0),
              time: safeString(slot?.time),
            }))
            .filter(
              (slot: { day: number; time: string }) =>
                slot.day >= 1 && slot.day <= 7 && /^\d{2}:\d{2}$/.test(slot.time)
            )
        : [];

      return {
        slots,
        timezone: safeString(doc.timezone, "UTC"),
        updatedAt: safeString(doc.updatedAt) || undefined,
      };
    } catch (err) {
      console.error("Failed to get blog posting slots:", err);
      return null;
    }
  },

  saveBlogPostingSlots: async (config: BlogPostingSlotsConfig): Promise<void> => {
    const slots = (config.slots || [])
      .map((slot) => ({
        day: safeNumber(slot?.day, 0),
        time: safeString(slot?.time),
      }))
      .filter(
        (slot) => slot.day >= 1 && slot.day <= 7 && /^\d{2}:\d{2}$/.test(slot.time)
      );

    await upsertDocument(COLLECTIONS.BLOG_SETTINGS, "posting_slots", {
      slots,
      timezone: safeString(config.timezone, "UTC"),
      updatedAt: new Date().toISOString(),
    });
  },

  // --- REVIEWS ---
  submitReview: async (review: {
    student_id: string;
    student_name: string;
    tutor_id: string;
    rating: number;
    comment: string;
  }) => {
    const list = getLocal<Review[]>(KEYS.REVIEWS, []);
    const newRev: Review = {
      id: "rev_" + Math.random().toString(36).slice(2, 11),
      student_name: review.student_name,
      rating: review.rating,
      comment: review.comment,
      created_at: new Date().toISOString(),
      tutor_id: review.tutor_id,
      status: "pending",
    };
    list.push(newRev);
    setLocal(KEYS.REVIEWS, list);

    await createDocument(
      COLLECTIONS.REVIEWS,
      {
        authorName: review.student_name,
        authorInitials: initials(review.student_name),
        title: null,
        body: review.comment,
        rating: review.rating,
        isPublic: false,
        isDeleted: false,
        helpfulCount: 0,
        response: null,
        responseAt: null,
        tutorId: review.tutor_id,
        studentId: review.student_id,
        createdAt: new Date().toISOString(),
      },
      newRev.id,
    );

    return newRev;
  },

  getPlatformReviews: async (): Promise<PlatformReview[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.PLATFORM_REVIEWS, [
        Query.equal("isPublic", true),
        Query.equal("isDeleted", false),
        Query.orderDesc("_createdAt"),
      ]);

      return docs.map((doc) => ({
        id: doc.$id,
        authorName: safeString(doc.authorName, "Anonymous"),
        authorInitials: safeString(
          doc.authorInitials,
          initials(doc.authorName || "Anonymous"),
        ),
        title: safeString(doc.title, ""),
        body: safeString(doc.body, ""),
        rating: safeNumber(doc.rating, 5),
        authorid: safeString(doc.authorid, ""),
        isPublic: Boolean(doc.isPublic),
        isDeleted: Boolean(doc.isDeleted),
        helpfulCount: safeNumber(doc.helpfulCount, 0),
        createdAt: doc.$createdAt || new Date().toISOString(),
      }));
    } catch (error) {
      console.error("Failed to load platform reviews:", error);
      return [];
    }
  },

  getAllPlatformReviews: async (): Promise<
    (PlatformReview & { status: "pending" | "approved" | "rejected" })[]
  > => {
    try {
      const docs = await listDocuments(COLLECTIONS.PLATFORM_REVIEWS, [
        Query.limit(100),
      ]);

      return docs.map((doc) => ({
        id: doc.$id,
        authorName: safeString(doc.authorName, "Anonymous"),
        authorInitials: safeString(
          doc.authorInitials,
          initials(doc.authorName || "Anonymous"),
        ),
        title: safeString(doc.title, ""),
        body: safeString(doc.body, ""),
        rating: safeNumber(doc.rating, 5),
        authorid: safeString(doc.authorid, ""),
        isPublic: Boolean(doc.isPublic),
        isDeleted: Boolean(doc.isDeleted),
        helpfulCount: safeNumber(doc.helpfulCount, 0),
        createdAt: doc.$createdAt || new Date().toISOString(),
        status: doc.isDeleted
          ? "rejected"
          : doc.isPublic
            ? "approved"
            : "pending",
      }));
    } catch (error) {
      console.error("Failed to load all platform reviews:", error);
      return [];
    }
  },

  moderatePlatformReview: async (
    id: string,
    status: "pending" | "approved",
  ): Promise<void> => {
    await upsertDocument(COLLECTIONS.PLATFORM_REVIEWS, id, {
      isPublic: status === "approved",
      isDeleted: false,
    });
  },

  deletePlatformReview: async (id: string): Promise<void> => {
    await upsertDocument(COLLECTIONS.PLATFORM_REVIEWS, id, { isDeleted: true, isPublic: false });
  },

  restorePlatformReview: async (id: string): Promise<void> => {
    await upsertDocument(COLLECTIONS.PLATFORM_REVIEWS, id, { isDeleted: false });
  },

  permanentlyDeletePlatformReview: async (id: string): Promise<void> => {
    await deleteDocument(COLLECTIONS.PLATFORM_REVIEWS, id);
  },

  permanentlyDeleteReview: async (id: string): Promise<void> => {
    await deleteDocument(COLLECTIONS.REVIEWS, id);
  },

  updatePlatformReview: async (
    id: string,
    review: {
      authorName?: string;
      title?: string;
      body?: string;
      rating?: number;
    },
  ): Promise<void> => {
    const data: Record<string, any> = {};

    if (review.authorName !== undefined) {
      data.authorName = review.authorName;
      data.authorInitials = initials(review.authorName);
    }

    if (review.title !== undefined) {
      data.title = review.title;
    }

    if (review.body !== undefined) {
      data.body = review.body;
    }

    if (review.rating !== undefined) {
      data.rating = review.rating;
    }

    await upsertDocument(COLLECTIONS.PLATFORM_REVIEWS, id, data);
  },

  createPlatformReview: async (review: {
    authorid: string;
    authorName: string;
    title?: string;
    body?: string;
    rating: number;
    isPublic?: boolean;
  }): Promise<PlatformReview> => {
    const newReview = await createDocument(
      COLLECTIONS.PLATFORM_REVIEWS,
      {
        authorName: review.authorName.trim(),
        authorInitials: initials(review.authorName),
        title: review.title?.trim() || "",
        body: review.body?.trim() || "",
        rating: review.rating,
        authorid: review.authorid,
        isPublic: review.isPublic ?? false,
        isDeleted: false,
        helpfulCount: 0,
      },
    );

    return {
      id: newReview.$id,
      authorName: safeString(newReview.authorName, review.authorName),
      authorInitials: safeString(
        newReview.authorInitials,
        initials(review.authorName),
      ),
      title: safeString(newReview.title, ""),
      body: safeString(newReview.body, ""),
      rating: safeNumber(newReview.rating, review.rating),
      authorid: safeString(newReview.authorid, review.authorid),
      isPublic: Boolean(newReview.isPublic),
      isDeleted: Boolean(newReview.isDeleted),
      helpfulCount: safeNumber(newReview.helpfulCount, 0),
      createdAt: newReview.$createdAt || new Date().toISOString(),
    };
  },


  submitPlatformReview: async (review: {
    authorid: string;
    authorName: string;
    title?: string;
    body?: string;
    rating: number;
  }): Promise<PlatformReview> => {
    const newReview = await createDocument(
      COLLECTIONS.PLATFORM_REVIEWS,
      {
        authorName: review.authorName,
        authorInitials: initials(review.authorName),
        title: review.title || "",
        body: review.body || "",
        rating: review.rating,
        authorid: review.authorid,
        isPublic: false,
        isDeleted: false,
        helpfulCount: 0,
      },
    );

    return {
      id: newReview.$id,
      authorName: safeString(newReview.authorName, review.authorName),
      authorInitials: safeString(
        newReview.authorInitials,
        initials(review.authorName),
      ),
      title: safeString(newReview.title, ""),
      body: safeString(newReview.body, ""),
      rating: safeNumber(newReview.rating, review.rating),
      authorid: safeString(newReview.authorid, review.authorid),
      isPublic: Boolean(newReview.isPublic),
      isDeleted: Boolean(newReview.isDeleted),
      helpfulCount: safeNumber(newReview.helpfulCount, 0),
      createdAt: newReview.$createdAt || new Date().toISOString(),
    };
  },

  updateReview: async (
    id: string,
    review: {
      rating: number;
      comment: string;
    },
  ) => {
    const list = getLocal<Review[]>(KEYS.REVIEWS, []);
    const idx = list.findIndex((r) => r.id === id);

    if (idx !== -1) {
      list[idx] = {
        ...list[idx],
        rating: review.rating,
        comment: review.comment,
        status: "pending",
        created_at: new Date().toISOString(),
      };

      setLocal(KEYS.REVIEWS, list);
    }

    await upsertDocument(COLLECTIONS.REVIEWS, id, {
      rating: review.rating,
      body: review.comment,
      isPublic: false,
    });

    return id;
  },
  getReviews: async (tutorId?: string): Promise<Review[]> => {
    try {
      const queries = [
        Query.equal("isPublic", true),
      ];

      if (tutorId) {
        queries.push(Query.equal("tutorId", tutorId));
      }
      const docs = await listDocuments(COLLECTIONS.REVIEWS, queries);
      if (docs.length > 0) return docs.map(mapReviewDoc);
    } catch { }

    const localRevs = getLocal<Review[]>(KEYS.REVIEWS, [
      {
        id: "rev_1",
        student_name: "Sarah Jenkins",
        rating: 5,
        comment: "Excellent explanation. Really helps build fundamental skills.",
        created_at: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
        tutor_id: "tutor_1",
        status: "approved",
      },
    ]);
    if (tutorId) return localRevs.filter((r) => r.tutor_id === tutorId && r.status === "approved");
    return localRevs;
  },

  updateReviewStatus: async (
    id: string,
    status: "pending" | "approved" | "rejected",
  ) => {
    const list = getLocal<Review[]>(KEYS.REVIEWS, []);
    const idx = list.findIndex((r) => r.id === id);

    if (idx !== -1) {
      list[idx].status = status;
      setLocal(KEYS.REVIEWS, list);
    }

    await upsertDocument(COLLECTIONS.REVIEWS, id, {
      isPublic: status === "approved",
      isDeleted: status === "rejected",
    });

    const review = idx !== -1 ? list[idx] : null;

    if (review?.tutor_id) {
      await DataStore.syncTutorRating(review.tutor_id);
    }
  },
  syncTutorRating: async (tutorId: string): Promise<void> => {
    try {
      const docs = await listDocuments(COLLECTIONS.REVIEWS, [
        Query.equal("tutorId", tutorId),
        Query.equal("isPublic", true),
      ]);

      const ratings = docs
        .map((doc: any) => Number(doc.rating))
        .filter((rating) => Number.isFinite(rating) && rating >= 1 && rating <= 5);

      const ratingCount = ratings.length;

      const ratingAvg =
        ratingCount > 0
          ? Number(
            (
              ratings.reduce((sum, rating) => sum + rating, 0) /
              ratingCount
            ).toFixed(2)
          )
          : 0;

      await upsertDocument(COLLECTIONS.TUTOR_PROFILES, tutorId, {
        rating: ratingAvg,
        reviewCount: ratingCount,
      });

      console.log("=== TUTOR RATING SYNC ===");
      console.log("Tutor:", tutorId);
      console.log("Rating:", ratingAvg);
      console.log("Review count:", ratingCount);
    } catch (error) {
      console.error("Failed to sync tutor rating:", error);
      throw error;
    }
  },

  // --- AUDIT LOGS ---
  logAction: async (action: string, actorId: string | null, details: any) => {
    const list = getLocal<any[]>("tl_audit_logs", []);
    const entry = {
      id: "audit_" + Math.random().toString(36).slice(2, 11),
      action,
      actor_id: actorId,
      metadata: details,
      created_at: new Date().toISOString(),
    };
    list.push(entry);
    setLocal("tl_audit_logs", list);
    await createDocument(
      COLLECTIONS.AUDIT_LOGS,
      {
        action,
        actorId,
        metadata: JSON.stringify(details),
        createdAt: new Date().toISOString(),
      },
      entry.id,
    );
  },

  getAuditLogs: async (): Promise<any[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.AUDIT_LOGS, [
        Query.orderDesc("$createdAt"),
        Query.limit(100),
      ]);
      if (docs.length > 0) return docs;
    } catch { }
    return getLocal<any[]>("tl_audit_logs", []);
  },

  // --- SUBJECT CATEGORIES ---
  getSubjectCategories: async (): Promise<any[]> => {
    try {
      // Drop orderAsc("displayOrder") to avoid requiring a composite Firestore index.
      // Sort client-side so UI order is preserved without the index.
      const docs = await listDocuments(COLLECTIONS.SUBJECT_CATEGORIES, [
        Query.equal("active", true),
      ]);
      if (docs.length > 0) {
        docs.sort((a: any, b: any) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
        return docs;
      }
    } catch (err) {
      console.error("getSubjectCategories failed:", err);
    }
    return [];
  },

  // --- PAGES ---
  getPages: async (): Promise<any[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.PAGES, [
        Query.equal("isDeleted", false),
        Query.orderDesc("updatedAt"),
      ]);
      if (docs.length > 0) return docs.map(mapPageDoc);
    } catch { }
    return getLocal<any[]>("tl_pages", []);
  },

  getPage: async (slug: string): Promise<any | null> => {
    try {
      const docs = await listDocuments(COLLECTIONS.PAGES, [
        Query.equal("slug", slug),
        Query.equal("status", "published"),
        Query.equal("isDeleted", false),
        Query.limit(1),
      ]);
      if (docs[0]) return mapPageDoc(docs[0]);
    } catch { }
    return null;
  },

  savePage: async (page: {
    id?: string;
    title: string;
    slug: string;
    content?: string;
    seo_title?: string;
    seo_description?: string;
    status?: string;
  }) => {
    const docId = page.id || page.slug;
    const payload = {
      title: page.title,
      slug: page.slug,
      content: page.content || "",
      seoTitle: page.seo_title || "",
      seoDescription: page.seo_description || "",
      status: page.status || "draft",
      publishedAt: page.status === "published" ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
      isDeleted: false,
    };
    if (page.id) await upsertDocument(COLLECTIONS.PAGES, docId, payload);
    else await createDocument(COLLECTIONS.PAGES, payload, docId);
  },

  // --- HOMEPAGE CONTENT ---
  getHomepageContent: async (): Promise<any | null> => {
    try {
      const doc = await getDocument(COLLECTIONS.HOMEPAGE, "homepage");
      if (doc) return doc;
    } catch { }
    return null;
  },

  saveHomepageContent: async (content: {
    hero_headline?: string;
    hero_subheadline?: string;
    cta_primary?: string;
    cta_secondary?: string;
    stats?: any;
  }) => {
    await upsertDocument(COLLECTIONS.HOMEPAGE, "homepage", {
      heroHeadline: content.hero_headline,
      heroSubheadline: content.hero_subheadline,
      ctaPrimary: content.cta_primary,
      ctaSecondary: content.cta_secondary,
      stats: JSON.stringify(content.stats || {}),
      isPublished: true,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
  },

  // --- PLATFORM SETTINGS ---
  getPlatformSetting: async (key: string): Promise<any | null> => {
    try {
      const doc = await getDocument(COLLECTIONS.PLATFORM_SETTINGS, key);
      if (doc) return asObject(doc.value, doc.value);
    } catch { }
    return null;
  },

  savePlatformSetting: async (key: string, value: any): Promise<void> => {
    const now = new Date().toISOString();
    await upsertDocument(COLLECTIONS.PLATFORM_SETTINGS, key, {
      key,
      value: JSON.stringify(value),
      updatedBy: (await getCurrentUser())?.id || null,
      updatedAt: now,
      createdAt: now,
    });
  },

  // --- NOTIFICATION PREFERENCES ---
  getNotificationPreferences: async (userId: string): Promise<any | null> => {
    try {
      return await getDocument(COLLECTIONS.NOTIFICATION_PREFERENCES, userId);
    } catch {
      return null;
    }
  },

  saveNotificationPreferences: async (prefs: {
    user_id: string;
    email_notifications?: boolean;
    push_notifications?: boolean;
    lesson_reminders?: boolean;
    announcements?: boolean;
    marketing?: boolean;
    booking_emails?: boolean;
  }): Promise<void> => {
    await upsertDocument(COLLECTIONS.NOTIFICATION_PREFERENCES, prefs.user_id, {
      userId: prefs.user_id,
      emailNotifications: prefs.email_notifications ?? true,
      pushNotifications: prefs.push_notifications ?? true,
      lessonReminders: prefs.lesson_reminders ?? true,
      announcements: prefs.announcements ?? true,
      marketing: prefs.marketing ?? false,
      bookingEmails: prefs.booking_emails ?? true,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
  },

  // --- NOTIFICATIONS ---
  getNotifications: async (userId: string): Promise<any[]> => {
    try {
      const [tutorCandidates, studentCandidates] = await Promise.all([
        resolveTutorIdCandidates(userId),
        resolveStudentIdCandidates(userId),
      ]);
      const allCandidates = [...new Set([...tutorCandidates, ...studentCandidates])];
      const docs = await listDocuments(COLLECTIONS.NOTIFICATIONS, [
        Query.equal("userId", allCandidates.length > 1 ? allCandidates : allCandidates[0]),
        Query.equal("isDeleted", false),
        Query.orderDesc("createdAt"),
        Query.limit(50),
      ]);
      if (docs.length > 0) return docs.map(mapNotificationDoc);
    } catch { }
    return getLocal<any[]>(KEYS.NOTIFICATIONS, []);
  },

  getUnreadNotificationCount: async (userId: string): Promise<number> => {
    try {
      const [tutorCandidates, studentCandidates] = await Promise.all([
        resolveTutorIdCandidates(userId),
        resolveStudentIdCandidates(userId),
      ]);
      const allCandidates = [...new Set([...tutorCandidates, ...studentCandidates])];
      const docs = await listDocuments(COLLECTIONS.NOTIFICATIONS, [
        Query.equal("userId", allCandidates.length > 1 ? allCandidates : allCandidates[0]),
        Query.equal("isRead", false),
        Query.equal("isDeleted", false),
      ]);
      return docs.length;
    } catch {
      return 0;
    }
  },

  createNotification: async (notif: {
    user_id: string;
    type?: string;
    title: string;
    body?: string;
    link?: string;
  }): Promise<void> => {
    await createDocument(COLLECTIONS.NOTIFICATIONS, {
      userId: notif.user_id,
      type: notif.type || "info",
      title: notif.title,
      body: notif.body || "",
      link: notif.link || "",
      isRead: false,
      isDeleted: false,
      createdAt: new Date().toISOString(),
    });
  },

  markNotificationRead: async (id: string): Promise<void> => {
    await upsertDocument(COLLECTIONS.NOTIFICATIONS, id, { isRead: true });
  },

  markAllNotificationsRead: async (userId: string): Promise<void> => {
    try {
      const docs = await listDocuments(COLLECTIONS.NOTIFICATIONS, [
        Query.equal("userId", userId),
        Query.equal("isRead", false),
      ]);
      for (const doc of docs) {
        await upsertDocument(COLLECTIONS.NOTIFICATIONS, doc.$id || doc.id, { isRead: true });
      }
    } catch { }
  },

  // --- LESSONS ---
  getLessonsForUser: async (userId: string, isTutor = false): Promise<any[]> => {
    return isTutor
      ? DataStore.getLessonsForTutor(userId)
      : DataStore.getLessonsForStudent(userId);
  },

  getAllLessons: async (): Promise<any[]> => {
    try {
      const [docs, students, tutors] = await Promise.all([
        listDocuments(COLLECTIONS.LESSONS, [
          Query.equal("isDeleted", false),
          Query.orderDesc("startsAt"),
          Query.limit(100),
        ]),
        DataStore.getAllStudents(),
        DataStore.getAllTutors(),
      ]);
      if (docs.length > 0) {
        return docs.map((doc) => {
          const lesson = mapLessonDoc(doc);
          const student = students.find((s) => s.id === lesson.student_id);
          const tutor = lesson.tutor_auth_user_id
            ? tutors.find((t) => t.id === lesson.tutor_id && t.authUserId === lesson.tutor_auth_user_id)
            || (lesson.tutor_id === lesson.tutor_auth_user_id
              ? tutors.find((t) => t.authUserId === lesson.tutor_auth_user_id)
              : undefined)
            : tutors.find((t) => t.id === lesson.tutor_id || t.authUserId === lesson.tutor_id);
          return {
            ...lesson,
            tutor_id: tutor?.id || lesson.tutor_id,
            tutor_auth_user_id: lesson.tutor_auth_user_id || tutor?.authUserId || "",
            student: student
              ? { display_name: student.name || student.display_name }
              : lesson.student,
            tutor: tutor ? { display_name: tutor.name || tutor.name } : lesson.tutor,
          };
        });
      }
    } catch { }
    return [];
  },

  createLesson: async (lesson: {
    tutor_id: string;
    tutor_auth_user_id: string;
    student_id: string;
    starts_at: string;
    ends_at: string;
    subject?: string;
    academic_level?: string;
    notes?: string;
    created_by?: string;
  }): Promise<any | null> => {
    await assertTutorProfileIdentity(lesson.tutor_id, lesson.tutor_auth_user_id);
    const data = {
      tutorId: lesson.tutor_id,
      tutorAuthUserId: lesson.tutor_auth_user_id,
      studentId: lesson.student_id,
      startsAt: lesson.starts_at,
      endsAt: lesson.ends_at,
      subject: lesson.subject || "",
      academicLevel: lesson.academic_level || "",
      notes: lesson.notes || "",
      createdBy: lesson.created_by || null,
      status: "scheduled",
      isDeleted: false,
    };
    const doc = await createDocument(COLLECTIONS.LESSONS, data);
    if (doc) {
      await DataStore.createNotification({
        user_id: lesson.student_id,
        type: "info",
        title: "Lesson Scheduled",
        body: `New lesson scheduled for ${new Date(lesson.starts_at).toLocaleString()}`,
      });
      await DataStore.createNotification({
        user_id: lesson.tutor_auth_user_id,
        type: "info",
        title: "Lesson Scheduled",
        body: `New lesson scheduled for ${new Date(lesson.starts_at).toLocaleString()}`,
      });
      return mapLessonDoc(doc);
    }
    return null;
  },

  updateLessonStatus: async (id: string, status: string): Promise<void> => {
    await upsertDocument(COLLECTIONS.LESSONS, id, { status });
  },

  rescheduleLesson: async (id: string, startsAt: string, endsAt: string): Promise<void> => {
    await upsertDocument(COLLECTIONS.LESSONS, id, {
      startsAt,
      endsAt,
      updatedAt: new Date().toISOString(),
    });

    // Notify participants about the reschedule.
    try {
      const lesson = await getDocument(COLLECTIONS.LESSONS, id);
      if (lesson) {
        const participants: string[] = [];
        if (lesson.tutorId) participants.push(lesson.tutorId);
        if (lesson.studentId) participants.push(lesson.studentId);
        for (const uid of participants) {
          await DataStore.createNotification({
            user_id: uid,
            type: "lesson_rescheduled",
            title: "Lesson rescheduled",
            body: `Your lesson on ${new Date(startsAt).toLocaleString()} has been rescheduled. Please check your schedule.`,
            link: "/schedule",
          });
        }
      }
    } catch (notifyErr) {
      console.warn("Failed to send reschedule notifications:", notifyErr);
    }
  },

  cancelLesson: async (id: string): Promise<void> => {
    await upsertDocument(COLLECTIONS.LESSONS, id, { status: "cancelled" });
  },

  // --- REVIEWS ---
  getReviewsForTutor: async (tutorId: string): Promise<any[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.REVIEWS, [
        Query.equal("tutorId", tutorId),
        Query.equal("isPublic", true),
        Query.equal("isDeleted", false),
        Query.orderDesc("createdAt"),
      ]);

      if (docs.length > 0) {
        return docs.map((doc) => ({
          ...mapReviewDoc(doc),
          student: doc.student,
        }));
      }
    } catch (error) {
      console.error("Failed to load tutor reviews:", error);
    }

    return [];
  },

  getAllReviews: async (): Promise<any[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.REVIEWS, [
        Query.limit(100),
      ]);
      if (docs.length > 0) {
        return docs.map((doc) => ({
          ...mapReviewDoc(doc),
          status: doc.isDeleted
            ? "rejected"
            : doc.isPublic
              ? "approved"
              : "pending",
        }));
      }
    } catch (error) {
      console.error("failed to load  reviews:", error);
    }

    return getLocal<Review[]>(KEYS.REVIEWS, []);
  },

  moderateReview: async (
    id: string,
    status: "pending" | "approved" | "rejected",
  ): Promise<void> => {
    const list = getLocal<Review[]>(KEYS.REVIEWS, []);
    const idx = list.findIndex((r) => r.id === id);

    if (idx !== -1) {
      list[idx].status = status;
      setLocal(KEYS.REVIEWS, list);
    }

    const reviewDoc = await getDocument(COLLECTIONS.REVIEWS, id);

    await upsertDocument(COLLECTIONS.REVIEWS, id, {
      isPublic: status === "approved",
      isDeleted: status === "rejected",
    });

    if (reviewDoc?.tutorId) {
      await DataStore.syncTutorRating(reviewDoc.tutorId);
    }
  },

  addTutorResponse: async (reviewId: string, response: string): Promise<void> => {
    await upsertDocument(COLLECTIONS.REVIEWS, reviewId, {
      response,
      responseAt: new Date().toISOString(),
    });
  },

  // --- DISCORD LINKS ---
  getDiscordLink: async (userId: string): Promise<any | null> => {
    try {
      return await getDocument(COLLECTIONS.DISCORD_LINKS, userId);
    } catch {
      return null;
    }
  },

  linkDiscordAccount: async (
    userId: string,
    discordId: string,
    discordUsername: string,
  ): Promise<void> => {
    await upsertDocument(COLLECTIONS.DISCORD_LINKS, userId, {
      userId,
      discordId,
      discordUsername,
      linkedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  },

  unlinkDiscordAccount: async (userId: string): Promise<void> => {
    await deleteDocument(COLLECTIONS.DISCORD_LINKS, userId);
  },

  // --- TEAM MEMBERSHIP ---

  addToTeam: async (
    teamId: string,
    email: string,
    userId?: string,
    roles: string[] = ["tutor"]
  ): Promise<string> => {
    // Firebase has no teams concept. We assign the role on the user document instead.
    // `teamId` maps to a role name (e.g. "Students" → "student", "Tutors" → "tutor").
    const roleMap: Record<string, string> = {
      Students: "student",
      Tutors: "tutor",
      Admin: "admin",
      Recruitment: "recruitment",
    };
    const resolvedRole = roleMap[teamId] ?? roles[0] ?? teamId.toLowerCase();

    if (!userId) {
      throw new Error("addToTeam on Firebase requires a userId — email-only invites are not supported.");
    }

    await upsertDocument(COLLECTIONS.USERS, userId, { role: resolvedRole });
    return userId;
  },

  removeFromTeam: async (_teamId: string, membershipId: string): Promise<void> => {
    // membershipId == userId in the Firebase model. Reset to guest (default role).
    try {
      await upsertDocument(COLLECTIONS.USERS, membershipId, { role: "guest" });
    } catch (e: any) {
      console.warn("removeFromTeam:", e);
    }
  },

  getTeamMembershipByUserId: async (_teamId: string, userId: string): Promise<string | null> => {
    // In Firebase, the "membership ID" is just the userId itself.
    try {
      const userDoc = await getDocument(COLLECTIONS.USERS, userId);
      return userDoc ? userId : null;
    } catch {
      return null;
    }
  },


  getStudentAssignmentsFromDB: async (studentId: string): Promise<any[]> => {
    return DataStore.getStudentAssignments(studentId);
  },

  getStudentTeamMembers: async (): Promise<any[]> => {
    try {
      // Firebase: query the users collection for all users with role === "student"
      const docs = await listDocuments(COLLECTIONS.USERS, ['equal("role","student")', 'equal("active",true)']);
      return docs;
    } catch (error) {
      console.error("Failed to load Students team:", error);
      return [];
    }
  },

  getAllStudents: async (): Promise<any[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.USERS, [
        Query.equal("role", "student"),
        Query.equal("active", true),
      ]);

      return docs.map((user: any) => {
        const userId = user.authUserId || user.$id;
        const name =
          user.displayName || user.name || user.email || "Student";

        return {
          id: userId,
          userId,
          membershipId: null,
          name,
          displayName: user.displayName || name,
          email: user.email || "",
          role: (user.role as UserRole) || "guest",
          avatar_url: avatarFor(name),
        };
      });
    } catch (error) {
      console.error("Failed to load students:", error);
      return [];
    }
  },

  saveStudent: async (student: {
    id: string;
    name: string;
    email: string;
    role?: UserRole;
    active?: boolean;
  }): Promise<void> => {
    await upsertDocument(COLLECTIONS.USERS, student.id, {
      authUserId: student.id,
      email: student.email,
      displayName: student.name,
      role: student.role || "student",
      discordId: null,
      active: student.active ?? true,
    });
  },

  archiveStudent: async (id: string): Promise<void> => {
    await upsertDocument(COLLECTIONS.USERS, id, { active: false });
  },

  getAllTutors: async (): Promise<Tutor[]> => {
    try {
      const docs = await listDocuments(
        COLLECTIONS.TUTOR_PROFILES,
        [Query.equal("active", true)]
      );

      console.log("ALL TUTORS:", docs);

      return docs.map(mapTutorDoc);
    } catch (error) {
      console.error("FAILED TO LOAD ALL TUTORS:", error);
      return getLocal<Tutor[]>(KEYS.TUTORS, defaultTutors);
    }
  },

  getTutorApplicationsFromDB: async (): Promise<any[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.TUTOR_APPLICATIONS, [
        Query.orderDesc("_createdAt"),
        Query.limit(200),
      ]);
      if (docs.length > 0) return docs;
    } catch { }
    return getLocal<any[]>(KEYS.APPLICATIONS, []);
  },

  getRecruitmentApplicationsFromDB: async (): Promise<any[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.RECRUITMENT_APPLICATIONS, [
        Query.orderDesc("_createdAt"),
        Query.limit(200),
      ]);
      return docs.map((doc: any) => ({
        ...doc,
        // Nornalized feilds
        id: doc.$id,
        full_name: doc.Full_name,
        email: doc.Email_address,
        role_applied_for: doc.Role_you_want_to_apply_for,
        created_at: doc.createdAt ?? doc.$createdAt,
      }));
    } catch { }
    return getLocal<any[]>(KEYS.RECRUITMENT, []);
  },
  // --- AVAILABILITY ---
  getTutorAvailability: async (tutorId: string): Promise<any[]> => {
    const ids = await resolveTutorIdCandidates(tutorId);
    const results = await Promise.all(ids.map((id) => listDocuments(COLLECTIONS.SCHEDULES, [
      Query.equal("tutorId", id), Query.equal("isActive", true), Query.orderAsc("dayOfWeek"),
    ])));
    return [...new Map(results.flat().map((item) => [item.$id || item.id, item])).values()];
  },

  saveTutorAvailability: async (
    tutorId: string,
    schedules: { day_of_week: number; start_time: string; end_time: string; timezone: string }[],
  ): Promise<void> => {
    const profile = (await DataStore.getTutorProfilesByUserId(tutorId))[0];
    if (!profile?.id || profile.authUserId !== tutorId) throw new Error("Your tutor profile is not linked to this Firebase account.");
    for (const slot of schedules) {
      if (!Number.isInteger(slot.day_of_week) || slot.day_of_week < 0 || slot.day_of_week > 6
        || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.start_time)
        || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.end_time)
        || slot.start_time >= slot.end_time || !slot.timezone) {
        throw new Error("Availability contains an invalid day, time, or timezone.");
      }
    }
    const ids = [...new Set([tutorId, profile.id])];
    const existingSets = await Promise.all(ids.map((id) => listDocuments(COLLECTIONS.SCHEDULES, [Query.equal("tutorId", id)])));
    const existing = [...new Map(existingSets.flat().map((item) => [item.$id || item.id, item])).values()];
    const batch = writeBatch(db);
    for (const item of existing) batch.delete(doc(db, COLLECTIONS.SCHEDULES, item.$id || item.id));
    for (const slot of schedules) {
      const ref = doc(collection(db, COLLECTIONS.SCHEDULES));
      batch.set(ref, {
        tutorId, tutorProfileId: profile.id, tutorAuthUserId: tutorId,
        dayOfWeek: slot.day_of_week, startTime: slot.start_time, endTime: slot.end_time,
        timezone: slot.timezone, isActive: true, createdAt: new Date().toISOString(),
      });
    }
    await batch.commit();
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // TUTOR — get students assigned to a specific tutor
  // ─────────────────────────────────────────────────────────────────────────────
  getStudentsForTutor: async (tutorId: string): Promise<any[]> => {
    try {
      const tutorProfileIds = (await resolveTutorIdCandidates(tutorId))
        .filter((id) => id !== tutorId);
      const queries = [
        listDocuments(COLLECTIONS.ASSIGNMENTS, [
          Query.equal("tutorAuthUserId", tutorId),
          Query.equal("isActive", true),
        ]),
        listDocuments(COLLECTIONS.ASSIGNMENTS, [
          Query.equal("tutorId", tutorId),
          Query.equal("isActive", true),
        ]),
        listDocuments(COLLECTIONS.ASSIGNMENTS, [
          Query.equal("tutor_id", tutorId),
          Query.equal("isActive", true),
        ]),
      ];
      for (const tutorProfileId of tutorProfileIds) {
        // Legacy profile-ID records are accepted only when the profile was
        // resolved from the authenticated tutor account.
        queries.push(listDocuments(COLLECTIONS.ASSIGNMENTS, [
          Query.equal("tutorId", tutorProfileId),
          Query.equal("isActive", true),
        ]));
        queries.push(listDocuments(COLLECTIONS.ASSIGNMENTS, [
          Query.equal("tutor_id", tutorProfileId),
          Query.equal("isActive", true),
        ]));
      }
      const resultSets = await Promise.all(queries);
      const docs = [...new Map(
        resultSets.flat().map((item) => [item.$id || item.id, item]),
      ).values()].filter((assignment: any) => {
        const linkedUid = safeString(assignment.tutorAuthUserId);
        if (linkedUid) return linkedUid === tutorId;
        const legacyTutorId = safeString(assignment.tutorId || assignment.tutor_id);
        return legacyTutorId === tutorId || tutorProfileIds.includes(legacyTutorId);
      });
      if (docs.length === 0) return [];

      // Fetch user records for each student
      const students = await Promise.all(
        docs.map(async (a: any) => {
          const userId = a.studentId || a.student_id;
          let userRecord: any = null;
          try {
            userRecord = await getDocument(COLLECTIONS.USERS, userId);
          } catch { /* user record may not exist yet */ }
          const name = userRecord?.displayName || userRecord?.email || "Student";
          return {
            assignmentId: a.$id,
            studentId: userId,
            remainingClasses: a.remainingClasses ?? 0,
            assignedAt: a.createdAt || a.$createdAt,
            name,
            email: userRecord?.email || "",
            avatar_url: avatarFor(name),
          };
        })
      );
      return students;
    } catch (error) {
      console.error("Failed to load students for tutor:", error);
      return [];
    }
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // LESSONS — enriched with student/tutor display names
  // ─────────────────────────────────────────────────────────────────────────────
  getLessonsForTutor: async (tutorId: string): Promise<any[]> => {
    try {
      const canonicalProfile = (await DataStore.getTutorProfilesByUserId(tutorId))[0];
      const legacyIds = await resolveTutorIdCandidates(tutorId);
      const queryFor = (field: string, value: string) => listDocuments(COLLECTIONS.LESSONS, [
        Query.equal(field, value),
        Query.limit(200),
      ]);
      const queryJobs: Promise<any[]>[] = [
        queryFor("tutorAuthUserId", tutorId),
        queryFor("tutor_auth_user_id", tutorId),
        ...legacyIds.flatMap((id) => [queryFor("tutorId", id), queryFor("tutor_id", id)]),
      ];
      const resultSets = await Promise.all(queryJobs);
      const docs = [...new Map(
        resultSets.flat().map((item) => [item.$id || item.id, item]),
      ).values()].filter((lesson: any) => {
        if (lesson.isDeleted === true || lesson.is_deleted === true) return false;
        const linkedUid = safeString(lesson.tutorAuthUserId || lesson.tutor_auth_user_id);
        if (linkedUid) return linkedUid === tutorId;
        const legacyTutorId = safeString(lesson.tutorId || lesson.tutor_id);
        return legacyTutorId === tutorId || legacyIds.includes(legacyTutorId);
      }).sort((a: any, b: any) => String(a.startsAt || a.starts_at || "").localeCompare(String(b.startsAt || b.starts_at || "")));

      // Build a student name map from user records
      const studentIds = [...new Set(docs.map((d: any) => d.studentId || d.student_id).filter(Boolean))];
      const nameMap: Record<string, string> = {};
      await Promise.all(
        studentIds.map(async (sid: string) => {
          try {
            const u = await getDocument(COLLECTIONS.USERS, sid);
            nameMap[sid] = u?.displayName || u?.email || "Student";
          } catch { nameMap[sid] = "Student"; }
        })
      );

      return docs.map((doc: any) => {
        const lesson = mapLessonDoc(doc);
        return {
          ...lesson,
          tutor_id: canonicalProfile?.id || lesson.tutor_id,
          tutor_auth_user_id: lesson.tutor_auth_user_id || tutorId,
          studentName: nameMap[doc.studentId || doc.student_id] || "Student",
          studentAvatar: avatarFor(nameMap[doc.studentId || doc.student_id] || "Student"),
        };
      });
    } catch (error) {
      console.error("Failed to load lessons for tutor:", error);
      throw error;
    }
  },

  getLessonsForStudent: async (studentId: string): Promise<any[]> => {
    try {
      const [camelCaseDocs, legacyDocs] = await Promise.all([
        listDocuments(COLLECTIONS.LESSONS, [
          Query.equal("studentId", studentId),
          Query.limit(200),
        ]),
        listDocuments(COLLECTIONS.LESSONS, [
          Query.equal("student_id", studentId),
          Query.limit(200),
        ]),
      ]);
      const docs = [...new Map(
        [...camelCaseDocs, ...legacyDocs].map((item) => [item.$id || item.id, item]),
      ).values()];

      const tutors = await DataStore.getTutors();
      return docs.filter((doc: any) => doc.isDeleted !== true && doc.is_deleted !== true)
        .sort((a: any, b: any) => String(a.startsAt || a.starts_at || "").localeCompare(String(b.startsAt || b.starts_at || "")))
        .map((doc: any) => {
          const lesson = mapLessonDoc(doc);
          const tutor = lesson.tutor_auth_user_id
            ? tutors.find((t) => t.id === lesson.tutor_id && t.authUserId === lesson.tutor_auth_user_id)
            || (lesson.tutor_id === lesson.tutor_auth_user_id
              ? tutors.find((t) => t.authUserId === lesson.tutor_auth_user_id)
              : undefined)
            : tutors.find((t) => t.id === lesson.tutor_id || t.authUserId === lesson.tutor_id);
          return {
            ...lesson,
            tutor_id: tutor?.id || lesson.tutor_id,
            tutor_auth_user_id: lesson.tutor_auth_user_id || tutor?.authUserId || "",
            tutorName: tutor?.name || "Tutor",
            tutorAvatar: tutor?.avatar_url || avatarFor("Tutor"),
          };
        });
    } catch (error) {
      console.error("Failed to load lessons for student:", error);
      throw error;
    }
  },


  // ─────────────────────────────────────────────────────────────────────────────
  // HOMEWORK
  // ─────────────────────────────────────────────────────────────────────────────
  getHomeworkForTutor: async (tutorId: string): Promise<any[]> => {
    try {
      const candidates = await resolveTutorIdCandidates(tutorId);
      const docs = await listDocuments("homework", [
        Query.equal("tutorId", candidates.length > 1 ? candidates : candidates[0]),
        Query.equal("isDeleted", false),
        Query.orderDesc("createdAt"),
        Query.limit(100),
      ]);
      // Enrich with student names
      const nameMap: Record<string, string> = {};
      const studentIds = [...new Set(docs.map((d: any) => d.studentId).filter(Boolean))];
      await Promise.all(
        studentIds.map(async (sid: string) => {
          try {
            const u = await getDocument(COLLECTIONS.USERS, sid);
            nameMap[sid] = u?.displayName || u?.email || "Student";
          } catch { nameMap[sid] = "Student"; }
        })
      );
      return docs.map((d: any) => ({ ...d, id: d.$id, studentName: nameMap[d.studentId] || "Student" }));
    } catch { return []; }
  },

  getHomeworkForStudent: async (studentId: string): Promise<any[]> => {
    try {
      const candidates = await resolveStudentIdCandidates(studentId);
      const docs = await listDocuments("homework", [
        Query.equal("studentId", candidates.length > 1 ? candidates : candidates[0]),
        Query.equal("isDeleted", false),
        Query.orderDesc("createdAt"),
        Query.limit(100),
      ]);
      const tutors = await DataStore.getTutors();
      return docs.map((d: any) => {
        const tutor = tutors.find((t) => t.id === d.tutorId);
        return { ...d, id: d.$id, tutorName: tutor?.name || "Tutor" };
      });
    } catch { return []; }
  },

  createHomework: async (hw: {
    tutorId: string;
    studentId: string;
    title: string;
    instructions?: string;
    dueDate?: string;
    fileIds?: string[];
    fileNames?: string[];
  }): Promise<any> => {
    const doc = await createDocument("homework", {
      tutorId: hw.tutorId,
      studentId: hw.studentId,
      title: hw.title,
      instructions: hw.instructions || "",
      dueDate: hw.dueDate || null,
      status: "assigned",
      fileIds: hw.fileIds || [],
      fileNames: hw.fileNames || [],
      submissionFileIds: [],
      submissionFileNames: [],
      submittedAt: null,
      createdAt: new Date().toISOString(),
      isDeleted: false,
    });
    // Notify student
    await DataStore.notifyUser({
      userId: hw.studentId,
      userRole: "student",
      type: "homework",
      title: "New Homework Assigned",
      body: `New homework: "${hw.title}"${hw.dueDate ? ` — due ${new Date(hw.dueDate).toLocaleDateString()}` : ""}`,
      link: "/student/homework",
    });
    return doc;
  },

  submitHomework: async (homeworkId: string, studentId: string, fileIds: string[], fileNames: string[]): Promise<void> => {
    const doc = await getDocument("homework", homeworkId);
    if (!doc) throw new Error("Homework not found");
    const now = new Date().toISOString();
    const dueDate = doc.dueDate ? new Date(doc.dueDate) : null;
    const isLate = dueDate ? new Date() > dueDate : false;
    await upsertDocument("homework", homeworkId, {
      submissionFileIds: fileIds,
      submissionFileNames: fileNames,
      submittedAt: now,
      status: isLate ? "late" : "submitted",
    });
    // Notify tutor
    await DataStore.notifyUser({
      userId: doc.tutorId,
      userRole: "tutor",
      type: "homework",
      title: "Homework Submitted",
      body: `A student submitted homework: "${doc.title}"`,
      link: "/tutor/homework",
    });
  },

  updateHomeworkStatus: async (homeworkId: string, status: string): Promise<void> => {
    await upsertDocument("homework", homeworkId, { status });
  },

  deleteHomework: async (homeworkId: string): Promise<void> => {
    await upsertDocument("homework", homeworkId, { isDeleted: true });
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // CHAT
  // ─────────────────────────────────────────────────────────────────────────────
  getOrCreateConversation: async (studentId: string, tutorId: string): Promise<any> => {
    const user = auth.currentUser;
    if (!user || user.uid !== studentId) {
      throw new Error("You can only start a conversation for your own account.");
    }

    let tutorProfileId = tutorId;
    let tutorAuthUserId = "";
    const directTutor = await getDoc(doc(db, COLLECTIONS.TUTOR_PROFILES, tutorId));
    if (directTutor.exists()) {
      tutorProfileId = directTutor.id;
      tutorAuthUserId = safeString((directTutor.data() as Record<string, any>).authUserId, directTutor.id);
    } else {
      const profileQuery = query(
        collection(db, COLLECTIONS.TUTOR_PROFILES),
        where("authUserId", "==", tutorId),
        limit(1),
      );
      const profileSnapshot = await getDocs(profileQuery);
      const profile = profileSnapshot.docs[0];
      if (profile) {
        tutorProfileId = profile.id;
        tutorAuthUserId = safeString(profile.data().authUserId, profile.id);
      }
    }
    if (!tutorAuthUserId) {
      throw new Error("This tutor hasn't connected their account to Alvey yet. Please try again later or contact support.");
    }

    const studentProfile = await getDoc(doc(db, COLLECTIONS.USERS, studentId));
    let studentData: Record<string, any>;
    if (!studentProfile.exists()) {
      // Auto-create a minimal users record so chat can proceed
      const authUser = auth.currentUser;
      const displayName = authUser?.displayName || authUser?.email?.split('@')[0] || 'Student';
      const email = authUser?.email || '';
      await setDoc(doc(db, COLLECTIONS.USERS, studentId), {
        authUserId: studentId,
        email,
        displayName,
        role: 'student',
        active: true,
        createdAt: serverTimestamp(),
      });
      const freshSnap = await getDoc(doc(db, COLLECTIONS.USERS, studentId));
      studentData = (freshSnap.data() as Record<string, any>) ?? {};
    } else {
      studentData = studentProfile.data() as Record<string, any>;
    }
    const studentName = typeof studentData.displayName === "string" && studentData.displayName.length > 0
      ? studentData.displayName
      : typeof studentData.name === "string" && studentData.name.length > 0
        ? studentData.name
        : "Student";

    const existing = await getDocs(query(
      collection(db, "chat_conversations"),
      where("studentId", "==", studentId),
      where("tutorId", "in", [...new Set([tutorProfileId, tutorAuthUserId])]),
      where("isDeleted", "==", false),
      limit(1),
    ));
    if (!existing.empty) {
      const conversation = existing.docs[0];
      return { id: conversation.id, ...conversation.data() };
    }

    const conversationDoc = await createDocument("chat_conversations", {
      studentId,
      studentName,
      tutorId: tutorProfileId,
      tutorAuthUserId,
      lastMessageId: null,
      lastReadMessageId: null,
      lastMessageAt: null,
      lastMessagePreview: "",
      studentUnreadCount: 0,
      tutorUnreadCount: 0,
      createdAt: serverTimestamp(),
      isDeleted: false,
    });
    return { ...conversationDoc, id: conversationDoc.$id };
  },

  getConversationsForTutor: async (tutorId: string): Promise<any[]> => {
    let candidates = [tutorId];
    try { candidates = await resolveTutorIdCandidates(tutorId); } catch { /* keep Auth UID lookup */ }
    const docs = await getDocs(query(
      collection(db, "chat_conversations"),
      where("tutorId", "in", candidates.slice(0, 30)),
      where("isDeleted", "==", false),
      limit(100),
    ));
    return (await Promise.all(docs.docs.map(async (snapshot) => {
      const d = snapshot.data();
      // Student profile data is private to that student; do not fetch it from a tutor view.
      const studentName = safeString(d.studentName, "Student");
      return { ...d, id: snapshot.id, studentName, studentAvatar: avatarFor(studentName) };
    }))).sort((a: any, b: any) => String(b.lastMessageAt ?? "").localeCompare(String(a.lastMessageAt ?? "")));
  },

  getConversationsForStudent: async (studentId: string): Promise<any[]> => {
    let candidates = [studentId];
    try { candidates = await resolveStudentIdCandidates(studentId); } catch { /* use Firebase Auth UID */ }
    const docs = await getDocs(query(
      collection(db, "chat_conversations"),
      where("studentId", "in", candidates.slice(0, 30)),
      where("isDeleted", "==", false),
      limit(100),
    ));
    const tutors = await DataStore.getTutors();
    return docs.docs.map((snapshot) => {
      const d = snapshot.data();
      const tutor = tutors.find((t) => t.id === d.tutorId || t.authUserId === d.tutorAuthUserId);
      return {
        ...d, id: snapshot.id,
        tutorName: tutor?.name || "Tutor",
        tutorAvatar: tutor?.avatar_url || avatarFor("Tutor"),
      };
    }).sort((a: any, b: any) => String(b.lastMessageAt ?? "").localeCompare(String(a.lastMessageAt ?? "")));
  },

  watchConversationsForTutor: async (
    tutorId: string,
    onUpdate: (conversations: any[]) => void,
    onError: (error: Error) => void,
  ): Promise<() => void> => {
    return onSnapshot(query(
      collection(db, "chat_conversations"),
      where("tutorAuthUserId", "==", tutorId),
      where("isDeleted", "==", false),
      limit(100),
    ), (snapshot) => {
      onUpdate(snapshot.docs.map((item) => {
        const data = item.data();
        const studentName = safeString(data.studentName, "Student");
        return { ...data, id: item.id, studentName, studentAvatar: avatarFor(studentName) };
      }).sort((a: any, b: any) => String(b.lastMessageAt ?? "").localeCompare(String(a.lastMessageAt ?? ""))));
    }, onError);
  },

  watchConversationsForStudent: async (
    studentId: string,
    onUpdate: (conversations: any[]) => void,
    onError: (error: Error) => void,
  ): Promise<() => void> => {
    const tutors = await DataStore.getTutors();
    return onSnapshot(query(
      collection(db, "chat_conversations"),
      where("studentId", "==", studentId),
      where("isDeleted", "==", false),
      limit(100),
    ), (snapshot) => {
      onUpdate(snapshot.docs.map((item) => {
        const data = item.data();
        const tutor = tutors.find((candidate) => candidate.id === data.tutorId || candidate.authUserId === data.tutorAuthUserId);
        return {
          ...data,
          id: item.id,
          tutorName: tutor?.name || "Tutor",
          tutorAvatar: tutor?.avatar_url || avatarFor("Tutor"),
        };
      }).sort((a: any, b: any) => String(b.lastMessageAt ?? "").localeCompare(String(a.lastMessageAt ?? ""))));
    }, onError);
  },

  getMessages: async (conversationId: string, pageSize = 50): Promise<any[]> => {
    const docs = await getDocs(query(
      collection(db, "chat_messages"),
      where("conversationId", "==", conversationId),
      orderBy("createdAt", "asc"),
      limit(Math.min(Math.max(pageSize, 1), 200)),
    ));
    return docs.docs.map((snapshot) => ({ ...snapshot.data(), id: snapshot.id }));
  },

  sendMessage: async (msg: {
    conversationId: string;
    senderId: string;
    senderRole: "student" | "tutor";
    body?: string;
    fileIds?: string[];
    fileNames?: string[];
    otherUserId: string;
  }): Promise<any> => {
    const user = auth.currentUser;
    if (!user || user.uid !== msg.senderId) {
      throw new Error("You can only send messages from your own account.");
    }
    const conversationRef = doc(db, "chat_conversations", msg.conversationId);
    const messageRef = doc(collection(db, "chat_messages"));
    const body = (msg.body || "").trim();
    if (body.length > 2000) throw new Error("Messages must be 2000 characters or fewer.");
    if (!body && (!msg.fileIds?.length || msg.fileIds.length > 1)) {
      throw new Error("Add a message or one attachment.");
    }
    if ((msg.fileIds?.length || 0) !== (msg.fileNames?.length || 0)) {
      throw new Error("Attachment details are incomplete.");
    }
    if (msg.fileNames?.some((name) => typeof name !== "string" || name.length > 150)) {
      throw new Error("Attachment names must be 150 characters or fewer.");
    }
    const preview = body
      ? body.slice(0, 80)
      : msg.fileNames?.[0]
        ? `📎 ${msg.fileNames[0]}`.slice(0, 80)
        : "New message";

    await runTransaction(db, async (transaction) => {
      const conversationSnapshot = await transaction.get(conversationRef);
      if (!conversationSnapshot.exists()) throw new Error("Conversation not found.");
      const conversation = conversationSnapshot.data();
      let senderRole: "student" | "tutor" | null = null;
      if (conversation.studentId === user.uid) senderRole = "student";
      else if (conversation.tutorAuthUserId === user.uid || conversation.tutorId === user.uid) senderRole = "tutor";
      else if (conversation.tutorId) {
        const tutorProfile = await transaction.get(doc(db, COLLECTIONS.TUTOR_PROFILES, conversation.tutorId));
        if (tutorProfile.exists() && tutorProfile.data().authUserId === user.uid) senderRole = "tutor";
      }
      if (!senderRole || senderRole !== msg.senderRole) {
        throw new Error("You are not a participant in this conversation.");
      }
      const unreadField = senderRole === "student" ? "tutorUnreadCount" : "studentUnreadCount";
      transaction.set(messageRef, {
        conversationId: msg.conversationId,
        senderId: user.uid,
        senderRole,
        body,
        fileIds: msg.fileIds || [],
        fileNames: msg.fileNames || [],
        isRead: false,
        createdAt: serverTimestamp(),
      });
      transaction.update(conversationRef, {
        lastMessageAt: serverTimestamp(),
        lastMessagePreview: preview,
        lastMessageId: messageRef.id,
        [unreadField]: increment(1),
      });
    });

    return {
      id: messageRef.id,
      conversationId: msg.conversationId,
      senderId: user.uid,
      senderRole: msg.senderRole,
      body,
      fileIds: msg.fileIds || [],
      fileNames: msg.fileNames || [],
      isRead: false,
      createdAt: new Date(),
    };
  },

  markMessagesRead: async (conversationId: string, readerRole: "student" | "tutor"): Promise<void> => {
    const user = auth.currentUser;
    if (!user) throw new Error("Sign in to read messages.");
    const conversationRef = doc(db, "chat_conversations", conversationId);
    const conversationSnapshot = await getDoc(conversationRef);
    if (!conversationSnapshot.exists()) throw new Error("Conversation not found.");
    const initialConversation = conversationSnapshot.data();
    const isStudent = readerRole === "student" && initialConversation.studentId === user.uid;
    let isTutor = readerRole === "tutor" && (
      initialConversation.tutorAuthUserId === user.uid || initialConversation.tutorId === user.uid
    );
    if (readerRole === "tutor" && !isTutor && initialConversation.tutorId) {
      const profile = await getDoc(doc(db, COLLECTIONS.TUTOR_PROFILES, initialConversation.tutorId));
      isTutor = profile.exists() && profile.data().authUserId === user.uid;
    }
    if (!isStudent && !isTutor) throw new Error("You are not a participant in this conversation.");

    const messageQuery = query(
      collection(db, "chat_messages"),
      where("conversationId", "==", conversationId),
      where("isRead", "==", false),
    );
    const unreadMessages = await getDocs(messageQuery);
    const unreadField = readerRole === "student" ? "studentUnreadCount" : "tutorUnreadCount";
    for (const messageSnapshot of unreadMessages.docs) {
      if (messageSnapshot.data().senderId === user.uid) continue;
      await runTransaction(db, async (transaction) => {
        const [currentConversation, currentMessage] = await Promise.all([
          transaction.get(conversationRef),
          transaction.get(messageSnapshot.ref),
        ]);
        if (!currentConversation.exists()) throw new Error("Conversation not found.");
        if (!currentMessage.exists()) return;
        const currentData = currentMessage.data();
        if (currentData.isRead || currentData.senderId === user.uid) return;
        if (currentData.conversationId !== conversationId) {
          throw new Error("Message does not belong to this conversation.");
        }
        transaction.update(currentMessage.ref, { isRead: true });
        transaction.update(conversationRef, {
          [unreadField]: increment(-1),
          lastReadMessageId: currentMessage.id,
        });
      });
    }
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // CHAT — ADMIN
  // ─────────────────────────────────────────────────────────────────────────────
  getAllChatConversations: async (): Promise<any[]> => {
    const snapshot = await getDocs(query(
      collection(db, "chat_conversations"),
      where("isDeleted", "==", false),
      orderBy("lastMessageAt", "desc"),
      limit(200),
    ));
    const docs = snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
    const tutors = await DataStore.getTutors();
    return (await Promise.all(docs.map(async (d: any) => {
      const student = await getDocument(COLLECTIONS.USERS, d.studentId);
      const studentName = student?.displayName || student?.name || student?.email || "Student";
      const tutor = tutors.find((t: any) =>
        t.id === d.tutorId || t.authUserId === d.tutorAuthUserId || t.authUserId === d.tutorId,
      );
      return {
        ...d,
        studentName,
        tutorName: tutor?.name || "Tutor",
        studentAvatar: avatarFor(studentName),
        tutorAvatar: tutor?.avatar_url || avatarFor("Tutor"),
      };
    }))).sort((a, b) => String(b.lastMessageAt ?? "").localeCompare(String(a.lastMessageAt ?? "")));
  },

  getAdminChatMessages: async (
    conversationId: string,
    pageSize = 100,
  ): Promise<any[]> => {
    const docs = await getDocs(query(
      collection(db, "chat_messages"),
      where("conversationId", "==", conversationId),
      orderBy("createdAt", "asc"),
      limit(Math.min(Math.max(pageSize, 1), 200)),
    ));
    return docs.docs.map((item) => ({ ...item.data(), id: item.id }));
  },

  uploadChatAttachment: async (file: File, conversationId: string, userId: string): Promise<{ fileId: string; fileName: string }> => {
    if (!auth.currentUser || auth.currentUser.uid !== userId) {
      throw new Error("You can only upload attachments from your own account.");
    }
    const allowedTypes = new Set(["image/jpeg", "image/png", "application/pdf", "text/plain"]);
    if (!allowedTypes.has(file.type)) throw new Error("Choose a PNG, JPEG, PDF, or text file.");
    if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
      throw new Error("Attachments must be smaller than 10 MB.");
    }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "attachment";
    const fileRef = storageRef(storage, `chat-attachments/${conversationId}/${userId}/${crypto.randomUUID()}-${safeName}`);
    await uploadBytes(fileRef, file, { contentType: file.type });
    return { fileId: fileRef.fullPath, fileName: file.name };
  },

  getChatAttachmentBlob: async (fileId: string): Promise<Blob> => {
    if (!auth.currentUser) throw new Error("Sign in to download this attachment.");
    if (!fileId.startsWith("chat-attachments/")) throw new Error("Invalid chat attachment.");
    return getBlob(storageRef(storage, fileId), 10 * 1024 * 1024);
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // PAYMENTS / EARNINGS
  // ─────────────────────────────────────────────────────────────────────────────
  getPaymentsForTutor: async (tutorId: string): Promise<any[]> => {
    try {
      const candidates = await resolveTutorIdCandidates(tutorId);
      const docs = await listDocuments("payments", [
        Query.equal("tutorId", candidates.length > 1 ? candidates : candidates[0]),
        Query.equal("isDeleted", false),
        Query.orderDesc("createdAt"),
        Query.limit(100),
      ]);
      return docs.map((d: any) => ({ ...d, id: d.$id }));
    } catch { return []; }
  },

  createPayment: async (payment: {
    tutorId: string;
    studentId?: string;
    lessonId?: string;
    amountGbp: number;
    status?: string;
    description?: string;
    periodStart?: string;
    periodEnd?: string;
  }): Promise<void> => {
    await createDocument("payments", {
      tutorId: payment.tutorId,
      studentId: payment.studentId || null,
      lessonId: payment.lessonId || null,
      amountGbp: payment.amountGbp,
      status: payment.status || "pending",
      description: payment.description || "",
      periodStart: payment.periodStart || null,
      periodEnd: payment.periodEnd || null,
      paidAt: null,
      createdAt: new Date().toISOString(),
      isDeleted: false,
    });
  },

  markPaymentPaid: async (paymentId: string): Promise<void> => {
    await upsertDocument("payments", paymentId, {
      status: "paid",
      paidAt: new Date().toISOString(),
    });
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // PROFILE PICTURE (Firebase Storage)
  // ─────────────────────────────────────────────────────────────────────────────
  uploadProfilePicture: async (file: File, userId: string): Promise<{ fileId: string; url: string }> => {
    const fileRef = storageRef(storage, `profile-media/${userId}/${ID.unique()}`);
    await uploadBytes(fileRef, file);
    const url = await getDownloadURL(fileRef);
    return { fileId: fileRef.fullPath, url };
  },

  uploadBlogImage: async (
    file: File,
    userId: string,
  ): Promise<{ fileId: string; url: string }> => {
    if (!file.type.startsWith("image/")) {
      throw new Error("Please select an image.");
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Blog images must be smaller than 5 MB.");
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const fileRef = storageRef(
      storage,
      `blog-images/${userId}/${crypto.randomUUID()}-${safeName}`,
    );

    await uploadBytes(fileRef, file, { contentType: file.type });

    return {
      fileId: fileRef.fullPath,
      url: await getDownloadURL(fileRef),
    };
  },

  getFilePreviewUrl: async (_bucketId: string, fileId: string, _width = 256): Promise<string> => {
    // Firebase Storage doesn't do on-the-fly image resizing.
    // fileId is stored as the full storage path. Return the real HTTPS download URL.
    if (!fileId) return "";
    try {
      return await getDownloadURL(storageRef(storage, fileId));
    } catch {
      return "";
    }
  },

  getFileDownloadUrl: async (_bucketId: string, fileId: string): Promise<string> => {
    // fileId is stored as the full Firebase Storage path.
    // Returns the real HTTPS download URL via getDownloadURL.
    if (!fileId) return "";
    try {
      return await getDownloadURL(storageRef(storage, fileId));
    } catch {
      return "";
    }
  },

  uploadFile: async (file: File, bucketId: string, userId: string): Promise<{ fileId: string; fileName: string }> => {
    const fileRef = storageRef(storage, `${bucketId}/${userId}/${ID.unique()}-${file.name}`);
    await uploadBytes(fileRef, file);
    return { fileId: fileRef.fullPath, fileName: file.name };
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // SCHEDULE EXCEPTIONS (tutor unavailable dates)
  // ─────────────────────────────────────────────────────────────────────────────
  getScheduleExceptions: async (tutorId: string): Promise<any[]> => {
    const ids = await resolveTutorIdCandidates(tutorId);
    const results = await Promise.all(ids.map((id) => listDocuments("schedule_exceptions", [Query.equal("tutorId", id), Query.orderAsc("date")])));
    return [...new Map(results.flat().map((d: any) => [d.$id || d.id, { ...d, id: d.$id || d.id }])).values()];
  },

  addScheduleException: async (tutorId: string, date: string, reason?: string, kind: "unavailable" | "limited" = "unavailable", startTime?: string, endTime?: string, timezone?: string): Promise<void> => {
    const profile = (await DataStore.getTutorProfilesByUserId(tutorId))[0];
    if (!profile?.id || profile.authUserId !== tutorId) throw new Error("Tutor profile mapping could not be verified.");
    const parsedDate = new Date(`${date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) throw new Error("Choose a valid date.");
    if (reason && reason.length > 300) throw new Error("Reason must be 300 characters or fewer.");
    if (kind === "limited" && (!startTime || !endTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime) || startTime >= endTime)) {
      throw new Error("Limited availability needs a valid start and end time.");
    }
    await createDocument("schedule_exceptions", {
      tutorId,
      tutorProfileId: profile.id,
      tutorAuthUserId: tutorId,
      date,
      reason: reason || "",
      kind,
      timezone: timezone || "UTC",
      ...(kind === "limited" ? { startTime, endTime } : {}),
      createdAt: new Date().toISOString(),
    });
  },

  removeScheduleException: async (id: string): Promise<void> => {
    await deleteDocument("schedule_exceptions", id);
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // MESSAGING — Sends email via the Firebase Extension "Trigger Email from Firestore".
  // Requires the extension to be installed from:
  //   https://extensions.dev/extensions/firebase/firestore-send-email
  // Configure it to watch the 'mail' collection with your Resend SMTP credentials.
  // ─────────────────────────────────────────────────────────────────────────────
  sendTopicEmail: async (opts: {
    topicId: string;
    subject: string;
    body: string;
    recipientEmail?: string;
  }): Promise<void> => {
    if (!opts.recipientEmail) {
      // No recipient email — skip silently (in-app notification still fires)
      return;
    }
    try {
      // Fire-and-forget write to the 'mail' collection.
      // The "Trigger Email from Firestore" extension picks this up and sends via Resend SMTP.
      addDoc(collection(db, "mail"), {
        to: opts.recipientEmail,
        message: {
          subject: opts.subject,
          html: `<p>${opts.body.replace(/\n/g, "<br>")}</p>`,
        },
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      // Non-critical — log but don't throw so in-app notifications still work
      console.warn("[sendTopicEmail] Failed to write mail document:", err);
    }
  },

  // Notify a specific user by userId — creates in-app notification AND sends email
  notifyUser: async (opts: {
    userId: string;
    userRole: "student" | "tutor";
    type: string;
    title: string;
    body: string;
    link?: string;
    sendEmail?: boolean;
  }): Promise<void> => {
    // Always create in-app notification
    await DataStore.createNotification({
      user_id: opts.userId,
      type: opts.type,
      title: opts.title,
      body: opts.body,
      link: opts.link,
    });

    // Optionally send email via topic
    if (opts.sendEmail !== false) {
      // Look up the user's email to pass to sendTopicEmail
      let recipientEmail: string | undefined;
      try {
        const userDoc = await getDocument(COLLECTIONS.USERS, opts.userId);
        recipientEmail = userDoc?.email || undefined;
      } catch { /* ignore — email is best-effort */ }

      await DataStore.sendTopicEmail({
        topicId: opts.userRole === "student" ? "students" : "tutors",
        subject: opts.title,
        body: `${opts.body}${opts.link ? `\n\nView here: ${typeof window !== "undefined" ? window.location.origin : ""}${opts.link}` : ""}`,
        recipientEmail,
      });
    }
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // BOOKINGS
  // ─────────────────────────────────────────────────────────────────────────────

  createBooking: async (params: {
    tutorId: string;
    tutorAuthUserId: string;
    tutorName: string;
    studentId: string;
    studentName: string;
    preferredDate: string;
    preferredTime: string;
    coverNote: string;
    courseCode?: string;
    sessionFormat?: "one_on_one" | "group";
  }): Promise<Booking> => {
    const referenceCode = generateBookingRef();
    const now = new Date().toISOString();
    const data = {
      studentId: params.studentId,
      tutorId: params.tutorId,
      tutorAuthUserId: params.tutorAuthUserId,
      tutorName: params.tutorName,
      studentName: params.studentName,
      requestedAt: now,
      preferredDate: params.preferredDate,
      preferredTime: params.preferredTime,
      coverNote: params.coverNote,
      courseCode: params.courseCode ?? null,
      sessionFormat: params.sessionFormat ?? null,
      status: 'pending_tutor' as BookingStatus,
      referenceCode,
      receiptUrl: null,
      receiptPath: null,
      receiptUploadedAt: null,
      adminNote: null,
      confirmedAt: null,
      meetingRoomUrl: null,
      isDeleted: false,
    };
    const doc = await createDocument(COLLECTIONS.BOOKINGS, data);
    // The notifyNewBooking Cloud Function delivers the tutor/admin alerts.
    // This must happen server-side: a student is not allowed to write another
    // user's notifications, email queue, or FCM tokens.
    return {
      id: doc.$id || doc.id,
      ...data,
      classQty: null,
      classRateSAR: null,
      platformFeesSAR: 5,
      discountSAR: 0,
      totalAmountSAR: null,
      tenant: 'main' as const,
      sessionFormat: (params.sessionFormat ?? null) as "one_on_one" | "group" | null,
      courseCode: params.courseCode ?? null,
      demoLessonId: null,
      geminiVerification: null,
    };
  },

  respondToBooking: async (bookingId: string, response: 'accept' | 'decline'): Promise<void> => {
    const bookingDoc = await getDocument(COLLECTIONS.BOOKINGS, bookingId);
    if (!bookingDoc) throw new Error(`Booking ${bookingId} not found`);

    const newStatus: BookingStatus = response === 'accept' ? 'awaiting_payment' : 'declined';
    await upsertDocument(COLLECTIONS.BOOKINGS, bookingId, { status: newStatus });

    if (response === 'accept') {
      // Auto-set payment terms (1 session) so student can pay immediately
      try {
        const tutorProfile = await DataStore.getTutorProfileById(bookingDoc.tutorId);
        if (tutorProfile) {
          const isEffat = !!bookingDoc.sessionFormat;
          const isGroup = bookingDoc.sessionFormat === 'group';
          const classRateSAR = isEffat
            ? (isGroup
                ? (tutorProfile.groupEffatRateSar ?? tutorProfile.effatRateSar ?? 0)
                : (tutorProfile.effatRateSar ?? 0))
            : (tutorProfile.oneOnOneRateUsd ?? tutorProfile.hourly_rate ?? 0);
          const tenant = isEffat ? 'effat' : 'main';
          await upsertDocument(COLLECTIONS.BOOKINGS, bookingId, {
            classQty: 1,
            classRateSAR,
            platformFeesSAR: 5,
            discountSAR: 0,
            totalAmountSAR: classRateSAR + 5,
            tenant,
          });
        }
      } catch (err) {
        console.error('[respondToBooking] Failed to auto-set payment terms:', err);
      }
    }

    const { studentId, tutorName } = bookingDoc;
    try {
      const sendEmail = await shouldSendBookingEmail(studentId);
      if (response === 'accept') {
        await DataStore.notifyUser({
          userId: studentId,
          userRole: 'student',
          type: 'booking',
          title: `Your session with ${tutorName} was accepted — please complete payment`,
          body: 'Your session request has been accepted. Please proceed to payment to confirm your booking.',
          link: '/student/bookings',
          sendEmail,
        });
      } else {
        await DataStore.notifyUser({
          userId: studentId,
          userRole: 'student',
          type: 'booking',
          title: `Your session request with ${tutorName} was declined`,
          body: 'Unfortunately your session request was not accepted at this time.',
          link: '/student/bookings',
          sendEmail,
        });
      }
    } catch (err) {
      console.error('[respondToBooking] Failed to notify student:', err);
    }
  },

  uploadReceipt: async (bookingId: string, file: File): Promise<void> => {
    const bookingDoc = await getDocument(COLLECTIONS.BOOKINGS, bookingId);
    if (!bookingDoc) throw new Error(`Booking ${bookingId} not found`);

    const fileRef = storageRef(storage, `booking-receipts/${bookingId}/${file.name}`);
    await uploadBytes(fileRef, file);
    const receiptUrl = await getDownloadURL(fileRef);
    const receiptPath = fileRef.fullPath;
    const now = new Date().toISOString();

    await upsertDocument(COLLECTIONS.BOOKINGS, bookingId, {
      receiptUrl,
      receiptPath,
      receiptUploadedAt: now,
      status: 'verifying_receipt' as BookingStatus,
    });

    // Notify all admins
    try {
      const admins = await listDocuments(COLLECTIONS.USERS, [
        Query.equal('role', 'admin'),
        Query.equal('active', true),
      ]);
      for (const admin of admins) {
        const adminId = admin.authUserId || admin.$id || admin.id;
        if (!adminId) continue;
        await DataStore.notifyUser({
          userId: adminId,
          userRole: 'tutor', // admin notifications use tutor channel for email routing
          type: 'booking',
          title: `Receipt uploaded for booking ${bookingDoc.referenceCode}`,
          body: `A student has uploaded a payment receipt for booking ${bookingDoc.referenceCode}. Please review.`,
          link: '/admin/scheduling',
          sendEmail: true,
        });
      }
    } catch (err) {
      console.error('[uploadReceipt] Failed to notify admins:', err);
    }
  },


  moderateReceipt: async (bookingId: string, decision: 'approve' | 'reject', adminNote?: string): Promise<void> => {
    const bookingDoc = await getDocument(COLLECTIONS.BOOKINGS, bookingId);
    if (!bookingDoc) throw new Error(`Booking ${bookingId} not found`);

    const now = new Date().toISOString();
    const studentId = bookingDoc.studentId;
    const tutorUserId = bookingDoc.tutorAuthUserId || bookingDoc.tutorId;
    const referenceCode = bookingDoc.referenceCode || bookingId;

    if (decision === 'approve') {
      if (!studentId || !tutorUserId) {
        throw new Error('Booking is missing its student or tutor ID.');
      }

      // Build the demo lesson from the booking's preferred date and time.
      const preferredDate = String(bookingDoc.preferredDate || '').trim();
      const preferredTime = String(bookingDoc.preferredTime || '').trim();

      if (!preferredDate || !preferredTime) {
        throw new Error('Booking is missing its preferred date or time.');
      }

      const startsAtDate = new Date(`${preferredDate}T${preferredTime}`);

      if (Number.isNaN(startsAtDate.getTime())) {
        throw new Error('Booking contains an invalid preferred date or time.');
      }

      const endsAtDate = new Date(startsAtDate.getTime() + 60 * 60 * 1000);

      // Stable ID prevents duplicate lessons if approval is retried.
      const lessonId = `booking_${bookingId}_demo`;

      await upsertDocument(COLLECTIONS.LESSONS, lessonId, {
        bookingId,
        studentId,
        tutorId: tutorUserId,
        subject: bookingDoc.subject || 'Demo lesson',
        academicLevel: bookingDoc.academicLevel || '',
        startsAt: startsAtDate.toISOString(),
        endsAt: endsAtDate.toISOString(),
        notes: bookingDoc.coverNote || '',
        createdBy: auth.currentUser?.uid || null,
        status: 'scheduled',
        isDeleted: false,
      });

      // Confirm booking and link it to its lesson.
      await upsertDocument(COLLECTIONS.BOOKINGS, bookingId, {
        status: 'confirmed' as BookingStatus,
        confirmedAt: bookingDoc.confirmedAt || now,
        demoLessonId: lessonId,
        adminNote: null,
      });

      // Avoid sending duplicate notifications on approval retries.
      if (bookingDoc.status !== 'confirmed') {
        try {
          const sendEmailStudent = await shouldSendBookingEmail(studentId);
          await DataStore.notifyUser({
            userId: studentId,
            userRole: 'student',
            type: 'booking',
            title: `Booking ${referenceCode} confirmed!`,
            body: 'Your demo booking has been confirmed. Your demo is scheduled.',
            link: '/student/bookings',
            sendEmail: sendEmailStudent,
          });
        } catch (err) {
          console.error('[moderateReceipt] Failed to notify student:', err);
        }

        try {
          const sendEmailTutor = await shouldSendBookingEmail(tutorUserId);
          await DataStore.notifyUser({
            userId: tutorUserId,
            userRole: 'tutor',
            type: 'booking',
            title: `Booking ${referenceCode} confirmed!`,
            body: 'A student booking has been confirmed. The demo is scheduled.',
            link: '/tutor/bookings',
            sendEmail: sendEmailTutor,
          });
        } catch (err) {
          console.error('[moderateReceipt] Failed to notify tutor:', err);
        }
      }
    } else {
      await upsertDocument(COLLECTIONS.BOOKINGS, bookingId, {
        status: 'awaiting_payment' as BookingStatus,
        adminNote: adminNote || null,
      });

      try {
        const sendEmail = await shouldSendBookingEmail(studentId);
        await DataStore.notifyUser({
          userId: studentId,
          userRole: 'student',
          type: 'booking',
          title: 'Receipt rejected — please re-upload',
          body: adminNote
            ? `Receipt rejected — please re-upload. Reason: ${adminNote}`
            : 'Your receipt was rejected. Please upload a valid payment receipt.',
          link: '/student/bookings',
          sendEmail,
        });
      } catch (err) {
        console.error('[moderateReceipt] Failed to notify student:', err);
      }
    }
  },


  getBookingsForStudent: async (studentId: string): Promise<Booking[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.BOOKINGS, [
        Query.equal('studentId', studentId),
        Query.equal('isDeleted', false),
        Query.orderDesc('requestedAt'),
        Query.limit(50),
      ]);
      return docs.map((d: any) => ({
        id: d.$id || d.id,
        studentId: d.studentId,
        tutorId: d.tutorId,
        tutorAuthUserId: d.tutorAuthUserId,
        tutorName: d.tutorName,
        studentName: d.studentName,
        requestedAt: d.requestedAt,
        preferredDate: d.preferredDate,
        preferredTime: d.preferredTime,
        coverNote: d.coverNote,
        status: d.status as BookingStatus,
        referenceCode: d.referenceCode,
        receiptUrl: d.receiptUrl ?? null,
        receiptPath: d.receiptPath ?? null,
        receiptUploadedAt: d.receiptUploadedAt ?? null,
        adminNote: d.adminNote ?? null,
        confirmedAt: d.confirmedAt ?? null,
        meetingRoomUrl: d.meetingRoomUrl ?? null,
        isDeleted: Boolean(d.isDeleted),
        classQty: d.classQty ?? null,
        classRateSAR: d.classRateSAR ?? null,
        platformFeesSAR: d.platformFeesSAR ?? 5,
        discountSAR: d.discountSAR ?? 0,
        totalAmountSAR: d.totalAmountSAR ?? null,
        tenant: (d.tenant ?? "main") as "main" | "effat",
        sessionFormat: (d.sessionFormat ?? null) as "one_on_one" | "group" | null,
        courseCode: (d.courseCode ?? null) as string | null,
        demoLessonId: (d.demoLessonId ?? null) as string | null,
        geminiVerification: d.geminiVerification ?? null,
      }));
    } catch (err) {
      console.error('[getBookingsForStudent] Failed:', err);
      return [];
    }
  },

  getBookingsForTutor: async (tutorAuthUserId: string): Promise<Booking[]> => {
    try {
      // New bookings always store the Firebase Auth UID. Query that exact
      // value first: it is independent of profile duplicates and needs no
      // composite index. Older bookings addressed to a profile ID are added
      // separately below for backwards compatibility.
      const profileIds = (await resolveTutorIdCandidates(tutorAuthUserId))
        .filter((id) => id !== tutorAuthUserId);
      const resultSets = await Promise.all([
        listDocuments(COLLECTIONS.BOOKINGS, [
          Query.equal('tutorAuthUserId', tutorAuthUserId),
          Query.limit(100),
        ]),
        ...profileIds.map((profileId) => listDocuments(COLLECTIONS.BOOKINGS, [
          Query.equal('tutorId', profileId),
          Query.limit(100),
        ]).catch(() => [])),
      ]);
      const docs = [...new Map(resultSets.flat().map((item: any) => [item.$id || item.id, item])).values()]
        .filter((item: any) => item.isDeleted !== true)
        .sort((a: any, b: any) => String(b.requestedAt ?? '').localeCompare(String(a.requestedAt ?? '')))
        .slice(0, 50);
      return docs.map((d: any) => ({
        id: d.$id || d.id,
        studentId: d.studentId,
        tutorId: d.tutorId,
        tutorAuthUserId: d.tutorAuthUserId,
        tutorName: d.tutorName,
        studentName: d.studentName,
        requestedAt: d.requestedAt,
        preferredDate: d.preferredDate,
        preferredTime: d.preferredTime,
        coverNote: d.coverNote,
        status: d.status as BookingStatus,
        referenceCode: d.referenceCode,
        receiptUrl: d.receiptUrl ?? null,
        receiptPath: d.receiptPath ?? null,
        receiptUploadedAt: d.receiptUploadedAt ?? null,
        adminNote: d.adminNote ?? null,
        confirmedAt: d.confirmedAt ?? null,
        meetingRoomUrl: d.meetingRoomUrl ?? null,
        isDeleted: Boolean(d.isDeleted),
        classQty: d.classQty ?? null,
        classRateSAR: d.classRateSAR ?? null,
        platformFeesSAR: d.platformFeesSAR ?? 5,
        discountSAR: d.discountSAR ?? 0,
        totalAmountSAR: d.totalAmountSAR ?? null,
        tenant: (d.tenant ?? "main") as "main" | "effat",
        sessionFormat: (d.sessionFormat ?? null) as "one_on_one" | "group" | null,
        courseCode: (d.courseCode ?? null) as string | null,
        demoLessonId: (d.demoLessonId ?? null) as string | null,
        geminiVerification: d.geminiVerification ?? null,
      }));
    } catch (err) {
      console.error('[getBookingsForTutor] Failed:', err);
      return [];
    }
  },

  getAllPendingReceipts: async (): Promise<Booking[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.BOOKINGS, [
        Query.equal('status', 'verifying_receipt'),
        Query.equal('isDeleted', false),
        Query.orderDesc('requestedAt'),
        Query.limit(100),
      ]);
      return docs.map((d: any) => ({
        id: d.$id || d.id,
        studentId: d.studentId,
        tutorId: d.tutorId,
        tutorAuthUserId: d.tutorAuthUserId,
        tutorName: d.tutorName,
        studentName: d.studentName,
        requestedAt: d.requestedAt,
        preferredDate: d.preferredDate,
        preferredTime: d.preferredTime,
        coverNote: d.coverNote,
        status: d.status as BookingStatus,
        referenceCode: d.referenceCode,
        receiptUrl: d.receiptUrl ?? null,
        receiptPath: d.receiptPath ?? null,
        receiptUploadedAt: d.receiptUploadedAt ?? null,
        adminNote: d.adminNote ?? null,
        confirmedAt: d.confirmedAt ?? null,
        meetingRoomUrl: d.meetingRoomUrl ?? null,
        isDeleted: Boolean(d.isDeleted),
        classQty: d.classQty ?? null,
        classRateSAR: d.classRateSAR ?? null,
        platformFeesSAR: d.platformFeesSAR ?? 5,
        discountSAR: d.discountSAR ?? 0,
        totalAmountSAR: d.totalAmountSAR ?? null,
        tenant: (d.tenant ?? "main") as "main" | "effat",
        sessionFormat: (d.sessionFormat ?? null) as "one_on_one" | "group" | null,
        courseCode: (d.courseCode ?? null) as string | null,
        demoLessonId: (d.demoLessonId ?? null) as string | null,
        geminiVerification: d.geminiVerification ?? null,
      }));
    } catch (err) {
      console.error('[getAllPendingReceipts] Failed:', err);
      return [];
    }
  },

  softDeleteBooking: async (bookingId: string): Promise<void> => {
    await upsertDocument(COLLECTIONS.BOOKINGS, bookingId, { isDeleted: true });
  },

  setPaymentTerms: async (
    bookingId: string,
    params: { classQty: number; classRateSAR: number; discountSAR: number; tenant?: "main" | "effat" },
  ): Promise<void> => {
    const { classQty, classRateSAR, discountSAR, tenant = "main" } = params;
    const totalAmountSAR = classQty * classRateSAR - discountSAR + 5;
    await upsertDocument(COLLECTIONS.BOOKINGS, bookingId, {
      classQty,
      classRateSAR,
      platformFeesSAR: 5,
      discountSAR,
      tenant,
      totalAmountSAR,
    });
  },

  getAllAwaitingPaymentBookings: async (): Promise<Booking[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.BOOKINGS, [
        Query.equal('status', 'awaiting_payment'),
        Query.equal('isDeleted', false),
        Query.orderDesc('requestedAt'),
        Query.limit(100),
      ]);
      return docs.map((d: any) => ({
        id: d.$id || d.id,
        studentId: d.studentId,
        tutorId: d.tutorId,
        tutorAuthUserId: d.tutorAuthUserId,
        tutorName: d.tutorName,
        studentName: d.studentName,
        requestedAt: d.requestedAt,
        preferredDate: d.preferredDate,
        preferredTime: d.preferredTime,
        coverNote: d.coverNote,
        status: d.status as BookingStatus,
        referenceCode: d.referenceCode,
        receiptUrl: d.receiptUrl ?? null,
        receiptPath: d.receiptPath ?? null,
        receiptUploadedAt: d.receiptUploadedAt ?? null,
        adminNote: d.adminNote ?? null,
        confirmedAt: d.confirmedAt ?? null,
        meetingRoomUrl: d.meetingRoomUrl ?? null,
        isDeleted: Boolean(d.isDeleted),
        classQty: d.classQty ?? null,
        classRateSAR: d.classRateSAR ?? null,
        platformFeesSAR: d.platformFeesSAR ?? 5,
        discountSAR: d.discountSAR ?? 0,
        totalAmountSAR: d.totalAmountSAR ?? null,
        tenant: (d.tenant ?? "main") as "main" | "effat",
        sessionFormat: (d.sessionFormat ?? null) as "one_on_one" | "group" | null,
        courseCode: (d.courseCode ?? null) as string | null,
        demoLessonId: (d.demoLessonId ?? null) as string | null,
        geminiVerification: d.geminiVerification ?? null,
      }));
    } catch (err) {
      console.error('[getAllAwaitingPaymentBookings] Failed:', err);
      return [];
    }
  },

  createPaymentRecord: async (data: Omit<Payment, 'id'>): Promise<Payment> => {
    const result = await createDocument(COLLECTIONS.PAYMENTS, { ...data });
    return { ...data, id: result.id } as Payment;
  },

  getPaymentByBookingId: async (bookingId: string): Promise<Payment | null> => {
    try {
      const docs = await listDocuments(COLLECTIONS.PAYMENTS, [
        Query.equal('bookingId', bookingId),
        Query.limit(1),
      ]);
      if (docs.length === 0) return null;
      const d = docs[0];
      return { ...d, id: d.$id || d.id } as Payment;
    } catch {
      return null;
    }
  },

  // --- EFFAT UNIVERSITY ---

  getEffatColleges(): string[] {
    return [
      'College of Business',
      'College of Engineering',
      'College of Architecture & Design',
      'College of Humanities',
    ];
  },

  getEffatTutors: async (): Promise<Tutor[]> => {
    const tutors = await DataStore.getTutors();
    return tutors.filter(t => (t.tracks ?? ['igcse']).includes('effat'));
  },

  getEffatCourses: async (): Promise<{ courseCode: string; courseTitle: string; college: string }[]> => {
    const tutors = await DataStore.getEffatTutors();
    const all = tutors.flatMap(t => t.courses ?? []);
    const seen = new Set<string>();
    const deduped = all.filter(c => {
      if (seen.has(c.courseCode)) return false;
      seen.add(c.courseCode);
      return true;
    });
    return deduped.sort((a, b) => a.courseCode.localeCompare(b.courseCode));
  },

  submitCourseRequest: async (payload: {
    name?: string;
    email?: string;
    whatsapp?: string;
    courseCode: string;
    courseTitle?: string;
    college?: string;
    examDate?: string;
    track: 'igcse' | 'effat';
  }): Promise<void> => {
    await addDoc(collection(db, COLLECTIONS.COURSE_REQUESTS), {
      ...Object.fromEntries(
        Object.entries(payload).filter(([, value]) => value !== undefined)
      ),
      courseCode: normalizeCourseCode(payload.courseCode),
      _createdAt: new Date().toISOString(),
    });
  },

  findTutorProfileByEmail: async (email: string): Promise<any | null> => {
    if (!email) return null;
    try {
      const byContact = await listDocuments(COLLECTIONS.TUTOR_PROFILES, [
        Query.equal('contactEmail', email),
        Query.limit(1),
      ]);
      if (byContact.length > 0) return byContact[0];
    } catch { }
    try {
      const byEmail = await listDocuments(COLLECTIONS.TUTOR_PROFILES, [
        Query.equal('email', email),
        Query.limit(1),
      ]);
      if (byEmail.length > 0) return byEmail[0];
    } catch { }
    return null;
  },

  getEffatTutorApplicationsFromDB: async (): Promise<any[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.EFFAT_TUTOR_APPLICATIONS, [
        Query.orderDesc('_createdAt'),
        Query.limit(200),
      ]);
      if (docs.length > 0) return docs;
    } catch { }
    return [];
  },

  getCourseRequestsFromDB: async (): Promise<any[]> => {
    try {
      const docs = await listDocuments(COLLECTIONS.COURSE_REQUESTS, [
        Query.orderDesc('_createdAt'),
        Query.limit(200),
      ]);
      return docs;
    } catch { }
    return [];
  },

  updateEffatTutorApplicationStatus: async (
    id: string,
    status: 'pending' | 'approved' | 'rejected',
    notes?: string,
  ): Promise<void> => {
    await upsertDocument(COLLECTIONS.EFFAT_TUTOR_APPLICATIONS, id, {
      status,
      internalNotes: notes ?? null,
      reviewedAt: new Date().toISOString(),
    });
  },

  // ── Effat Resources ──────────────────────────────────────────────────────────

  getEffatResources: async (college?: string): Promise<EffatResource[]> => {
    try {
      const queries = college ? [Query.equal('college', college)] : [];
      const docs = await listDocuments(COLLECTIONS.EFFAT_RESOURCES, queries);
      return docs.map((d: any) => ({
        id: d.$id || d.id,
        courseCode: d.courseCode || '',
        courseTitle: d.courseTitle || '',
        college: d.college || '',
        pdfUrl: d.pdfUrl || '',
        pdfPath: d.pdfPath || '',
        uploadedBy: d.uploadedBy || '',
        createdAt: d.createdAt || d._createdAt || '',
        description: d.description || '',
      }));
    } catch {
      return [];
    }
  },

  createEffatResource: async (resource: Omit<EffatResource, 'id'>): Promise<EffatResource> => {
    const doc = await createDocument(COLLECTIONS.EFFAT_RESOURCES, resource);
    return { ...resource, id: doc.$id || doc.id };
  },

  deleteEffatResource: async (id: string): Promise<void> => {
    await deleteDocument(COLLECTIONS.EFFAT_RESOURCES, id);
  },

  uploadEffatResourcePdf: async (file: File, courseCode: string): Promise<{ url: string; path: string }> => {
    const path = `effat-resources/${courseCode}/${Date.now()}_${file.name}`;
    const ref = storageRef(storage, path);
    await uploadBytes(ref, file);
    const url = await getDownloadURL(ref);
    return { url, path };
  },

};

export type { Tutor as TutorData };

export type Credit = {
  id?: string;
  name: string;
  role: string;
  contribution: string;
  order: number;
};

export function tutorSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "");
}

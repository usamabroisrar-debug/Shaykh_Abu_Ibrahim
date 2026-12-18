import { cookies } from "next/headers";
import Image from "next/image";
import { redirect } from "next/navigation";
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  ClipboardList,
  CreditCard,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  LayoutDashboard,
  Library,
  Settings,
  SlidersHorizontal,
  Users,
  Video,
} from "lucide-react";
import { StructuredEditor } from "@/components/admin/StructuredEditor";
import { SignOutButton } from "@/components/auth/SignOutButton";
import {
  resolveLocalizedInlineText,
  resolveLocalizedRichText,
} from "@/lib/content-localization";
import { auth, getDashboardPath } from "@/lib/auth";
import { getAdminDashboardData } from "@/lib/dashboard";
import { getLocaleFromCookies, type SiteLocale } from "@/lib/locale";
import { getTeacherApprovalStatus } from "@/lib/teacher-approval";
import { getThemeFromCookies } from "@/lib/theme";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { PERMANENT_BLOG_CATEGORIES } from "@/data/blogs";
import { getAdminBlogs } from "@/services/blog/blog.service";
import { getAdminBooks } from "@/services/book/book.service";
import { getAdminCourses } from "@/services/course/course.service";
import {
  getHomepageHeroSettings,
  getSiteSettings,
} from "@/services/settings/site-settings.service";
import { getAllDailyGuidanceSlides } from "@/services/slider/daily-slider.service";
import {
  createBookAction,
  createBlogAction,
  createAssignmentAction,
  createCourseAction,
  createEnrollmentAction,
  createLiveClassAction,
  createLessonAction,
  createMediaRecordAction,
  createPaymentAction,
  deleteBookAction,
  deleteBlogAction,
  deleteCourseAction,
  deleteDailySlideAction,
  issueCertificateAction,
  reorderDailySlideAction,
  saveDailySlideAction,
  saveHomepageHeroSettingsAction,
  saveSiteSettingsAction,
  toggleBlogStatusAction,
  toggleCourseStatusAction,
  toggleDailySlideAction,
  updateAdmissionStatusAction,
  updateBookAction,
  updateBlogAction,
  updateCourseAction,
  updateLiveClassAction,
  updateTeacherApprovalAction,
} from "./actions";
import styles from "./page.module.css";

type AdmissionItem = {
  id: string;
  name: string;
  course?: string | null;
  status?: string | null;
  createdAt?: Date | string | null;
};

type ContactItem = {
  id: string;
  name: string;
  email?: string | null;
  subject?: string | null;
  createdAt?: Date | string | null;
};

type SubmissionItem = {
  id: string;
  status?: string | null;
  updatedAt?: Date | string | null;
  assignment?: {
    title?: string | null;
  } | null;
  student?: {
    name?: string | null;
  } | null;
};

type PaymentItem = {
  id: string;
  amount?: { toNumber(): number } | number | null;
  currency?: string | null;
  status?: string | null;
  createdAt?: Date | string | null;
  user?: {
    name?: string | null;
  } | null;
  course?: {
    title?: string | null;
  } | null;
};

type CertificateItem = {
  id: string;
  certificateNo?: string | null;
  verificationId?: string | null;
  studentName?: string | null;
  courseName?: string | null;
  teacherName?: string | null;
  issuedAt?: Date | string | null;
};

type DashboardData = {
  users: number;
  metrics: {
    totalStudents: number;
    totalTeachers: number;
    publishedCourses: number;
    activeEnrollments: number;
    totalPaymentsCount: number;
    totalCertificatesCount: number;
    totalRevenue: number;
  };
  userAccounts: Array<{
    id: string;
    name?: string | null;
    email: string;
    role: string;
    phone?: string | null;
    createdAt?: Date | string | null;
    teacherProfile?: {
      localeContent?: unknown;
      headline?: string | null;
      expertise?: string | null;
    } | null;
    _count?: {
      enrollments: number;
      teacherCourses: number;
      payments: number;
      certificates: number;
    };
  }>;
  admissions: AdmissionItem[];
  courses: unknown[];
  recentEnrollments: Array<{
    id: string;
    status: string;
    createdAt?: Date | string | null;
    student?: { name?: string | null; email?: string | null } | null;
    course?: { title?: string | null } | null;
  }>;
  submissions: SubmissionItem[];
  payments: PaymentItem[];
  certificates: CertificateItem[];
  contacts: ContactItem[];
  liveSessions: Array<{
    id: string;
    title: string;
    startsAt?: Date | string | null;
    durationMinutes?: number | null;
    status?: string | null;
    roomName?: string | null;
    recordingUrl?: string | null;
    course?: { title?: string | null } | null;
    lesson?: { title?: string | null } | null;
    teacher?: { name?: string | null; email?: string | null } | null;
  }>;
  mediaFiles: Array<{
    id: string;
    url: string;
    filename: string;
    mimeType?: string | null;
    size?: number | null;
    createdAt?: Date | string | null;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    type: string;
    createdAt?: Date | string | null;
    user?: { name?: string | null; email?: string | null } | null;
  }>;
};

type WorkspaceView =
  | "overview"
  | "students"
  | "teachers"
  | "enrollments"
  | "courses"
  | "blogs"
  | "books"
  | "payments"
  | "certificates"
  | "live-classes"
  | "media"
  | "notifications"
  | "operations"
  | "slider"
  | "settings";

type Notice = {
  tone: "success" | "error";
  text: string;
};

const workspaceViews: WorkspaceView[] = [
  "overview",
  "students",
  "teachers",
  "enrollments",
  "courses",
  "blogs",
  "books",
  "payments",
  "certificates",
  "live-classes",
  "media",
  "notifications",
  "operations",
  "slider",
  "settings",
];

function normalizeWorkspaceView(value?: string): WorkspaceView {
  return workspaceViews.includes(value as WorkspaceView)
    ? (value as WorkspaceView)
    : "overview";
}

function getAdminCopy() {
  return {
    workspace: "Admin Workspace",
    sidebarTitle: "Management Panel",
    role: "Role",
    views: {
      overview: "Dashboard",
      students: "Students",
      teachers: "Teachers",
      operations: "Operations",
      blogs: "Blogs",
      courses: "Courses",
      books: "Books",
    },
    heroEyebrow: "Academy Control Center",
    heroTitle: "Professional admin workspace built around focused sections",
    heroText:
      "Each area now has its own workspace so the team can manage blogs, courses, books, and operations without working through one long mixed page.",
    heroBadge: "Live system",
    signedInAs: "Signed in as",
    health: "Workspace health",
    liveItems: "live items",
    admissionsQueue: "Admissions queue",
    contactsQueue: "Contact inquiries",
    contentDrafts: "Content drafts",
    stats: {
      users: "Total users",
      library: "Content library",
      payments: "Payments tracked",
      certificates: "Certificates issued",
    },
    statsText: {
      users: "Registered learners, teachers, admins, and parents.",
      library: "Combined blogs, courses, and books currently in the database.",
      payments: "Recent financial activity available for review.",
      certificates: "Issued completion and recognition records.",
    },
    notice: {
      blogCreated: "Blog saved successfully.",
      blogDeleted: "Blog removed successfully.",
      courseCreated: "Course saved successfully.",
      courseDeleted: "Course removed successfully.",
      bookCreated: "Book saved successfully.",
      bookDeleted: "Book removed successfully.",
      blogFailed: "Blog could not be saved. Check required fields or slug.",
      courseFailed: "Course could not be saved. Check required fields or slug.",
      bookFailed: "Book could not be saved.",
      seedOk: "Initial academy content was imported into the database successfully.",
      seedFail: "Academy content import failed. Check database connection and unique slugs.",
    },
    overview: {
      title: "Quick overview",
      description:
        "Use this dashboard to see which area needs attention first and how much public content is live versus still in draft.",
      priority: "Priority queue",
      priorityItems: [
        {
          label: "Admissions awaiting review",
          hint: "Follow up with interested families and confirm the best course fit.",
        },
        {
          label: "New contact inquiries",
          hint: "Respond before important leads go cold.",
        },
        {
          label: "Draft content items",
          hint: "Publish or archive pending content from the content desk.",
        },
      ],
      workflowTitle: "Editorial workflow",
      workflowText:
        "The workspace now separates each public content type into its own professional area with cleaner publishing flow.",
    },
    operations: {
      title: "Operations workspace",
      description:
        "Admissions, contacts, submissions, payments, and certificates are grouped into focused operational panels.",
      admissions: "Recent admissions",
      admissionsSub: "Family intake pipeline",
      contacts: "Contact desk",
      contactsSub: "Recent inquiries",
      submissions: "Academic workflow",
      submissionsSub: "Submissions in system",
      payments: "Payments",
      paymentsSub: "Financial activity snapshot",
      certificates: "Certificates",
      certificatesSub: "Issued recognitions",
      emptyAdmissions: "Admissions will appear here once the website forms start coming in.",
      emptyContacts: "Contact submissions will appear here as soon as they are received.",
      emptySubmissions: "Assignment review activity is not available yet.",
      emptyPayments: "Payment records will appear here when transactions start arriving.",
      emptyCertificates: "Certificate records will appear here after issuance starts.",
    },
    filters: {
      searchPlaceholder: "Search current workspace...",
      allStatuses: "All statuses",
      published: "Published",
      draft: "Draft",
      archived: "Archived",
      apply: "Apply filters",
      importContent: "Import academy content",
    },
    common: {
      totalItems: "Total items",
      slug: "Slug",
      status: "Status",
      title: "Title",
      titleUrdu: "Urdu title",
      category: "Category",
      customCategory: "Custom category",
      excerpt: "Excerpt",
      excerptUrdu: "Urdu excerpt",
      content: "Content",
      contentUrdu: "Urdu content",
      description: "Description",
      descriptionUrdu: "Urdu description",
      summary: "Summary",
      summaryUrdu: "Urdu summary",
      featuredNote: "Featured note",
      featuredNoteUrdu: "Urdu featured note",
      duration: "Duration",
      level: "Level",
      price: "Price",
      format: "Format",
      pages: "Pages",
      featuredHome: "Feature on homepage",
      create: "Create",
      save: "Save changes",
      delete: "Delete",
      edit: "Edit",
      noRecords: "No records yet.",
    },
    modules: {
      blogs: {
        title: "Blog workspace",
        description: "This area is only for articles, announcements, and blog publishing.",
        createTitle: "Publish a new blog post",
        listTitle: "Existing blog posts",
        create: "Publish blog",
        empty: "No blog posts available yet.",
      },
      courses: {
        title: "Course workspace",
        description: "This area is only for programs, curriculum notes, and course management.",
        createTitle: "Create a new course",
        listTitle: "Existing courses",
        create: "Create course",
        empty: "No courses available yet.",
      },
      books: {
        title: "Book workspace",
        description: "This area is only for library books, PDFs, and downloadable resources.",
        createTitle: "Add a new book",
        listTitle: "Existing books",
        create: "Create book",
        empty: "No books available yet.",
      },
    },
    meta: {
      general: "General",
      noAuthor: "No author",
      allLevels: "All Levels",
      featured: "Featured on homepage",
      standard: "Standard visibility",
      paymentFallback: "Payment",
      issued: "Issued",
      recent: "Recently",
    },
  };
}

function getStatusMessage(
  value: string | string[] | undefined,
  copy: ReturnType<typeof getAdminCopy>
): Notice | null {
  const message = Array.isArray(value) ? value[0] : value;

  switch (message) {
    case "blog-created":
      return { tone: "success", text: copy.notice.blogCreated };
    case "blog-deleted":
      return { tone: "success", text: copy.notice.blogDeleted };
    case "course-created":
      return { tone: "success", text: copy.notice.courseCreated };
    case "course-deleted":
      return { tone: "success", text: copy.notice.courseDeleted };
    case "book-created":
      return { tone: "success", text: copy.notice.bookCreated };
    case "book-deleted":
      return { tone: "success", text: copy.notice.bookDeleted };
    case "settings-saved":
      return {
        tone: "success",
        text: "Site settings saved successfully.",
      };
    case "hero-saved":
      return {
        tone: "success",
        text: "Homepage hero content saved successfully.",
      };
    case "blog-create-failed":
    case "blog-delete-failed":
      return { tone: "error", text: copy.notice.blogFailed };
    case "upload-storage-unavailable":
      return {
        tone: "error",
        text: "File upload storage is not configured or failed. Configure Vercel Blob (BLOB_READ_WRITE_TOKEN) or provide a valid URL instead.",
      };
    case "course-create-failed":
    case "course-delete-failed":
      return { tone: "error", text: copy.notice.courseFailed };
    case "book-create-failed":
    case "book-delete-failed":
      return { tone: "error", text: copy.notice.bookFailed };
    case "settings-save-failed":
      return {
        tone: "error",
        text: "Site settings could not be saved.",
      };
    case "hero-save-failed":
      return {
        tone: "error",
        text: "Homepage hero content could not be saved.",
      };
    case "certificate-issued":
      return {
        tone: "success",
        text: "Certificate issued successfully.",
      };
    case "lesson-created":
      return { tone: "success", text: "Lesson created successfully." };
    case "assignment-created":
      return { tone: "success", text: "Assignment created successfully." };
    case "enrollment-created":
      return { tone: "success", text: "Enrollment saved successfully." };
    case "payment-created":
      return { tone: "success", text: "Payment record saved successfully." };
    case "live-class-created":
      return { tone: "success", text: "Live class session scheduled successfully." };
    case "live-class-updated":
      return { tone: "success", text: "Live class session updated successfully." };
    case "media-created":
      return { tone: "success", text: "Media record saved successfully." };
    case "admission-status-updated":
      return { tone: "success", text: "Admission status updated successfully." };
    case "certificate-issue-failed":
      return {
        tone: "error",
        text: "Certificate could not be issued. Check student email and selected course.",
      };
    case "lesson-create-failed":
      return { tone: "error", text: "Lesson could not be created. Check course and title." };
    case "assignment-create-failed":
      return { tone: "error", text: "Assignment could not be created. Check course and title." };
    case "enrollment-create-failed":
      return { tone: "error", text: "Enrollment could not be saved. Check student email and course." };
    case "payment-create-failed":
      return { tone: "error", text: "Payment could not be saved. Check email, amount, and reference." };
    case "live-class-create-failed":
      return { tone: "error", text: "Live class could not be scheduled. Check course, teacher, and start time." };
    case "live-class-update-failed":
      return { tone: "error", text: "Live class could not be updated." };
    case "media-create-failed":
      return { tone: "error", text: "Media record could not be saved. Add a valid URL and filename." };
    case "admission-status-failed":
      return { tone: "error", text: "Admission status could not be updated." };
    case "teacher-approval-updated":
      return { tone: "success", text: "Teacher application status updated successfully." };
    case "teacher-approval-failed":
      return { tone: "error", text: "Teacher application status could not be updated." };
    case "seed-complete":
      return { tone: "success", text: copy.notice.seedOk };
    case "seed-failed":
      return { tone: "error", text: copy.notice.seedFail };
    default:
      return null;
  }
}

function formatDate(value: Date | string | null | undefined, locale: SiteLocale, fallback: string) {
  if (!value) {
    return fallback;
  }

  const date = typeof value === "string" ? new Date(value) : value;

  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  return new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatMoney(amount?: { toNumber(): number } | number | null, currency?: string | null) {
  const numericAmount =
    typeof amount === "number"
      ? amount
      : amount && typeof amount === "object" && "toNumber" in amount
        ? amount.toNumber()
        : 0;

  return `${currency || "USD"} ${numericAmount}`;
}

function getStatusOptions(copy: ReturnType<typeof getAdminCopy>) {
  return [
    { value: "PUBLISHED", label: copy.filters.published },
    { value: "DRAFT", label: copy.filters.draft },
    { value: "ARCHIVED", label: copy.filters.archived },
  ] as const;
}

function getLocaleFieldValue(
  localeContent: unknown,
  field: string,
  locale: SiteLocale,
  legacyValue?: string | null
) {
  const content = localeContent as Record<string, unknown> | null | undefined;
  const value = content && typeof content === "object" ? content[field] : undefined;
  const localized = resolveLocalizedRichText(value as never, locale);

  if (localized) {
    return localized;
  }

  return locale === "en" ? legacyValue || "" : "";
}

export default async function AdminDashboardPage(props: PageProps<"/admin">) {
  const [cookieStore, searchParams, session] = await Promise.all([
    cookies(),
    props.searchParams,
    auth(),
  ]);

  if (!session?.user?.id) {
    redirect("/login?next=/admin");
  }

  if (!["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(session.user.role)) {
    redirect(getDashboardPath(session.user.role));
  }

  const locale = getLocaleFromCookies(cookieStore);
  const theme = getThemeFromCookies(cookieStore);
  const copy = getAdminCopy();
  const view = normalizeWorkspaceView(
    typeof searchParams.view === "string" ? searchParams.view : undefined
  );
  const searchTerm =
    typeof searchParams.q === "string" ? searchParams.q.trim().toLowerCase() : "";
  const statusFilter = typeof searchParams.status === "string" ? searchParams.status : "ALL";
  const statusOptions = getStatusOptions(copy);

  let dashboard: DashboardData = {
    users: 0,
    metrics: {
      totalStudents: 0,
      totalTeachers: 0,
      publishedCourses: 0,
      activeEnrollments: 0,
      totalPaymentsCount: 0,
      totalCertificatesCount: 0,
      totalRevenue: 0,
    },
    userAccounts: [],
    admissions: [],
    courses: [],
    recentEnrollments: [],
    submissions: [],
    payments: [],
    certificates: [],
    contacts: [],
    liveSessions: [],
    mediaFiles: [],
    notifications: [],
  };

  try {
    dashboard = await getAdminDashboardData();
  } catch {
    // Keep the admin workspace available while database content is still sparse.
  }

  const [blogs, courses, books, siteSettings, heroSettings, sliderSlides] = await Promise.all([
    getAdminBlogs(),
    getAdminCourses(),
    getAdminBooks(),
    getSiteSettings(),
    getHomepageHeroSettings(),
    getAllDailyGuidanceSlides(),
  ]);
  const adminBrandName = resolveLocalizedInlineText(siteSettings.brandName, locale);
  const siteSettingsForm = {
    brandName: resolveLocalizedInlineText(siteSettings.brandName, "en"),
    brandNameUrdu: resolveLocalizedInlineText(siteSettings.brandName, "ur"),
    subtitle: resolveLocalizedRichText(siteSettings.subtitle, "en"),
    subtitleUrdu: resolveLocalizedRichText(siteSettings.subtitle, "ur"),
    description: resolveLocalizedRichText(siteSettings.description, "en"),
    descriptionUrdu: resolveLocalizedRichText(siteSettings.description, "ur"),
    footerText: resolveLocalizedRichText(siteSettings.footerText, "en"),
    footerTextUrdu: resolveLocalizedRichText(siteSettings.footerText, "ur"),
  };
  const heroSettingsForm = {
    badge: resolveLocalizedRichText(heroSettings.badge, "en"),
    badgeUrdu: resolveLocalizedRichText(heroSettings.badge, "ur"),
    title: resolveLocalizedRichText(heroSettings.title, "en"),
    titleUrdu: resolveLocalizedRichText(heroSettings.title, "ur"),
    description: resolveLocalizedRichText(heroSettings.description, "en"),
    descriptionUrdu: resolveLocalizedRichText(heroSettings.description, "ur"),
    miniHighlights: resolveLocalizedRichText(heroSettings.miniHighlights, "en"),
    miniHighlightsUrdu: resolveLocalizedRichText(heroSettings.miniHighlights, "ur"),
    highlights: resolveLocalizedRichText(heroSettings.highlights, "en"),
    highlightsUrdu: resolveLocalizedRichText(heroSettings.highlights, "ur"),
    primaryAction: resolveLocalizedInlineText(heroSettings.primaryAction, "en"),
    primaryActionUrdu: resolveLocalizedInlineText(heroSettings.primaryAction, "ur"),
    secondaryAction: resolveLocalizedInlineText(heroSettings.secondaryAction, "en"),
    secondaryActionUrdu: resolveLocalizedInlineText(heroSettings.secondaryAction, "ur"),
    trusted: resolveLocalizedInlineText(heroSettings.trusted, "en"),
    curriculum: resolveLocalizedInlineText(heroSettings.curriculum, "en"),
    teachers: resolveLocalizedInlineText(heroSettings.teachers, "en"),
    imageAlt: resolveLocalizedInlineText(heroSettings.imageAlt, "en"),
    certificate: resolveLocalizedInlineText(heroSettings.certificate, "en"),
    certificateDetail: resolveLocalizedInlineText(heroSettings.certificateDetail, "en"),
    verified: resolveLocalizedInlineText(heroSettings.verified, "en"),
    liveClasses: resolveLocalizedInlineText(heroSettings.liveClasses, "en"),
    liveDetail: resolveLocalizedInlineText(heroSettings.liveDetail, "en"),
    statLabel1: resolveLocalizedInlineText(heroSettings.stats[0]?.label, "en"),
    statLabel1Urdu: resolveLocalizedInlineText(heroSettings.stats[0]?.label, "ur"),
    statLabel2: resolveLocalizedInlineText(heroSettings.stats[1]?.label, "en"),
    statLabel2Urdu: resolveLocalizedInlineText(heroSettings.stats[1]?.label, "ur"),
    statLabel3: resolveLocalizedInlineText(heroSettings.stats[2]?.label, "en"),
    statLabel3Urdu: resolveLocalizedInlineText(heroSettings.stats[2]?.label, "ur"),
  };

  const filteredBlogs = blogs.filter((blog) => {
    const matchesSearch = !searchTerm
      ? true
      : [blog.title, blog.slug, blog.category?.name, blog.author?.email]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(searchTerm));
    const matchesStatus = statusFilter === "ALL" ? true : blog.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredCourses = courses.filter((course) => {
    const matchesSearch = !searchTerm
      ? true
      : [course.title, course.slug, course.level, course.teacher?.name]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(searchTerm));
    const matchesStatus = statusFilter === "ALL" ? true : course.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredBooks = books.filter((book) => {
    const matchesSearch = !searchTerm
      ? true
      : [book.title, book.slug, book.category, book.format]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(searchTerm));
    const matchesStatus = statusFilter === "ALL" ? true : book.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const notice = getStatusMessage(searchParams.success || searchParams.error, copy);
  const totalDrafts =
    blogs.filter((item) => item.status === "DRAFT").length +
    courses.filter((item) => item.status === "DRAFT").length +
    books.filter((item) => item.status === "DRAFT").length;
  const publishedContent =
    blogs.filter((item) => item.status === "PUBLISHED").length +
    courses.filter((item) => item.status === "PUBLISHED").length +
    books.filter((item) => item.status === "PUBLISHED").length;
  const todayLabel = new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const sidebarLinks = [
    { view: "overview", label: copy.views.overview, icon: LayoutDashboard },
    { view: "students", label: copy.views.students, icon: Users },
    { view: "teachers", label: copy.views.teachers, icon: GraduationCap },
    { view: "courses", label: copy.views.courses, icon: BookOpen },
    { view: "enrollments", label: "Enrollments", icon: ClipboardList },
    { view: "blogs", label: "Articles", icon: FileText },
    { view: "books", label: copy.views.books, icon: Library },
    { view: "operations", label: "Admissions & Inquiries", icon: Briefcase },
    { view: "payments", label: "Payments", icon: CreditCard },
    { view: "certificates", label: "Certificates", icon: Award },
    { view: "live-classes", label: "Live Classes", icon: Video },
    { view: "media", label: "Media Library", icon: ImageIcon },
    { view: "notifications", label: "Notifications", icon: Bell },
    { view: "slider", label: "Daily Slider", icon: SlidersHorizontal },
    { view: "settings", label: "Website Settings", icon: Settings },
  ] satisfies Array<{ view: WorkspaceView; label: string; icon: typeof LayoutDashboard }>;

  const pendingTeachers = dashboard.userAccounts.filter(
    (user) =>
      user.role === "TEACHER" &&
      getTeacherApprovalStatus(user.teacherProfile?.localeContent) === "PENDING"
  );

  const priorityData = copy.overview.priorityItems.map((item, index) => ({
    ...item,
    value:
      index === 0
        ? dashboard.admissions.length
        : index === 1
          ? dashboard.contacts.length
          : totalDrafts,
  }));

  function renderWorkspaceHeader(title: string, description: string) {
    return (
      <div className={styles.workspaceHeader}>
        <div>
          <span className={styles.sectionEyebrow}>{copy.workspace}</span>
          <h2>{title}</h2>
        </div>
        <p>{description}</p>
      </div>
    );
  }

  function renderFilterBar() {
    return (
      <div className={styles.commandBar}>
        <form className={styles.filterForm}>
          <input type="hidden" name="view" value={view} />
          <input
            type="search"
            name="q"
            defaultValue={typeof searchParams.q === "string" ? searchParams.q : ""}
            placeholder={copy.filters.searchPlaceholder}
            className={styles.filterInput}
          />
          <select name="status" defaultValue={statusFilter} className={styles.filterSelect}>
            <option value="ALL">{copy.filters.allStatuses}</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button type="submit" className={styles.secondaryAction}>
            {copy.filters.apply}
          </button>
        </form>
      </div>
    );
  }

  function renderOverview() {
    const recentRegistrations = dashboard.userAccounts.slice(0, 6);

    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader(copy.overview.title, copy.overview.description)}

        <div className={styles.statsGrid}>
          <article className={styles.statCard}>
            <span>Total Students</span>
            <strong>{dashboard.metrics.totalStudents}</strong>
            <p>Registered student and legacy parent accounts.</p>
          </article>
          <article className={styles.statCard}>
            <span>Total Teachers</span>
            <strong>{dashboard.metrics.totalTeachers}</strong>
            <p>{pendingTeachers.length} pending administrator approval.</p>
          </article>
          <article className={styles.statCard}>
            <span>Published Courses</span>
            <strong>{dashboard.metrics.publishedCourses}</strong>
            <p>{courses.length} total courses in curriculum.</p>
          </article>
          <article className={styles.statCard}>
            <span>Active Enrollments</span>
            <strong>{dashboard.metrics.activeEnrollments}</strong>
            <p>Current active student course enrollments.</p>
          </article>
        </div>

        <div className={styles.statsGrid}>
          <article className={styles.statCard}>
            <span>Revenue (Paid)</span>
            <strong>USD {dashboard.metrics.totalRevenue.toFixed(2)}</strong>
            <p>{dashboard.metrics.totalPaymentsCount} total payment records.</p>
          </article>
          <article className={styles.statCard}>
            <span>Pending Teachers</span>
            <strong>{pendingTeachers.length}</strong>
            <p>Teacher applications awaiting review.</p>
          </article>
          <article className={styles.statCard}>
            <span>Admissions Queue</span>
            <strong>{dashboard.admissions.length}</strong>
            <p>Recent admission applications to review.</p>
          </article>
          <article className={styles.statCard}>
            <span>Certificates Issued</span>
            <strong>{dashboard.metrics.totalCertificatesCount}</strong>
            <p>Verified completion certificates issued.</p>
          </article>
        </div>

        <div className={styles.summaryGrid}>
          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Directory</span>
                <h3>Recent Registrations</h3>
              </div>
              <a href="/admin?view=students" className={styles.sectionLink}>
                View all
              </a>
            </div>
            <div className={styles.feedList}>
              {recentRegistrations.length ? (
                recentRegistrations.map((user) => (
                  <div key={user.id} className={styles.feedItem}>
                    <div>
                      <strong>{user.name || "Unnamed account"}</strong>
                      <p>{user.email}</p>
                    </div>
                    <div className={styles.feedMeta}>
                      <span className={styles.statusPill}>{user.role}</span>
                      <small>{formatDate(user.createdAt, locale, copy.meta.recent)}</small>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>No registrations recorded yet.</div>
              )}
            </div>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Academics</span>
                <h3>Recent Enrollments</h3>
              </div>
              <a href="/admin?view=enrollments" className={styles.sectionLink}>
                View all
              </a>
            </div>
            <div className={styles.feedList}>
              {dashboard.recentEnrollments.length ? (
                dashboard.recentEnrollments.slice(0, 6).map((item) => (
                  <div key={item.id} className={styles.feedItem}>
                    <div>
                      <strong>{item.student?.name || item.student?.email || "Student"}</strong>
                      <p>{item.course?.title || "Course"}</p>
                    </div>
                    <div className={styles.feedMeta}>
                      <span className={styles.statusPill}>{item.status}</span>
                      <small>{formatDate(item.createdAt, locale, copy.meta.recent)}</small>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>No enrollments recorded yet.</div>
              )}
            </div>
          </article>
        </div>

        <div className={styles.summaryGrid}>
          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.overview.priority}</span>
                <h3>Recent Activity</h3>
              </div>
            </div>
            <div className={styles.priorityList}>
              {priorityData.map((task) => (
                <div key={task.label} className={styles.priorityItem}>
                  <div>
                    <strong>{task.label}</strong>
                    <p>{task.hint}</p>
                  </div>
                  <span className={styles.priorityValue}>{task.value}</span>
                </div>
              ))}
            </div>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.overview.workflowTitle}</span>
                <h3>{copy.overview.workflowTitle}</h3>
              </div>
            </div>
            <div className={styles.infoBlock}>
              <div className={styles.infoItem}>
                <strong>Articles</strong>
                <span>{filteredBlogs.length} {copy.common.totalItems.toLowerCase()}</span>
              </div>
              <div className={styles.infoItem}>
                <strong>{copy.views.courses}</strong>
                <span>{filteredCourses.length} {copy.common.totalItems.toLowerCase()}</span>
              </div>
              <div className={styles.infoItem}>
                <strong>{copy.views.books}</strong>
                <span>{filteredBooks.length} {copy.common.totalItems.toLowerCase()}</span>
              </div>
            </div>
            <p className={styles.workspaceNote}>{copy.overview.workflowText}</p>
          </article>
        </div>
      </div>
    );
  }

  function renderUserWorkspace(kind: "students" | "teachers") {
    const students = dashboard.userAccounts.filter((user) => user.role === "STUDENT");
    const parents = dashboard.userAccounts.filter((user) => user.role === "PARENT");
    const teachers = dashboard.userAccounts.filter((user) => user.role === "TEACHER");
    const baseUsers =
      kind === "students"
        ? dashboard.userAccounts.filter((user) => user.role === "STUDENT" || user.role === "PARENT")
        : teachers;
    const filteredUsers = baseUsers.filter((user) => {
      if (!searchTerm) {
        return true;
      }

      return [user.name, user.email, user.role, user.phone]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(searchTerm));
    });

    const isStudentWorkspace = kind === "students";
    const workspaceTitle = isStudentWorkspace ? "Students" : "Teachers";
    const workspaceDescription = isStudentWorkspace
      ? "Manage learner and parent accounts separately from the teacher workspace. Enrollment, payment, and certificate activity is shown from the real database."
      : "Manage instructor accounts separately from the student workspace. Assigned courses and teaching activity are shown from the real database.";
    const directoryTitle = isStudentWorkspace ? "Student and parent directory" : "Teacher directory";
    const emptyText = isStudentWorkspace
      ? "No student or parent accounts found yet. New registrations will appear here automatically."
      : "No teacher accounts found yet. Teacher users will appear here once created.";
    const userGroups = isStudentWorkspace
      ? [
          {
            title: "Students",
            description: "Learner accounts registered for courses and dashboards.",
            count: students.length,
          },
          {
            title: "Parents",
            description: "Guardian accounts connected to student access.",
            count: parents.length,
          },
          {
            title: "Active enrollments",
            description: "Combined enrollment records attached to listed learners.",
            count: baseUsers.reduce((sum, user) => sum + (user._count?.enrollments ?? 0), 0),
          },
          {
            title: "Certificates",
            description: "Certificates issued to listed student accounts.",
            count: baseUsers.reduce((sum, user) => sum + (user._count?.certificates ?? 0), 0),
          },
        ]
      : [
          {
            title: "Teachers",
            description: "Instructor accounts assigned to academy courses.",
            count: teachers.length,
          },
          {
            title: "Assigned courses",
            description: "Courses currently connected to teacher accounts.",
            count: teachers.reduce((sum, user) => sum + (user._count?.teacherCourses ?? 0), 0),
          },
          {
            title: "Teacher payments",
            description: "Payment records attached to teacher user accounts, if any.",
            count: teachers.reduce((sum, user) => sum + (user._count?.payments ?? 0), 0),
          },
          {
            title: "Teacher records",
            description: "Live teacher accounts available in the database.",
            count: teachers.length,
          },
        ];

    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader(workspaceTitle, workspaceDescription)}

        <div className={styles.statsGrid}>
          {userGroups.map((group) => (
            <div key={group.title} className={styles.statCard}>
              <span>{group.title}</span>
              <strong>{group.count}</strong>
              <p>{group.description}</p>
            </div>
          ))}
          <div className={styles.statCard}>
            <span>Total user accounts</span>
            <strong>{dashboard.users}</strong>
            <p>All registered admins, editors, teachers, students, and parents.</p>
          </div>
        </div>

        <div className={styles.commandBar}>
          <form className={styles.filterForm}>
            <input type="hidden" name="view" value={kind} />
            <input
              type="search"
              name="q"
              defaultValue={typeof searchParams.q === "string" ? searchParams.q : ""}
              placeholder={`Search ${workspaceTitle.toLowerCase()} by name, email, phone, or role...`}
              className={styles.filterInput}
            />
            <button type="submit" className={styles.secondaryAction}>
              Search {workspaceTitle.toLowerCase()}
            </button>
          </form>
        </div>

        <article className={styles.listCard}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.sectionEyebrow}>{workspaceTitle} directory</span>
              <h3>{directoryTitle}</h3>
            </div>
            <span className={styles.counterBadge}>{filteredUsers.length}</span>
          </div>

          <div className={styles.recordList}>
            {filteredUsers.length ? (
              filteredUsers.map((user) => (
                <div key={user.id} className={styles.recordItem}>
                  <div className={styles.recordTop}>
                    <div>
                      <strong>{user.name || "Unnamed account"}</strong>
                      <small className={styles.metaLine}>{user.email}</small>
                    </div>
                    <div className={styles.inlineAction}>
                      <span className={styles.statusPill}>{user.role}</span>
                      {user.role === "TEACHER" ? (
                        <span className={styles.statusPill}>
                          {getTeacherApprovalStatus(user.teacherProfile?.localeContent)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {user.role === "TEACHER" ? (
                    <div className={styles.inlineAction}>
                      {getTeacherApprovalStatus(user.teacherProfile?.localeContent) !== "APPROVED" ? (
                        <form action={updateTeacherApprovalAction} className={styles.inlineAction}>
                          <input type="hidden" name="view" value="teachers" />
                          <input type="hidden" name="userId" value={user.id} />
                          <input type="hidden" name="approvalStatus" value="APPROVED" />
                          <button type="submit" className={styles.miniButton}>
                            Approve Teacher
                          </button>
                        </form>
                      ) : null}
                      {getTeacherApprovalStatus(user.teacherProfile?.localeContent) !== "REJECTED" ? (
                        <form action={updateTeacherApprovalAction} className={styles.inlineAction}>
                          <input type="hidden" name="view" value="teachers" />
                          <input type="hidden" name="userId" value={user.id} />
                          <input type="hidden" name="approvalStatus" value="REJECTED" />
                          <button type="submit" className={styles.dangerButton}>
                            Reject
                          </button>
                        </form>
                      ) : null}
                    </div>
                  ) : null}
                  <div className={styles.infoBlock}>
                    <div className={styles.infoItem}>
                      <span>Phone</span>
                      <strong>{user.phone || "Not added"}</strong>
                    </div>
                    <div className={styles.infoItem}>
                      <span>Enrollments</span>
                      <strong>{user._count?.enrollments ?? 0}</strong>
                    </div>
                    <div className={styles.infoItem}>
                      <span>Assigned courses</span>
                      <strong>{user._count?.teacherCourses ?? 0}</strong>
                    </div>
                    <div className={styles.infoItem}>
                      <span>Payments</span>
                      <strong>{user._count?.payments ?? 0}</strong>
                    </div>
                    <div className={styles.infoItem}>
                      <span>Certificates</span>
                      <strong>{user._count?.certificates ?? 0}</strong>
                    </div>
                    <div className={styles.infoItem}>
                      <span>Joined</span>
                      <strong>{formatDate(user.createdAt, locale, copy.meta.recent)}</strong>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className={styles.emptyState}>{emptyText}</div>
            )}
          </div>
        </article>
      </div>
    );
  }

  function renderEnrollmentsWorkspace() {
    const activeCourses = courses.filter((c) => c.status !== "ARCHIVED");
    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader("Enrollments", "Manage student course enrollments and review recent registrations.")}
        <div className={styles.workspaceColumns}>
          <article className={styles.editorCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Create Enrollment</span>
                <h3>Enroll student in a course</h3>
              </div>
            </div>
            <form action={createEnrollmentAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="enrollments" />
              <label className={styles.field}>
                <span>Student email</span>
                <input type="email" name="studentEmail" placeholder="student@example.com" required />
              </label>
              <label className={styles.field}>
                <span>Course</span>
                <select name="courseId" required>
                  <option value="">Select course</option>
                  {activeCourses.map((course) => (
                    <option key={course.id} value={course.id}>{course.title}</option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                <span>Status</span>
                <select name="status" defaultValue="ACTIVE">
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="PENDING">PENDING</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </label>
              <button type="submit" className={styles.primaryAction}>Save enrollment</button>
            </form>
          </article>
          <article className={styles.listCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Recent Enrollments</span>
                <h3>Student enrollment directory</h3>
              </div>
              <span className={styles.counterBadge}>{dashboard.recentEnrollments.length}</span>
            </div>
            <div className={styles.recordList}>
              {dashboard.recentEnrollments.length ? (
                dashboard.recentEnrollments.map((item) => (
                  <div key={item.id} className={styles.recordItem}>
                    <div className={styles.recordTop}>
                      <div>
                        <strong>{item.student?.name || item.student?.email || "Student"}</strong>
                        <small className={styles.metaLine}>{item.course?.title || "Course"}</small>
                      </div>
                      <span className={styles.statusPill}>{item.status}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>No enrollment records found yet.</div>
              )}
            </div>
          </article>
        </div>
      </div>
    );
  }

  function renderPaymentsWorkspace() {
    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader("Payments", "Track tuition payments, Stripe activity, and record manual payments.")}
        <div className={styles.workspaceColumns}>
          <article className={styles.editorCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Record Payment</span>
                <h3>Add manual payment</h3>
              </div>
            </div>
            <form action={createPaymentAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="payments" />
              <label className={styles.field}>
                <span>Student email</span>
                <input type="email" name="studentEmail" placeholder="student@example.com" required />
              </label>
              <label className={styles.field}>
                <span>Course</span>
                <select name="courseId">
                  <option value="">General tuition</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>{course.title}</option>
                  ))}
                </select>
              </label>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Amount (USD)</span>
                  <input type="number" step="0.01" min="0" name="amount" required />
                </label>
                <label className={styles.field}>
                  <span>Status</span>
                  <select name="status" defaultValue="PAID">
                    <option value="PAID">PAID</option>
                    <option value="PENDING">PENDING</option>
                    <option value="FAILED">FAILED</option>
                    <option value="REFUNDED">REFUNDED</option>
                  </select>
                </label>
              </div>
              <label className={styles.field}>
                <span>Reference ID</span>
                <input type="text" name="referenceId" placeholder="PAY-2026-001" required />
              </label>
              <button type="submit" className={styles.primaryAction}>Save payment</button>
            </form>
          </article>
          <article className={styles.listCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Payment Ledger</span>
                <h3>Recent payments (USD {dashboard.metrics.totalRevenue.toFixed(2)} paid)</h3>
              </div>
              <span className={styles.counterBadge}>{dashboard.metrics.totalPaymentsCount}</span>
            </div>
            <div className={styles.recordList}>
              {dashboard.payments.length ? (
                dashboard.payments.map((item) => (
                  <div key={item.id} className={styles.recordItem}>
                    <div className={styles.recordTop}>
                      <div>
                        <strong>{item.user?.name || "Student"}</strong>
                        <small className={styles.metaLine}>
                          {item.course?.title || "Tuition"} • {formatMoney(item.amount, item.currency)}
                        </small>
                      </div>
                      <span className={styles.statusPill}>{item.status || "PENDING"}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>No payments recorded yet.</div>
              )}
            </div>
          </article>
        </div>
      </div>
    );
  }

  function renderCertificatesWorkspace() {
    const certificateCourses = courses.filter((course) => course.status !== "ARCHIVED");
    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader("Certificates", "Issue verified course completion certificates and review issued records.")}
        <div className={styles.workspaceColumns}>
          <article className={styles.editorCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Issue Certificate</span>
                <h3>Create verified certificate</h3>
              </div>
            </div>
            <form action={issueCertificateAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="certificates" />
              <label className={styles.field}>
                <span>Student email</span>
                <input type="email" name="studentEmail" placeholder="student@example.com" required />
              </label>
              <label className={styles.field}>
                <span>Course</span>
                <select name="courseId" required>
                  <option value="">Select course</option>
                  {certificateCourses.map((course) => (
                    <option key={course.id} value={course.id}>{course.title}</option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                <span>Teacher name</span>
                <input type="text" name="teacherName" placeholder="Shaykh Abu Ibrahim" />
              </label>
              <button type="submit" className={styles.primaryAction}>Issue certificate</button>
            </form>
          </article>
          <article className={styles.listCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Issued Records</span>
                <h3>Recent certificates</h3>
              </div>
              <span className={styles.counterBadge}>{dashboard.metrics.totalCertificatesCount}</span>
            </div>
            <div className={styles.recordList}>
              {dashboard.certificates.length ? (
                dashboard.certificates.map((cert) => (
                  <div key={cert.id} className={styles.recordItem}>
                    <div className={styles.recordTop}>
                      <div>
                        <strong>{cert.studentName || "Student"}</strong>
                        <small className={styles.metaLine}>
                          {cert.courseName || "Course"} • {cert.certificateNo}
                        </small>
                      </div>
                      <a href={`/certificates/${cert.verificationId}`} className={styles.sectionLink}>
                        Verify
                      </a>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>No certificates issued yet.</div>
              )}
            </div>
          </article>
        </div>
      </div>
    );
  }

  function renderLiveClassesWorkspace() {
    const teacherUsers = dashboard.userAccounts.filter((user) => user.role === "TEACHER");
    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader("Live Classes", "Schedule live classroom sessions and manage active class rooms.")}
        <div className={styles.workspaceColumns}>
          <article className={styles.editorCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Schedule Session</span>
                <h3>Create live class</h3>
              </div>
            </div>
            <form action={createLiveClassAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="live-classes" />
              <label className={styles.field}>
                <span>Session title</span>
                <input type="text" name="title" placeholder="Tajweed Live Class" required />
              </label>
              <label className={styles.field}>
                <span>Course</span>
                <select name="courseId" required>
                  <option value="">Select course</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>{course.title}</option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                <span>Teacher</span>
                <select name="teacherId" required>
                  <option value="">Select teacher</option>
                  {teacherUsers.map((t) => (
                    <option key={t.id} value={t.id}>{t.name || t.email}</option>
                  ))}
                </select>
              </label>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Start time</span>
                  <input type="datetime-local" name="startsAt" required />
                </label>
                <label className={styles.field}>
                  <span>Duration (min)</span>
                  <input type="number" name="durationMinutes" defaultValue={60} min={15} />
                </label>
              </div>
              <button type="submit" className={styles.primaryAction}>Schedule session</button>
            </form>
          </article>
          <article className={styles.listCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Scheduled & Live</span>
                <h3>Live class sessions</h3>
              </div>
              <span className={styles.counterBadge}>{dashboard.liveSessions.length}</span>
            </div>
            <div className={styles.recordList}>
              {dashboard.liveSessions.length ? (
                dashboard.liveSessions.map((item) => (
                  <div key={item.id} className={styles.recordItem}>
                    <div className={styles.recordTop}>
                      <div>
                        <strong>{item.title}</strong>
                        <small className={styles.metaLine}>
                          {item.course?.title || "Course"} • {item.teacher?.name || item.teacher?.email || "Teacher"}
                        </small>
                      </div>
                      <span className={styles.statusPill}>{item.status || "SCHEDULED"}</span>
                    </div>
                    <form action={updateLiveClassAction} className={styles.inlineAction}>
                      <input type="hidden" name="view" value="live-classes" />
                      <input type="hidden" name="sessionId" value={item.id} />
                      <select name="status" defaultValue={item.status || "SCHEDULED"}>
                        <option value="SCHEDULED">SCHEDULED</option>
                        <option value="LIVE">LIVE</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                      <button type="submit" className={styles.miniButton}>Update</button>
                    </form>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>No live classes scheduled yet.</div>
              )}
            </div>
          </article>
        </div>
      </div>
    );
  }

  function renderMediaWorkspace() {
    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader("Media Library", "Upload assets via Vercel Blob and manage stored media records.")}
        <div className={styles.workspaceColumns}>
          <article className={styles.editorCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Upload Media</span>
                <h3>Add media file or URL</h3>
              </div>
            </div>
            <form action={createMediaRecordAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="media" />
              <label className={styles.field}>
                <span>Upload file</span>
                <input type="file" name="mediaFile" />
              </label>
              <label className={styles.field}>
                <span>Or external/static URL</span>
                <input type="text" name="url" placeholder="https://..." />
              </label>
              <label className={styles.field}>
                <span>Filename</span>
                <input type="text" name="filename" placeholder="banner.webp" />
              </label>
              <button type="submit" className={styles.primaryAction}>Save media</button>
            </form>
          </article>
          <article className={styles.listCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Stored Assets</span>
                <h3>Media library</h3>
              </div>
              <span className={styles.counterBadge}>{dashboard.mediaFiles.length}</span>
            </div>
            <div className={styles.recordList}>
              {dashboard.mediaFiles.length ? (
                dashboard.mediaFiles.map((file) => (
                  <div key={file.id} className={styles.recordItem}>
                    <div className={styles.recordTop}>
                      <div>
                        <strong>{file.filename}</strong>
                        <small className={styles.metaLine}>{file.url}</small>
                      </div>
                      <span className={styles.statusPill}>{file.mimeType || "file"}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>No media files uploaded yet.</div>
              )}
            </div>
          </article>
        </div>
      </div>
    );
  }

  function renderNotificationsWorkspace() {
    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader("Notifications", "Recent system, enrollment, payment, and approval notifications.")}
        <article className={styles.listCard}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.sectionEyebrow}>Activity Feed</span>
              <h3>Recent notifications</h3>
            </div>
            <span className={styles.counterBadge}>{dashboard.notifications.length}</span>
          </div>
          <div className={styles.recordList}>
            {dashboard.notifications.length ? (
              dashboard.notifications.map((item) => (
                <div key={item.id} className={styles.recordItem}>
                  <div className={styles.recordTop}>
                    <div>
                      <strong>{item.title}</strong>
                      <small className={styles.metaLine}>
                        {item.user?.name || item.user?.email || "User"} • {item.message}
                      </small>
                    </div>
                    <span className={styles.statusPill}>{item.type}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className={styles.emptyState}>No notifications recorded yet.</div>
            )}
          </div>
        </article>
      </div>
    );
  }

  function renderOperations() {
    const certificateCourses = courses.filter((course) => course.status !== "ARCHIVED");
    const teacherUsers = dashboard.userAccounts.filter((user) => user.role === "TEACHER");

    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader(copy.operations.title, copy.operations.description)}
        <div className={styles.operationsGrid}>
          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.operations.admissions}</span>
                <h3>{copy.operations.admissionsSub}</h3>
              </div>
            </div>
            <div className={styles.feedList}>
              {dashboard.admissions.length ? (
                dashboard.admissions.map((item) => (
                  <div key={item.id} className={styles.feedItem}>
                    <div>
                      <strong>{item.name}</strong>
                      <p>{item.course || copy.meta.general}</p>
                    </div>
                    <div className={styles.feedMeta}>
                      <span className={styles.statusPill}>{item.status || "NEW"}</span>
                      <small>{formatDate(item.createdAt, locale, copy.meta.recent)}</small>
                      <form action={updateAdmissionStatusAction} className={styles.inlineAction}>
                        <input type="hidden" name="view" value="operations" />
                        <input type="hidden" name="id" value={item.id} />
                        <select name="status" defaultValue={item.status || "NEW"}>
                          <option value="NEW">NEW</option>
                          <option value="REVIEWING">REVIEWING</option>
                          <option value="APPROVED">APPROVED</option>
                          <option value="WAITLISTED">WAITLISTED</option>
                          <option value="REJECTED">REJECTED</option>
                        </select>
                        <button type="submit" className={styles.miniButton}>
                          Save
                        </button>
                      </form>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>{copy.operations.emptyAdmissions}</div>
              )}
            </div>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.operations.contacts}</span>
                <h3>{copy.operations.contactsSub}</h3>
              </div>
            </div>
            <div className={styles.feedList}>
              {dashboard.contacts.length ? (
                dashboard.contacts.map((item) => (
                  <div key={item.id} className={styles.feedItem}>
                    <div>
                      <strong>{item.name}</strong>
                      <p>{item.subject || copy.meta.general}</p>
                    </div>
                    <div className={styles.feedMeta}>
                      <span className={styles.metaLine}>{item.email || copy.meta.general}</span>
                      <small>{formatDate(item.createdAt, locale, copy.meta.recent)}</small>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>{copy.operations.emptyContacts}</div>
              )}
            </div>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.operations.submissions}</span>
                <h3>{copy.operations.submissionsSub}</h3>
              </div>
            </div>
            <div className={styles.feedList}>
              {dashboard.submissions.length ? (
                dashboard.submissions.map((item) => (
                  <div key={item.id} className={styles.feedItem}>
                    <div>
                      <strong>{item.assignment?.title || copy.meta.general}</strong>
                      <p>{item.student?.name || copy.meta.general}</p>
                    </div>
                    <div className={styles.feedMeta}>
                      <span className={styles.statusPill}>{item.status || "DRAFT"}</span>
                      <small>{formatDate(item.updatedAt, locale, copy.meta.recent)}</small>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>{copy.operations.emptySubmissions}</div>
              )}
            </div>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.operations.payments}</span>
                <h3>{copy.operations.paymentsSub}</h3>
              </div>
            </div>
            <div className={styles.feedList}>
              {dashboard.payments.length ? (
                dashboard.payments.map((item) => (
                  <div key={item.id} className={styles.feedItem}>
                    <div>
                      <strong>{item.user?.name || copy.meta.paymentFallback}</strong>
                      <p>{item.course?.title || copy.meta.general}</p>
                    </div>
                    <div className={styles.feedMeta}>
                      <span className={styles.statusPill}>{item.status || "PENDING"}</span>
                      <small>{formatMoney(item.amount, item.currency)}</small>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>{copy.operations.emptyPayments}</div>
              )}
            </div>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Certificate desk</span>
                <h3>Issue a completion certificate</h3>
              </div>
            </div>
            <form action={issueCertificateAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="operations" />
              <label className={styles.field}>
                <span>Student email</span>
                <input
                  name="studentEmail"
                  type="email"
                  placeholder="student@example.com"
                  required
                />
              </label>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Course</span>
                  <select name="courseId" defaultValue="" required>
                    <option value="" disabled>
                      Select live course
                    </option>
                    {certificateCourses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Issue date</span>
                  <input name="issuedAt" type="date" />
                </label>
              </div>
              <div className={styles.infoPanel}>
                <strong>How this works</strong>
                <p>
                  A certificate is generated once per student and course, saved
                  in the database, then shown inside the student dashboard with
                  its public verification page.
                </p>
              </div>
              <button type="submit" className={styles.primaryAction}>
                Issue certificate
              </button>
            </form>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Lesson builder</span>
                <h3>Create a course lesson</h3>
              </div>
            </div>
            <form action={createLessonAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="operations" />
              <label className={styles.field}>
                <span>Course</span>
                <select name="courseId" defaultValue="" required>
                  <option value="" disabled>
                    Select course
                  </option>
                  {certificateCourses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </label>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Lesson title</span>
                  <input name="title" required />
                </label>
                <label className={styles.field}>
                  <span>Slug optional</span>
                  <input name="slug" />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Order</span>
                  <input name="order" type="number" min="0" defaultValue="0" />
                </label>
                <label className={styles.field}>
                  <span>Duration minutes</span>
                  <input name="duration" type="number" min="1" defaultValue="45" />
                </label>
              </div>
              <label className={styles.field}>
                <span>Lesson notes</span>
                <textarea name="content" rows={5} />
              </label>
              <label className={styles.checkRow}>
                <input name="isPreview" type="checkbox" />
                <span>Allow public preview</span>
              </label>
              <button type="submit" className={styles.primaryAction}>
                Create lesson
              </button>
            </form>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Assignment desk</span>
                <h3>Create assignment</h3>
              </div>
            </div>
            <form action={createAssignmentAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="operations" />
              <label className={styles.field}>
                <span>Course</span>
                <select name="courseId" defaultValue="" required>
                  <option value="" disabled>
                    Select course
                  </option>
                  {certificateCourses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </label>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Assignment title</span>
                  <input name="title" required />
                </label>
                <label className={styles.field}>
                  <span>Due date</span>
                  <input name="dueDate" type="date" />
                </label>
              </div>
              <label className={styles.field}>
                <span>Description</span>
                <textarea name="description" rows={5} />
              </label>
              <button type="submit" className={styles.primaryAction}>
                Create assignment
              </button>
            </form>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Live classroom</span>
                <h3>Schedule LiveKit class</h3>
              </div>
            </div>
            <form action={createLiveClassAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="operations" />
              <label className={styles.field}>
                <span>Class title</span>
                <input name="title" placeholder="Qaida live revision" required />
              </label>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Course</span>
                  <select name="courseId" defaultValue="" required>
                    <option value="" disabled>
                      Select course
                    </option>
                    {certificateCourses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Teacher</span>
                  <select name="teacherId" defaultValue="" required>
                    <option value="" disabled>
                      Select teacher
                    </option>
                    {teacherUsers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name || teacher.email}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>Start time</span>
                  <input name="startsAt" type="datetime-local" required />
                </label>
                <label className={styles.field}>
                  <span>Duration minutes</span>
                  <input name="durationMinutes" type="number" min="15" defaultValue="60" />
                </label>
                <label className={styles.field}>
                  <span>Status</span>
                  <select name="status" defaultValue="SCHEDULED">
                    <option value="SCHEDULED">SCHEDULED</option>
                    <option value="LIVE">LIVE</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </label>
              </div>
              <label className={styles.field}>
                <span>Join note optional</span>
                <textarea name="joinNote" rows={3} placeholder="Bring notebook and headphones." />
              </label>
              <button type="submit" className={styles.primaryAction}>
                Schedule live class
              </button>
            </form>
            <div className={styles.feedList}>
              {dashboard.liveSessions.length ? (
                dashboard.liveSessions.map((item) => (
                  <div key={item.id} className={styles.feedItem}>
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.course?.title || copy.meta.general}</p>
                    </div>
                    <div className={styles.feedMeta}>
                      <span className={styles.statusPill}>{item.status || "SCHEDULED"}</span>
                      <small>{formatDate(item.startsAt, locale, copy.meta.recent)}</small>
                    </div>
                    <form action={updateLiveClassAction} className={styles.adminForm}>
                      <input type="hidden" name="sessionId" value={item.id} />
                      <div className={styles.formSplit}>
                        <label className={styles.field}>
                          <span>Status</span>
                          <select name="status" defaultValue={item.status || "SCHEDULED"}>
                            <option value="SCHEDULED">SCHEDULED</option>
                            <option value="LIVE">LIVE</option>
                            <option value="COMPLETED">COMPLETED</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>
                        </label>
                        <label className={styles.field}>
                          <span>Recording URL</span>
                          <input
                            name="recordingUrl"
                            type="url"
                            defaultValue={item.recordingUrl || ""}
                            placeholder="https://..."
                          />
                        </label>
                      </div>
                      <button type="submit" className={styles.secondaryAction}>
                        Update session
                      </button>
                    </form>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>
                  Live classes will appear here after scheduling.
                </div>
              )}
            </div>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Enrollment desk</span>
                <h3>Add or update enrollment</h3>
              </div>
            </div>
            <form action={createEnrollmentAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="operations" />
              <label className={styles.field}>
                <span>Student email</span>
                <input name="studentEmail" type="email" required />
              </label>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Course</span>
                  <select name="courseId" defaultValue="" required>
                    <option value="" disabled>
                      Select course
                    </option>
                    {certificateCourses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Status</span>
                  <select name="status" defaultValue="ACTIVE">
                    <option value="PENDING">PENDING</option>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </label>
              </div>
              <button type="submit" className={styles.primaryAction}>
                Save enrollment
              </button>
            </form>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Payment desk</span>
                <h3>Record a payment</h3>
              </div>
            </div>
            <form action={createPaymentAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="operations" />
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>User email</span>
                  <input name="userEmail" type="email" required />
                </label>
                <label className={styles.field}>
                  <span>Reference</span>
                  <input name="referenceId" required />
                </label>
              </div>
              <label className={styles.field}>
                <span>Course optional</span>
                <select name="courseId" defaultValue="">
                  <option value="">No course</option>
                  {certificateCourses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </label>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>Amount</span>
                  <input name="amount" type="number" min="1" step="0.01" required />
                </label>
                <label className={styles.field}>
                  <span>Currency</span>
                  <input name="currency" defaultValue="USD" />
                </label>
                <label className={styles.field}>
                  <span>Status</span>
                  <select name="status" defaultValue="PAID">
                    <option value="PENDING">PENDING</option>
                    <option value="PAID">PAID</option>
                    <option value="FAILED">FAILED</option>
                    <option value="REFUNDED">REFUNDED</option>
                  </select>
                </label>
              </div>
              <label className={styles.field}>
                <span>Provider</span>
                <input name="provider" placeholder="Bank transfer, Stripe, Easypaisa" />
              </label>
              <button type="submit" className={styles.primaryAction}>
                Save payment
              </button>
            </form>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Media library</span>
                <h3>Register uploaded media</h3>
              </div>
            </div>
            <form action={createMediaRecordAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="operations" />
              <div className={styles.infoPanel}>
                <strong>Storage note</strong>
                <p>
                  Upload a file directly or register an existing URL. Production
                  uploads use Vercel Blob when BLOB_READ_WRITE_TOKEN is configured.
                </p>
              </div>
              <label className={styles.field}>
                <span>Upload file</span>
                <input name="mediaFile" type="file" />
              </label>
              <label className={styles.field}>
                <span>File URL</span>
                <input name="url" type="url" />
              </label>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Filename</span>
                  <input name="filename" />
                </label>
                <label className={styles.field}>
                  <span>MIME type</span>
                  <input name="mimeType" placeholder="image/webp" />
                </label>
              </div>
              <label className={styles.field}>
                <span>Size bytes optional</span>
                <input name="size" type="number" min="0" />
              </label>
              <button type="submit" className={styles.primaryAction}>
                Save media record
              </button>
            </form>
          </article>

          <article className={styles.surfaceCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.operations.certificates}</span>
                <h3>{copy.operations.certificatesSub}</h3>
              </div>
            </div>
            <div className={styles.feedList}>
              {dashboard.certificates.length ? (
                dashboard.certificates.map((item) => (
                  <div key={item.id} className={styles.feedItem}>
                    <div>
                      <strong>{item.studentName || copy.meta.general}</strong>
                      <p>{item.courseName || copy.meta.general}</p>
                      {item.certificateNo ? (
                        <small className={styles.metaLine}>{item.certificateNo}</small>
                      ) : null}
                    </div>
                    <div className={styles.feedMeta}>
                      {item.verificationId ? (
                        <a
                          href={`/certificates/${item.verificationId}`}
                          className={styles.metaLine}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Verify record
                        </a>
                      ) : (
                        <span className={styles.metaLine}>{copy.meta.issued}</span>
                      )}
                      <small>{formatDate(item.issuedAt, locale, copy.meta.recent)}</small>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>{copy.operations.emptyCertificates}</div>
              )}
            </div>
          </article>
        </div>
      </div>
    );
  }

  function renderBlogWorkspace() {
    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader(copy.modules.blogs.title, copy.modules.blogs.description)}
        {renderFilterBar()}
        <div className={styles.workspaceColumns}>
          <article className={styles.editorCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.views.blogs}</span>
                <h3>{copy.modules.blogs.createTitle}</h3>
              </div>
            </div>
            <form action={createBlogAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="blogs" />
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.title}</span>
                  <input name="title" placeholder="New article title" />
                </label>
                <label className={styles.field}>
                  <span>{copy.common.titleUrdu}</span>
                  <input name="titleUrdu" dir="rtl" placeholder="Urdu title" />
                </label>
              </div>
              <label className={styles.field}>
                <span>Arabic title</span>
                <input name="titleArabic" dir="rtl" placeholder="Arabic title" />
              </label>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>{copy.common.slug}</span>
                  <input name="slug" placeholder="auto-generate-ho-jayega" />
                </label>
                <label className={styles.field}>
                  <span>{copy.common.category}</span>
                  <select
                    name="categoryName"
                    defaultValue="Islamic Reformative & Educational Articles"
                  >
                    {PERMANENT_BLOG_CATEGORIES.map((category) => (
                      <option key={category.slug} value={category.value}>
                        {locale === "ur" ? category.label.ur : category.label.en}
                      </option>
                    ))}
                    <option value="Quran">Quran (Legacy)</option>
                    <option value="Tajweed">Tajweed (Legacy)</option>
                    <option value="Parenting">Parenting (Legacy)</option>
                    <option value="Spirituality">Spirituality (Legacy)</option>
                    <option value="Study Habits">Study Habits (Legacy)</option>
                    <option value="CUSTOM">{copy.common.customCategory}</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>{copy.common.customCategory}</span>
                  <input name="customCategoryName" placeholder="Custom category" />
                </label>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>{copy.common.status}</span>
                  <select name="status" defaultValue="PUBLISHED">
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Primary Language</span>
                  <select name="primaryLanguage" defaultValue="en">
                    <option value="en">English (LTR)</option>
                    <option value="ur">Urdu (RTL)</option>
                    <option value="ar">Arabic (RTL)</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Schedule Publication (Optional)</span>
                  <input type="datetime-local" name="scheduledFor" />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Featured Image Upload</span>
                  <input type="file" name="featuredImageFile" accept="image/*" />
                </label>
                <label className={styles.field}>
                  <span>Or Featured Image URL</span>
                  <input
                    name="featuredImageUrl"
                    placeholder="/uploads/... or https://..."
                  />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>SEO Title (English)</span>
                  <input name="seoTitle" placeholder="Optional custom SEO title" />
                </label>
                <label className={styles.field}>
                  <span>SEO Title (Urdu)</span>
                  <input
                    name="seoTitleUrdu"
                    dir="rtl"
                    placeholder="اختیاری ایس ای او عنوان"
                  />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>SEO Description (English)</span>
                  <input
                    name="seoDescription"
                    placeholder="Optional meta description"
                  />
                </label>
                <label className={styles.field}>
                  <span>SEO Description (Urdu)</span>
                  <input
                    name="seoDescriptionUrdu"
                    dir="rtl"
                    placeholder="اختیاری میٹا تفصیل"
                  />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.excerpt}</span>
                  <textarea name="excerpt" />
                </label>
                <label className={styles.field}>
                  <span>{copy.common.excerptUrdu}</span>
                  <textarea name="excerptUrdu" dir="rtl" />
                </label>
              </div>
              <label className={styles.field}>
                <span>Arabic excerpt</span>
                <textarea name="excerptArabic" dir="rtl" />
              </label>
              <StructuredEditor
                name="content"
                label={copy.common.content}
                placeholder="Write the main article here..."
              />
              <StructuredEditor
                name="contentUrdu"
                label={copy.common.contentUrdu}
                dir="rtl"
                placeholder="Urdu full content"
              />
              <StructuredEditor
                name="contentArabic"
                label="Arabic content"
                dir="rtl"
                placeholder="Arabic full content"
              />
              <button type="submit" className={styles.primaryAction}>
                {copy.modules.blogs.create}
              </button>
            </form>
          </article>

          <article className={styles.listCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.common.totalItems}</span>
                <h3>{copy.modules.blogs.listTitle}</h3>
              </div>
              <span className={styles.counterBadge}>{filteredBlogs.length}</span>
            </div>
            <div className={styles.recordList}>
              {filteredBlogs.length ? (
                filteredBlogs.map((blog) => (
                  <div key={blog.id} className={styles.recordItem}>
                    <div className={styles.recordTop}>
                      <strong>{resolveLocalizedInlineText(blog.title, locale)}</strong>
                      <span className={styles.statusPill}>{blog.status}</span>
                    </div>
                    <p className={styles.recordMeta}>
                      {blog.category?.name || copy.meta.general} | {blog.author?.email || copy.meta.noAuthor}
                    </p>
                    <details className={styles.editDetails}>
                      <summary className={styles.editSummary}>{copy.common.edit}</summary>
                      <form action={updateBlogAction} className={styles.editForm}>
                        <input type="hidden" name="id" value={blog.id} />
                        <input type="hidden" name="view" value="blogs" />
                        <input
                          type="hidden"
                          name="existingFeaturedImage"
                          value={
                            blog.localeContent &&
                            typeof blog.localeContent === "object" &&
                            !Array.isArray(blog.localeContent) &&
                            typeof (blog.localeContent as Record<string, unknown>)
                              .featuredImage === "string"
                              ? String(
                                  (blog.localeContent as Record<string, unknown>)
                                    .featuredImage
                                )
                              : ""
                          }
                        />
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>{copy.common.title}</span>
                            <input
                              name="titleEn"
                              defaultValue={getLocaleFieldValue(
                                blog.localeContent,
                                "title",
                                "en",
                                blog.title
                              )}
                            />
                          </label>
                          <label className={styles.field}>
                            <span>{copy.common.titleUrdu}</span>
                            <input
                              name="titleUr"
                              dir="rtl"
                              defaultValue={getLocaleFieldValue(blog.localeContent, "title", "ur")}
                            />
                          </label>
                        </div>
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>Arabic title</span>
                            <input
                              name="titleAr"
                              dir="rtl"
                              defaultValue={getLocaleFieldValue(blog.localeContent, "title", "ar")}
                            />
                          </label>
                          <label className={styles.field}>
                            <span>{copy.common.slug}</span>
                            <input name="slug" defaultValue={blog.slug} />
                          </label>
                        </div>
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>{copy.common.category}</span>
                            <select
                              name="categoryName"
                              defaultValue={
                                [
                                  ...PERMANENT_BLOG_CATEGORIES.map((item) => item.value),
                                  "Quran",
                                  "Tajweed",
                                  "Parenting",
                                  "Spirituality",
                                  "Study Habits",
                                ].includes(blog.category?.name || "")
                                  ? blog.category?.name ||
                                    "Islamic Reformative & Educational Articles"
                                  : "CUSTOM"
                              }
                            >
                              {PERMANENT_BLOG_CATEGORIES.map((category) => (
                                <option key={category.slug} value={category.value}>
                                  {locale === "ur"
                                    ? category.label.ur
                                    : category.label.en}
                                </option>
                              ))}
                              <option value="Quran">Quran (Legacy)</option>
                              <option value="Tajweed">Tajweed (Legacy)</option>
                              <option value="Parenting">Parenting (Legacy)</option>
                              <option value="Spirituality">Spirituality (Legacy)</option>
                              <option value="Study Habits">Study Habits (Legacy)</option>
                              <option value="CUSTOM">{copy.common.customCategory}</option>
                            </select>
                          </label>
                          <label className={styles.field}>
                            <span>{copy.common.customCategory}</span>
                            <input
                              name="customCategoryName"
                              defaultValue={
                                [
                                  ...PERMANENT_BLOG_CATEGORIES.map((item) => item.value),
                                  "Quran",
                                  "Tajweed",
                                  "Parenting",
                                  "Spirituality",
                                  "Study Habits",
                                ].includes(blog.category?.name || "")
                                  ? ""
                                  : blog.category?.name || ""
                              }
                            />
                          </label>
                        </div>
                        <div className={styles.formTriple}>
                          <label className={styles.field}>
                            <span>{copy.common.status}</span>
                            <select name="status" defaultValue={blog.status}>
                              {statusOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className={styles.field}>
                            <span>Primary Language</span>
                            <select
                              name="primaryLanguage"
                              defaultValue={
                                blog.localeContent &&
                                typeof blog.localeContent === "object" &&
                                !Array.isArray(blog.localeContent) &&
                                typeof (blog.localeContent as Record<string, unknown>)
                                  .primaryLanguage === "string"
                                  ? String(
                                      (blog.localeContent as Record<string, unknown>)
                                        .primaryLanguage
                                    )
                                  : "en"
                              }
                            >
                              <option value="en">English (LTR)</option>
                              <option value="ur">Urdu (RTL)</option>
                              <option value="ar">Arabic (RTL)</option>
                            </select>
                          </label>
                          <label className={styles.field}>
                            <span>Schedule Publication</span>
                            <input
                              type="datetime-local"
                              name="scheduledFor"
                              defaultValue={
                                blog.localeContent &&
                                typeof blog.localeContent === "object" &&
                                !Array.isArray(blog.localeContent) &&
                                typeof (blog.localeContent as Record<string, unknown>)
                                  .scheduledFor === "string"
                                  ? String(
                                      (blog.localeContent as Record<string, unknown>)
                                        .scheduledFor
                                    ).slice(0, 16)
                                  : ""
                              }
                            />
                          </label>
                        </div>
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>Featured Image Upload</span>
                            <input type="file" name="featuredImageFile" accept="image/*" />
                          </label>
                          <label className={styles.field}>
                            <span>Featured Image URL</span>
                            <input
                              name="featuredImageUrl"
                              defaultValue={
                                blog.localeContent &&
                                typeof blog.localeContent === "object" &&
                                !Array.isArray(blog.localeContent) &&
                                typeof (blog.localeContent as Record<string, unknown>)
                                  .featuredImage === "string"
                                  ? String(
                                      (blog.localeContent as Record<string, unknown>)
                                        .featuredImage
                                    )
                                  : ""
                              }
                            />
                          </label>
                        </div>
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>SEO Title (English)</span>
                            <input
                              name="seoTitleEn"
                              defaultValue={getLocaleFieldValue(
                                blog.localeContent,
                                "seoTitle",
                                "en"
                              )}
                            />
                          </label>
                          <label className={styles.field}>
                            <span>SEO Title (Urdu)</span>
                            <input
                              name="seoTitleUr"
                              dir="rtl"
                              defaultValue={getLocaleFieldValue(
                                blog.localeContent,
                                "seoTitle",
                                "ur"
                              )}
                            />
                          </label>
                        </div>
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>SEO Description (English)</span>
                            <input
                              name="seoDescriptionEn"
                              defaultValue={getLocaleFieldValue(
                                blog.localeContent,
                                "seoDescription",
                                "en"
                              )}
                            />
                          </label>
                          <label className={styles.field}>
                            <span>SEO Description (Urdu)</span>
                            <input
                              name="seoDescriptionUr"
                              dir="rtl"
                              defaultValue={getLocaleFieldValue(
                                blog.localeContent,
                                "seoDescription",
                                "ur"
                              )}
                            />
                          </label>
                        </div>
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>{copy.common.excerpt}</span>
                            <textarea
                              name="excerptEn"
                              defaultValue={getLocaleFieldValue(
                                blog.localeContent,
                                "excerpt",
                                "en",
                                blog.excerpt
                              )}
                            />
                          </label>
                          <label className={styles.field}>
                            <span>{copy.common.excerptUrdu}</span>
                            <textarea
                              name="excerptUr"
                              dir="rtl"
                              defaultValue={getLocaleFieldValue(blog.localeContent, "excerpt", "ur")}
                            />
                          </label>
                        </div>
                        <label className={styles.field}>
                          <span>Arabic excerpt</span>
                          <textarea
                            name="excerptAr"
                            dir="rtl"
                            defaultValue={getLocaleFieldValue(blog.localeContent, "excerpt", "ar")}
                          />
                        </label>
                        <StructuredEditor
                          name="contentEn"
                          label={copy.common.content}
                          defaultValue={getLocaleFieldValue(
                            blog.localeContent,
                            "content",
                            "en",
                            blog.content
                          )}
                        />
                        <StructuredEditor
                          name="contentUr"
                          label={copy.common.contentUrdu}
                          dir="rtl"
                          defaultValue={getLocaleFieldValue(blog.localeContent, "content", "ur")}
                        />
                        <StructuredEditor
                          name="contentAr"
                          label="Arabic content"
                          dir="rtl"
                          defaultValue={getLocaleFieldValue(blog.localeContent, "content", "ar")}
                        />
                        <button type="submit" className={styles.secondaryAction}>
                          {copy.common.save}
                        </button>
                      </form>
                    </details>
                    <div className={styles.recordActions}>
                      <form action={toggleBlogStatusAction} className={styles.inlineAction}>
                        <input type="hidden" name="id" value={blog.id} />
                        <input type="hidden" name="view" value="blogs" />
                        <input
                          type="hidden"
                          name="nextStatus"
                          value={blog.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"}
                        />
                        <button type="submit" className={styles.secondaryAction}>
                          {blog.status === "PUBLISHED" ? "Move to Draft" : "Publish"}
                        </button>
                      </form>
                      <form action={deleteBlogAction} className={styles.inlineAction}>
                        <input type="hidden" name="id" value={blog.id} />
                        <input type="hidden" name="view" value="blogs" />
                        <button type="submit" className={styles.dangerButton}>
                          {copy.common.delete}
                        </button>
                      </form>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>{copy.modules.blogs.empty}</div>
              )}
            </div>
          </article>
        </div>
      </div>
    );
  }

  function renderCourseWorkspace() {
    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader(copy.modules.courses.title, copy.modules.courses.description)}
        {renderFilterBar()}
        <div className={styles.workspaceColumns}>
          <article className={styles.editorCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.views.courses}</span>
                <h3>{copy.modules.courses.createTitle}</h3>
              </div>
            </div>
            <form action={createCourseAction} className={styles.adminForm}>
              <input type="hidden" name="view" value="courses" />
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.title}</span>
                  <input name="title" placeholder="Course title" />
                </label>
                <label className={styles.field}>
                  <span>{copy.common.titleUrdu}</span>
                  <input name="titleUrdu" dir="rtl" placeholder="Urdu course title" />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.slug}</span>
                  <input name="slug" placeholder="auto-generate-ho-jayega" />
                </label>
                <div className={styles.infoPanel}>
                  <strong>{copy.modules.courses.title}</strong>
                  <p>{copy.modules.courses.description}</p>
                </div>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>{copy.common.level}</span>
                  <select name="level" defaultValue="All Levels">
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                    <option value="All Levels">All Levels</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>{copy.common.status}</span>
                  <select name="status" defaultValue="PUBLISHED">
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>{copy.common.price}</span>
                  <input name="price" type="number" min="0" step="1" defaultValue="0" />
                </label>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>{copy.common.duration}</span>
                  <input name="duration" placeholder="8 Weeks" />
                </label>
                <label className={styles.field}>
                  <span>Display Order</span>
                  <input name="displayOrder" type="number" min="1" defaultValue="10" />
                </label>
                <label className={styles.checkboxField}>
                  <input type="checkbox" name="featured" defaultChecked />
                  <span>{copy.common.featuredHome}</span>
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Course Image Upload</span>
                  <input type="file" name="imageFile" accept="image/*" />
                </label>
                <label className={styles.field}>
                  <span>Or Course Image URL</span>
                  <input name="imageUrl" placeholder="/images/courses/... or https://..." />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Custom WhatsApp Enrollment Message (EN)</span>
                  <input
                    name="whatsappMessage"
                    placeholder="Assalamu Alaikum, I am interested in enrolling in..."
                  />
                </label>
                <label className={styles.field}>
                  <span>Custom WhatsApp Enrollment Message (UR)</span>
                  <input
                    name="whatsappMessageUrdu"
                    dir="rtl"
                    placeholder="السلام علیکم، میں اس کورس میں داخلہ لینا چاہتا ہوں..."
                  />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.description}</span>
                  <textarea name="description" />
                </label>
                <label className={styles.field}>
                  <span>{copy.common.descriptionUrdu}</span>
                  <textarea name="descriptionUrdu" dir="rtl" />
                </label>
              </div>
              <StructuredEditor
                name="content"
                label={copy.common.content}
                placeholder="Each line can be one curriculum point"
              />
              <StructuredEditor
                name="contentUrdu"
                label={copy.common.contentUrdu}
                dir="rtl"
                placeholder="Each line can be one Urdu curriculum point"
              />
              <button type="submit" className={styles.primaryAction}>
                {copy.modules.courses.create}
              </button>
            </form>
          </article>

          <article className={styles.listCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.common.totalItems}</span>
                <h3>{copy.modules.courses.listTitle}</h3>
              </div>
              <span className={styles.counterBadge}>{filteredCourses.length}</span>
            </div>
            <div className={styles.recordList}>
              {filteredCourses.length ? (
                filteredCourses.map((course) => (
                  <div key={course.id} className={styles.recordItem}>
                    <div className={styles.recordTop}>
                      <strong>{resolveLocalizedInlineText(course.title, locale)}</strong>
                      <span className={styles.statusPill}>{course.status}</span>
                    </div>
                    <p className={styles.recordMeta}>
                      {course.level || copy.meta.allLevels} |{" "}
                      {course.featured ? copy.meta.featured : copy.meta.standard}
                    </p>
                    <details className={styles.editDetails}>
                      <summary className={styles.editSummary}>{copy.common.edit}</summary>
                      <form action={updateCourseAction} className={styles.editForm}>
                        <input type="hidden" name="id" value={course.id} />
                        <input type="hidden" name="view" value="courses" />
                        <input
                          type="hidden"
                          name="existingImage"
                          value={
                            course.localeContent &&
                            typeof course.localeContent === "object" &&
                            !Array.isArray(course.localeContent) &&
                            typeof (course.localeContent as Record<string, unknown>)
                              .image === "string"
                              ? String(
                                  (course.localeContent as Record<string, unknown>)
                                    .image
                                )
                              : ""
                          }
                        />
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>{copy.common.title}</span>
                            <input name="title" defaultValue={course.title} required />
                          </label>
                          <label className={styles.field}>
                            <span>{copy.common.slug}</span>
                            <input name="slug" defaultValue={course.slug} />
                          </label>
                        </div>
                        <div className={styles.formTriple}>
                          <label className={styles.field}>
                            <span>{copy.common.level}</span>
                            <input name="level" defaultValue={course.level || ""} />
                          </label>
                          <label className={styles.field}>
                            <span>{copy.common.status}</span>
                            <select name="status" defaultValue={course.status}>
                              {statusOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className={styles.field}>
                            <span>{copy.common.price}</span>
                            <input
                              name="price"
                              type="number"
                              defaultValue={Number(course.price || 0)}
                            />
                          </label>
                        </div>
                        <div className={styles.formTriple}>
                          <label className={styles.field}>
                            <span>{copy.common.duration}</span>
                            <input name="duration" defaultValue={course.duration || ""} />
                          </label>
                          <label className={styles.field}>
                            <span>Display Order</span>
                            <input
                              name="displayOrder"
                              type="number"
                              min="1"
                              defaultValue={
                                course.localeContent &&
                                typeof course.localeContent === "object" &&
                                !Array.isArray(course.localeContent) &&
                                typeof (course.localeContent as Record<string, unknown>)
                                  .order === "number"
                                  ? Number(
                                      (course.localeContent as Record<string, unknown>)
                                        .order
                                    )
                                  : 999
                              }
                            />
                          </label>
                          <label className={styles.checkboxField}>
                            <input type="checkbox" name="featured" defaultChecked={course.featured} />
                            <span>{copy.common.featuredHome}</span>
                          </label>
                        </div>
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>Course Image Upload</span>
                            <input type="file" name="imageFile" accept="image/*" />
                          </label>
                          <label className={styles.field}>
                            <span>Course Image URL</span>
                            <input
                              name="imageUrl"
                              defaultValue={
                                course.localeContent &&
                                typeof course.localeContent === "object" &&
                                !Array.isArray(course.localeContent) &&
                                typeof (course.localeContent as Record<string, unknown>)
                                  .image === "string"
                                  ? String(
                                      (course.localeContent as Record<string, unknown>)
                                        .image
                                    )
                                  : ""
                              }
                            />
                          </label>
                        </div>
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>Custom WhatsApp Message (EN)</span>
                            <input
                              name="whatsappMessageEn"
                              defaultValue={getLocaleFieldValue(
                                course.localeContent,
                                "whatsappMessage",
                                "en"
                              )}
                            />
                          </label>
                          <label className={styles.field}>
                            <span>Custom WhatsApp Message (UR)</span>
                            <input
                              name="whatsappMessageUr"
                              dir="rtl"
                              defaultValue={getLocaleFieldValue(
                                course.localeContent,
                                "whatsappMessage",
                                "ur"
                              )}
                            />
                          </label>
                        </div>
                        <label className={styles.field}>
                          <span>{copy.common.description}</span>
                          <textarea name="description" defaultValue={course.description || ""} required />
                        </label>
                        <StructuredEditor
                          name="content"
                          label={copy.common.content}
                          defaultValue={course.content || ""}
                        />
                        <button type="submit" className={styles.secondaryAction}>
                          {copy.common.save}
                        </button>
                      </form>
                    </details>
                    <div className={styles.recordActions}>
                      <form action={toggleCourseStatusAction} className={styles.inlineAction}>
                        <input type="hidden" name="id" value={course.id} />
                        <input type="hidden" name="view" value="courses" />
                        <input
                          type="hidden"
                          name="nextStatus"
                          value={course.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"}
                        />
                        <button type="submit" className={styles.secondaryAction}>
                          {course.status === "PUBLISHED" ? "Deactivate" : "Activate"}
                        </button>
                      </form>
                      <form action={deleteCourseAction} className={styles.inlineAction}>
                        <input type="hidden" name="id" value={course.id} />
                        <input type="hidden" name="view" value="courses" />
                        <button type="submit" className={styles.dangerButton}>
                          {copy.common.delete}
                        </button>
                      </form>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>{copy.modules.courses.empty}</div>
              )}
            </div>
          </article>
        </div>
      </div>
    );
  }

  function renderBookWorkspace() {
    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader(copy.modules.books.title, copy.modules.books.description)}
        {renderFilterBar()}
        <div className={styles.workspaceColumns}>
          <article className={styles.editorCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.views.books}</span>
                <h3>{copy.modules.books.createTitle}</h3>
              </div>
            </div>
            <form
              action={createBookAction}
              className={styles.adminForm}
              autoComplete="off"
            >
              <input type="hidden" name="view" value="books" />
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.title}</span>
                  <input name="title" placeholder="Book title" />
                </label>
                <label className={styles.field}>
                  <span>{copy.common.titleUrdu}</span>
                  <input name="titleUrdu" dir="rtl" placeholder="Urdu book title" />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.slug}</span>
                  <input name="slug" placeholder="auto-generate-ho-jayega" />
                </label>
                <div className={styles.infoPanel}>
                  <strong>{copy.modules.books.title}</strong>
                  <p>{copy.modules.books.description}</p>
                </div>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>{copy.common.category}</span>
                  <select name="category" defaultValue="Quran">
                    <option value="Quran">Quran</option>
                    <option value="Fiqh">Fiqh</option>
                    <option value="Aqidah">Aqidah</option>
                    <option value="Character">Character</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>{copy.common.status}</span>
                  <select name="status" defaultValue="PUBLISHED">
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>{copy.common.pages}</span>
                  <input name="pages" type="number" min="1" defaultValue="32" />
                </label>
              </div>
              <label className={styles.field}>
                <span>{copy.common.format}</span>
                <input name="format" defaultValue="PDF Guide" required />
              </label>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Upload book from PC</span>
                  <input name="bookFile" type="file" accept=".pdf,.doc,.docx,.epub" />
                </label>
                <label className={styles.field}>
                  <span>Upload cover from PC</span>
                  <input name="coverFile" type="file" accept="image/*" />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Book file URL</span>
                  <input
                    name="fileUrl"
                    type="url"
                    placeholder="https://.../book.pdf"
                    autoComplete="off"
                  />
                </label>
                <label className={styles.field}>
                  <span>Cover image URL</span>
                  <input
                    name="coverUrl"
                    type="url"
                    placeholder="https://.../cover.webp"
                    autoComplete="off"
                  />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.summary}</span>
                  <textarea name="summary" />
                </label>
                <label className={styles.field}>
                  <span>{copy.common.summaryUrdu}</span>
                  <textarea name="summaryUrdu" dir="rtl" />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.featuredNote}</span>
                  <textarea name="featuredNote" />
                </label>
                <label className={styles.field}>
                  <span>{copy.common.featuredNoteUrdu}</span>
                  <textarea name="featuredNoteUrdu" dir="rtl" />
                </label>
              </div>
              <button type="submit" className={styles.primaryAction}>
                {copy.modules.books.create}
              </button>
            </form>
          </article>

          <article className={styles.listCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{copy.common.totalItems}</span>
                <h3>{copy.modules.books.listTitle}</h3>
              </div>
              <span className={styles.counterBadge}>{filteredBooks.length}</span>
            </div>
            <div className={styles.recordList}>
              {filteredBooks.length ? (
                filteredBooks.map((book) => (
                  <div key={book.id} className={styles.recordItem}>
                    <div className={styles.recordTop}>
                      <strong>{resolveLocalizedInlineText(book.title, locale)}</strong>
                      <span className={styles.statusPill}>{book.status}</span>
                    </div>
                    <p className={styles.recordMeta}>
                      {book.category} | {book.format} | {book.pages}
                    </p>
                    <details className={styles.editDetails}>
                      <summary className={styles.editSummary}>{copy.common.edit}</summary>
                      <form
                        action={updateBookAction}
                        className={styles.editForm}
                      >
                        <input type="hidden" name="id" value={book.id} />
                        <input type="hidden" name="view" value="books" />
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>{copy.common.title}</span>
                            <input name="title" defaultValue={book.title} required />
                          </label>
                          <label className={styles.field}>
                            <span>{copy.common.slug}</span>
                            <input name="slug" defaultValue={book.slug} />
                          </label>
                        </div>
                        <div className={styles.formTriple}>
                          <label className={styles.field}>
                            <span>{copy.common.category}</span>
                            <input name="category" defaultValue={book.category} />
                          </label>
                          <label className={styles.field}>
                            <span>{copy.common.format}</span>
                            <input name="format" defaultValue={book.format} />
                          </label>
                          <label className={styles.field}>
                            <span>{copy.common.pages}</span>
                            <input name="pages" type="number" defaultValue={book.pages} />
                          </label>
                        </div>
                        <label className={styles.field}>
                          <span>{copy.common.status}</span>
                          <select name="status" defaultValue={book.status}>
                            {statusOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>Upload book from PC</span>
                            <input name="bookFile" type="file" accept=".pdf,.doc,.docx,.epub" />
                          </label>
                          <label className={styles.field}>
                            <span>Upload cover from PC</span>
                            <input name="coverFile" type="file" accept="image/*" />
                          </label>
                        </div>
                        <div className={styles.formSplit}>
                          <label className={styles.field}>
                            <span>Book file URL</span>
                            <input
                              name="fileUrl"
                              type="url"
                              defaultValue={book.fileUrl || ""}
                              placeholder="https://.../book.pdf"
                            />
                          </label>
                          <label className={styles.field}>
                            <span>Cover image URL</span>
                            <input
                              name="coverUrl"
                              type="url"
                              defaultValue={book.coverUrl || ""}
                              placeholder="https://.../cover.webp"
                            />
                          </label>
                        </div>
                        <label className={styles.field}>
                          <span>{copy.common.summary}</span>
                          <textarea name="summary" defaultValue={book.summary} required />
                        </label>
                        <label className={styles.field}>
                          <span>{copy.common.featuredNote}</span>
                          <textarea name="featuredNote" defaultValue={book.featuredNote || ""} />
                        </label>
                        <button type="submit" className={styles.secondaryAction}>
                          {copy.common.save}
                        </button>
                      </form>
                    </details>
                    <form action={deleteBookAction} className={styles.inlineAction}>
                      <input type="hidden" name="id" value={book.id} />
                      <input type="hidden" name="view" value="books" />
                      <button type="submit" className={styles.dangerButton}>
                        {copy.common.delete}
                      </button>
                    </form>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>{copy.modules.books.empty}</div>
              )}
            </div>
          </article>
        </div>
      </div>
    );
  }

  function renderSettingsWorkspace() {
    const settingsCopy = {
      title: "Site settings",
      description:
        "Control homepage hero content, branding, logo, and key social links from here.",
      identityTitle: "Brand and contact settings",
      heroTitle: "Homepage hero",
      saveIdentity: "Save site settings",
      saveHero: "Save hero content",
    };

    const socials = siteSettings.socials;

    return (
      <div className={styles.workspaceStack}>
        {renderWorkspaceHeader(settingsCopy.title, settingsCopy.description)}
        <div className={styles.workspaceColumns}>
          <article className={styles.editorCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>{settingsCopy.title}</span>
                <h3>{settingsCopy.identityTitle}</h3>
              </div>
            </div>
            <form action={saveSiteSettingsAction} className={styles.adminForm}>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.title}</span>
                  <input name="brandName" defaultValue={siteSettingsForm.brandName} />
                </label>
                <label className={styles.field}>
                  <span>{copy.common.titleUrdu}</span>
                  <input name="brandNameUrdu" dir="rtl" defaultValue={siteSettingsForm.brandNameUrdu} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Subtitle</span>
                  <textarea name="subtitle" defaultValue={siteSettingsForm.subtitle} />
                </label>
                <label className={styles.field}>
                  <span>Subtitle Urdu</span>
                  <textarea name="subtitleUrdu" dir="rtl" defaultValue={siteSettingsForm.subtitleUrdu} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Description</span>
                  <textarea name="description" defaultValue={siteSettingsForm.description} />
                </label>
                <label className={styles.field}>
                  <span>Description Urdu</span>
                  <textarea name="descriptionUrdu" dir="rtl" defaultValue={siteSettingsForm.descriptionUrdu} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Footer text</span>
                  <textarea name="footerText" defaultValue={siteSettingsForm.footerText} />
                </label>
                <label className={styles.field}>
                  <span>Footer text Urdu</span>
                  <textarea name="footerTextUrdu" dir="rtl" defaultValue={siteSettingsForm.footerTextUrdu} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Upload Website Logo</span>
                  <input type="file" name="logoFile" accept="image/*" />
                </label>
                <label className={styles.field}>
                  <span>Logo path</span>
                  <input name="logoSrc" defaultValue={siteSettings.logoSrc} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Contact Email</span>
                  <input name="contactEmail" defaultValue={siteSettings.contact.email} />
                </label>
                <label className={styles.field}>
                  <span>Contact Phone</span>
                  <input name="contactPhone" defaultValue={siteSettings.contact.phone} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>WhatsApp Number (International)</span>
                  <input
                    name="whatsappNumber"
                    defaultValue={siteSettings.contact.whatsappNumber}
                  />
                </label>
                <label className={styles.field}>
                  <span>WhatsApp Display Number</span>
                  <input
                    name="whatsappDisplay"
                    defaultValue={siteSettings.contact.whatsappDisplay}
                  />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>SEO Default Title</span>
                  <input
                    name="seoDefaultTitle"
                    defaultValue={siteSettings.seo.defaultTitle}
                  />
                </label>
                <label className={styles.field}>
                  <span>SEO Keywords</span>
                  <input
                    name="seoKeywords"
                    defaultValue={siteSettings.seo.keywords}
                  />
                </label>
              </div>
              <label className={styles.field}>
                <span>SEO Default Description</span>
                <textarea
                  name="seoDefaultDescription"
                  defaultValue={siteSettings.seo.defaultDescription}
                />
              </label>
              <div className={styles.formSplit}>
                <label className={styles.checkboxField}>
                  <input
                    type="checkbox"
                    name="showSlider"
                    defaultChecked={siteSettings.homepageSections.showSlider}
                  />
                  <span>Show Daily Guidance Slider</span>
                </label>
                <label className={styles.checkboxField}>
                  <input
                    type="checkbox"
                    name="showCourses"
                    defaultChecked={siteSettings.homepageSections.showCourses}
                  />
                  <span>Show Online Courses Showcase</span>
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.checkboxField}>
                  <input
                    type="checkbox"
                    name="showArticles"
                    defaultChecked={siteSettings.homepageSections.showArticles}
                  />
                  <span>Show Latest Urdu & English Articles</span>
                </label>
                <label className={styles.checkboxField}>
                  <input
                    type="checkbox"
                    name="showAskQuestion"
                    defaultChecked={siteSettings.homepageSections.showAskQuestion}
                  />
                  <span>Show Ask a Question Section</span>
                </label>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>YouTube</span>
                  <input name="youtube" defaultValue={socials.youtube} />
                </label>
                <label className={styles.field}>
                  <span>Facebook</span>
                  <input name="facebook" defaultValue={socials.facebook} />
                </label>
                <label className={styles.field}>
                  <span>Instagram</span>
                  <input name="instagram" defaultValue={socials.instagram} />
                </label>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>TikTok</span>
                  <input name="tiktok" defaultValue={socials.tiktok} />
                </label>
                <label className={styles.field}>
                  <span>WhatsApp channel</span>
                  <input name="whatsapp" defaultValue={socials.whatsapp} />
                </label>
                <label className={styles.field}>
                  <span>WhatsApp chat</span>
                  <input name="whatsappChat" defaultValue={socials.whatsappChat} />
                </label>
              </div>
              <button type="submit" className={styles.primaryAction}>
                {settingsCopy.saveIdentity}
              </button>
            </form>
          </article>

          <article className={styles.editorCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.sectionEyebrow}>Hero</span>
                <h3>{settingsCopy.heroTitle}</h3>
              </div>
            </div>
            <form action={saveHomepageHeroSettingsAction} className={styles.adminForm}>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Badge</span>
                  <input name="badge" defaultValue={heroSettingsForm.badge} />
                </label>
                <label className={styles.field}>
                  <span>Badge Urdu</span>
                  <input name="badgeUrdu" dir="rtl" defaultValue={heroSettingsForm.badgeUrdu} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.title}</span>
                  <textarea name="title" defaultValue={heroSettingsForm.title} />
                </label>
                <label className={styles.field}>
                  <span>{copy.common.titleUrdu}</span>
                  <textarea name="titleUrdu" dir="rtl" defaultValue={heroSettingsForm.titleUrdu} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>{copy.common.description}</span>
                  <textarea name="description" defaultValue={heroSettingsForm.description} />
                </label>
                <label className={styles.field}>
                  <span>{copy.common.descriptionUrdu}</span>
                  <textarea name="descriptionUrdu" dir="rtl" defaultValue={heroSettingsForm.descriptionUrdu} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Mini highlights</span>
                  <textarea name="miniHighlights" defaultValue={heroSettingsForm.miniHighlights} />
                </label>
                <label className={styles.field}>
                  <span>Mini highlights Urdu</span>
                  <textarea name="miniHighlightsUrdu" dir="rtl" defaultValue={heroSettingsForm.miniHighlightsUrdu} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Course pills</span>
                  <textarea name="highlights" defaultValue={heroSettingsForm.highlights} />
                </label>
                <label className={styles.field}>
                  <span>Course pills Urdu</span>
                  <textarea name="highlightsUrdu" dir="rtl" defaultValue={heroSettingsForm.highlightsUrdu} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Primary CTA</span>
                  <input name="primaryAction" defaultValue={heroSettingsForm.primaryAction} />
                </label>
                <label className={styles.field}>
                  <span>Primary CTA Urdu</span>
                  <input name="primaryActionUrdu" dir="rtl" defaultValue={heroSettingsForm.primaryActionUrdu} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Secondary CTA</span>
                  <input name="secondaryAction" defaultValue={heroSettingsForm.secondaryAction} />
                </label>
                <label className={styles.field}>
                  <span>Secondary CTA Urdu</span>
                  <input name="secondaryActionUrdu" dir="rtl" defaultValue={heroSettingsForm.secondaryActionUrdu} />
                </label>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>Stat 1 label</span>
                  <input name="statLabel1" defaultValue={heroSettingsForm.statLabel1} />
                </label>
                <label className={styles.field}>
                  <span>Stat 1 Urdu</span>
                  <input name="statLabel1Urdu" dir="rtl" defaultValue={heroSettingsForm.statLabel1Urdu} />
                </label>
                <label className={styles.field}>
                  <span>Stat 1 value</span>
                  <input name="statValue1" defaultValue={heroSettings.stats[0]?.value || ""} />
                </label>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>Stat 2 label</span>
                  <input name="statLabel2" defaultValue={heroSettingsForm.statLabel2} />
                </label>
                <label className={styles.field}>
                  <span>Stat 2 Urdu</span>
                  <input name="statLabel2Urdu" dir="rtl" defaultValue={heroSettingsForm.statLabel2Urdu} />
                </label>
                <label className={styles.field}>
                  <span>Stat 2 value</span>
                  <input name="statValue2" defaultValue={heroSettings.stats[1]?.value || ""} />
                </label>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>Stat 3 label</span>
                  <input name="statLabel3" defaultValue={heroSettingsForm.statLabel3} />
                </label>
                <label className={styles.field}>
                  <span>Stat 3 Urdu</span>
                  <input name="statLabel3Urdu" dir="rtl" defaultValue={heroSettingsForm.statLabel3Urdu} />
                </label>
                <label className={styles.field}>
                  <span>Stat 3 value</span>
                  <input name="statValue3" defaultValue={heroSettings.stats[2]?.value || ""} />
                </label>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>Trust label</span>
                  <input name="trusted" defaultValue={heroSettingsForm.trusted} />
                </label>
                <label className={styles.field}>
                  <span>Curriculum label</span>
                  <input name="curriculum" defaultValue={heroSettingsForm.curriculum} />
                </label>
                <label className={styles.field}>
                  <span>Teachers label</span>
                  <input name="teachers" defaultValue={heroSettingsForm.teachers} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Image alt</span>
                  <input name="imageAlt" defaultValue={heroSettingsForm.imageAlt} />
                </label>
                <label className={styles.field}>
                  <span>Image path</span>
                  <input name="imageSrc" defaultValue={heroSettings.imageSrc} />
                </label>
              </div>
              <div className={styles.formTriple}>
                <label className={styles.field}>
                  <span>Certificate</span>
                  <input name="certificate" defaultValue={heroSettingsForm.certificate} />
                </label>
                <label className={styles.field}>
                  <span>Certificate detail</span>
                  <input name="certificateDetail" defaultValue={heroSettingsForm.certificateDetail} />
                </label>
                <label className={styles.field}>
                  <span>Verified badge</span>
                  <input name="verified" defaultValue={heroSettingsForm.verified} />
                </label>
              </div>
              <div className={styles.formSplit}>
                <label className={styles.field}>
                  <span>Live classes</span>
                  <input name="liveClasses" defaultValue={heroSettingsForm.liveClasses} />
                </label>
                <label className={styles.field}>
                  <span>Live detail</span>
                  <input name="liveDetail" defaultValue={heroSettingsForm.liveDetail} />
                </label>
              </div>
              <button type="submit" className={styles.primaryAction}>
                {settingsCopy.saveHero}
              </button>
            </form>
          </article>
        </div>
      </div>
    );
  }

  function renderSliderWorkspace() {
    return (
      <div className={styles.sectionGrid}>
        <article className={styles.panel}>
          <h2>Add Daily Guidance Slide</h2>
          <form action={saveDailySlideAction} className={styles.form}>
            <div className={styles.splitFields}>
              <label>
                Category
                <select name="category" defaultValue="hadith">
                  <option value="hadith">Hadith of the Day</option>
                  <option value="fiqh">Islamic Fiqh</option>
                  <option value="arabic">Arabic Literature</option>
                  <option value="reminder">Daily Reminder</option>
                </select>
              </label>
              <label>
                Display Order
                <input name="order" type="number" min={1} defaultValue={sliderSlides.length + 1} />
              </label>
            </div>
            <label>
              Title (English)
              <input name="titleEn" required placeholder="Hadith of the Day..." />
            </label>
            <label>
              Title (Urdu)
              <input name="titleUr" placeholder="آج کی حدیث..." />
            </label>
            <label>
              Title (Arabic)
              <input name="titleAr" placeholder="حديث اليوم..." />
            </label>
            <label>
              Description (English)
              <textarea name="descriptionEn" rows={2} placeholder="Short summary or quote..." />
            </label>
            <label>
              Description (Urdu)
              <textarea name="descriptionUr" rows={2} placeholder="مختصر تفصیل..." />
            </label>
            <label>
              Description (Arabic)
              <textarea name="descriptionAr" rows={2} placeholder="وصف مختصر..." />
            </label>
            <div className={styles.splitFields}>
              <label>
                Read More URL
                <input name="readMoreUrl" defaultValue="/courses" required />
              </label>
              <label>
                Image URL (optional)
                <input name="imageUrl" defaultValue="/images/hero.webp" />
              </label>
            </div>
            <label>
              Upload Slide Image (optional)
              <input name="slideImageFile" type="file" accept="image/png,image/jpeg,image/webp" />
            </label>
            <div className={styles.splitFields}>
              <label>
                Schedule Start (optional)
                <input name="startsAt" type="date" />
              </label>
              <label>
                Schedule End (optional)
                <input name="endsAt" type="date" />
              </label>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input name="active" type="checkbox" defaultChecked />
              <span>Active on Homepage</span>
            </label>
            <button type="submit" className={styles.primaryAction}>
              Save Slide
            </button>
          </form>
        </article>

        <article className={styles.panel}>
          <h2>Manage Slides ({sliderSlides.length})</h2>
          <div className={styles.list}>
            {sliderSlides.map((slide, idx) => (
              <div key={slide.id} className={styles.listItem}>
                <div style={{ display: "grid", gap: 8, width: "100%" }}>
                  <strong>
                    #{idx + 1} [{slide.category.toUpperCase()}] {slide.title.en || slide.title.ur}
                  </strong>
                  <p style={{ margin: 0, fontSize: "0.9rem" }}>
                    {slide.description.en || slide.description.ur}
                  </p>
                  <small>
                    Status: {slide.active ? "Active" : "Inactive"}
                    {slide.startsAt ? ` | From ${slide.startsAt}` : ""}
                    {slide.endsAt ? ` | Until ${slide.endsAt}` : ""}
                  </small>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <form action={reorderDailySlideAction}>
                      <input type="hidden" name="id" value={slide.id} />
                      <input type="hidden" name="direction" value="up" />
                      <button type="submit" className={styles.quickLink} disabled={idx === 0}>
                        Move Up
                      </button>
                    </form>
                    <form action={reorderDailySlideAction}>
                      <input type="hidden" name="id" value={slide.id} />
                      <input type="hidden" name="direction" value="down" />
                      <button
                        type="submit"
                        className={styles.quickLink}
                        disabled={idx === sliderSlides.length - 1}
                      >
                        Move Down
                      </button>
                    </form>
                    <form action={toggleDailySlideAction}>
                      <input type="hidden" name="id" value={slide.id} />
                      <input type="hidden" name="active" value={slide.active ? "false" : "true"} />
                      <button type="submit" className={styles.quickLink}>
                        {slide.active ? "Deactivate" : "Activate"}
                      </button>
                    </form>
                    <form action={deleteDailySlideAction}>
                      <input type="hidden" name="id" value={slide.id} />
                      <button type="submit" className={styles.quickLink}>
                        Delete
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className={styles.adminSection}>
      <div className={styles.dashboardShell}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarBrand}>
            <div className={styles.brandMark}>
              <Image
                src={siteSettings.logoSrc}
                alt={adminBrandName}
                width={56}
                height={56}
                className={styles.brandLogo}
              />
            </div>
            <div className={styles.brandText}>
              <strong>{adminBrandName}</strong>
              <span>{copy.sidebarTitle}</span>
            </div>
          </div>

          <nav className={styles.sidebarNav}>
            {sidebarLinks.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.view}
                  href={`/admin?view=${item.view}`}
                  className={item.view === view ? styles.sidebarLinkActive : styles.sidebarLink}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>

          <div className={styles.sidebarMeta}>
            <span className={styles.sidebarLabel}>{copy.role}</span>
            <strong>{session.user.role}</strong>
            <p>{session.user.email}</p>
          </div>

          <div className={styles.sidebarFoot}>
            <ThemeToggle activeTheme={theme} />
            <SignOutButton />
          </div>
        </aside>

        <div className={styles.dashboard}>
          <div className={styles.heroCard}>
            <div className={styles.heroContent}>
              <div className={styles.eyebrowRow}>
                <span className={styles.eyebrow}>{copy.heroEyebrow}</span>
                <span className={styles.roleBadge}>
                  {sidebarLinks.find((item) => item.view === view)?.label || copy.views.overview}
                </span>
              </div>
              <div className={styles.heroHeading}>
                <div>
                  <h1>{sidebarLinks.find((item) => item.view === view)?.label || copy.views.overview}</h1>
                  <p className={styles.heroDate}>{todayLabel}</p>
                </div>
              </div>
              <p className={styles.heroText}>{copy.heroText}</p>
            </div>

            <div className={styles.heroSide}>
              <div className={styles.profileCard}>
                <div>
                  <span className={styles.profileLabel}>{copy.signedInAs}</span>
                  <strong>{session.user.name || "Super Admin"}</strong>
                </div>
                <span className={styles.profileMeta}>{session.user.email}</span>
              </div>

              <div className={styles.healthCard}>
                <div className={styles.healthHeader}>
                  <strong>{copy.health}</strong>
                  <span>
                    {publishedContent} {copy.liveItems}
                  </span>
                </div>
                <div className={styles.healthRow}>
                  <span>{copy.admissionsQueue}</span>
                  <strong>{dashboard.admissions.length}</strong>
                </div>
                <div className={styles.healthRow}>
                  <span>Pending teachers</span>
                  <strong>{pendingTeachers.length}</strong>
                </div>
                <div className={styles.healthRow}>
                  <span>{copy.contentDrafts}</span>
                  <strong>{totalDrafts}</strong>
                </div>
              </div>
            </div>
          </div>

          {notice ? (
            <div className={notice.tone === "success" ? styles.noticeSuccess : styles.noticeError}>
              {notice.text}
            </div>
          ) : null}

          {view === "overview"
            ? renderOverview()
            : view === "students"
              ? renderUserWorkspace("students")
              : view === "teachers"
                ? renderUserWorkspace("teachers")
                : view === "enrollments"
                  ? renderEnrollmentsWorkspace()
                  : view === "operations"
                    ? renderOperations()
                    : view === "blogs"
                      ? renderBlogWorkspace()
                      : view === "courses"
                        ? renderCourseWorkspace()
                        : view === "books"
                          ? renderBookWorkspace()
                          : view === "payments"
                            ? renderPaymentsWorkspace()
                            : view === "certificates"
                              ? renderCertificatesWorkspace()
                              : view === "live-classes"
                                ? renderLiveClassesWorkspace()
                                : view === "media"
                                  ? renderMediaWorkspace()
                                  : view === "notifications"
                                    ? renderNotificationsWorkspace()
                                    : view === "slider"
                                      ? renderSliderWorkspace()
                                      : renderSettingsWorkspace()}
        </div>
      </div>
    </div>
  );
}


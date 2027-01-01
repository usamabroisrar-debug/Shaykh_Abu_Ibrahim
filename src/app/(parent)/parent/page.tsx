import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { LocalDateTime } from "@/components/lms/LocalDateTime";
import { auth, getDashboardPath } from "@/lib/auth";
import { getLocaleFromCookies } from "@/lib/locale";
import { buildMetadata } from "@/lib/metadata";
import { getGuardianChildDashboardData } from "@/services/lms/parent-portal.service";
import styles from "./ParentDashboard.module.css";

export const metadata = buildMetadata({
  title: "Parent & Guardian Portal",
  description: "Authorized guardian monitoring portal for Shaykh Abu Ibrahim Islamic Academy.",
  path: "/parent",
  noIndex: true,
});

const COPY = {
  en: {
    eyebrow: "Parent & Guardian Portal",
    welcome: "Assalamu Alaikum",
    subtitle: "Monitor your linked children's attendance, timetable, homework, exams, and progress reports.",
    home: "Academy Home",
    noChildren: "No students are linked to your guardian account yet. Ask an administrator to link your child's account.",
    attendance: "Attendance",
    courses: "Active Courses",
    lessons: "Completed Lessons",
    reports: "Progress Reports",
    upcomingClasses: "Upcoming Classes & Timetable",
    homework: "Homework & Assignments",
    exams: "Quizzes & Examinations",
    progressReports: "Published Progress Reports",
    notifications: "Announcements & Notifications",
    certificates: "Certificates & Payments",
    downloadPdf: "Download Report PDF",
    noData: "No records available yet.",
  },
  ur: {
    eyebrow: "والدین / سرپرست پورٹل",
    welcome: "السلام علیکم",
    subtitle: "اپنے منسلک بچوں کی حاضری، ٹائم ٹیبل، ہوم ورک، امتحانات اور تعلیمی رپورٹس دیکھیں۔",
    home: "اکیڈمی ہوم",
    noChildren: "آپ کے سرپرست اکاؤنٹ سے ابھی کوئی طالب علم منسلک نہیں ہے۔ ایڈمن سے رابطہ کریں۔",
    attendance: "حاضری",
    courses: "فعال کورسز",
    lessons: "مکمل اسباق",
    reports: "ترقیاتی رپورٹس",
    upcomingClasses: "آنے والی کلاسز اور ٹائم ٹیبل",
    homework: "ہوم ورک اور اسائنمنٹس",
    exams: "کوئز اور امتحانات",
    progressReports: "شائع شدہ تعلیمی رپورٹس",
    notifications: "اعلانات اور اطلاعات",
    certificates: "اسناد اور ادائیگیاں",
    downloadPdf: "رپورٹ پی ڈی ایف ڈاؤن لوڈ کریں",
    noData: "ابھی کوئی ریکارڈ موجود نہیں ہے۔",
  },
  ar: {
    eyebrow: "بوابة ولي الأمر",
    welcome: "السلام عليكم",
    subtitle: "متابعة حضور الأبناء والجدول الدراسي والواجبات والاختبارات والتقارير الشهرية.",
    home: "الصفحة الرئيسية",
    noChildren: "لا يوجد طلاب مرتبطون بحساب ولي الأمر حتى الآن. يرجى التواصل مع الإدارة.",
    attendance: "نسبة الحضور",
    courses: "الدورات النشطة",
    lessons: "الدروس المكتملة",
    reports: "تقارير التقدم",
    upcomingClasses: "الحصص القادمة والجدول",
    homework: "الواجبات المنزلية",
    exams: "الاختبارات والنتائج",
    progressReports: "التقارير المنشورة",
    notifications: "الإشعارات والتنبيهات",
    certificates: "الشهادات والمدفوعات",
    downloadPdf: "تحميل التقرير PDF",
    noData: "لا توجد سجلات متاحة حالياً.",
  },
} as const;

export default async function ParentDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?next=/parent");
  }

  if (session.user.role !== "PARENT") {
    redirect(getDashboardPath(session.user.role));
  }

  const params = await searchParams;
  const locale = getLocaleFromCookies(await cookies());
  const t = COPY[locale] || COPY.en;
  const { children, activeChild, dashboard } = await getGuardianChildDashboardData(
    session.user.id,
    params.studentId
  );

  return (
    <main className={styles.shell} dir={locale === "ur" || locale === "ar" ? "rtl" : "ltr"}>
      <div className={styles.container}>
        <header className={styles.hero}>
          <div>
            <span className={styles.eyebrow}>{t.eyebrow}</span>
            <h1>
              {t.welcome}, {session.user.name || "Guardian"}
            </h1>
            <p>{t.subtitle}</p>
          </div>
          <div className={styles.heroActions}>
            <Link href="/" className={styles.navLink}>
              {t.home}
            </Link>
            <SignOutButton />
          </div>
        </header>

        {!children.length || !activeChild || !dashboard ? (
          <section className={styles.panel}>
            <div className={styles.empty}>{t.noChildren}</div>
          </section>
        ) : (
          <>
            <nav className={styles.childTabs} aria-label="Linked children">
              {children.map((item) => {
                const isActive = item.student.id === activeChild.student.id;
                return (
                  <Link
                    key={item.student.id}
                    href={`/parent?studentId=${encodeURIComponent(item.student.id)}`}
                    className={isActive ? styles.childTabActive : styles.childTab}
                  >
                    {item.student.name || item.student.email} ({item.relationship})
                  </Link>
                );
              })}
            </nav>

            <section className={styles.statsGrid}>
              <div className={styles.statCard}>
                <span>{t.attendance}</span>
                <strong>{dashboard.attendancePercent}%</strong>
              </div>
              <div className={styles.statCard}>
                <span>{t.courses}</span>
                <strong>{dashboard.enrollments.length}</strong>
              </div>
              <div className={styles.statCard}>
                <span>{t.lessons}</span>
                <strong>{dashboard.completedLessonsCount}</strong>
              </div>
              <div className={styles.statCard}>
                <span>{t.reports}</span>
                <strong>{dashboard.progressReports.length}</strong>
              </div>
            </section>

            <div className={styles.grid}>
              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <h2>{t.upcomingClasses}</h2>
                  <span className={styles.badge}>{dashboard.upcomingClasses.length}</span>
                </div>
                {dashboard.upcomingClasses.length ? (
                  <div className={styles.list}>
                    {dashboard.upcomingClasses.map((item) => (
                      <article key={item.id} className={styles.item}>
                        <strong>{item.title}</strong>
                        <span className={styles.muted}>
                          {item.courseTitle} • {item.teacher?.name || item.teacher?.email || "Teacher"}
                        </span>
                        <span className={styles.muted}>
                          <LocalDateTime
                            iso={item.startsAt.toISOString()}
                            durationMinutes={item.durationMinutes}
                            showCountdown
                          />
                        </span>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className={styles.empty}>{t.noData}</div>
                )}
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <h2>{t.homework}</h2>
                  <span className={styles.badge}>{dashboard.homeworkItems.length}</span>
                </div>
                {dashboard.homeworkItems.length ? (
                  <div className={styles.list}>
                    {dashboard.homeworkItems.map((hw) => (
                      <article key={hw.id} className={styles.item}>
                        <strong>{hw.title}</strong>
                        <span className={styles.muted}>
                          {hw.courseTitle} • Status: {hw.submission?.status || "PENDING"}
                          {typeof hw.submission?.grade === "number"
                            ? ` • Marks: ${hw.submission.grade}/${hw.maxMarks}`
                            : ""}
                        </span>
                        {hw.submission?.feedback ? (
                          <span className={styles.muted}>Feedback: {hw.submission.feedback}</span>
                        ) : null}
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className={styles.empty}>{t.noData}</div>
                )}
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <h2>{t.exams}</h2>
                  <span className={styles.badge}>{dashboard.quizAttempts.length}</span>
                </div>
                {dashboard.quizAttempts.length ? (
                  <div className={styles.list}>
                    {dashboard.quizAttempts.map((att) => (
                      <article key={att.id} className={styles.item}>
                        <strong>{att.quiz.title}</strong>
                        <span className={styles.muted}>
                          Score: {att.score}/{att.maxScore || att.totalQuestions} •{" "}
                          {att.passed ? "Passed" : "Needs Review"}
                        </span>
                        {att.teacherFeedback ? (
                          <span className={styles.muted}>{att.teacherFeedback}</span>
                        ) : null}
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className={styles.empty}>{t.noData}</div>
                )}
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <h2>{t.progressReports}</h2>
                  <span className={styles.badge}>{dashboard.progressReports.length}</span>
                </div>
                {dashboard.progressReports.length ? (
                  <div className={styles.list}>
                    {dashboard.progressReports.map((rep) => (
                      <article key={rep.id} className={styles.item}>
                        <strong>
                          {rep.course.title} — {rep.periodLabel} ({rep.periodType})
                        </strong>
                        <span className={styles.muted}>
                          Attendance: {rep.attendancePercent}% • Completion: {rep.completionPercent}%
                        </span>
                        {rep.teacherRemarks ? (
                          <span className={styles.muted}>{rep.teacherRemarks}</span>
                        ) : null}
                        <Link href={`/api/lms/reports/${rep.id}/pdf`} target="_blank">
                          {t.downloadPdf}
                        </Link>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className={styles.empty}>{t.noData}</div>
                )}
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <h2>{t.certificates}</h2>
                  <span className={styles.badge}>
                    {dashboard.certificates.length + dashboard.payments.length}
                  </span>
                </div>
                {dashboard.certificates.length || dashboard.payments.length ? (
                  <div className={styles.list}>
                    {dashboard.certificates.map((c) => (
                      <article key={c.id} className={styles.item}>
                        <strong>Certificate: {c.courseName}</strong>
                        <span className={styles.muted}>#{c.certificateNo}</span>
                      </article>
                    ))}
                    {dashboard.payments.map((p) => (
                      <article key={p.id} className={styles.item}>
                        <strong>
                          {p.course?.title || "Academy Fee"} — {p.currency} {String(p.amount)}
                        </strong>
                        <span className={styles.muted}>Status: {p.status}</span>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className={styles.empty}>{t.noData}</div>
                )}
              </section>

              <section className={styles.panel}>
                <div className={styles.panelHeader}>
                  <h2>{t.notifications}</h2>
                  <span className={styles.badge}>{dashboard.notifications.length}</span>
                </div>
                {dashboard.notifications.length ? (
                  <div className={styles.list}>
                    {dashboard.notifications.map((n) => (
                      <article key={n.id} className={styles.item}>
                        <strong>{n.title}</strong>
                        <span className={styles.muted}>{n.message}</span>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className={styles.empty}>{t.noData}</div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

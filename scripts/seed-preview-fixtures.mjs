/**
 * Safe, idempotent fixture seeder for an ISOLATED Preview PostgreSQL database.
 *
 * SAFETY:
 * - Dry-run by default unless `--apply --confirm-preview-db` is passed.
 * - Refuses to run if VERCEL_ENV === "production" or if host matches Production.
 * - Uses upsert/create only (no deleteMany/truncate/drop) and zero production user data.
 */
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const args = new Set(process.argv.slice(2));
const shouldApply = args.has("--apply") && args.has("--confirm-preview-db");

async function main() {
  const databaseUrl = process.env.PREVIEW_DATABASE_URL || process.env.DATABASE_URL || "";
  if (!databaseUrl) {
    console.error("Missing PREVIEW_DATABASE_URL or DATABASE_URL.");
    process.exit(1);
  }

  if (process.env.VERCEL_ENV === "production") {
    console.error("ABORT: Refusing to seed when VERCEL_ENV=production.");
    process.exit(1);
  }

  const parsedUrl = new URL(databaseUrl);
  if (parsedUrl.hostname.includes("ep-holy-bread-aoozr5px")) {
    console.error("ABORT: Refusing to seed Production Neon host!");
    process.exit(1);
  }

  console.log(`Target DB host: ${parsedUrl.hostname} | database: ${parsedUrl.pathname.slice(1)}`);

  if (!shouldApply) {
    console.log("DRY RUN: Pass --apply --confirm-preview-db after verifying target DB is isolated Preview.");
    return;
  }

  const pool = new pg.Pool({ connectionString: databaseUrl });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const demoPasswordHash = await bcrypt.hash("PreviewQaPass!2026", 10);

    const adminUser = await prisma.user.upsert({
      where: { email: "preview-admin@example.test" },
      update: { name: "Preview QA Admin", role: "ADMIN", password: demoPasswordHash },
      create: {
        email: "preview-admin@example.test",
        name: "Preview QA Admin",
        password: demoPasswordHash,
        role: "ADMIN",
      },
    });

    const editorUser = await prisma.user.upsert({
      where: { email: "preview-editor@example.test" },
      update: { name: "Preview QA Editor", role: "EDITOR", password: demoPasswordHash },
      create: {
        email: "preview-editor@example.test",
        name: "Preview QA Editor",
        password: demoPasswordHash,
        role: "EDITOR",
      },
    });

    const teacherUser = await prisma.user.upsert({
      where: { email: "preview-teacher@example.test" },
      update: { name: "Preview QA Teacher", role: "TEACHER", password: demoPasswordHash },
      create: {
        email: "preview-teacher@example.test",
        name: "Preview QA Teacher",
        password: demoPasswordHash,
        role: "TEACHER",
      },
    });

    await prisma.teacherProfile.upsert({
      where: { userId: teacherUser.id },
      update: {
        headline: "Quran & Tajweed Instructor",
        bio: "Preview QA test faculty account.",
        localeContent: { approvalStatus: "APPROVED" },
      },
      create: {
        userId: teacherUser.id,
        headline: "Quran & Tajweed Instructor",
        bio: "Preview QA test faculty account.",
        localeContent: { approvalStatus: "APPROVED" },
      },
    });

    const studentUser = await prisma.user.upsert({
      where: { email: "preview-student@example.test" },
      update: { name: "Preview QA Student", role: "STUDENT", password: demoPasswordHash },
      create: {
        email: "preview-student@example.test",
        name: "Preview QA Student",
        password: demoPasswordHash,
        role: "STUDENT",
      },
    });

    const unenrolledStudent = await prisma.user.upsert({
      where: { email: "preview-unenrolled@example.test" },
      update: { name: "Preview Unenrolled Student", role: "STUDENT", password: demoPasswordHash },
      create: {
        email: "preview-unenrolled@example.test",
        name: "Preview Unenrolled Student",
        password: demoPasswordHash,
        role: "STUDENT",
      },
    });

    const course = await prisma.course.upsert({
      where: { slug: "preview-qa-tajweed" },
      update: {
        title: "Preview QA Tajweed Course",
        status: "PUBLISHED",
        featured: true,
        teacherId: teacherUser.id,
      },
      create: {
        title: "Preview QA Tajweed Course",
        slug: "preview-qa-tajweed",
        description: "Isolated Preview QA course for Live Class, curriculum, and LMS testing.",
        content: "Structured Tajweed curriculum with live practice and weekly recitation review.",
        level: "Beginner",
        duration: "8 weeks",
        status: "PUBLISHED",
        featured: true,
        teacherId: teacherUser.id,
        localeContent: {
          category: "Quran & Tajweed",
          featuredOrder: 1,
          structuredInfo: {
            audience: "Adults & Youth",
            schedule: "Twice weekly",
            outcomes: ["Master Makharij", "Apply Sifaat accurately"],
          },
          curriculumModules: [
            {
              title: "Module 1: Foundations of Makharij",
              topics: ["Throat letters", "Tongue articulation points", "Lip letters"],
            },
            {
              title: "Module 2: Noon Sakinah & Tanween",
              topics: ["Izhar", "Idgham", "Iqlab & Ikhfa"],
            },
          ],
        },
      },
    });

    const lesson = await prisma.lesson.upsert({
      where: {
        courseId_slug: {
          courseId: course.id,
          slug: "lesson-1-makharij",
        },
      },
      update: {
        title: "Lesson 1: Introduction to Makharij",
        order: 1,
      },
      create: {
        title: "Lesson 1: Introduction to Makharij",
        slug: "lesson-1-makharij",
        content: "Overview of articulation points with guided examples.",
        courseId: course.id,
        order: 1,
        duration: 45,
        isPreview: true,
      },
    });

    await prisma.enrollment.upsert({
      where: {
        studentId_courseId: {
          studentId: studentUser.id,
          courseId: course.id,
        },
      },
      update: { status: "ACTIVE" },
      create: {
        studentId: studentUser.id,
        courseId: course.id,
        status: "ACTIVE",
        progress: 15,
      },
    });

    await prisma.libraryBook.upsert({
      where: { slug: "preview-qa-tajweed-primer" },
      update: {
        title: "Preview QA Tajweed Primer",
        author: "Preview QA Faculty",
        category: "Quran & Tajweed",
        status: "PUBLISHED",
      },
      create: {
        title: "Preview QA Tajweed Primer",
        slug: "preview-qa-tajweed-primer",
        author: "Preview QA Faculty",
        language: "English",
        category: "Quran & Tajweed",
        format: "PDF",
        pages: 24,
        summary: "Synthetic preview fixture book for isolated QA testing.",
        status: "PUBLISHED",
      },
    });

    await prisma.blog.upsert({
      where: { slug: "preview-qa-welcome-article" },
      update: {
        title: "Preview QA: Foundations of Quranic Recitation",
        status: "PUBLISHED",
      },
      create: {
        title: "Preview QA: Foundations of Quranic Recitation",
        slug: "preview-qa-welcome-article",
        excerpt: "Synthetic preview article for QA testing.",
        content: "This is a synthetic preview fixture article used for isolated QA verification.",
        status: "PUBLISHED",
        authorId: adminUser.id,
      },
    });

    const todaySlug = `preview-qa-reminder-${new Date().toISOString().slice(0, 10)}`;
    await prisma.dailyReminder.upsert({
      where: { slug: todaySlug },
      update: {
        title: "Preview QA Daily Reminder",
        status: "PUBLISHED",
      },
      create: {
        title: "Preview QA Daily Reminder",
        slug: todaySlug,
        category: "HADITH",
        shortDescription: "Virtue of learning and teaching the Quran.",
        arabicText: "خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ",
        englishTranslation: "The best among you are those who learn the Quran and teach it.",
        sourceReference: "Sahih al-Bukhari 5027",
        authenticityGrade: "Sahih",
        status: "PUBLISHED",
        publishedDate: new Date(),
        createdById: adminUser.id,
      },
    });

    await prisma.certificate.upsert({
      where: { certificateNo: "PREVIEW-CERT-001" },
      update: {
        studentName: "Preview QA Student",
        courseName: course.title,
      },
      create: {
        certificateNo: "PREVIEW-CERT-001",
        verificationId: "preview-verify-001",
        studentName: "Preview QA Student",
        courseName: course.title,
        teacherName: "Preview QA Teacher",
        studentId: studentUser.id,
        courseId: course.id,
        issuedById: adminUser.id,
      },
    });

    await prisma.payment.upsert({
      where: { referenceId: "PREVIEW-PAY-001" },
      update: { status: "PAID" },
      create: {
        userId: studentUser.id,
        courseId: course.id,
        amount: "49.00",
        currency: "USD",
        provider: "preview-test",
        referenceId: "PREVIEW-PAY-001",
        status: "PAID",
        paidAt: new Date(),
      },
    });

    const startsAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const liveClass = await prisma.liveClassSession.upsert({
      where: { roomName: "preview-qa-tajweed-room" },
      update: {
        title: "Preview QA Live Tajweed Class",
        courseId: course.id,
        lessonId: lesson.id,
        teacherId: teacherUser.id,
        startsAt,
        durationMinutes: 60,
        status: "SCHEDULED",
      },
      create: {
        title: "Preview QA Live Tajweed Class",
        courseId: course.id,
        lessonId: lesson.id,
        teacherId: teacherUser.id,
        roomName: "preview-qa-tajweed-room",
        startsAt,
        durationMinutes: 60,
        status: "SCHEDULED",
        joinNote: "Preview QA test session.",
      },
    });

    const existingNotif = await prisma.notification.findFirst({
      where: { userId: studentUser.id, title: "Preview QA Live Class Scheduled" },
      select: { id: true },
    });
    if (!existingNotif) {
      await prisma.notification.create({
        data: {
          userId: studentUser.id,
          type: "GENERAL",
          title: "Preview QA Live Class Scheduled",
          message: `Preview QA Live Tajweed Class is scheduled. Join: /live-class/${liveClass.id}`,
        },
      });
    }

    console.log(
      JSON.stringify({
        ok: true,
        adminId: adminUser.id,
        editorId: editorUser.id,
        teacherId: teacherUser.id,
        studentId: studentUser.id,
        unenrolledStudentId: unenrolledStudent.id,
        courseId: course.id,
        liveClassId: liveClass.id,
      })
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

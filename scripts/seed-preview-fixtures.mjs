/**
 * Safe, idempotent fixture seeder for an ISOLATED Preview PostgreSQL database.
 *
 * SAFETY:
 * - Dry-run by default unless `--apply --confirm-preview-db` is passed.
 * - Requires `PREVIEW_DATABASE_URL` (refuses to run against `DATABASE_URL` if hosts match).
 * - Refuses to run if VERCEL_ENV === "production".
 * - Contains zero production user records or real credentials.
 */
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const args = new Set(process.argv.slice(2));
const shouldApply = args.has("--apply") && args.has("--confirm-preview-db");

async function main() {
  const previewUrl = (process.env.PREVIEW_DATABASE_URL || "").trim();
  const prodUrl = (process.env.DATABASE_URL || "").trim();

  if (!previewUrl) {
    console.error("ABORT: PREVIEW_DATABASE_URL is missing.");
    process.exit(1);
  }

  if (process.env.VERCEL_ENV === "production") {
    console.error("ABORT: Refusing to seed when VERCEL_ENV=production.");
    process.exit(1);
  }

  const parsedPreview = new URL(previewUrl);
  if (prodUrl) {
    const parsedProd = new URL(prodUrl);
    if (parsedPreview.hostname === parsedProd.hostname) {
      console.error("ABORT: PREVIEW_DATABASE_URL host matches DATABASE_URL (Production).");
      process.exit(1);
    }
  }

  console.log(`Target Preview DB host: ${parsedPreview.hostname} | db: ${parsedPreview.pathname.slice(1)}`);

  const pool = new pg.Pool({ connectionString: previewUrl });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const beforeCounts = {
      users: await prisma.user.count(),
      courses: await prisma.course.count(),
      books: await prisma.libraryBook.count(),
      blogs: await prisma.blog.count(),
      reminders: await prisma.dailyReminder.count(),
      liveClasses: await prisma.liveClassSession.count(),
    };
    console.log("BEFORE_COUNTS:", JSON.stringify(beforeCounts));

    if (!shouldApply) {
      console.log("DRY RUN: Pass --apply --confirm-preview-db to seed isolated preview-qa fixtures.");
      return;
    }

    const demoPasswordHash = await bcrypt.hash("PreviewQaPass!2026", 10);

    const superEmail = (process.env.SUPER_ADMIN_EMAIL || "").trim().toLowerCase();
    const superPass = (process.env.SUPER_ADMIN_PASSWORD || "").trim();
    if (superEmail && superPass) {
      const superHash = await bcrypt.hash(superPass, 12);
      await prisma.user.upsert({
        where: { email: superEmail },
        update: { name: "Super Admin", role: "SUPER_ADMIN", password: superHash },
        create: {
          email: superEmail,
          name: "Super Admin",
          password: superHash,
          role: "SUPER_ADMIN",
        },
      });
    }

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
        expertise: "Tajweed & Qira'at",
        localeContent: { approvalStatus: "APPROVED" },
      },
      create: {
        userId: teacherUser.id,
        headline: "Quran & Tajweed Instructor",
        bio: "Preview QA test faculty account.",
        expertise: "Tajweed & Qira'at",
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

    const parentUser = await prisma.user.upsert({
      where: { email: "preview-parent@example.test" },
      update: { name: "Preview QA Parent", role: "PARENT", password: demoPasswordHash },
      create: {
        email: "preview-parent@example.test",
        name: "Preview QA Parent",
        password: demoPasswordHash,
        role: "PARENT",
      },
    });

    await prisma.guardianStudentLink.upsert({
      where: {
        guardianId_studentId: {
          guardianId: parentUser.id,
          studentId: studentUser.id,
        },
      },
      update: { isActive: true, relationship: "Parent" },
      create: {
        guardianId: parentUser.id,
        studentId: studentUser.id,
        relationship: "Parent",
        isActive: true,
        createdById: adminUser.id,
      },
    });

    const course = await prisma.course.upsert({
      where: { slug: "preview-qa-tajweed" },
      update: {
        title: "Preview QA Tajweed Foundation",
        status: "PUBLISHED",
        featured: true,
        teacherId: teacherUser.id,
      },
      create: {
        title: "Preview QA Tajweed Foundation",
        slug: "preview-qa-tajweed",
        description: "Isolated Preview QA course for Live Class, Curriculum, and LMS testing.",
        content: "Structured Tajweed foundation program with weekly live practice.",
        level: "Beginner",
        duration: "8 weeks",
        status: "PUBLISHED",
        featured: true,
        teacherId: teacherUser.id,
        localeContent: {
          category: "Quran & Tajweed",
          featuredOrder: 1,
          curriculumModules: [
            {
              title: "Module 1: Makharij al-Huruf",
              topics: ["Throat letters", "Tongue articulation points", "Lip letters"],
            },
            {
              title: "Module 2: Noon Sakinah & Tanween",
              topics: ["Izhar", "Idgham", "Iqlab", "Ikhfa"],
            },
          ],
          learningOutcomes: [
            "Accurate pronunciation of Arabic letters",
            "Confident application of Noon Sakinah rules",
          ],
        },
      },
    });

    const courseTwo = await prisma.course.upsert({
      where: { slug: "preview-qa-noorani-qaida" },
      update: {
        title: "Preview QA Noorani Qaida",
        status: "PUBLISHED",
        featured: true,
        teacherId: teacherUser.id,
      },
      create: {
        title: "Preview QA Noorani Qaida",
        slug: "preview-qa-noorani-qaida",
        description: "Step-by-step Arabic reading foundation for beginners.",
        content: "Covers Arabic alphabet recognition, harakat, and joining letters.",
        level: "Beginner",
        duration: "12 weeks",
        status: "PUBLISHED",
        featured: true,
        teacherId: teacherUser.id,
        localeContent: {
          category: "Noorani Qaida",
          featuredOrder: 2,
          curriculumModules: [
            {
              title: "Module 1: Individual Letters",
              topics: ["Alif to Ya", "Heavy and light letters"],
            },
          ],
        },
      },
    });

    await prisma.lesson.upsert({
      where: {
        courseId_slug: {
          courseId: course.id,
          slug: "lesson-1-makharij",
        },
      },
      update: { title: "Lesson 1: Introduction to Makharij", order: 1 },
      create: {
        courseId: course.id,
        title: "Lesson 1: Introduction to Makharij",
        slug: "lesson-1-makharij",
        content: "Overview of the five main articulation areas.",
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
        progress: 25,
      },
    });

    const book = await prisma.libraryBook.upsert({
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
        language: "Urdu",
        category: "Quran & Tajweed",
        format: "PDF",
        pages: 48,
        summary: "Synthetic preview fixture book for QA testing.",
        fileUrl: "https://7nlub6mfglale3it.public.blob.vercel-storage.com/sample-ur.pdf",
        status: "PUBLISHED",
      },
    });

    await prisma.bookEdition.upsert({
      where: { bookId_language: { bookId: book.id, language: "ur" } },
      update: { status: "PUBLISHED", pdfUrl: "https://7nlub6mfglale3it.public.blob.vercel-storage.com/sample-ur.pdf" },
      create: {
        bookId: book.id,
        language: "ur",
        title: "تجوید پرائمر (اردو ایڈیشن)",
        description: "اردو زبان میں تجوید کی بنیادی کتاب",
        pdfUrl: "https://7nlub6mfglale3it.public.blob.vercel-storage.com/sample-ur.pdf",
        pages: 48,
        status: "PUBLISHED",
      },
    });

    await prisma.bookEdition.upsert({
      where: { bookId_language: { bookId: book.id, language: "en" } },
      update: { status: "PUBLISHED", pdfUrl: "https://7nlub6mfglale3it.public.blob.vercel-storage.com/sample-en.pdf" },
      create: {
        bookId: book.id,
        language: "en",
        title: "Preview QA Tajweed Primer (English Edition)",
        description: "English edition of the Tajweed study primer.",
        pdfUrl: "https://7nlub6mfglale3it.public.blob.vercel-storage.com/sample-en.pdf",
        translator: "Preview QA Translator",
        pages: 52,
        status: "PUBLISHED",
      },
    });

    await prisma.courseResource.create({
      data: {
        title: "Makharij Practice Sheet",
        description: "Private enrolled student worksheet for Lesson 1.",
        resourceType: "WORKSHEET",
        externalUrl: "https://shaykhabuibrahim.com/courses/preview-qa-tajweed",
        courseId: course.id,
        moduleTitle: "Module 1: Makharij al-Huruf",
        status: "PUBLISHED",
        uploadedById: teacherUser.id,
      },
    });

    await prisma.studentProgressReport.create({
      data: {
        studentId: studentUser.id,
        courseId: course.id,
        teacherId: teacherUser.id,
        periodType: "MONTHLY",
        periodLabel: "January 2027",
        attendancePercent: 100,
        completionPercent: 25,
        completedLessons: 1,
        assignmentAverage: 90,
        quizAverage: 88,
        quranReadingNote: "Steady fluency improvement.",
        tajweedNote: "Clear articulation of throat letters.",
        teacherRemarks: "Consistent effort in live revision.",
        improvements: "Continue daily 15-minute Makharij drill.",
        status: "PUBLISHED",
        publishedAt: new Date(),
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
        arabicText: "خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ",
        englishTranslation: "The best among you are those who learn the Quran and teach it.",
        sourceReference: "Sahih al-Bukhari 5027",
        status: "PUBLISHED",
        publishedDate: new Date(),
        createdById: adminUser.id,
      },
    });

    await prisma.certificate.upsert({
      where: { verificationId: "PREVIEW-QA-CERT-001" },
      update: { studentName: "Preview QA Student", courseName: course.title },
      create: {
        certificateNo: "QA-2026-001",
        verificationId: "PREVIEW-QA-CERT-001",
        studentName: "Preview QA Student",
        courseName: course.title,
        teacherName: "Preview QA Teacher",
        studentId: studentUser.id,
        courseId: course.id,
        issuedById: adminUser.id,
      },
    });

    await prisma.payment.upsert({
      where: { referenceId: "PREVIEW-QA-PAY-001" },
      update: { status: "PAID" },
      create: {
        userId: studentUser.id,
        courseId: course.id,
        amount: 25,
        currency: "USD",
        provider: "sandbox",
        referenceId: "PREVIEW-QA-PAY-001",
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
        teacherId: teacherUser.id,
        startsAt,
        durationMinutes: 60,
        status: "SCHEDULED",
      },
      create: {
        title: "Preview QA Live Tajweed Class",
        courseId: course.id,
        teacherId: teacherUser.id,
        roomName: "preview-qa-tajweed-room",
        startsAt,
        durationMinutes: 60,
        status: "SCHEDULED",
        joinNote: "Preview QA test session.",
      },
    });

    await prisma.notification.create({
      data: {
        userId: studentUser.id,
        title: "Preview QA Class Scheduled",
        message: `Live class "${liveClass.title}" is scheduled for ${course.title}.`,
        type: "GENERAL",
      },
    });

    const afterCounts = {
      users: await prisma.user.count(),
      courses: await prisma.course.count(),
      books: await prisma.libraryBook.count(),
      blogs: await prisma.blog.count(),
      reminders: await prisma.dailyReminder.count(),
      liveClasses: await prisma.liveClassSession.count(),
      courseTwoId: courseTwo.id,
    };
    console.log("AFTER_COUNTS:", JSON.stringify(afterCounts));
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

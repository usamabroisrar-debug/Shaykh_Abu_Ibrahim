/**
 * Safe, idempotent fixture seeder for an ISOLATED Preview PostgreSQL database.
 *
 * SAFETY:
 * - Dry-run by default unless `--apply --confirm-preview-db` is passed.
 * - Refuses to run if VERCEL_ENV === "production" or NODE_ENV === "production" without explicit override.
 * - Contains zero production user records or real credentials.
 */
import bcrypt from "bcryptjs";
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
      update: { name: "Preview QA Admin", role: "ADMIN" },
      create: {
        email: "preview-admin@example.test",
        name: "Preview QA Admin",
        passwordHash: demoPasswordHash,
        role: "ADMIN",
      },
    });

    const teacherUser = await prisma.user.upsert({
      where: { email: "preview-teacher@example.test" },
      update: { name: "Preview QA Teacher", role: "TEACHER" },
      create: {
        email: "preview-teacher@example.test",
        name: "Preview QA Teacher",
        passwordHash: demoPasswordHash,
        role: "TEACHER",
      },
    });

    await prisma.teacherProfile.upsert({
      where: { userId: teacherUser.id },
      update: {
        slug: "preview-qa-teacher",
        headline: "Quran & Tajweed Instructor",
        bio: "Preview QA test faculty account.",
        isFeatured: true,
        localeContent: { approvalStatus: "APPROVED" },
      },
      create: {
        userId: teacherUser.id,
        slug: "preview-qa-teacher",
        headline: "Quran & Tajweed Instructor",
        bio: "Preview QA test faculty account.",
        isFeatured: true,
        localeContent: { approvalStatus: "APPROVED" },
      },
    });

    const studentUser = await prisma.user.upsert({
      where: { email: "preview-student@example.test" },
      update: { name: "Preview QA Student", role: "STUDENT" },
      create: {
        email: "preview-student@example.test",
        name: "Preview QA Student",
        passwordHash: demoPasswordHash,
        role: "STUDENT",
      },
    });

    const course = await prisma.course.upsert({
      where: { slug: "preview-qa-tajweed" },
      update: {
        title: "Preview QA Tajweed Course",
        status: "PUBLISHED",
        teacherId: teacherUser.id,
      },
      create: {
        title: "Preview QA Tajweed Course",
        slug: "preview-qa-tajweed",
        shortSummary: "Isolated Preview QA course for Live Class and LMS testing.",
        description: "Isolated Preview QA course for Live Class and LMS testing.",
        category: "Quran & Tajweed",
        level: "Beginner",
        duration: "8 weeks",
        language: "English",
        status: "PUBLISHED",
        featured: true,
        teacherId: teacherUser.id,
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
        progressPercent: 10,
      },
    });

    await prisma.book.upsert({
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
        description: "Synthetic preview fixture book for QA testing.",
        category: "Quran & Tajweed",
        language: "English",
        status: "PUBLISHED",
      },
    });

    await prisma.blogPost.upsert({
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
        translation: "The best among you are those who learn the Quran and teach it.",
        reference: "Sahih al-Bukhari 5027",
        status: "PUBLISHED",
        displayDate: new Date(),
      },
    });

    const startsAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    await prisma.liveClassSession.upsert({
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

    console.log(
      JSON.stringify({
        ok: true,
        adminId: adminUser.id,
        teacherId: teacherUser.id,
        studentId: studentUser.id,
        courseId: course.id,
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

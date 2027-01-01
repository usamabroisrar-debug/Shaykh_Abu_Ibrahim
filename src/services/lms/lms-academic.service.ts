import { prisma } from "@/lib/prisma";
import { isSafeUrl } from "@/lib/security";
import { assertGuardianOwnsStudent } from "./parent-portal.service";

export async function canAccessCourseContent(input: {
  userId: string;
  role: string;
  courseId: string;
}): Promise<boolean> {
  if (["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(input.role)) {
    return true;
  }

  if (input.role === "TEACHER") {
    const course = await prisma.course.findFirst({
      where: { id: input.courseId, teacherId: input.userId },
      select: { id: true },
    });
    return Boolean(course);
  }

  if (input.role === "STUDENT") {
    const enrollment = await prisma.enrollment.findFirst({
      where: { studentId: input.userId, courseId: input.courseId, status: "ACTIVE" },
      select: { id: true },
    });
    return Boolean(enrollment);
  }

  if (input.role === "PARENT") {
    const links = await prisma.guardianStudentLink.findMany({
      where: { guardianId: input.userId, isActive: true },
      select: { studentId: true },
    });
    if (!links.length) return false;
    const enrollment = await prisma.enrollment.findFirst({
      where: {
        studentId: { in: links.map((l) => l.studentId) },
        courseId: input.courseId,
        status: "ACTIVE",
      },
      select: { id: true },
    });
    return Boolean(enrollment);
  }

  return false;
}

export async function getAuthorizedCourseResourcesForStudent(studentId: string) {
  const enrollments = await prisma.enrollment.findMany({
    where: { studentId, status: "ACTIVE" },
    select: { courseId: true },
  });
  const courseIds = enrollments.map((e) => e.courseId);
  if (!courseIds.length) return [];

  return prisma.courseResource.findMany({
    where: {
      courseId: { in: courseIds },
      status: "PUBLISHED",
    },
    include: {
      course: { select: { id: true, title: true } },
      lesson: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createCourseResource(input: {
  title: string;
  description?: string;
  resourceType: string;
  fileUrl?: string;
  externalUrl?: string;
  courseId: string;
  lessonId?: string;
  moduleTitle?: string;
  status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  uploadedById: string;
}) {
  if (input.fileUrl && !isSafeUrl(input.fileUrl)) {
    throw new Error("Invalid file URL.");
  }
  if (input.externalUrl && !isSafeUrl(input.externalUrl)) {
    throw new Error("Invalid external URL.");
  }
  if (!input.fileUrl && !input.externalUrl) {
    throw new Error("A file or external learning link is required.");
  }

  return prisma.courseResource.create({
    data: {
      title: input.title,
      description: input.description || null,
      resourceType: input.resourceType,
      fileUrl: input.fileUrl || null,
      externalUrl: input.externalUrl || null,
      courseId: input.courseId,
      lessonId: input.lessonId || null,
      moduleTitle: input.moduleTitle || null,
      status: input.status || "PUBLISHED",
      uploadedById: input.uploadedById,
    },
  });
}

export async function createStudentProgressReport(input: {
  studentId: string;
  courseId: string;
  teacherId: string;
  periodType: "WEEKLY" | "MONTHLY" | "COMPLETION";
  periodLabel: string;
  attendancePercent: number;
  completionPercent: number;
  completedLessons: number;
  assignmentAverage?: number | null;
  quizAverage?: number | null;
  quranReadingNote?: string;
  tajweedNote?: string;
  memorizationNote?: string;
  revisionNote?: string;
  teacherRemarks?: string;
  improvements?: string;
  publish?: boolean;
}) {
  return prisma.studentProgressReport.create({
    data: {
      studentId: input.studentId,
      courseId: input.courseId,
      teacherId: input.teacherId,
      periodType: input.periodType,
      periodLabel: input.periodLabel,
      attendancePercent: Math.min(Math.max(Math.round(input.attendancePercent), 0), 100),
      completionPercent: Math.min(Math.max(Math.round(input.completionPercent), 0), 100),
      completedLessons: Math.max(Math.round(input.completedLessons), 0),
      assignmentAverage: input.assignmentAverage ?? null,
      quizAverage: input.quizAverage ?? null,
      quranReadingNote: input.quranReadingNote || null,
      tajweedNote: input.tajweedNote || null,
      memorizationNote: input.memorizationNote || null,
      revisionNote: input.revisionNote || null,
      teacherRemarks: input.teacherRemarks || null,
      improvements: input.improvements || null,
      status: input.publish ? "PUBLISHED" : "DRAFT",
      publishedAt: input.publish ? new Date() : null,
    },
  });
}

export async function canViewProgressReport(input: {
  reportId: string;
  userId: string;
  role: string;
}) {
  const report = await prisma.studentProgressReport.findUnique({
    where: { id: input.reportId },
    include: {
      student: { select: { id: true, name: true, email: true } },
      course: { select: { id: true, title: true } },
      teacher: { select: { id: true, name: true, email: true } },
    },
  });

  if (!report) return null;

  if (["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(input.role)) {
    return report;
  }

  if (input.role === "TEACHER" && report.teacherId === input.userId) {
    return report;
  }

  if (report.status !== "PUBLISHED") {
    return null;
  }

  if (input.role === "STUDENT" && report.studentId === input.userId) {
    return report;
  }

  if (input.role === "PARENT") {
    const owns = await assertGuardianOwnsStudent(input.userId, report.studentId);
    if (owns) return report;
  }

  return null;
}

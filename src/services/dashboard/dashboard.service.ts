import { prisma } from "@/lib/prisma";
import { isDatabaseConfigured } from "@/lib/server";
import { getRecentAdmissions } from "@/services/admission/admission.service";
import { getRecentContactSubmissions } from "@/services/contact/contact.service";
import { getRecentCourses, getTeacherCourses } from "@/services/course/course.service";
import {
  getAdminLiveClassSessions,
  getStudentLiveClassSessions,
  getTeacherLiveClassSessions,
} from "@/services/live-class/live-class.service";

const emptyAdminDashboardData = {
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

async function safeQuery<T>(resolver: () => Promise<T>, fallback: T) {
  try {
    return await resolver();
  } catch {
    return fallback;
  }
}

export async function getStudentDashboardData(userId: string) {
  if (!isDatabaseConfigured()) {
    return {
      enrollments: [],
      admissions: [],
      certificates: [],
      notifications: [],
      attempts: [],
      assignments: [],
      payments: [],
      attendance: [],
      liveSessions: [],
    };
  }

  const [
    enrollments,
    admissions,
    certificates,
    notifications,
    attempts,
    assignments,
    payments,
    attendance,
    liveSessions,
  ] = await Promise.all([
    safeQuery(
      () =>
        prisma.enrollment.findMany({
          where: { studentId: userId },
          include: {
            course: {
              include: {
                lessons: {
                  orderBy: { order: "asc" },
                  include: {
                    progress: {
                      where: { studentId: userId },
                    },
                  },
                },
              },
            },
          },
          orderBy: { updatedAt: "desc" },
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.admission.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          take: 5,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.certificate.findMany({
          where: { studentId: userId },
          orderBy: { issuedAt: "desc" },
          take: 5,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.notification.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          take: 5,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.quizAttempt.findMany({
          where: { userId },
          include: { quiz: true },
          orderBy: { startedAt: "desc" },
          take: 5,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.assignment.findMany({
          where: {
            course: {
              enrollments: {
                some: {
                  studentId: userId,
                  status: {
                    in: ["ACTIVE", "PENDING"],
                  },
                },
              },
            },
          },
          include: {
            course: true,
            submissions: {
              where: { studentId: userId },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 8,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.payment.findMany({
          where: { userId },
          include: { course: true },
          orderBy: { createdAt: "desc" },
          take: 8,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.attendance.findMany({
          where: { studentId: userId },
          include: {
            course: true,
            lesson: true,
          },
          orderBy: { attendanceDate: "desc" },
          take: 8,
        }),
      []
    ),
    safeQuery(() => getStudentLiveClassSessions(userId), []),
  ]);

  return {
    enrollments,
    admissions,
    certificates,
    notifications,
    attempts,
    assignments,
    payments,
    attendance,
    liveSessions,
  };
}

export async function getTeacherDashboardData(userId: string) {
  if (!isDatabaseConfigured()) {
    return {
      courses: [],
      assignments: [],
      submissions: [],
      certificates: [],
      attendance: [],
      liveSessions: [],
    };
  }

  const [courses, assignments, submissions, certificates, attendance, liveSessions] = await Promise.all([
    getTeacherCourses(userId),
    safeQuery(
      () =>
        prisma.assignment.findMany({
          where: { teacherId: userId },
          include: { course: true },
          orderBy: { createdAt: "desc" },
          take: 6,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.assignmentSubmission.findMany({
          where: {
            assignment: {
              teacherId: userId,
            },
          },
          include: {
            assignment: true,
            student: true,
          },
          orderBy: { updatedAt: "desc" },
          take: 6,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.certificate.findMany({
          where: { issuedById: userId },
          orderBy: { issuedAt: "desc" },
          take: 6,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.attendance.findMany({
          where: {
            course: {
              teacherId: userId,
            },
          },
          include: {
            student: true,
            course: true,
            lesson: true,
          },
          orderBy: { createdAt: "desc" },
          take: 8,
        }),
      []
    ),
    safeQuery(() => getTeacherLiveClassSessions(userId), []),
  ]);

  return {
    courses,
    assignments,
    submissions,
    certificates,
    attendance,
    liveSessions,
  };
}

export async function getAdminDashboardData() {
  if (!isDatabaseConfigured()) {
    return emptyAdminDashboardData;
  }

  const [
    users,
    totalStudents,
    totalTeachers,
    publishedCourses,
    activeEnrollments,
    totalPaymentsCount,
    totalCertificatesCount,
    paidRevenueAgg,
    userAccounts,
    admissions,
    courses,
    recentEnrollments,
    submissions,
    payments,
    certificates,
    contacts,
    liveSessions,
    mediaFiles,
    notifications,
  ] = await Promise.all([
    safeQuery(() => prisma.user.count(), 0),
    safeQuery(
      () => prisma.user.count({ where: { role: { in: ["STUDENT", "PARENT"] } } }),
      0
    ),
    safeQuery(() => prisma.user.count({ where: { role: "TEACHER" } }), 0),
    safeQuery(() => prisma.course.count({ where: { status: "PUBLISHED" } }), 0),
    safeQuery(() => prisma.enrollment.count({ where: { status: "ACTIVE" } }), 0),
    safeQuery(() => prisma.payment.count(), 0),
    safeQuery(() => prisma.certificate.count(), 0),
    safeQuery(
      () =>
        prisma.payment.aggregate({
          where: { status: "PAID" },
          _sum: { amount: true },
        }),
      { _sum: { amount: null } }
    ),
    safeQuery(
      () =>
        prisma.user.findMany({
          where: {
            role: {
              in: ["STUDENT", "PARENT", "TEACHER"],
            },
          },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            phone: true,
            createdAt: true,
            teacherProfile: {
              select: {
                localeContent: true,
                headline: true,
                expertise: true,
              },
            },
            _count: {
              select: {
                enrollments: true,
                teacherCourses: true,
                payments: true,
                certificates: true,
              },
            },
          },
          orderBy: [{ createdAt: "desc" }],
          take: 100,
        }),
      []
    ),
    getRecentAdmissions(12),
    getRecentCourses(12),
    safeQuery(
      () =>
        prisma.enrollment.findMany({
          include: {
            student: { select: { name: true, email: true } },
            course: { select: { title: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 12,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.assignmentSubmission.findMany({
          include: {
            assignment: true,
            student: true,
          },
          orderBy: { updatedAt: "desc" },
          take: 10,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.payment.findMany({
          include: {
            user: true,
            course: true,
          },
          orderBy: { createdAt: "desc" },
          take: 12,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.certificate.findMany({
          orderBy: { issuedAt: "desc" },
          take: 12,
        }),
      []
    ),
    getRecentContactSubmissions(12),
    safeQuery(() => getAdminLiveClassSessions(), []),
    safeQuery(
      () =>
        prisma.mediaFile.findMany({
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
      []
    ),
    safeQuery(
      () =>
        prisma.notification.findMany({
          include: {
            user: { select: { name: true, email: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
      []
    ),
  ]);

  const rawRevenue = paidRevenueAgg?._sum?.amount;
  const totalRevenue =
    typeof rawRevenue === "number"
      ? rawRevenue
      : rawRevenue && typeof rawRevenue === "object" && "toNumber" in rawRevenue
        ? rawRevenue.toNumber()
        : 0;

  return {
    users,
    metrics: {
      totalStudents,
      totalTeachers,
      publishedCourses,
      activeEnrollments,
      totalPaymentsCount,
      totalCertificatesCount,
      totalRevenue,
    },
    userAccounts,
    admissions,
    courses,
    recentEnrollments,
    submissions,
    payments,
    certificates,
    contacts,
    liveSessions,
    mediaFiles,
    notifications,
  };
}

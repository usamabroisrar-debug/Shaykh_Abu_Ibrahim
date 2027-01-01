import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";

export async function getAuthorizedGuardianChildren(guardianId: string) {
  const links = await prisma.guardianStudentLink.findMany({
    where: {
      guardianId,
      isActive: true,
    },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return links.map((link) => ({
    linkId: link.id,
    relationship: link.relationship || "Guardian",
    student: link.student,
  }));
}

export async function assertGuardianOwnsStudent(
  guardianId: string,
  studentId: string
): Promise<boolean> {
  const link = await prisma.guardianStudentLink.findFirst({
    where: {
      guardianId,
      studentId,
      isActive: true,
    },
    select: { id: true },
  });
  return Boolean(link);
}

export async function getGuardianChildDashboardData(
  guardianId: string,
  requestedStudentId?: string
) {
  const children = await getAuthorizedGuardianChildren(guardianId);
  if (!children.length) {
    return {
      children: [],
      activeChild: null,
      dashboard: null,
    };
  }

  const activeEntry =
    (requestedStudentId
      ? children.find((item) => item.student.id === requestedStudentId)
      : null) || children[0];

  const studentId = activeEntry.student.id;

  const [
    enrollments,
    attendanceRows,
    completedLessonsCount,
    submissions,
    quizAttempts,
    progressReports,
    certificates,
    payments,
    notifications,
  ] = await Promise.all([
    prisma.enrollment.findMany({
      where: { studentId, status: "ACTIVE" },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            slug: true,
            teacher: { select: { id: true, name: true, email: true } },
            liveSessions: {
              where: {
                status: { in: ["SCHEDULED", "LIVE"] },
                startsAt: { gte: new Date(Date.now() - 2 * 60 * 60_000) },
              },
              orderBy: { startsAt: "asc" },
              take: 12,
              include: {
                teacher: { select: { name: true, email: true } },
              },
            },
            assignments: {
              where: { status: "PUBLISHED" },
              orderBy: { dueDate: "asc" },
              take: 15,
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.attendance.findMany({
      where: { studentId },
      include: { course: { select: { title: true } } },
      orderBy: { attendanceDate: "desc" },
      take: 30,
    }),
    prisma.lessonProgress.count({
      where: { studentId, completed: true },
    }),
    prisma.assignmentSubmission.findMany({
      where: { studentId },
      include: {
        assignment: { select: { id: true, title: true, maxMarks: true, dueDate: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
    prisma.quizAttempt.findMany({
      where: {
        userId: studentId,
        completedAt: { not: null },
        resultVisible: true,
        quiz: { resultsPublished: true },
      },
      include: {
        quiz: { select: { id: true, title: true, passingScore: true } },
      },
      orderBy: { completedAt: "desc" },
      take: 20,
    }),
    prisma.studentProgressReport.findMany({
      where: { studentId, status: "PUBLISHED" },
      include: {
        course: { select: { title: true } },
        teacher: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
    prisma.certificate.findMany({
      where: { studentId },
      orderBy: { issuedAt: "desc" },
      take: 10,
    }),
    prisma.payment.findMany({
      where: { userId: studentId },
      include: { course: { select: { title: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.notification.findMany({
      where: { userId: { in: [guardianId, studentId] } },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  const totalAttendance = attendanceRows.length;
  const presentAttendance = attendanceRows.filter(
    (row) => row.status === "PRESENT" || row.status === "EXCUSED"
  ).length;
  const attendancePercent =
    totalAttendance > 0 ? Math.round((presentAttendance / totalAttendance) * 100) : 100;

  const upcomingClasses = enrollments
    .flatMap((enr) =>
      enr.course.liveSessions.map((session) => ({
        ...session,
        courseTitle: enr.course.title,
      }))
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const submissionByAssignmentId = new Map(
    submissions.map((sub) => [sub.assignmentId, sub])
  );

  const homeworkItems = enrollments.flatMap((enr) =>
    enr.course.assignments.map((asg) => ({
      ...asg,
      courseTitle: enr.course.title,
      submission: submissionByAssignmentId.get(asg.id) || null,
    }))
  );

  return {
    children,
    activeChild: activeEntry,
    dashboard: {
      enrollments,
      upcomingClasses,
      attendanceRows,
      attendancePercent,
      completedLessonsCount,
      homeworkItems,
      quizAttempts,
      progressReports,
      certificates,
      payments,
      notifications,
    },
  };
}

export async function getAdminGuardianLinks() {
  return prisma.guardianStudentLink.findMany({
    include: {
      guardian: { select: { id: true, name: true, email: true } },
      student: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function adminLinkGuardianToStudent(input: {
  guardianId: string;
  studentId: string;
  relationship?: string;
  actorId: string;
}) {
  const [guardian, student] = await Promise.all([
    prisma.user.findFirst({
      where: { id: input.guardianId, role: "PARENT" },
      select: { id: true },
    }),
    prisma.user.findFirst({
      where: { id: input.studentId, role: "STUDENT" },
      select: { id: true },
    }),
  ]);

  if (!guardian || !student) {
    throw new Error("Valid guardian (PARENT) and student (STUDENT) accounts are required.");
  }

  const link = await prisma.guardianStudentLink.upsert({
    where: {
      guardianId_studentId: {
        guardianId: input.guardianId,
        studentId: input.studentId,
      },
    },
    update: {
      isActive: true,
      relationship: input.relationship?.trim() || "Guardian",
    },
    create: {
      guardianId: input.guardianId,
      studentId: input.studentId,
      relationship: input.relationship?.trim() || "Guardian",
      createdById: input.actorId,
      isActive: true,
    },
  });

  logSecurityEvent({
    action: "guardian.link_updated",
    outcome: "SUCCESS",
    actorId: input.actorId,
    detail: `guardian=${input.guardianId},student=${input.studentId}`,
  });

  return link;
}

export async function adminRevokeGuardianLink(input: {
  linkId: string;
  actorId: string;
}) {
  const updated = await prisma.guardianStudentLink.update({
    where: { id: input.linkId },
    data: { isActive: false },
  });

  logSecurityEvent({
    action: "guardian.link_revoked",
    outcome: "SUCCESS",
    actorId: input.actorId,
    detail: `link=${input.linkId}`,
  });

  return updated;
}

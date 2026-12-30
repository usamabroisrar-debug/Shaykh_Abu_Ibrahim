"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isTeacherApproved } from "@/lib/teacher-approval";
import {
  createLiveClassSession,
  updateLiveClassSession,
} from "@/services/live-class/live-class.service";
import {
  cancelLiveClassNotifications,
  scheduleLiveClassNotifications,
} from "@/services/live-class/live-class-notifications.service";
import {
  normalizeLiveClassDuration,
  normalizeLiveClassStatus,
  parseLiveClassDateInput,
  parseTimezoneOffsetMinutes,
} from "@/lib/live-class-validation";
import { normalizeSlug } from "@/utils/slug";

function cleanValue(value: FormDataEntryValue | null) {
  return String(value || "").trim();
}

async function requireTeacherAccess() {
  const session = await auth();

  if (!session?.user?.id || session.user.role !== "TEACHER") {
    redirect("/login?next=/teacher");
  }

  const profile = await prisma.teacherProfile.findUnique({
    where: { userId: session.user.id },
    select: { localeContent: true },
  });

  if (!isTeacherApproved(profile?.localeContent)) {
    redirect("/teacher?error=approval-pending");
  }

  return session.user;
}

export async function reviewSubmissionAction(formData: FormData) {
  const user = await requireTeacherAccess();
  const submissionId = cleanValue(formData.get("submissionId"));
  const feedback = cleanValue(formData.get("feedback"));
  const rawGrade = cleanValue(formData.get("grade"));
  const parsedGrade = rawGrade ? Number(rawGrade) : null;

  if (
    !submissionId ||
    (parsedGrade !== null && (!Number.isFinite(parsedGrade) || parsedGrade < 0 || parsedGrade > 100))
  ) {
    redirect("/teacher?error=submission-review-failed");
  }

  try {
    const submission = await prisma.assignmentSubmission.findFirst({
      where: {
        id: submissionId,
        assignment: {
          teacherId: user.id,
        },
      },
      select: {
        id: true,
        studentId: true,
        assignment: {
          select: {
            title: true,
          },
        },
      },
    });

    if (!submission) {
      throw new Error("Submission not found.");
    }

    await prisma.assignmentSubmission.update({
      where: { id: submission.id },
      data: {
        status: "REVIEWED",
        feedback: feedback || null,
        grade: parsedGrade,
        reviewedById: user.id,
        reviewedAt: new Date(),
      },
    });

    await prisma.notification.create({
      data: {
        userId: submission.studentId,
        title: "Assignment reviewed",
        message: `${submission.assignment.title} has been reviewed by your teacher.`,
        type: "ASSIGNMENT",
      },
    });
  } catch {
    redirect("/teacher?error=submission-review-failed");
  }

  revalidatePath("/teacher", "page");
  revalidatePath("/student", "page");
  redirect("/teacher?success=submission-reviewed");
}

export async function saveAttendanceAction(formData: FormData) {
  const user = await requireTeacherAccess();
  const studentEmail = cleanValue(formData.get("studentEmail")).toLowerCase();
  const courseId = cleanValue(formData.get("courseId"));
  const lessonId = cleanValue(formData.get("lessonId"));
  const status = cleanValue(formData.get("status")) as "PRESENT" | "ABSENT" | "EXCUSED";
  const note = cleanValue(formData.get("note"));

  if (
    !studentEmail ||
    !courseId ||
    !["PRESENT", "ABSENT", "EXCUSED"].includes(status)
  ) {
    redirect("/teacher?error=attendance-save-failed");
  }

  try {
    const course = await prisma.course.findFirst({
      where: {
        id: courseId,
        teacherId: user.id,
      },
      select: { id: true },
    });
    const student = await prisma.user.findUnique({
      where: { email: studentEmail },
      select: { id: true, role: true },
    });

    if (!course || !student || !["STUDENT", "PARENT"].includes(student.role)) {
      throw new Error("Attendance target not found.");
    }

    const enrollment = await prisma.enrollment.findFirst({
      where: {
        studentId: student.id,
        courseId: course.id,
        status: "ACTIVE",
      },
      select: { id: true },
    });

    if (!enrollment) {
      throw new Error("Student is not actively enrolled in this course.");
    }

    if (lessonId) {
      const lesson = await prisma.lesson.findFirst({
        where: { id: lessonId, courseId: course.id },
        select: { id: true },
      });

      if (!lesson) {
        throw new Error("Lesson does not belong to this course.");
      }
    }

    await prisma.attendance.create({
      data: {
        studentId: student.id,
        courseId: course.id,
        lessonId: lessonId || null,
        status,
        note: note || null,
      },
    });
  } catch {
    redirect("/teacher?error=attendance-save-failed");
  }

  revalidatePath("/teacher", "page");
  redirect("/teacher?success=attendance-saved");
}

export async function createTeacherLessonAction(formData: FormData) {
  const user = await requireTeacherAccess();
  const courseId = cleanValue(formData.get("courseId"));
  const title = cleanValue(formData.get("title"));
  const content = cleanValue(formData.get("content"));
  const duration = Number(formData.get("duration") || 0);

  if (!courseId || !title) {
    redirect("/teacher?error=lesson-create-failed");
  }

  try {
    const course = await prisma.course.findFirst({
      where: {
        id: courseId,
        teacherId: user.id,
      },
      include: {
        lessons: {
          select: { order: true },
          orderBy: { order: "desc" },
          take: 1,
        },
      },
    });

    if (!course) {
      throw new Error("Course not assigned to teacher.");
    }

    await prisma.lesson.create({
      data: {
        courseId,
        title,
        slug: normalizeSlug(cleanValue(formData.get("slug")) || title),
        content: content || null,
        order: (course.lessons[0]?.order || 0) + 1,
        duration: Number.isFinite(duration) && duration > 0 ? duration : null,
      },
    });
  } catch {
    redirect("/teacher?error=lesson-create-failed");
  }

  revalidatePath("/teacher", "page");
  revalidatePath("/student", "page");
  redirect("/teacher?success=lesson-created");
}

export async function createTeacherAssignmentAction(formData: FormData) {
  const user = await requireTeacherAccess();
  const courseId = cleanValue(formData.get("courseId"));
  const title = cleanValue(formData.get("title"));
  const description = cleanValue(formData.get("description"));
  const dueDateValue = cleanValue(formData.get("dueDate"));

  if (!courseId || !title) {
    redirect("/teacher?error=assignment-create-failed");
  }

  try {
    const course = await prisma.course.findFirst({
      where: {
        id: courseId,
        teacherId: user.id,
      },
      select: { id: true },
    });

    if (!course) {
      throw new Error("Course not assigned to teacher.");
    }

    await prisma.assignment.create({
      data: {
        courseId,
        teacherId: user.id,
        title,
        description: description || null,
        dueDate: dueDateValue ? new Date(dueDateValue) : null,
      },
    });
  } catch {
    redirect("/teacher?error=assignment-create-failed");
  }

  revalidatePath("/teacher", "page");
  revalidatePath("/student", "page");
  redirect("/teacher?success=assignment-created");
}

export async function createTeacherLiveClassAction(formData: FormData) {
  const user = await requireTeacherAccess();
  const courseId = cleanValue(formData.get("courseId"));
  const title = cleanValue(formData.get("title"));
  const startsAtValue = cleanValue(formData.get("startsAt"));
  const timezoneOffsetMinutes = parseTimezoneOffsetMinutes(
    formData.get("timezoneOffsetMinutes")
  );
  const startsAt = parseLiveClassDateInput(startsAtValue, timezoneOffsetMinutes);
  const durationMinutes = normalizeLiveClassDuration(formData.get("durationMinutes"));

  if (!courseId || !title || !startsAt || durationMinutes === null) {
    redirect("/teacher?error=live-class-create-failed");
  }

  let createdSessionId = "";

  try {
    const course = await prisma.course.findFirst({
      where: {
        id: courseId,
        teacherId: user.id,
      },
      select: { id: true },
    });

    if (!course) {
      throw new Error("Course not assigned to teacher.");
    }

    const created = await createLiveClassSession({
      title,
      courseId,
      teacherId: user.id,
      startsAt,
      durationMinutes,
      joinNote: cleanValue(formData.get("joinNote")),
    });
    createdSessionId = created.id;
  } catch {
    redirect("/teacher?error=live-class-create-failed");
  }

  if (createdSessionId) {
    await scheduleLiveClassNotifications(createdSessionId).catch(() => null);
  }

  revalidatePath("/teacher", "page");
  revalidatePath("/student", "page");
  redirect("/teacher?success=live-class-created");
}

export async function updateTeacherLiveClassAction(formData: FormData) {
  const user = await requireTeacherAccess();
  const sessionId = cleanValue(formData.get("sessionId"));
  const rawStatus = cleanValue(formData.get("status"));
  const status = normalizeLiveClassStatus(rawStatus);
  const recordingUrl = cleanValue(formData.get("recordingUrl"));

  if (!sessionId || (rawStatus && !status) || (!status && !recordingUrl)) {
    redirect("/teacher?error=live-class-update-failed");
  }

  let shouldCancel = false;

  try {
    const liveClass = await prisma.liveClassSession.findFirst({
      where: {
        id: sessionId,
        teacherId: user.id,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!liveClass) {
      throw new Error("Live class not assigned to teacher.");
    }

    await updateLiveClassSession({
      sessionId,
      status: status || undefined,
      recordingUrl: recordingUrl || undefined,
      endedAt: status === "COMPLETED" ? new Date() : undefined,
    });

    if (
      (status === "CANCELLED" || status === "COMPLETED") &&
      liveClass.status !== status
    ) {
      shouldCancel = true;
    }
  } catch {
    redirect("/teacher?error=live-class-update-failed");
  }

  if (shouldCancel) {
    await cancelLiveClassNotifications(sessionId, {
      notifyCancelled: status === "CANCELLED",
    }).catch(() => null);
  }

  revalidatePath("/teacher", "page");
  revalidatePath("/student", "page");
  redirect("/teacher?success=live-class-updated");
}

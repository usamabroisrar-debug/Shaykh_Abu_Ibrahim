"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSafeUrl, logSecurityEvent } from "@/lib/security";
import { savePrivateUploadedFile } from "@/lib/upload-storage";

function cleanValue(value: FormDataEntryValue | null) {
  return String(value || "").trim();
}

async function requireStudentAccess() {
  const session = await auth();

  if (!session?.user?.id || !["STUDENT", "PARENT"].includes(session.user.role)) {
    redirect("/login?next=/student");
  }

  return session.user;
}

export async function markLessonCompleteAction(formData: FormData) {
  const user = await requireStudentAccess();
  const courseId = cleanValue(formData.get("courseId"));
  const lessonId = cleanValue(formData.get("lessonId"));

  if (!courseId || !lessonId) {
    redirect("/student?error=lesson-progress-failed");
  }

  try {
    const [enrollment, lesson] = await Promise.all([
      prisma.enrollment.findFirst({
        where: {
          studentId: user.id,
          courseId,
          status: "ACTIVE",
        },
        select: { id: true },
      }),
      prisma.lesson.findFirst({
        where: {
          id: lessonId,
          courseId,
        },
        select: { id: true },
      }),
    ]);

    if (!enrollment || !lesson) {
      logSecurityEvent({
        action: "student.lesson_progress",
        outcome: "DENIED",
        actorId: user.id,
        actorRole: user.role,
        targetType: "lesson",
        targetId: lessonId,
        detail: "not_enrolled_or_lesson_mismatch",
      });
      redirect("/student?error=lesson-progress-failed");
    }

    await prisma.lessonProgress.upsert({
      where: {
        studentId_lessonId: {
          studentId: user.id,
          lessonId,
        },
      },
      update: {
        completed: true,
        completedAt: new Date(),
      },
      create: {
        studentId: user.id,
        courseId,
        lessonId,
        completed: true,
        completedAt: new Date(),
      },
    });
  } catch {
    redirect("/student?error=lesson-progress-failed");
  }

  revalidatePath("/student", "page");
  return { success: true };
}

export async function submitAssignmentAction(formData: FormData) {
  const user = await requireStudentAccess();
  const assignmentId = cleanValue(formData.get("assignmentId"));
  const content = cleanValue(formData.get("content"));
  const rawAttachmentUrl = cleanValue(formData.get("attachmentUrl"));

  if (rawAttachmentUrl && !isSafeUrl(rawAttachmentUrl)) {
    redirect("/student?error=assignment-submit-failed");
  }

  let uploadedAttachment: Awaited<ReturnType<typeof savePrivateUploadedFile>> = null;
  try {
    uploadedAttachment = await savePrivateUploadedFile(
      formData.get("attachmentFile"),
      "assignments/submissions"
    );
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "UPLOAD_STORAGE_UNAVAILABLE" || code === "BLOB_UPLOAD_FAILED") {
      redirect("/student?error=upload-storage-unavailable");
    }
    redirect("/student?error=assignment-submit-failed");
  }

  const attachmentUrl = uploadedAttachment?.url || rawAttachmentUrl;

  if (!assignmentId || (!content && !attachmentUrl)) {
    redirect("/student?error=assignment-submit-failed");
  }

  try {
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      select: { id: true, courseId: true },
    });

    if (!assignment) {
      redirect("/student?error=assignment-submit-failed");
    }

    const [enrollment, existingSubmission] = await Promise.all([
      prisma.enrollment.findFirst({
        where: {
          studentId: user.id,
          courseId: assignment.courseId,
          status: "ACTIVE",
        },
        select: { id: true },
      }),
      prisma.assignmentSubmission.findUnique({
        where: {
          assignmentId_studentId: {
            assignmentId,
            studentId: user.id,
          },
        },
        select: { status: true },
      }),
    ]);

    if (!enrollment) {
      logSecurityEvent({
        action: "student.assignment_submit",
        outcome: "DENIED",
        actorId: user.id,
        actorRole: user.role,
        targetType: "assignment",
        targetId: assignmentId,
        detail: "not_enrolled",
      });
      redirect("/student?error=assignment-submit-failed");
    }

    if (existingSubmission?.status === "REVIEWED") {
      redirect("/student?error=assignment-already-reviewed");
    }

    await prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId,
          studentId: user.id,
        },
      },
      update: {
        content: content || null,
        attachmentUrl: attachmentUrl || null,
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
      create: {
        assignmentId,
        studentId: user.id,
        content: content || null,
        attachmentUrl: attachmentUrl || null,
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
    });
  } catch {
    redirect("/student?error=assignment-submit-failed");
  }

  revalidatePath("/student", "page");
  revalidatePath("/teacher", "page");
  redirect("/student?success=assignment-submitted");
}

export async function markNotificationReadAction(formData: FormData) {
  const user = await requireStudentAccess();
  const notificationId = cleanValue(formData.get("notificationId"));

  if (!notificationId) {
    redirect("/student?error=notification-update-failed");
  }

  try {
    await prisma.notification.updateMany({
      where: {
        id: notificationId,
        userId: user.id,
      },
      data: {
        readAt: new Date(),
      },
    });
  } catch {
    redirect("/student?error=notification-update-failed");
  }

  revalidatePath("/student", "page");
  return { success: true };
}

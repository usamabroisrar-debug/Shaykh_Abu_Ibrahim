import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";
import { ensureCourseRecordBySlug } from "@/services/course/course.service";
import { enrollStudentInCourse } from "@/services/enrollment/enrollment.service";

const enrollmentSchema = z.object({
  courseSlug: z.string().trim().min(2).max(200),
});

export default async function handler(
  request: NextApiRequest,
  response: NextApiResponse
) {
  if (request.method !== "POST") {
    return response.status(405).json({ message: "Method not allowed." });
  }

  try {
    const session = await getServerSession(request, response, authOptions);

    if (!session?.user?.id) {
      return response.status(401).json({
        message: "Please log in before enrolling in a course.",
      });
    }

    if (!["STUDENT", "PARENT"].includes(session.user.role)) {
      logSecurityEvent({
        action: "enrollment.create",
        outcome: "DENIED",
        actorId: session.user.id,
        actorRole: session.user.role,
        detail: "non_student_role",
      });
      return response.status(403).json({
        message: "Only student or parent accounts can self-enroll.",
      });
    }

    const parsed = enrollmentSchema.safeParse(request.body);

    if (!parsed.success) {
      return response.status(400).json({
        message: "A valid course is required for enrollment.",
      });
    }

    const course = await ensureCourseRecordBySlug(parsed.data.courseSlug);

    if (!course || course.status !== "PUBLISHED") {
      return response.status(404).json({
        message: "Course not found.",
      });
    }

    const numericPrice = course.price ? Number(course.price) : 0;

    if (numericPrice > 0) {
      const paidPayment = await prisma.payment.findFirst({
        where: {
          userId: session.user.id,
          courseId: course.id,
          status: "PAID",
        },
        select: { id: true },
      });

      if (!paidPayment) {
        logSecurityEvent({
          action: "enrollment.create",
          outcome: "DENIED",
          actorId: session.user.id,
          actorRole: session.user.role,
          targetType: "course",
          targetId: course.id,
          detail: "unpaid_course_bypass_attempt",
        });

        return response.status(402).json({
          message: "Payment is required before enrolling in this course.",
        });
      }
    }

    const enrollment = await enrollStudentInCourse({
      studentId: session.user.id,
      courseId: course.id,
      courseTitle: course.title,
    });

    return response.status(200).json({
      message: "Enrollment completed successfully.",
      enrollmentId: enrollment.id,
    });
  } catch {
    return response.status(500).json({
      message: "Enrollment could not be completed.",
    });
  }
}

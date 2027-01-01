import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action === "start" || body?.action === "submit" ? body.action : "";
  const quizId = typeof body?.quizId === "string" ? body.quizId.trim() : "";

  if (!action || !quizId) {
    return NextResponse.json({ message: "quizId and action are required." }, { status: 400 });
  }

  const quiz = await prisma.quiz.findUnique({
    where: { id: quizId },
    include: {
      questions: {
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!quiz || quiz.status !== "PUBLISHED") {
    return NextResponse.json({ message: "Assessment is not available." }, { status: 404 });
  }

  if (quiz.courseId && session.user.role === "STUDENT") {
    const enrolled = await prisma.enrollment.findFirst({
      where: { studentId: session.user.id, courseId: quiz.courseId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!enrolled) {
      return NextResponse.json(
        { message: "You are not enrolled in the course for this assessment." },
        { status: 403 }
      );
    }
  }

  const now = new Date();
  if (quiz.availableFrom && now < quiz.availableFrom) {
    return NextResponse.json({ message: "Assessment has not opened yet." }, { status: 403 });
  }
  if (quiz.availableUntil && now > quiz.availableUntil) {
    return NextResponse.json({ message: "Assessment window has closed." }, { status: 403 });
  }

  if (action === "start") {
    const completedCount = await prisma.quizAttempt.count({
      where: { userId: session.user.id, quizId: quiz.id, completedAt: { not: null } },
    });
    if (completedCount >= quiz.maxAttempts) {
      return NextResponse.json(
        { message: `Maximum attempts (${quiz.maxAttempts}) reached.` },
        { status: 403 }
      );
    }

    let openAttempt = await prisma.quizAttempt.findFirst({
      where: { userId: session.user.id, quizId: quiz.id, completedAt: null },
      orderBy: { startedAt: "desc" },
    });

    if (!openAttempt) {
      openAttempt = await prisma.quizAttempt.create({
        data: {
          userId: session.user.id,
          quizId: quiz.id,
          totalQuestions: quiz.questions.length,
          maxScore: quiz.questions.reduce((acc, q) => acc + (q.marks || 1), 0),
          resultVisible: quiz.resultsPublished,
        },
      });
    }

    return NextResponse.json({
      attemptId: openAttempt.id,
      startedAt: openAttempt.startedAt.toISOString(),
      durationMinutes: quiz.durationMinutes,
      questions: quiz.questions.map((q) => ({
        id: q.id,
        question: q.question,
        questionType: q.questionType,
        options: Array.isArray(q.options) ? q.options : [],
        marks: q.marks,
      })),
    });
  }

  // Submit attempt
  const attemptId = typeof body?.attemptId === "string" ? body.attemptId.trim() : "";
  const answers =
    body?.answers && typeof body.answers === "object" && !Array.isArray(body.answers)
      ? (body.answers as Record<string, unknown>)
      : {};

  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: attemptId, userId: session.user.id, quizId: quiz.id },
  });

  if (!attempt) {
    return NextResponse.json({ message: "Attempt not found." }, { status: 404 });
  }
  if (attempt.completedAt) {
    return NextResponse.json({ message: "Attempt already submitted." }, { status: 409 });
  }

  const deadlineMs = attempt.startedAt.getTime() + (quiz.durationMinutes + 1) * 60_000;
  if (quiz.durationMinutes > 0 && Date.now() > deadlineMs) {
    return NextResponse.json({ message: "Assessment time limit expired." }, { status: 403 });
  }

  let earnedScore = 0;
  let maxScore = 0;
  for (const q of quiz.questions) {
    const marks = q.marks || 1;
    maxScore += marks;
    if (q.questionType === "MCQ" || q.questionType === "TRUE_FALSE") {
      const selected = Number(answers[q.id]);
      if (Number.isInteger(selected) && selected === q.correctIndex) {
        earnedScore += marks;
      }
    }
  }

  const percent = maxScore > 0 ? Math.round((earnedScore / maxScore) * 100) : 0;
  const passed = percent >= quiz.passingScore;

  const updated = await prisma.quizAttempt.update({
    where: { id: attempt.id },
    data: {
      score: earnedScore,
      maxScore,
      totalQuestions: quiz.questions.length,
      answers: JSON.parse(JSON.stringify(answers)),
      completedAt: new Date(),
      passed,
      resultVisible: quiz.resultsPublished,
    },
  });

  return NextResponse.json({
    submitted: true,
    attemptId: updated.id,
    resultsPublished: quiz.resultsPublished,
    ...(quiz.resultsPublished ? { score: earnedScore, maxScore, passed } : {}),
  });
}

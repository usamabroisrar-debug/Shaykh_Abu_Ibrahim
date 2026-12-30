import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { createLiveKitAccessToken } from "@/lib/livekit";
import { validateLiveKitServerConfig } from "@/lib/live-class-validation";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/security";
import { isTeacherApproved } from "@/lib/teacher-approval";
import {
  authorizeLiveClassJoin,
  updateLiveClassSession,
} from "@/services/live-class/live-class.service";

export async function POST(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Login required." }, { status: 401 });
  }

  const clientIp = getClientIp(request.headers);
  const rate = await checkRateLimit(
    `livekit-token:${session.user.id}:${clientIp}`,
    20,
    5 * 60_000
  );

  if (!rate.allowed) {
    return NextResponse.json(
      { message: "Too many classroom join requests. Please wait a moment and try again." },
      { status: 429 }
    );
  }

  if (session.user.role === "TEACHER") {
    const profile = await prisma.teacherProfile
      .findUnique({
        where: { userId: session.user.id },
        select: { localeContent: true },
      })
      .catch(() => null);

    if (!isTeacherApproved(profile?.localeContent)) {
      return NextResponse.json(
        { message: "Teacher account is pending administrator approval." },
        { status: 403 }
      );
    }
  }

  const body = await request.json().catch(() => null);
  const sessionId = typeof body?.sessionId === "string" ? body.sessionId.trim() : "";

  if (!sessionId) {
    return NextResponse.json({ message: "Live class session is required." }, { status: 400 });
  }

  const liveClass = await authorizeLiveClassJoin({
    sessionId,
    userId: session.user.id,
    role: session.user.role,
  });

  if (!liveClass) {
    return NextResponse.json({ message: "You are not allowed to join this class." }, { status: 403 });
  }

  if (liveClass.status === "CANCELLED") {
    return NextResponse.json(
      { message: "This live class session has been cancelled." },
      { status: 403 }
    );
  }

  const canManageRoom = ["SUPER_ADMIN", "ADMIN", "EDITOR", "TEACHER"].includes(
    session.user.role
  );

  // Enforce student joining window and waiting state when teacher has not started yet
  if (!canManageRoom) {
    const nowMs = Date.now();
    const startMs = liveClass.startsAt.getTime();
    const durationMs = (liveClass.durationMinutes || 60) * 60_000;
    const earlyJoinWindowMs = 15 * 60_000;
    const graceEndWindowMs = 30 * 60_000;

    if (liveClass.status === "SCHEDULED" && nowMs < startMs - earlyJoinWindowMs) {
      return NextResponse.json({
        waitingForTeacher: true,
        reason: "NOT_OPEN_YET",
        classTitle: liveClass.title,
        courseTitle: liveClass.course.title,
        lessonTitle: liveClass.lesson?.title || null,
        startsAt: liveClass.startsAt,
        durationMinutes: liveClass.durationMinutes,
        status: liveClass.status,
        role: session.user.role,
      });
    }

    if (liveClass.status === "SCHEDULED") {
      return NextResponse.json({
        waitingForTeacher: true,
        reason: "WAITING_FOR_TEACHER",
        classTitle: liveClass.title,
        courseTitle: liveClass.course.title,
        lessonTitle: liveClass.lesson?.title || null,
        startsAt: liveClass.startsAt,
        durationMinutes: liveClass.durationMinutes,
        status: liveClass.status,
        role: session.user.role,
      });
    }

    if (nowMs > startMs + durationMs + graceEndWindowMs && liveClass.status !== "LIVE") {
      return NextResponse.json(
        { message: "This live class joining window has ended." },
        { status: 403 }
      );
    }
  }

  try {
    const liveKitConfig = validateLiveKitServerConfig();
    if (!liveKitConfig.configured) {
      return NextResponse.json(
        {
          message: `Live classroom provider is not configured yet (${liveKitConfig.missing.join(", ")}).`,
        },
        { status: 503 }
      );
    }

    const token = createLiveKitAccessToken({
      identity: session.user.id,
      name: session.user.name || session.user.email || "Learner",
      roomName: liveClass.roomName,
      canPublish: true,
      canPublishData: true,
      canSubscribe: true,
    });

    if (canManageRoom && liveClass.status === "SCHEDULED") {
      await updateLiveClassSession({
        sessionId: liveClass.id,
        status: "LIVE",
      }).catch(() => null);
    }

    return NextResponse.json({
      token,
      roomName: liveClass.roomName,
      livekitUrl: liveKitConfig.url,
      classTitle: liveClass.title,
      courseTitle: liveClass.course.title,
      lessonTitle: liveClass.lesson?.title || null,
      startsAt: liveClass.startsAt,
      durationMinutes: liveClass.durationMinutes,
      status: canManageRoom && liveClass.status === "SCHEDULED" ? "LIVE" : liveClass.status,
      role: session.user.role,
    });
  } catch {
    return NextResponse.json(
      { message: "Live class service is not configured yet." },
      { status: 503 }
    );
  }
}

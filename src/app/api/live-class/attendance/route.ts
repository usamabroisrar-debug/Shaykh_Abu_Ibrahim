import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  authorizeLiveClassJoin,
  markLiveClassAttendance,
} from "@/services/live-class/live-class.service";

type AttendanceTelemetry = {
  sessionId: string;
  userId: string;
  role: string;
  joinedAt?: string;
  lastConnectedAt?: string;
  leftAt?: string;
  durationSeconds: number;
  reconnectCount: number;
  completed: boolean;
};

function getTelemetryKey(sessionId: string, userId: string): string {
  return `live_class_att:${sessionId}:${userId}`;
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Login required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const sessionId = typeof body?.sessionId === "string" ? body.sessionId.trim() : "";
  const event =
    body?.event === "connected" || body?.event === "disconnected"
      ? body.event
      : "";

  if (!sessionId || !event) {
    return NextResponse.json(
      { message: "sessionId and event (connected|disconnected) are required." },
      { status: 400 }
    );
  }

  const liveClass = await authorizeLiveClassJoin({
    sessionId,
    userId: session.user.id,
    role: session.user.role,
  });

  if (!liveClass) {
    return NextResponse.json({ message: "Forbidden." }, { status: 403 });
  }

  const key = getTelemetryKey(sessionId, session.user.id);
  const existingRow = await prisma.setting
    .findUnique({ where: { key }, select: { value: true } })
    .catch(() => null);

  const now = new Date();
  const nowIso = now.toISOString();
  const prev =
    existingRow && typeof existingRow.value === "object" && existingRow.value !== null
      ? (existingRow.value as Partial<AttendanceTelemetry>)
      : {};

  const next: AttendanceTelemetry = {
    sessionId,
    userId: session.user.id,
    role: session.user.role,
    joinedAt: prev.joinedAt || (event === "connected" ? nowIso : undefined),
    lastConnectedAt: event === "connected" ? nowIso : prev.lastConnectedAt,
    leftAt: event === "disconnected" ? nowIso : prev.leftAt,
    durationSeconds: typeof prev.durationSeconds === "number" ? prev.durationSeconds : 0,
    reconnectCount: typeof prev.reconnectCount === "number" ? prev.reconnectCount : 0,
    completed: Boolean(prev.completed),
  };

  if (event === "connected") {
    if (prev.lastConnectedAt) {
      next.reconnectCount += 1;
    }
    if (["STUDENT", "PARENT"].includes(session.user.role)) {
      await markLiveClassAttendance({
        liveClassSessionId: sessionId,
        studentId: session.user.id,
      }).catch(() => null);
    }
  } else if (event === "disconnected" && prev.lastConnectedAt) {
    const elapsedSec = Math.max(
      0,
      Math.round((now.getTime() - new Date(prev.lastConnectedAt).getTime()) / 1000)
    );
    next.durationSeconds += Math.min(elapsedSec, 6 * 3600);
    if (next.durationSeconds >= 60) {
      next.completed = true;
    }
  }

  await prisma.setting
    .upsert({
      where: { key },
      update: { value: JSON.parse(JSON.stringify(next)) },
      create: { key, value: JSON.parse(JSON.stringify(next)) },
    })
    .catch(() => null);

  return NextResponse.json({ ok: true, telemetry: next });
}

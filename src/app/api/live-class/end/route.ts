import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateLiveClassSession } from "@/services/live-class/live-class.service";
import { cancelLiveClassNotifications } from "@/services/live-class/live-class-notifications.service";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Login required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const sessionId = typeof body?.sessionId === "string" ? body.sessionId.trim() : "";

  if (!sessionId) {
    return NextResponse.json({ message: "sessionId is required." }, { status: 400 });
  }

  const liveClass = await prisma.liveClassSession.findUnique({
    where: { id: sessionId },
    select: { id: true, teacherId: true, status: true },
  });

  if (!liveClass) {
    return NextResponse.json({ message: "Live class not found." }, { status: 404 });
  }

  const isAdmin = ["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(session.user.role);
  const isAssignedTeacher =
    session.user.role === "TEACHER" && liveClass.teacherId === session.user.id;

  if (!isAdmin && !isAssignedTeacher) {
    return NextResponse.json(
      { message: "Only the assigned teacher or an admin can end this class." },
      { status: 403 }
    );
  }

  await updateLiveClassSession({
    sessionId: liveClass.id,
    status: "COMPLETED",
    endedAt: new Date(),
  });

  await cancelLiveClassNotifications(liveClass.id).catch(() => null);

  revalidatePath("/admin");
  revalidatePath("/teacher");
  revalidatePath("/student");

  return NextResponse.json({ ok: true, status: "COMPLETED" });
}

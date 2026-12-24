import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toggleReminderBookmark } from "@/services/reminder/daily-reminder.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Reminder ID is required." }, { status: 400 });
  }

  const reminder = await prisma.dailyReminder.findFirst({
    where: { id, status: "PUBLISHED" },
    select: { id: true },
  });
  if (!reminder) {
    return NextResponse.json({ error: "Reminder not found." }, { status: 404 });
  }

  const result = await toggleReminderBookmark(session.user.id, reminder.id);
  return NextResponse.json(result);
}

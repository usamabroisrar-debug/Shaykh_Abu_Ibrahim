import { prisma } from "@/lib/prisma";
import { createLiveClassSession } from "@/services/live-class/live-class.service";
import { scheduleLiveClassNotifications } from "@/services/live-class/live-class-notifications.service";

/**
 * Converts a calendar date (YYYY-MM-DD) + local HH:mm in an IANA timezone
 * (default Asia/Karachi) to an authoritative UTC Date, respecting DST.
 */
export function zonedDateTimeToUtc(
  dateStr: string,
  localTime: string,
  timeZone: string = "Asia/Karachi"
): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = localTime.split(":").map(Number);
  const approxUtc = new Date(Date.UTC(y, m - 1, d, hh, mm, 0));

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(approxUtc);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const tzYear = Number(map.year);
  const tzMonth = Number(map.month);
  const tzDay = Number(map.day);
  const tzHour = Number(map.hour === "24" ? "0" : map.hour);
  const tzMinute = Number(map.minute);

  const tzAsUtc = Date.UTC(tzYear, tzMonth - 1, tzDay, tzHour, tzMinute, 0);
  const offsetMs = tzAsUtc - approxUtc.getTime();
  return new Date(approxUtc.getTime() - offsetMs);
}

export async function createRecurringLiveClassSeries(input: {
  title: string;
  courseId: string;
  teacherId: string;
  frequency: "DAILY" | "WEEKLY";
  daysOfWeek?: number[];
  startDate: string;
  endDate?: string;
  localTime: string;
  timezone?: string;
  durationMinutes?: number;
  joinNote?: string;
  exceptionDates?: string[];
  targetStudentIds?: string[];
}) {
  const timezone = input.timezone?.trim() || "Asia/Karachi";
  const durationMinutes = Math.min(Math.max(input.durationMinutes || 60, 15), 360);
  const start = new Date(`${input.startDate}T00:00:00Z`);
  const end = input.endDate
    ? new Date(`${input.endDate}T23:59:59Z`)
    : new Date(start.getTime() + 28 * 24 * 60 * 60_000);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    throw new Error("Invalid recurring schedule date range.");
  }

  const exceptions = new Set((input.exceptionDates || []).map((d) => d.trim()));
  const allowedDays =
    input.frequency === "WEEKLY" && input.daysOfWeek?.length
      ? new Set(input.daysOfWeek)
      : null;

  const series = await prisma.recurringClassSeries.create({
    data: {
      title: input.title,
      courseId: input.courseId,
      teacherId: input.teacherId,
      frequency: input.frequency,
      daysOfWeek: input.daysOfWeek || [],
      startDate: start,
      endDate: end,
      localTime: input.localTime,
      timezone,
      durationMinutes,
      joinNote: input.joinNote || null,
      exceptionDates: Array.from(exceptions),
      targetStudentIds: input.targetStudentIds?.length ? input.targetStudentIds : undefined,
      isActive: true,
    },
  });

  const createdSessions: string[] = [];
  const skippedConflicts: string[] = [];

  // Cap at 40 occurrences per series to respect free-tier DB & QStash limits
  const maxOccurrences = 40;
  let cursor = new Date(start);
  let count = 0;

  while (cursor <= end && count < maxOccurrences) {
    const isoDate = cursor.toISOString().slice(0, 10);
    const dayOfWeek = cursor.getUTCDay();

    if (!exceptions.has(isoDate) && (!allowedDays || allowedDays.has(dayOfWeek))) {
      const startsAt = zonedDateTimeToUtc(isoDate, input.localTime, timezone);
      const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);

      const overlapping = await prisma.liveClassSession.findMany({
        where: {
          teacherId: input.teacherId,
          status: { in: ["SCHEDULED", "LIVE"] },
          startsAt: {
            gte: new Date(startsAt.getTime() - 6 * 60 * 60_000),
            lt: endsAt,
          },
        },
        select: { startsAt: true, durationMinutes: true },
      });

      const hasConflict = overlapping.some((item) => {
        const s = item.startsAt.getTime();
        const e = s + (item.durationMinutes || 60) * 60_000;
        return startsAt.getTime() < e && endsAt.getTime() > s;
      });

      if (hasConflict) {
        skippedConflicts.push(isoDate);
      } else {
        const session = await createLiveClassSession({
          title: input.title,
          courseId: input.courseId,
          teacherId: input.teacherId,
          startsAt,
          durationMinutes,
          joinNote: input.joinNote,
          status: "SCHEDULED",
        });
        await prisma.liveClassSession.update({
          where: { id: session.id },
          data: {
            seriesId: series.id,
            targetStudentIds: input.targetStudentIds?.length
              ? input.targetStudentIds
              : undefined,
          },
        });
        await scheduleLiveClassNotifications(session.id).catch(() => null);
        createdSessions.push(session.id);
        count += 1;
      }
    }

    cursor = new Date(cursor.getTime() + 24 * 60 * 60_000);
  }

  return {
    seriesId: series.id,
    createdCount: createdSessions.length,
    skippedConflicts,
  };
}

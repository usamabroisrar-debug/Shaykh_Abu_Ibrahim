import { Client } from "@upstash/qstash";
import { sendLiveClassNotificationEmail } from "@/lib/mailer";
import { prisma } from "@/lib/prisma";
import { getSiteUrl } from "@/lib/site-url";

export type LiveClassNotificationStage =
  | "confirmation"
  | "reminder_10m"
  | "class_start"
  | "cancelled";

export interface LiveClassNotificationJobEntry {
  messageId?: string;
  scheduledFor?: string;
  sentAt?: string;
  cancelledAt?: string;
  skippedReason?: string;
}

export interface LiveClassNotificationJobState {
  sessionId: string;
  startsAtIso: string;
  status: string;
  updatedAt: string;
  jobs: {
    confirmation?: { sentAt?: string; recipients?: number; emailsSent?: number };
    reminder_10m?: LiveClassNotificationJobEntry;
    class_start?: LiveClassNotificationJobEntry;
  };
  deliveredKeys: Record<string, string>;
}

const JOB_KEY_PREFIX = "live_class_jobs:";

function getJobSettingKey(sessionId: string): string {
  return `${JOB_KEY_PREFIX}${sessionId}`;
}

export function isQStashConfigured(): boolean {
  return Boolean(process.env.QSTASH_TOKEN?.trim());
}

export function isQStashReceiverConfigured(): boolean {
  return Boolean(
    process.env.QSTASH_CURRENT_SIGNING_KEY?.trim() &&
      process.env.QSTASH_NEXT_SIGNING_KEY?.trim()
  );
}

function getQStashClient(): Client | null {
  const token = process.env.QSTASH_TOKEN?.trim();
  if (!token) {
    return null;
  }
  const baseUrl = process.env.QSTASH_URL?.trim() || undefined;
  return new Client({ token, baseUrl });
}

export async function getLiveClassNotificationJobState(
  sessionId: string
): Promise<LiveClassNotificationJobState | null> {
  const row = await prisma.setting
    .findUnique({
      where: { key: getJobSettingKey(sessionId) },
      select: { value: true },
    })
    .catch(() => null);

  if (!row || typeof row.value !== "object" || row.value === null) {
    return null;
  }

  const raw = row.value as Partial<LiveClassNotificationJobState>;
  return {
    sessionId,
    startsAtIso: typeof raw.startsAtIso === "string" ? raw.startsAtIso : "",
    status: typeof raw.status === "string" ? raw.status : "SCHEDULED",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
    jobs: raw.jobs && typeof raw.jobs === "object" ? raw.jobs : {},
    deliveredKeys:
      raw.deliveredKeys && typeof raw.deliveredKeys === "object"
        ? raw.deliveredKeys
        : {},
  };
}

async function saveLiveClassNotificationJobState(
  sessionId: string,
  state: LiveClassNotificationJobState
): Promise<void> {
  const key = getJobSettingKey(sessionId);
  const jsonValue = JSON.parse(JSON.stringify(state));
  await prisma.setting.upsert({
    where: { key },
    update: { value: jsonValue },
    create: { key, value: jsonValue },
  });
}

function formatUtcDateLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date);
}

function buildStageCopy(input: {
  stage: LiveClassNotificationStage;
  classTitle: string;
  courseTitle: string;
  startsAtLabel: string;
}) {
  switch (input.stage) {
    case "confirmation":
      return {
        subject: `Live Class Scheduled: ${input.classTitle}`,
        headline: "Live Class Scheduled",
        intro: `A live class session for ${input.courseTitle} has been scheduled for ${input.startsAtLabel} UTC.`,
        notifTitle: `Live class scheduled: ${input.classTitle}`,
        notifMessage: `${input.courseTitle} starts at ${input.startsAtLabel} UTC.`,
        ctaLabel: "Open Classroom Link",
      };
    case "reminder_10m":
      return {
        subject: `Starting in 10 Minutes: ${input.classTitle}`,
        headline: "Class Starts in 10 Minutes",
        intro: `Reminder: Your live class "${input.classTitle}" (${input.courseTitle}) begins in 10 minutes at ${input.startsAtLabel} UTC.`,
        notifTitle: `Starts in 10 min: ${input.classTitle}`,
        notifMessage: `Join ${input.courseTitle} classroom now.`,
        ctaLabel: "Prepare to Join Class",
      };
    case "class_start":
      return {
        subject: `Live Now: ${input.classTitle}`,
        headline: "Your Live Class Is Starting Now",
        intro: `Your live class "${input.classTitle}" (${input.courseTitle}) is starting now. Use the button below to enter the virtual classroom.`,
        notifTitle: `Live now: ${input.classTitle}`,
        notifMessage: `${input.courseTitle} classroom is open. Tap to join.`,
        ctaLabel: "Join Live Classroom Now",
      };
    case "cancelled":
      return {
        subject: `Live Class Cancelled: ${input.classTitle}`,
        headline: "Live Class Cancelled",
        intro: `The live class "${input.classTitle}" (${input.courseTitle}) scheduled for ${input.startsAtLabel} UTC has been cancelled.`,
        notifTitle: `Cancelled: ${input.classTitle}`,
        notifMessage: `${input.courseTitle} session scheduled for ${input.startsAtLabel} UTC was cancelled.`,
        ctaLabel: "View Schedule",
      };
  }
}

export async function deliverLiveClassNotificationStage(input: {
  sessionId: string;
  stage: LiveClassNotificationStage;
  scheduleVersion?: string;
}): Promise<{
  delivered: boolean;
  reason?: string;
  recipients?: number;
  emailsSent?: number;
}> {
  const session = await prisma.liveClassSession.findUnique({
    where: { id: input.sessionId },
    include: {
      course: {
        select: {
          id: true,
          title: true,
          enrollments: {
            where: {
              status: "ACTIVE",
            },
            select: {
              student: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          },
        },
      },
      teacher: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  if (!session) {
    return { delivered: false, reason: "session_not_found" };
  }

  if (
    input.stage !== "cancelled" &&
    (session.status === "CANCELLED" || session.status === "COMPLETED")
  ) {
    return { delivered: false, reason: "session_inactive" };
  }

  const version = session.startsAt.toISOString();
  if (
    input.scheduleVersion &&
    input.scheduleVersion !== version &&
    input.stage !== "cancelled"
  ) {
    return { delivered: false, reason: "stale_schedule_version" };
  }

  const existingState = (await getLiveClassNotificationJobState(session.id)) || {
    sessionId: session.id,
    startsAtIso: version,
    status: session.status,
    updatedAt: new Date().toISOString(),
    jobs: {},
    deliveredKeys: {},
  };

  const idempotencyKey = `${input.stage}:${version}`;
  if (existingState.deliveredKeys[idempotencyKey]) {
    return { delivered: false, reason: "already_delivered" };
  }

  const recipientMap = new Map<
    string,
    { id: string; name: string | null; email: string }
  >();

  if (session.teacher?.id && session.teacher?.email) {
    recipientMap.set(session.teacher.id, session.teacher);
  }

  for (const enrollment of session.course.enrollments) {
    if (enrollment.student?.id && enrollment.student?.email) {
      recipientMap.set(enrollment.student.id, enrollment.student);
    }
  }

  const recipients = Array.from(recipientMap.values());
  const startsAtLabel = formatUtcDateLabel(session.startsAt);
  const copy = buildStageCopy({
    stage: input.stage,
    classTitle: session.title,
    courseTitle: session.course.title,
    startsAtLabel,
  });

  const classroomPath = `/live-class/${session.id}`;
  const joinUrl = `${getSiteUrl()}${classroomPath}`;

  if (recipients.length > 0) {
    await prisma.notification
      .createMany({
        data: recipients.map((user) => ({
          userId: user.id,
          type: "GENERAL" as const,
          title: copy.notifTitle,
          message: copy.notifMessage,
          link: classroomPath,
        })),
      })
      .catch(() => null);
  }

  let emailsSent = 0;
  if (recipients.length > 0) {
    const emailResults = await Promise.allSettled(
      recipients.map((user) =>
        sendLiveClassNotificationEmail({
          to: user.email,
          recipientName: user.name,
          subject: copy.subject,
          headline: copy.headline,
          intro: copy.intro,
          classTitle: session.title,
          courseTitle: session.course.title,
          startsAtLabel,
          durationMinutes: session.durationMinutes || 60,
          joinUrl,
          joinNote: session.joinNote,
          ctaLabel: copy.ctaLabel,
        })
      )
    );
    emailsSent = emailResults.filter(
      (res) => res.status === "fulfilled" && res.value.delivered
    ).length;
  }

  const nowIso = new Date().toISOString();
  existingState.startsAtIso = version;
  existingState.status = session.status;
  existingState.updatedAt = nowIso;
  existingState.deliveredKeys[idempotencyKey] = nowIso;

  if (input.stage === "confirmation") {
    existingState.jobs.confirmation = {
      sentAt: nowIso,
      recipients: recipients.length,
      emailsSent,
    };
  } else if (input.stage === "reminder_10m") {
    existingState.jobs.reminder_10m = {
      ...(existingState.jobs.reminder_10m || {}),
      sentAt: nowIso,
    };
  } else if (input.stage === "class_start") {
    existingState.jobs.class_start = {
      ...(existingState.jobs.class_start || {}),
      sentAt: nowIso,
    };
  }

  await saveLiveClassNotificationJobState(session.id, existingState).catch(() => null);

  return {
    delivered: true,
    recipients: recipients.length,
    emailsSent,
  };
}

export async function cancelLiveClassNotifications(
  sessionId: string,
  options?: { notifyCancelled?: boolean }
): Promise<{ cancelledMessageIds: string[] }> {
  const state = await getLiveClassNotificationJobState(sessionId);
  const client = getQStashClient();
  const cancelledMessageIds: string[] = [];

  if (state && client) {
    const candidateIds = [
      state.jobs.reminder_10m?.messageId,
      state.jobs.class_start?.messageId,
    ].filter((id): id is string => Boolean(id));

    for (const messageId of candidateIds) {
      await client.messages.delete(messageId).catch(() => null);
      cancelledMessageIds.push(messageId);
    }
  }

  if (state) {
    const nowIso = new Date().toISOString();
    if (state.jobs.reminder_10m && !state.jobs.reminder_10m.sentAt) {
      state.jobs.reminder_10m = {
        ...state.jobs.reminder_10m,
        cancelledAt: nowIso,
        messageId: undefined,
      };
    }
    if (state.jobs.class_start && !state.jobs.class_start.sentAt) {
      state.jobs.class_start = {
        ...state.jobs.class_start,
        cancelledAt: nowIso,
        messageId: undefined,
      };
    }
    state.updatedAt = nowIso;
    await saveLiveClassNotificationJobState(sessionId, state).catch(() => null);
  }

  if (options?.notifyCancelled) {
    await deliverLiveClassNotificationStage({
      sessionId,
      stage: "cancelled",
    }).catch(() => null);
  }

  return { cancelledMessageIds };
}

export async function scheduleLiveClassNotifications(
  sessionId: string
): Promise<{
  scheduled: boolean;
  reason?: string;
  reminderMessageId?: string;
  startMessageId?: string;
}> {
  await cancelLiveClassNotifications(sessionId).catch(() => null);

  const session = await prisma.liveClassSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      startsAt: true,
      status: true,
    },
  });

  if (!session) {
    return { scheduled: false, reason: "session_not_found" };
  }

  if (session.status === "CANCELLED" || session.status === "COMPLETED") {
    return { scheduled: false, reason: "session_inactive" };
  }

  await deliverLiveClassNotificationStage({
    sessionId,
    stage: "confirmation",
    scheduleVersion: session.startsAt.toISOString(),
  }).catch(() => null);

  const client = getQStashClient();
  const state = (await getLiveClassNotificationJobState(sessionId)) || {
    sessionId,
    startsAtIso: session.startsAt.toISOString(),
    status: session.status,
    updatedAt: new Date().toISOString(),
    jobs: {},
    deliveredKeys: {},
  };

  if (!client) {
    console.warn(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "live-class-notifications",
        event: "qstash_skipped",
        reason: "QSTASH_TOKEN is not configured",
        sessionId,
      })
    );
    state.jobs.reminder_10m = { skippedReason: "QSTASH_NOT_CONFIGURED" };
    state.jobs.class_start = { skippedReason: "QSTASH_NOT_CONFIGURED" };
    state.updatedAt = new Date().toISOString();
    await saveLiveClassNotificationJobState(sessionId, state).catch(() => null);
    return { scheduled: false, reason: "QSTASH_NOT_CONFIGURED" };
  }

  const destinationUrl = `${getSiteUrl()}/api/live-class/notify`;
  const scheduleVersion = session.startsAt.toISOString();
  const startMs = session.startsAt.getTime();
  const reminderMs = startMs - 10 * 60_000;
  const nowMs = Date.now();
  const maxFreeDelayMs = 6 * 24 * 60 * 60_000;
  const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim();
  const callbackHeaders = bypassSecret
    ? { "x-vercel-protection-bypass": bypassSecret }
    : undefined;

  let reminderMessageId: string | undefined;
  let startMessageId: string | undefined;

  if (reminderMs > nowMs + 15_000) {
    if (reminderMs - nowMs > maxFreeDelayMs) {
      state.jobs.reminder_10m = {
        scheduledFor: new Date(reminderMs).toISOString(),
        skippedReason: "BEYOND_FREE_DELAY_WINDOW",
      };
    } else {
      try {
        const published = await client.publishJSON({
          url: destinationUrl,
          headers: callbackHeaders,
          body: {
            sessionId,
            stage: "reminder_10m",
            scheduleVersion,
          },
          notBefore: Math.floor(reminderMs / 1000),
          retries: 3,
          deduplicationId: `lc-${sessionId}-rem10-${startMs}`,
        });
        reminderMessageId = published.messageId;
        state.jobs.reminder_10m = {
          messageId: published.messageId,
          scheduledFor: new Date(reminderMs).toISOString(),
        };
      } catch {
        state.jobs.reminder_10m = { skippedReason: "QSTASH_PUBLISH_FAILED" };
      }
    }
  } else {
    state.jobs.reminder_10m = { skippedReason: "START_WINDOW_PASSED" };
  }

  if (startMs > nowMs + 15_000) {
    if (startMs - nowMs > maxFreeDelayMs) {
      state.jobs.class_start = {
        scheduledFor: scheduleVersion,
        skippedReason: "BEYOND_FREE_DELAY_WINDOW",
      };
    } else {
      try {
        const published = await client.publishJSON({
          url: destinationUrl,
          headers: callbackHeaders,
          body: {
            sessionId,
            stage: "class_start",
            scheduleVersion,
          },
          notBefore: Math.floor(startMs / 1000),
          retries: 3,
          deduplicationId: `lc-${sessionId}-start-${startMs}`,
        });
        startMessageId = published.messageId;
        state.jobs.class_start = {
          messageId: published.messageId,
          scheduledFor: scheduleVersion,
        };
      } catch {
        state.jobs.class_start = { skippedReason: "QSTASH_PUBLISH_FAILED" };
      }
    }
  } else {
    state.jobs.class_start = { skippedReason: "START_TIME_PASSED" };
  }

  state.startsAtIso = scheduleVersion;
  state.status = session.status;
  state.updatedAt = new Date().toISOString();
  await saveLiveClassNotificationJobState(sessionId, state).catch(() => null);

  return {
    scheduled: Boolean(reminderMessageId || startMessageId),
    reminderMessageId,
    startMessageId,
  };
}

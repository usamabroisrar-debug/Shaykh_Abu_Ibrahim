import { NextResponse } from "next/server";
import { Receiver } from "@upstash/qstash";
import {
  deliverLiveClassNotificationStage,
  isQStashReceiverConfigured,
  type LiveClassNotificationStage,
} from "@/services/live-class/live-class-notifications.service";

const VALID_STAGES: readonly LiveClassNotificationStage[] = [
  "confirmation",
  "reminder_10m",
  "class_start",
  "cancelled",
];

export async function POST(request: Request) {
  if (!isQStashReceiverConfigured()) {
    return NextResponse.json(
      { message: "QStash signing keys are not configured." },
      { status: 503 }
    );
  }

  const signature = request.headers.get("upstash-signature") || "";
  if (!signature) {
    return NextResponse.json(
      { message: "Missing Upstash signature header." },
      { status: 401 }
    );
  }

  const rawBody = await request.text();
  const receiver = new Receiver({
    currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY!.trim(),
    nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY!.trim(),
  });

  const isValid = await receiver
    .verify({
      signature,
      body: rawBody,
      url: request.url,
    })
    .catch(() => false);

  if (!isValid) {
    return NextResponse.json(
      { message: "Invalid QStash webhook signature." },
      { status: 401 }
    );
  }

  let payload: {
    sessionId?: unknown;
    stage?: unknown;
    scheduleVersion?: unknown;
  } | null = null;

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ message: "Invalid JSON payload." }, { status: 400 });
  }

  const sessionId =
    typeof payload?.sessionId === "string" ? payload.sessionId.trim() : "";
  const stage =
    typeof payload?.stage === "string" ? payload.stage.trim() : "";
  const scheduleVersion =
    typeof payload?.scheduleVersion === "string"
      ? payload.scheduleVersion.trim()
      : undefined;

  if (
    !sessionId ||
    !(VALID_STAGES as readonly string[]).includes(stage)
  ) {
    return NextResponse.json(
      { message: "Valid sessionId and stage are required." },
      { status: 400 }
    );
  }

  const result = await deliverLiveClassNotificationStage({
    sessionId,
    stage: stage as LiveClassNotificationStage,
    scheduleVersion,
  });

  return NextResponse.json(result, { status: 200 });
}

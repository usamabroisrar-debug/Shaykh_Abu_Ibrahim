import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security";

const STRIPE_SIGNATURE_TOLERANCE_SECONDS = 300;

function getAppUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
}

function toCents(amount: { toNumber(): number } | number) {
  const numericAmount = typeof amount === "number" ? amount : amount.toNumber();
  return Math.max(100, Math.round(numericAmount * 100));
}

function buildPaymentReference() {
  return `stripe-${Date.now()}-${randomUUID().slice(0, 8)}`;
}

export async function createStripeCheckoutForCourse(input: {
  userId: string;
  courseId: string;
}) {
  const stripeSecret = process.env.STRIPE_SECRET_KEY;

  if (!stripeSecret) {
    throw new Error("STRIPE_NOT_CONFIGURED");
  }

  const [user, course, existingEnrollment] = await Promise.all([
    prisma.user.findUnique({
      where: { id: input.userId },
      select: { email: true, name: true },
    }),
    prisma.course.findUnique({
      where: { id: input.courseId },
      select: { id: true, title: true, price: true, status: true },
    }),
    prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: input.userId,
          courseId: input.courseId,
        },
      },
      select: { status: true },
    }),
  ]);

  if (existingEnrollment?.status === "ACTIVE") {
    throw new Error("ALREADY_ENROLLED");
  }

  if (!user || !course || course.status !== "PUBLISHED" || !course.price || Number(course.price) <= 0) {
    throw new Error("PAYMENT_TARGET_UNAVAILABLE");
  }

  const payment = await prisma.payment.create({
    data: {
      userId: input.userId,
      courseId: course.id,
      amount: course.price,
      currency: "USD",
      provider: "stripe",
      referenceId: buildPaymentReference(),
      status: "PENDING",
    },
  });

  const params = new URLSearchParams({
    mode: "payment",
    success_url: `${getAppUrl()}/student?success=payment-started`,
    cancel_url: `${getAppUrl()}/student?error=payment-cancelled`,
    customer_email: user.email,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(toCents(course.price)),
    "line_items[0][price_data][product_data][name]": course.title,
    "metadata[paymentId]": payment.id,
    "metadata[courseId]": course.id,
    "metadata[userId]": input.userId,
  });

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeSecret}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
  });

  if (!response.ok) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED" },
    });
    throw new Error("STRIPE_CHECKOUT_FAILED");
  }

  const checkout = (await response.json()) as {
    id?: string;
    url?: string;
  };

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      providerSessionId: checkout.id || null,
      checkoutUrl: checkout.url || null,
      metadata: checkout,
    },
  });

  return {
    paymentId: payment.id,
    checkoutUrl: checkout.url,
  };
}

export function verifyStripeSignature(input: {
  payload: string;
  signatureHeader: string | null;
  secret: string;
  nowSeconds?: number;
  toleranceSeconds?: number;
}) {
  const header = input.signatureHeader || "";
  if (!header || !input.secret) {
    return false;
  }

  const parts = header.split(",").map((part) => part.trim());
  const timestampPart = parts.find((part) => part.startsWith("t="));
  const v1Signatures = parts
    .filter((part) => part.startsWith("v1="))
    .map((part) => part.slice(3))
    .filter(Boolean);

  if (!timestampPart || v1Signatures.length === 0) {
    return false;
  }

  const timestamp = Number(timestampPart.slice(2));
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return false;
  }

  const nowSeconds = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = input.toleranceSeconds ?? STRIPE_SIGNATURE_TOLERANCE_SECONDS;

  if (Math.abs(nowSeconds - timestamp) > tolerance) {
    return false;
  }

  const expected = createHmac("sha256", input.secret)
    .update(`${timestamp}.${input.payload}`)
    .digest("hex");
  const left = Buffer.from(expected, "utf8");

  return v1Signatures.some((sig) => {
    const right = Buffer.from(sig, "utf8");
    return left.length === right.length && timingSafeEqual(left, right);
  });
}

export async function handleStripeWebhookEvent(event: {
  id: string;
  type: string;
  data?: {
    object?: {
      id?: string;
      payment_status?: string;
      amount_total?: number;
      currency?: string;
      metadata?: Record<string, string>;
    };
  };
}) {
  const existingEvent = await prisma.paymentWebhookEvent.findUnique({
    where: { eventId: event.id },
    select: { processedAt: true },
  });

  if (existingEvent?.processedAt) {
    return { duplicate: true };
  }

  await prisma.paymentWebhookEvent.upsert({
    where: { eventId: event.id },
    update: {
      payload: event,
    },
    create: {
      provider: "stripe",
      eventId: event.id,
      eventType: event.type,
      payload: event,
      processedAt: null,
    },
  });

  const checkoutSession = event.data?.object;
  const paymentId = checkoutSession?.metadata?.paymentId;

  if (event.type === "checkout.session.completed" && paymentId) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        course: {
          select: { id: true, title: true },
        },
      },
    });

    if (!payment || payment.status === "PAID" || payment.status === "REFUNDED") {
      await prisma.paymentWebhookEvent.update({
        where: { eventId: event.id },
        data: { processedAt: new Date() },
      });
      return { duplicate: false };
    }

    const expectedCents = toCents(payment.amount);
    const amountMatches =
      typeof checkoutSession?.amount_total !== "number" ||
      checkoutSession.amount_total === expectedCents;
    const currencyMatches =
      !checkoutSession?.currency ||
      checkoutSession.currency.toLowerCase() === payment.currency.toLowerCase();
    const userMatches =
      !checkoutSession?.metadata?.userId ||
      checkoutSession.metadata.userId === payment.userId;
    const courseMatches =
      !checkoutSession?.metadata?.courseId ||
      !payment.courseId ||
      checkoutSession.metadata.courseId === payment.courseId;

    if (!amountMatches || !currencyMatches || !userMatches || !courseMatches) {
      logSecurityEvent({
        action: "payment.stripe_webhook",
        outcome: "DENIED",
        targetType: "payment",
        targetId: payment.id,
        detail: "amount_currency_or_metadata_mismatch",
      });
      await prisma.paymentWebhookEvent.update({
        where: { eventId: event.id },
        data: { processedAt: new Date() },
      });
      return { duplicate: false };
    }

    const isPaid = checkoutSession?.payment_status === "paid";

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: isPaid ? "PAID" : "PENDING",
          providerSessionId: checkoutSession?.id || payment.providerSessionId,
          paidAt: isPaid ? new Date() : null,
        },
      });

      if (isPaid && payment.courseId) {
        await tx.enrollment.upsert({
          where: {
            studentId_courseId: {
              studentId: payment.userId,
              courseId: payment.courseId,
            },
          },
          update: {
            status: "ACTIVE",
          },
          create: {
            studentId: payment.userId,
            courseId: payment.courseId,
            status: "ACTIVE",
          },
        });

        await tx.notification.create({
          data: {
            userId: payment.userId,
            title: "Payment & enrollment confirmed",
            message: `Your payment was verified and you are now enrolled in ${payment.course?.title || "your course"}.`,
            type: "PAYMENT",
          },
        });
      }
    });
  }

  await prisma.paymentWebhookEvent.update({
    where: { eventId: event.id },
    data: { processedAt: new Date() },
  });

  return { duplicate: false };
}

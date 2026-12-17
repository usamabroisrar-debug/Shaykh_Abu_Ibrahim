import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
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

  if (
    !user ||
    !course ||
    course.status !== "PUBLISHED" ||
    !course.price ||
    Number(course.price) <= 0
  ) {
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
    "payment_intent_data[metadata][paymentId]": payment.id,
    "payment_intent_data[metadata][courseId]": course.id,
    "payment_intent_data[metadata][userId]": input.userId,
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
    payment_intent?: string;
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

type StripeEventObject = {
  id?: string;
  payment_status?: string;
  payment_intent?: string;
  amount_total?: number;
  amount_refunded?: number;
  refunded?: boolean;
  currency?: string;
  status?: string;
  metadata?: Record<string, string>;
};

async function findPaymentForStripeObject(obj: StripeEventObject | undefined) {
  if (!obj) {
    return null;
  }

  if (obj.metadata?.paymentId) {
    return prisma.payment.findUnique({
      where: { id: obj.metadata.paymentId },
      include: { course: { select: { id: true, title: true } } },
    });
  }

  if (obj.payment_intent) {
    return prisma.payment.findFirst({
      where: {
        provider: "stripe",
        OR: [
          { metadata: { path: ["payment_intent"], equals: obj.payment_intent } },
          { metadata: { path: ["paymentIntentId"], equals: obj.payment_intent } },
        ],
      },
      include: { course: { select: { id: true, title: true } } },
    });
  }

  return null;
}

async function revokeCourseEnrollmentIfUnpaid(
  tx: Prisma.TransactionClient,
  payment: { id: string; userId: string; courseId: string | null; course?: { title: string } | null },
  notificationTitle: string,
  notificationMessage: string
) {
  if (!payment.courseId) {
    return;
  }

  const otherPaid = await tx.payment.findFirst({
    where: {
      id: { not: payment.id },
      userId: payment.userId,
      courseId: payment.courseId,
      status: "PAID",
    },
    select: { id: true },
  });

  if (!otherPaid) {
    await tx.enrollment.updateMany({
      where: {
        studentId: payment.userId,
        courseId: payment.courseId,
        status: "ACTIVE",
      },
      data: {
        status: "CANCELLED",
      },
    });
  }

  await tx.notification.create({
    data: {
      userId: payment.userId,
      title: notificationTitle,
      message: notificationMessage,
      type: "PAYMENT",
    },
  });
}

export async function handleStripeWebhookEvent(event: {
  id: string;
  type: string;
  data?: {
    object?: StripeEventObject;
  };
}) {
  // Atomically claim the event ID; only one concurrent worker can insert it.
  try {
    await prisma.paymentWebhookEvent.create({
      data: {
        provider: "stripe",
        eventId: event.id,
        eventType: event.type,
        payload: event as Prisma.InputJsonValue,
        processedAt: null,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { duplicate: true };
    }
    throw error;
  }

  try {
    const obj = event.data?.object;

    if (event.type === "checkout.session.completed") {
      const payment = await findPaymentForStripeObject(obj);

      if (payment && payment.status !== "PAID" && payment.status !== "REFUNDED") {
        const expectedCents = toCents(payment.amount);
        const amountMatches =
          typeof obj?.amount_total !== "number" || obj.amount_total === expectedCents;
        const currencyMatches =
          !obj?.currency ||
          obj.currency.toLowerCase() === payment.currency.toLowerCase();
        const userMatches =
          !obj?.metadata?.userId || obj.metadata.userId === payment.userId;
        const courseMatches =
          !obj?.metadata?.courseId ||
          !payment.courseId ||
          obj.metadata.courseId === payment.courseId;

        if (!amountMatches || !currencyMatches || !userMatches || !courseMatches) {
          logSecurityEvent({
            action: "payment.stripe_webhook",
            outcome: "DENIED",
            targetType: "payment",
            targetId: payment.id,
            detail: "amount_currency_or_metadata_mismatch",
          });
        } else if (obj?.payment_status === "paid") {
          const existingMeta =
            typeof payment.metadata === "object" && payment.metadata !== null
              ? (payment.metadata as Record<string, unknown>)
              : {};

          await prisma.$transaction(async (tx) => {
            const updated = await tx.payment.updateMany({
              where: {
                id: payment.id,
                status: { in: ["PENDING", "FAILED"] },
              },
              data: {
                status: "PAID",
                providerSessionId: obj.id || payment.providerSessionId,
                paidAt: new Date(),
                metadata: {
                  ...existingMeta,
                  paymentIntentId: obj.payment_intent || existingMeta.paymentIntentId || null,
                } as Prisma.InputJsonValue,
              },
            });

            if (updated.count === 1 && payment.courseId) {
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
      }
    } else if (event.type === "charge.refunded") {
      const payment = await findPaymentForStripeObject(obj);

      if (payment && payment.status === "PAID") {
        const currencyMatches =
          !obj?.currency ||
          obj.currency.toLowerCase() === payment.currency.toLowerCase();
        const userMatches =
          !obj?.metadata?.userId || obj.metadata.userId === payment.userId;
        const isFullRefund =
          obj?.refunded === true ||
          (typeof obj?.amount_refunded === "number" &&
            obj.amount_refunded >= toCents(payment.amount));

        if (currencyMatches && userMatches && isFullRefund) {
          await prisma.$transaction(async (tx) => {
            const updated = await tx.payment.updateMany({
              where: { id: payment.id, status: "PAID" },
              data: { status: "REFUNDED" },
            });

            if (updated.count === 1) {
              await revokeCourseEnrollmentIfUnpaid(
                tx,
                payment,
                "Payment refunded",
                `Your payment for ${payment.course?.title || "a course"} was refunded and enrollment was cancelled.`
              );
            }
          });
        }
      }
    } else if (event.type === "charge.dispute.created") {
      const payment = await findPaymentForStripeObject(obj);

      if (payment && payment.status === "PAID") {
        const userMatches =
          !obj?.metadata?.userId || obj.metadata.userId === payment.userId;

        if (userMatches) {
          logSecurityEvent({
            action: "payment.stripe_dispute_created",
            outcome: "DENIED",
            actorId: payment.userId,
            targetType: "payment",
            targetId: payment.id,
          });

          await prisma.$transaction(async (tx) => {
            const updated = await tx.payment.updateMany({
              where: { id: payment.id, status: "PAID" },
              data: { status: "FAILED" },
            });

            if (updated.count === 1) {
              await revokeCourseEnrollmentIfUnpaid(
                tx,
                payment,
                "Enrollment paused due to payment dispute",
                `Access to ${payment.course?.title || "your course"} is paused while a payment dispute is under review.`
              );
            }
          });
        }
      }
    } else if (event.type === "charge.dispute.closed") {
      const payment = await findPaymentForStripeObject(obj);

      if (payment) {
        const userMatches =
          !obj?.metadata?.userId || obj.metadata.userId === payment.userId;

        if (userMatches && obj?.status === "won" && payment.status === "FAILED") {
          await prisma.$transaction(async (tx) => {
            const updated = await tx.payment.updateMany({
              where: { id: payment.id, status: "FAILED" },
              data: { status: "PAID", paidAt: payment.paidAt || new Date() },
            });

            if (updated.count === 1 && payment.courseId) {
              await tx.enrollment.upsert({
                where: {
                  studentId_courseId: {
                    studentId: payment.userId,
                    courseId: payment.courseId,
                  },
                },
                update: { status: "ACTIVE" },
                create: {
                  studentId: payment.userId,
                  courseId: payment.courseId,
                  status: "ACTIVE",
                },
              });

              await tx.notification.create({
                data: {
                  userId: payment.userId,
                  title: "Dispute resolved — enrollment restored",
                  message: `Your enrollment in ${payment.course?.title || "your course"} has been restored.`,
                  type: "PAYMENT",
                },
              });
            }
          });
        } else if (
          userMatches &&
          obj?.status === "lost" &&
          payment.status !== "REFUNDED"
        ) {
          await prisma.$transaction(async (tx) => {
            await tx.payment.update({
              where: { id: payment.id },
              data: { status: "REFUNDED" },
            });

            await revokeCourseEnrollmentIfUnpaid(
              tx,
              payment,
              "Dispute closed — enrollment cancelled",
              `Your enrollment in ${payment.course?.title || "your course"} was cancelled following a closed payment dispute.`
            );
          });
        }
      }
    }

    await prisma.paymentWebhookEvent.update({
      where: { eventId: event.id },
      data: { processedAt: new Date() },
    });

    return { duplicate: false };
  } catch (error) {
    // Release the unclaimed event so Stripe can safely retry on transient failures.
    await prisma.paymentWebhookEvent
      .deleteMany({
        where: { eventId: event.id, processedAt: null },
      })
      .catch(() => null);

    throw error;
  }
}

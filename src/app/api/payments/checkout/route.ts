import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { createStripeCheckoutForCourse } from "@/services/payment/payment-gateway.service";

const checkoutSchema = z.object({
  courseId: z.string().trim().min(1).max(128),
});

export async function POST(request: Request) {
  const session = await auth();

  if (!session?.user?.id || !["STUDENT", "PARENT"].includes(session.user.role)) {
    return NextResponse.json({ message: "Student login required." }, { status: 401 });
  }

  let rawBody: unknown = null;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request payload." }, { status: 400 });
  }

  const parsed = checkoutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ message: "Course is required." }, { status: 400 });
  }

  try {
    const checkout = await createStripeCheckoutForCourse({
      userId: session.user.id,
      courseId: parsed.data.courseId,
    });

    return NextResponse.json(checkout);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    if (code === "ALREADY_ENROLLED") {
      return NextResponse.json(
        { message: "You are already enrolled in this course." },
        { status: 409 }
      );
    }

    if (code === "PAYMENT_TARGET_UNAVAILABLE") {
      return NextResponse.json(
        { message: "This course is not available for online checkout." },
        { status: 400 }
      );
    }

    if (code === "STRIPE_NOT_CONFIGURED") {
      return NextResponse.json(
        { message: "Online payment is not configured yet." },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { message: "Checkout could not be started." },
      { status: 503 }
    );
  }
}

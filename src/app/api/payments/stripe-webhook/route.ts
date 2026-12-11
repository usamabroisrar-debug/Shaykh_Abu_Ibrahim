import { NextResponse } from "next/server";
import {
  handleStripeWebhookEvent,
  verifyStripeSignature,
} from "@/services/payment/payment-gateway.service";

export async function POST(request: Request) {
  const payload = await request.text();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return NextResponse.json({ message: "Stripe webhook is not configured." }, { status: 503 });
  }

  const isValid = verifyStripeSignature({
    payload,
    signatureHeader: request.headers.get("stripe-signature"),
    secret: webhookSecret,
  });

  if (!isValid) {
    return NextResponse.json({ message: "Invalid webhook signature." }, { status: 400 });
  }

  let event: Parameters<typeof handleStripeWebhookEvent>[0];
  try {
    event = JSON.parse(payload);
  } catch {
    return NextResponse.json({ message: "Invalid webhook payload." }, { status: 400 });
  }

  if (!event?.id || !event?.type) {
    return NextResponse.json({ message: "Invalid webhook event." }, { status: 400 });
  }

  try {
    const result = await handleStripeWebhookEvent(event);
    return NextResponse.json({ received: true, duplicate: result.duplicate });
  } catch {
    return NextResponse.json({ message: "Webhook processing failed." }, { status: 500 });
  }
}

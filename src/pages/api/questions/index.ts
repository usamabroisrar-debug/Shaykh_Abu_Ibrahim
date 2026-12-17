import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, hashClientIdentifier } from "@/lib/security";
import { normalizeSlug } from "@/utils/slug";
import { buildQuestionWhatsAppUrl } from "@/utils/whatsapp";

const questionSchema = z.object({
  name: z.string().trim().min(2).max(120),
  whatsapp: z.string().trim().min(7).max(30),
  category: z.enum([
    "Hadith",
    "Islamic Fiqh",
    "Seerah and Islamic History",
    "Online Courses",
  ]),
  question: z.string().trim().min(10).max(1000),
  website: z.string().optional(), // honeypot
});

export default async function handler(
  request: NextApiRequest,
  response: NextApiResponse
) {
  if (request.method !== "POST") {
    return response.status(405).json({ message: "Method not allowed." });
  }

  const clientHash = hashClientIdentifier(
    getClientIp(request.headers, request.socket?.remoteAddress)
  );
  const rateCheck = await checkRateLimit(`questions:${clientHash}`, 8, 15 * 60 * 1000);
  if (!rateCheck.allowed) {
    response.setHeader("Retry-After", String(rateCheck.retryAfterSeconds));
    return response.status(429).json({
      message: "Too many question submissions. Please try again later.",
    });
  }

  try {
    const parsed = questionSchema.safeParse(request.body);
    if (!parsed.success) {
      return response.status(400).json({
        message: "Please complete all required fields properly.",
      });
    }

    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      // Silently ignore bot honeypot triggers.
      return response.status(200).json({
        message: "Your question has been submitted.",
      });
    }

    const session = await getServerSession(request, response, authOptions);
    const placeholderEmail = `${normalizeSlug(parsed.data.name) || "visitor"}-${Date.now()}@question.shaykhabuibrahim.local`;

    const submission = await prisma.contactSubmission.create({
      data: {
        name: parsed.data.name,
        email: session?.user?.email || placeholderEmail,
        phone: parsed.data.whatsapp,
        subject: `Question: ${parsed.data.category}`,
        message: parsed.data.question,
        userId: session?.user?.id || null,
      },
      select: { id: true },
    });

    const whatsappUrl = buildQuestionWhatsAppUrl({
      name: parsed.data.name,
      whatsapp: parsed.data.whatsapp,
      category: parsed.data.category,
      question: parsed.data.question,
    });

    return response.status(200).json({
      message: "Your question has been saved. You can also send it directly on WhatsApp.",
      submissionId: submission.id,
      whatsappUrl,
    });
  } catch {
    return response.status(500).json({
      message: "Your question could not be submitted right now.",
    });
  }
}

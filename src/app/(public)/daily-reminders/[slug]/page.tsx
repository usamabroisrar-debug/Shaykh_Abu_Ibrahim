import type { Metadata } from "next";
import { DailyReminderDetailPage } from "@/components/public/reminders/DailyReminderDetailPage";
import { buildMetadata } from "@/lib/metadata";
import { getPublishedReminderBySlug } from "@/services/reminder/daily-reminder.service";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublishedReminderBySlug(slug);

  if (!data) {
    return buildMetadata({
      title: "Reminder Not Found",
      description: "The requested daily reminder could not be found.",
      path: `/daily-reminders/${slug}`,
    });
  }

  return buildMetadata({
    title: data.reminder.title,
    description:
      data.reminder.shortDescription ||
      data.reminder.englishTranslation ||
      "Daily Islamic reminder and reference.",
    path: `/daily-reminders/${data.reminder.slug}`,
  });
}

export default async function DailyReminderDetailRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <DailyReminderDetailPage slug={slug} locale="en" />;
}

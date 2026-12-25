import { DailyRemindersArchivePage } from "@/components/public/reminders/DailyRemindersArchivePage";
import { buildMetadata } from "@/lib/metadata";

export const revalidate = 300;

export const metadata = buildMetadata({
  title: "Daily Islamic Reminders Archive",
  description:
    "Permanent archive of published daily Quranic reflections, authentic Hadith, Fiqh insights, Naseehah, and Islamic reminders.",
  path: "/daily-reminders",
});

export default async function DailyRemindersRoute({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string; date?: string; page?: string }>;
}) {
  const resolved = await searchParams;
  return <DailyRemindersArchivePage locale="en" searchParams={resolved} />;
}

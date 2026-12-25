import type { SiteLocale } from "@/lib/locale";
import { getLatestPublishedReminders } from "@/services/reminder/daily-reminder.service";
import { DailyReminderWidget } from "./DailyReminderWidget";

export async function DailyReminderSection({ locale = "en" }: { locale?: SiteLocale }) {
  const reminders = await getLatestPublishedReminders();

  return (
    <DailyReminderWidget
      reminders={reminders}
      locale={locale}
      isAuthenticated={false}
      initialBookmarkedIds={[]}
    />
  );
}

"use client";

import { useState } from "react";
import { Bookmark } from "lucide-react";

type Props = {
  reminderId: string;
  initialBookmarked: boolean;
  labelSave: string;
  labelSaved: string;
  className?: string;
};

export function BookmarkReminderButton({
  reminderId,
  initialBookmarked,
  labelSave,
  labelSaved,
  className,
}: Props) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/reminders/${reminderId}/bookmark`, { method: "POST" });
      if (res.ok) {
        const data = (await res.json()) as { bookmarked: boolean };
        setBookmarked(data.bookmarked);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={toggle} disabled={busy} className={className}>
      <Bookmark size={14} aria-hidden="true" fill={bookmarked ? "currentColor" : "none"} />
      <span>{bookmarked ? labelSaved : labelSave}</span>
    </button>
  );
}

"use client";

import { useEffect, useState } from "react";

function formatCountdown(startsAtMs: number, durationMinutes: number, nowMs: number): string {
  const endMs = startsAtMs + durationMinutes * 60_000;
  if (nowMs >= endMs) {
    return "Ended";
  }
  if (nowMs >= startsAtMs) {
    return "Live now";
  }
  const diffMin = Math.max(1, Math.round((startsAtMs - nowMs) / 60_000));
  if (diffMin < 60) {
    return `Starts in ${diffMin}m`;
  }
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours < 24) {
    return mins > 0 ? `Starts in ${hours}h ${mins}m` : `Starts in ${hours}h`;
  }
  const days = Math.floor(hours / 24);
  return `Starts in ${days}d ${hours % 24}h`;
}

function formatLocalDateString(date: Date): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function LocalDateTime({
  iso,
  durationMinutes = 60,
  showCountdown = false,
}: {
  iso: string;
  durationMinutes?: number;
  showCountdown?: boolean;
}) {
  const [formatted, setFormatted] = useState<string>(() => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "Scheduled";
    return `${new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    }).format(d)} UTC`;
  });
  const [countdown, setCountdown] = useState<string>("");

  useEffect(() => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return;

    const update = () => {
      setFormatted(formatLocalDateString(d));
      if (showCountdown) {
        setCountdown(formatCountdown(d.getTime(), durationMinutes, Date.now()));
      }
    };

    update();
    if (!showCountdown) return;
    const timer = setInterval(update, 30_000);
    return () => clearInterval(timer);
  }, [iso, durationMinutes, showCountdown]);

  return (
    <span>
      {formatted}
      {showCountdown && countdown ? ` • ${countdown}` : ""}
    </span>
  );
}

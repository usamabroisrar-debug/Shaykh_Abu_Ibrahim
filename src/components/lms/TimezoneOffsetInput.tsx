"use client";

import { useState } from "react";

export function TimezoneOffsetInput() {
  const [offset] = useState<string>(() =>
    typeof window !== "undefined" ? String(new Date().getTimezoneOffset()) : ""
  );

  return <input type="hidden" name="timezoneOffsetMinutes" value={offset} />;
}

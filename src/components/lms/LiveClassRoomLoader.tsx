"use client";

import dynamic from "next/dynamic";
import styles from "./LiveClassRoom.module.css";

const LiveClassRoom = dynamic(
  () => import("./LiveClassRoom").then((mod) => mod.LiveClassRoom),
  {
    ssr: false,
    loading: () => (
      <section className={styles.statePanel}>
        <span className={styles.loader} aria-hidden="true" />
        <h1>Loading virtual classroom</h1>
        <p>Preparing secure video and audio controls...</p>
      </section>
    ),
  }
);

export function LiveClassRoomLoader(props: {
  sessionId: string;
  fallbackTitle: string;
  fallbackCourse: string;
  userRole: string;
  startsAtIso: string;
  durationMinutes: number;
  joinNote?: string | null;
}) {
  return <LiveClassRoom {...props} />;
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LiveKitRoom, VideoConference } from "@livekit/components-react";
import "@livekit/components-styles";
import { LocalDateTime } from "./LocalDateTime";
import styles from "./LiveClassRoom.module.css";

type LiveClassTokenPayload = {
  token?: string;
  roomName?: string;
  livekitUrl?: string;
  classTitle?: string;
  courseTitle?: string;
  lessonTitle?: string | null;
  startsAt?: string;
  durationMinutes?: number;
  status?: string;
  waitingForTeacher?: boolean;
  reason?: string;
  message?: string;
};

export function LiveClassRoom({
  sessionId,
  fallbackTitle,
  fallbackCourse,
  userRole,
  startsAtIso,
  durationMinutes,
  joinNote,
}: {
  sessionId: string;
  fallbackTitle: string;
  fallbackCourse: string;
  userRole: string;
  startsAtIso: string;
  durationMinutes: number;
  joinNote?: string | null;
}) {
  const router = useRouter();
  const [payload, setPayload] = useState<LiveClassTokenPayload | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [hasJoined, setHasJoined] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [audioOnlyMode, setAudioOnlyMode] = useState(false);
  const [deviceStatus, setDeviceStatus] = useState<string>("");
  const [connectionLabel, setConnectionLabel] = useState<string>("Ready");
  const [isEnding, setIsEnding] = useState(false);
  const [supportsScreenShare] = useState<boolean>(() =>
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices && "getDisplayMedia" in navigator.mediaDevices)
  );

  const canManageRoom = ["SUPER_ADMIN", "ADMIN", "EDITOR", "TEACHER"].includes(userRole);
  const dashboardHref = userRole === "TEACHER" ? "/teacher" : ["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(userRole) ? "/admin?view=live-classes" : "/student";

  const loadToken = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch("/api/livekit/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const data = (await response.json().catch(() => ({}))) as LiveClassTokenPayload;
      if (!response.ok) {
        setError(data.message || "Live classroom is not available right now.");
        setPayload(data);
        return;
      }
      setPayload(data);
    } catch {
      setError("Live classroom could not be prepared. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    let isActive = true;

    async function init() {
      try {
        const response = await fetch("/api/livekit/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        const data = (await response.json().catch(() => ({}))) as LiveClassTokenPayload;
        if (!isActive) return;
        if (!response.ok) {
          setError(data.message || "Live classroom is not available right now.");
          setPayload(data);
          return;
        }
        setPayload(data);
      } catch {
        if (isActive) {
          setError("Live classroom could not be prepared. Please try again.");
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void init();
    return () => {
      isActive = false;
    };
  }, [sessionId]);

  async function reportAttendance(event: "connected" | "disconnected") {
    await fetch("/api/live-class/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, event }),
    }).catch(() => null);
  }

  async function handleTestDevices() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setDeviceStatus("Browser media check is unavailable on this device.");
      return;
    }
    setDeviceStatus("Checking microphone and camera permissions...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: audioEnabled,
        video: videoEnabled && !audioOnlyMode,
      });
      stream.getTracks().forEach((track) => track.stop());
      setDeviceStatus("Microphone and camera permissions look good.");
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setDeviceStatus("Camera or microphone permission was denied. Enable access in browser settings or join in audio/muted mode.");
      } else if (name === "NotFoundError") {
        setDeviceStatus("No camera or microphone was detected. You can still join to listen.");
      } else {
        setDeviceStatus("Unable to verify media devices. You can still join and adjust controls inside.");
      }
    }
  }

  async function handleEndClass() {
    if (!canManageRoom || isEnding) return;
    setIsEnding(true);
    try {
      await fetch("/api/live-class/end", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      await reportAttendance("disconnected");
      router.push(dashboardHref);
    } finally {
      setIsEnding(false);
    }
  }

  const title = payload?.classTitle || fallbackTitle;
  const courseTitle = payload?.courseTitle || fallbackCourse;

  if (isLoading) {
    return (
      <section className={styles.statePanel}>
        <span className={styles.loader} aria-hidden="true" />
        <h1>Preparing live classroom</h1>
        <p>Checking your access and preparing your secure classroom session.</p>
      </section>
    );
  }

  if (payload?.waitingForTeacher) {
    return (
      <section className={styles.statePanel}>
        <span className={styles.badgePill}>Scheduled Session</span>
        <h1>{title}</h1>
        <p>
          {courseTitle} •{" "}
          <LocalDateTime
            iso={payload.startsAt || startsAtIso}
            durationMinutes={payload.durationMinutes || durationMinutes}
            showCountdown
          />
        </p>
        <p>
          {payload.reason === "NOT_OPEN_YET"
            ? "This classroom opens 15 minutes before the scheduled start time."
            : "Waiting for your teacher to start the live classroom."}
        </p>
        {joinNote ? <p className={styles.noteBox}>{joinNote}</p> : null}
        <div className={styles.actionRow}>
          <button type="button" onClick={loadToken}>
            Check class status
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => router.push(dashboardHref)}
          >
            Back to dashboard
          </button>
        </div>
      </section>
    );
  }

  if (error || !payload?.token || !payload.livekitUrl) {
    return (
      <section className={styles.statePanel}>
        <h1>Live classroom is not ready</h1>
        <p>{error || "Ask admin to configure LiveKit environment variables."}</p>
        <button type="button" onClick={() => router.push(dashboardHref)}>
          Back to dashboard
        </button>
      </section>
    );
  }

  if (!hasJoined) {
    return (
      <section className={styles.statePanel}>
        <span className={styles.badgePill}>Pre-Join Check</span>
        <h1>{title}</h1>
        <p>
          {courseTitle} •{" "}
          <LocalDateTime
            iso={payload.startsAt || startsAtIso}
            durationMinutes={payload.durationMinutes || durationMinutes}
            showCountdown
          />
        </p>
        {joinNote ? <p className={styles.noteBox}>{joinNote}</p> : null}

        <div className={styles.preJoinCard}>
          <label className={styles.toggleRow}>
            <input
              type="checkbox"
              checked={audioEnabled}
              onChange={(e) => setAudioEnabled(e.target.checked)}
            />
            <span>Join with Microphone enabled</span>
          </label>
          <label className={styles.toggleRow}>
            <input
              type="checkbox"
              checked={videoEnabled && !audioOnlyMode}
              disabled={audioOnlyMode}
              onChange={(e) => setVideoEnabled(e.target.checked)}
            />
            <span>Join with Camera enabled</span>
          </label>
          <label className={styles.toggleRow}>
            <input
              type="checkbox"
              checked={audioOnlyMode}
              onChange={(e) => {
                setAudioOnlyMode(e.target.checked);
                if (e.target.checked) setVideoEnabled(false);
              }}
            />
            <span>Audio-only mode (recommended on slow mobile networks)</span>
          </label>
          {!supportsScreenShare ? (
            <p className={styles.hintText}>
              Screen sharing is not supported by this mobile browser; audio and video remain available.
            </p>
          ) : null}
          {deviceStatus ? <p className={styles.hintText}>{deviceStatus}</p> : null}
          <div className={styles.actionRow}>
            <button type="button" className={styles.secondaryBtn} onClick={handleTestDevices}>
              Test mic &amp; camera
            </button>
            <button
              type="button"
              onClick={() => {
                setConnectionLabel("Connecting...");
                setHasJoined(true);
              }}
            >
              {canManageRoom ? "Start & Join Classroom" : "Join Classroom"}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <main className={styles.classroomShell}>
      <header className={styles.classroomHeader}>
        <div>
          <span>Secure Live Class • {connectionLabel}</span>
          <h1>{title}</h1>
          <p>
            {courseTitle}
            {payload.lessonTitle ? ` | ${payload.lessonTitle}` : ""}
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => setAudioOnlyMode((prev) => !prev)}
          >
            {audioOnlyMode ? "Enable video" : "Audio-only"}
          </button>
          {canManageRoom ? (
            <button
              type="button"
              className={styles.dangerBtn}
              onClick={handleEndClass}
              disabled={isEnding}
            >
              {isEnding ? "Ending..." : "End class"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={async () => {
              await reportAttendance("disconnected");
              router.push(dashboardHref);
            }}
          >
            Leave classroom
          </button>
        </div>
      </header>

      <LiveKitRoom
        serverUrl={payload.livekitUrl}
        token={payload.token}
        connect
        video={videoEnabled && !audioOnlyMode}
        audio={audioEnabled}
        options={{
          adaptiveStream: true,
          dynacast: true,
        }}
        className={styles.livekitRoom}
        onConnected={() => {
          setConnectionLabel("Connected");
          void reportAttendance("connected");
        }}
        onDisconnected={() => {
          setConnectionLabel("Disconnected");
          void reportAttendance("disconnected");
          router.push(dashboardHref);
        }}
      >
        <VideoConference />
      </LiveKitRoom>
    </main>
  );
}

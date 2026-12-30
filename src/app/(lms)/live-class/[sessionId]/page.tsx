import { redirect } from "next/navigation";
import { LiveClassRoomLoader } from "@/components/lms/LiveClassRoomLoader";
import { auth, getDashboardPath } from "@/lib/auth";
import { buildMetadata } from "@/lib/metadata";
import { authorizeLiveClassJoin } from "@/services/live-class/live-class.service";

export const metadata = buildMetadata({
  title: "Live Classroom",
  description: "Restricted live classroom session.",
  path: "/live-class",
  noIndex: true,
});

export default async function LiveClassPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const session = await auth();
  const { sessionId } = await params;

  if (!session?.user?.id) {
    redirect(`/login?next=/live-class/${sessionId}`);
  }

  const liveClass = await authorizeLiveClassJoin({
    sessionId,
    userId: session.user.id,
    role: session.user.role,
  });

  if (!liveClass) {
    redirect(getDashboardPath(session.user.role));
  }

  return (
    <LiveClassRoomLoader
      sessionId={liveClass.id}
      fallbackTitle={liveClass.title}
      fallbackCourse={liveClass.course.title}
      userRole={session.user.role}
      startsAtIso={liveClass.startsAt.toISOString()}
      durationMinutes={liveClass.durationMinutes || 60}
      joinNote={liveClass.joinNote}
    />
  );
}

import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSafeUrl } from "@/lib/security";
import { canAccessCourseContent } from "@/services/lms/lms-academic.service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ resourceId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Authentication required." }, { status: 401 });
  }

  const { resourceId } = await params;
  const resource = await prisma.courseResource.findUnique({
    where: { id: resourceId },
    select: {
      id: true,
      title: true,
      courseId: true,
      status: true,
      fileUrl: true,
      externalUrl: true,
    },
  });

  if (!resource) {
    return NextResponse.json({ message: "Resource not found." }, { status: 404 });
  }

  const isStaff = ["SUPER_ADMIN", "ADMIN", "EDITOR", "TEACHER"].includes(session.user.role);
  if (resource.status !== "PUBLISHED" && !isStaff) {
    return NextResponse.json({ message: "Resource is not published." }, { status: 403 });
  }

  const allowed = await canAccessCourseContent({
    userId: session.user.id,
    role: session.user.role,
    courseId: resource.courseId,
  });

  if (!allowed) {
    return NextResponse.json(
      { message: "You are not enrolled in the course for this resource." },
      { status: 403 }
    );
  }

  const targetUrl = resource.fileUrl || resource.externalUrl || "";
  if (!targetUrl || !isSafeUrl(targetUrl)) {
    return NextResponse.json({ message: "Resource file is unavailable." }, { status: 404 });
  }

  // Proxy remote Blob/file response so raw storage URLs are not leaked in redirects
  if (resource.fileUrl && resource.fileUrl.startsWith("https://")) {
    try {
      const upstream = await fetch(resource.fileUrl);
      if (upstream.ok) {
        const contentType = upstream.headers.get("content-type") || "application/octet-stream";
        const body = await upstream.arrayBuffer();
        const safeName = resource.title.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 64) || "resource";
        return new NextResponse(body, {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Content-Disposition": `inline; filename="${safeName}"`,
            "Cache-Control": "private, no-store",
          },
        });
      }
    } catch {
      // Fallback below
    }
  }

  return NextResponse.redirect(targetUrl);
}

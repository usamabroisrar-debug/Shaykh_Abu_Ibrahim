import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSafeUrl } from "@/lib/security";
import { readPrivateUploadedFile } from "@/lib/upload-storage";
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

  if (resource.fileUrl) {
    const privateFile = await readPrivateUploadedFile(resource.fileUrl);
    if (privateFile) {
      const safeName =
        resource.title.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 64) || "resource";
      return new NextResponse(new Uint8Array(privateFile.bytes), {
        status: 200,
        headers: {
          "Content-Type": privateFile.contentType,
          "Content-Disposition": `inline; filename="${safeName}"`,
          "Cache-Control": "private, no-store",
        },
      });
    }
  }

  const targetUrl = resource.externalUrl || resource.fileUrl || "";
  if (!targetUrl || !isSafeUrl(targetUrl)) {
    return NextResponse.json({ message: "Resource file is unavailable." }, { status: 404 });
  }

  return NextResponse.redirect(targetUrl);
}

import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { canViewProgressReport } from "@/services/lms/lms-academic.service";

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function buildMinimalPdfBuffer(lines: string[]): Buffer {
  const streamLines = [
    "BT",
    "/F1 16 Tf",
    "50 760 Td",
    `(${escapePdfText(lines[0] || "Student Progress Report")}) Tj`,
    "/F1 11 Tf",
    "0 -26 Td",
  ];

  for (const line of lines.slice(1)) {
    streamLines.push(`(${escapePdfText(line)}) Tj`);
    streamLines.push("0 -18 Td");
  }
  streamLines.push("ET");

  const streamContent = streamLines.join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${Buffer.byteLength(streamContent, "utf8")} >> stream\n${streamContent}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return Buffer.from(pdf, "utf8");
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ reportId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Authentication required." }, { status: 401 });
  }

  const { reportId } = await params;
  const report = await canViewProgressReport({
    reportId,
    userId: session.user.id,
    role: session.user.role,
  });

  if (!report) {
    return NextResponse.json({ message: "Report not found or unauthorized." }, { status: 404 });
  }

  const url = new URL(request.url);
  if (url.searchParams.get("format") === "print") {
    const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Progress Report - ${report.student.name || report.student.email}</title>
<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:32px auto;padding:24px;color:#10241d;background:#faf7ef} .card{background:#fff;border:1px solid #d5cebe;border-radius:14px;padding:24px} h1{color:#064e3b;margin-top:0} .row{margin:10px 0;padding:8px 0;border-bottom:1px solid #eee}</style>
</head>
<body><div class="card">
<h1>Shaykh Abu Ibrahim Islamic Academy — Progress Report</h1>
<div class="row"><strong>Student:</strong> ${report.student.name || report.student.email}</div>
<div class="row"><strong>Course:</strong> ${report.course.title}</div>
<div class="row"><strong>Teacher:</strong> ${report.teacher.name || report.teacher.email}</div>
<div class="row"><strong>Period:</strong> ${report.periodLabel} (${report.periodType})</div>
<div class="row"><strong>Attendance:</strong> ${report.attendancePercent}% | <strong>Course Completion:</strong> ${report.completionPercent}% | <strong>Completed Lessons:</strong> ${report.completedLessons}</div>
${report.assignmentAverage !== null ? `<div class="row"><strong>Assignment Average:</strong> ${report.assignmentAverage}%</div>` : ""}
${report.quizAverage !== null ? `<div class="row"><strong>Quiz Average:</strong> ${report.quizAverage}%</div>` : ""}
${report.quranReadingNote ? `<div class="row" dir="auto"><strong>Quran Reading:</strong> ${report.quranReadingNote}</div>` : ""}
${report.tajweedNote ? `<div class="row" dir="auto"><strong>Tajweed:</strong> ${report.tajweedNote}</div>` : ""}
${report.memorizationNote ? `<div class="row" dir="auto"><strong>Memorization:</strong> ${report.memorizationNote}</div>` : ""}
${report.teacherRemarks ? `<div class="row" dir="auto"><strong>Teacher Remarks:</strong> ${report.teacherRemarks}</div>` : ""}
${report.improvements ? `<div class="row" dir="auto"><strong>Recommended Improvements:</strong> ${report.improvements}</div>` : ""}
</div></body></html>`;
    return new NextResponse(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
    });
  }

  const lines = [
    "Shaykh Abu Ibrahim Islamic Academy - Student Progress Report",
    `Student: ${report.student.name || report.student.email}`,
    `Course: ${report.course.title}`,
    `Teacher: ${report.teacher.name || report.teacher.email}`,
    `Period: ${report.periodLabel} (${report.periodType})`,
    `Attendance: ${report.attendancePercent}% | Completion: ${report.completionPercent}%`,
    `Completed Lessons: ${report.completedLessons}`,
    ...(report.assignmentAverage !== null ? [`Assignment Average: ${report.assignmentAverage}%`] : []),
    ...(report.quizAverage !== null ? [`Quiz Average: ${report.quizAverage}%`] : []),
    ...(report.quranReadingNote ? [`Quran Reading: ${report.quranReadingNote}`] : []),
    ...(report.tajweedNote ? [`Tajweed: ${report.tajweedNote}`] : []),
    ...(report.memorizationNote ? [`Memorization: ${report.memorizationNote}`] : []),
    ...(report.teacherRemarks ? [`Remarks: ${report.teacherRemarks}`] : []),
    ...(report.improvements ? [`Improvements: ${report.improvements}`] : []),
  ];

  const pdfBuffer = buildMinimalPdfBuffer(lines);
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="progress-report-${report.id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

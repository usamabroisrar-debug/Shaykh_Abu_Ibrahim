import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import PDFDocument from "pdfkit";
import { ArabicShaper } from "arabic-persian-reshaper";
import { auth } from "@/lib/auth";
import { canViewProgressReport } from "@/services/lms/lms-academic.service";

const ARABIC_SCRIPT_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_RE = /[A-Za-z]/;
const RTL_SEGMENT_RE = /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]+(?:\s+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u060C\u061B\u061F\u06D4.,!؟]+)*)/g;

function shapeBidiText(text: string): { text: string; align: "left" | "right" } {
  const hasLatin = LATIN_RE.test(text);
  if (!hasLatin) {
    const shaped = ArabicShaper.convertArabic(text);
    return { text: shaped.split(/\s+/).reverse().join(" "), align: "right" };
  }
  const shaped = text.replace(RTL_SEGMENT_RE, (segment) => {
    const converted = ArabicShaper.convertArabic(segment);
    return converted.split(/\s+/).reverse().join(" ");
  });
  const startsWithRtl = ARABIC_SCRIPT_RE.test(text.trimStart().charAt(0));
  return { text: shaped, align: startsWithRtl ? "right" : "left" };
}

function getArabicFontPath(): string | null {
  const primary = path.join(
    process.cwd(),
    "public",
    "fonts",
    "NotoSansArabic-VariableFont_wdth-wght.ttf"
  );
  if (fs.existsSync(primary)) {
    return primary;
  }
  const fallback = path.join(
    process.cwd(),
    "public",
    "fonts",
    "AmiriQuran-Regular.ttf"
  );
  if (fs.existsSync(fallback)) {
    return fallback;
  }
  return null;
}

async function buildMultilingualReportPdf(report: {
  id: string;
  periodLabel: string;
  periodType: string;
  attendancePercent: number;
  completionPercent: number;
  completedLessons: number;
  assignmentAverage: number | null;
  quizAverage: number | null;
  quranReadingNote: string | null;
  tajweedNote: string | null;
  memorizationNote: string | null;
  revisionNote: string | null;
  teacherRemarks: string | null;
  improvements: string | null;
  student: { name: string | null; email: string };
  course: { title: string };
  teacher: { name: string | null; email: string };
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const arabicFontPath = getArabicFontPath();
    if (arabicFontPath) {
      doc.registerFont("ArabicUnicode", arabicFontPath);
    }

    // Header Banner
    doc.rect(0, 0, doc.page.width, 86).fill("#064e3b");
    doc.fillColor("#f3d27a").font("Helvetica-Bold").fontSize(10).text(
      "SHAYKH ABU IBRAHIM ISLAMIC ACADEMY",
      48,
      24
    );
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(18).text(
      "Student Progress Report",
      48,
      42
    );

    doc.moveDown(2.2);
    doc.fillColor("#10241d");

    const writeField = (label: string, value: string | null | undefined) => {
      if (!value) return;
      doc.font("Helvetica-Bold").fontSize(10.5).fillColor("#064e3b").text(label);
      if (ARABIC_SCRIPT_RE.test(value) && arabicFontPath) {
        const bidi = shapeBidiText(value);
        doc
          .font("ArabicUnicode")
          .fontSize(12)
          .fillColor("#10241d")
          .text(bidi.text, { align: bidi.align });
      } else {
        doc.font("Helvetica").fontSize(11).fillColor("#10241d").text(value);
      }
      doc.moveDown(0.5);
    };

    writeField("Student", report.student.name || report.student.email);
    writeField("Course", report.course.title);
    writeField("Teacher", report.teacher.name || report.teacher.email);
    writeField("Reporting Period", `${report.periodLabel} (${report.periodType})`);
    writeField(
      "Academic Metrics",
      `Attendance: ${report.attendancePercent}%   |   Course Completion: ${report.completionPercent}%   |   Completed Lessons: ${report.completedLessons}`
    );
    if (report.assignmentAverage !== null) {
      writeField("Assignment Average", `${report.assignmentAverage}%`);
    }
    if (report.quizAverage !== null) {
      writeField("Quiz & Exam Average", `${report.quizAverage}%`);
    }
    writeField("Quran Reading Progress", report.quranReadingNote);
    writeField("Tajweed Improvement", report.tajweedNote);
    writeField("Memorization Progress", report.memorizationNote);
    writeField("Revision Performance", report.revisionNote);
    writeField("Teacher Remarks", report.teacherRemarks);
    writeField("Recommended Improvements", report.improvements);

    doc.end();
  });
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

  const pdfBuffer = await buildMultilingualReportPdf(report);
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="progress-report-${report.id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

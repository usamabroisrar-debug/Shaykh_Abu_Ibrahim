export type TeacherApprovalStatus = "APPROVED" | "PENDING" | "REJECTED";

export function getTeacherApprovalStatus(localeContent: unknown): TeacherApprovalStatus {
  if (localeContent && typeof localeContent === "object" && !Array.isArray(localeContent)) {
    const raw = (localeContent as Record<string, unknown>).approvalStatus;
    if (raw === "PENDING" || raw === "REJECTED" || raw === "APPROVED") {
      return raw;
    }
  }

  // Existing teachers created before the approval workflow remain approved.
  return "APPROVED";
}

export function isTeacherApproved(localeContent: unknown): boolean {
  return getTeacherApprovalStatus(localeContent) === "APPROVED";
}

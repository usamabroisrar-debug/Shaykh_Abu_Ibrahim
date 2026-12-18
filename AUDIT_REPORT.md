# Shaykh Abu Ibrahim — Full Project Audit Report

**Branch:** `feat/master-upgrade` (from `origin/main` @ `a51f49f4b2c22c2b2b57a9d9a6f7b6095ecb7355`)  
**Reference:** `https://theislamacademy.org/admin`

---

## 1. Architecture & Security Baseline Summary

- **Framework & Database:** Next.js `16.5.1` (App Router + Pages API), React `19.2.4`, Prisma `7.10.1` + PostgreSQL (`prisma.config.ts`).
- **Authentication & RBAC:** NextAuth JWT (`src/lib/auth.ts`) + Edge/Node proxy (`src/proxy.ts`) enforcing role-based access for `/admin`, `/teacher`, `/student`, `/live-class`.
- **Payments & Rate Limiting:** Atomic Stripe webhook handling with signature verification (`src/app/api/payments/stripe-webhook/route.ts`, `src/services/payment/payment-gateway.service.ts`) and Upstash Redis rate limiting with safe in-memory fallback (`src/lib/security.ts`).
- **Uploads & Mailer:** Magic-byte + MIME + 10 MB upload validation (`src/lib/upload-storage.ts`) with Vercel Blob required on Vercel; Resend configuration check on `/api/forgot-password` (`src/lib/mailer.ts`, `src/pages/api/forgot-password/index.ts`).
- **Localization & Theme:** EN / UR / AR cookie-driven SSR localization (`src/proxy.ts`, `src/app/(public)/locale/[locale]/[[...slug]]`) and Light/Dark theme persistence.

---

## 2. Verified Bugs & Gaps

### BUG-01 — Public Signup Exposes `PARENT` Instead of `TEACHER` & Lacks Teacher Approval Workflow
- **Severity:** High
- **Affected Files:**
  - `src/components/auth/RegisterForm.tsx`
  - `src/pages/api/register/index.ts`
  - `src/services/auth/auth.service.ts`
- **Root Cause:** Public registration UI and `/api/register` restrict role selection to `"STUDENT" | "PARENT"`, omitting `"TEACHER"`. There is no pending-approval workflow for teacher signups.
- **Proposed Fix:**
  - Replace `PARENT` with `TEACHER` in `RegisterForm.tsx`, `/api/register`, and `registerUser` (preserving existing `PARENT` records and historical enrollments in DB/auth/proxy).
  - Add `confirmPassword` server-side validation and strict Zod validation.
  - Create `TeacherProfile` with `localeContent.approvalStatus = "PENDING"` on teacher signup, while treating legacy teacher accounts (without `PENDING`/`REJECTED` status) as `APPROVED`.
  - Gate `/teacher`, `teacher/actions.ts`, and teacher live-class token actions behind `isTeacherApproved`, and add Admin Approve/Reject actions in `/admin`.
- **Verification Method:** Unit/integration tests for `STUDENT` signup, `TEACHER` pending-approval signup, blocked unapproved teacher access, admin approval, and RBAC isolation.

### BUG-02 — Unapproved Teachers Exposed on Public `/teachers` Directory
- **Severity:** High
- **Affected Files:**
  - `src/services/teacher/teacher.service.ts`
  - `src/app/(teacher)/teacher/page.tsx`
  - `src/app/(teacher)/teacher/actions.ts`
- **Root Cause:** `getDatabaseTeachers()` fetches all `role: "TEACHER"` users without checking approval status, and `requireTeacherAccess()` only checks `session.user.role === "TEACHER"`.
- **Proposed Fix:** Filter out `PENDING` and `REJECTED` teachers from `getPublicTeachers()`, render a clean "Pending Administrator Approval" state in `/teacher` for unapproved teachers, and enforce approval in `teacher/actions.ts`.
- **Verification Method:** Automated test + browser check verifying pending teacher cannot access teacher actions or appear on `/teachers` until approved by Admin.

### BUG-03 — `MegaMenu` Duplicate React Keys & Missing UR/AR Translations
- **Severity:** Medium
- **Affected Files:**
  - `src/components/layout/navbar/MegaMenu.tsx`
  - `src/data/navigation.ts`
- **Root Cause:** All 5 entries in `courseNavigation` share `href: "/courses"`. `MegaMenu.tsx` uses `key={course.href}` (producing 5 duplicate React keys) and keys `courseLabels` by legacy `/courses/qaida-course` slugs instead of matching the 5 blueprint courses, causing Urdu/Arabic dropdowns to fall back to English.
- **Proposed Fix:** Use unique keys (`${course.title}-${index}`) and map all 5 blueprint course titles to English, Urdu, and Arabic in `MegaMenu.tsx`.
- **Verification Method:** Build + browser check on EN, UR, and AR locales confirming zero duplicate-key warnings and localized dropdown labels.

### BUG-04 — Admin Overview Metrics Use Truncated List Lengths & Lack Core Academy Views
- **Severity:** Medium
- **Affected Files:**
  - `src/services/dashboard/dashboard.service.ts`
  - `src/app/(admin)/admin/page.tsx`
  - `src/app/(admin)/admin/page.module.css`
- **Root Cause:** `getAdminDashboardData()` fetches `payments`, `certificates`, and `admissions` with `take: 8` and `admin/page.tsx` displays `.length` as totals (capping displayed counts at `8`). It also lacks real DB aggregates for Total Students, Total Teachers, Published Courses, Active Enrollments, and Revenue, as well as dedicated views for Enrollments, Questions, Payments, Certificates, Live Classes, Media Library, and Notifications.
- **Proposed Fix:** Add real Prisma `count()` / `aggregate()` queries in `getAdminDashboardData()`, expand `WorkspaceView` and sidebar navigation to cover the real DB-backed sections, and complete the clean, minimal academy dashboard redesign inspired by `theislamacademy.org/admin`.
- **Verification Method:** `tsc`, `eslint`, `next build`, `phase4-tests.mjs`, `phase5-qa.mjs`, and headless Chrome desktop/tablet/mobile Light/Dark QA.

### BUG-05 — Teacher Signup Auto-SignIn Flow & Pending Feedback
- **Severity:** Medium
- **Affected Files:**
  - `src/components/auth/RegisterForm.tsx`
- **Root Cause:** After `POST /api/register`, `RegisterForm` unconditionally signs in and redirects to dashboard with generic copy, without explaining pending teacher approval.
- **Proposed Fix:** For `TEACHER` registration, display clear pending-approval confirmation and route cleanly to `/teacher` (which shows the Pending Approval status screen).
- **Verification Method:** Browser QA for Student signup and Teacher signup flows.

---

## 3. Environment Variable Dependencies (Names Only)

- **Configured in Vercel:** `DATABASE_URL*`, `POSTGRES_*`, `PG*`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, `SUPER_ADMIN_NAME`.
- **Missing in Vercel Production (to be configured in Vercel Dashboard):**
  - `BLOB_READ_WRITE_TOKEN` (required for serverless file uploads)
  - `RESEND_API_KEY`, `EMAIL_FROM` (required for `/forgot-password` email delivery)
  - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (optional until online payments launch)
  - `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `NEXT_PUBLIC_LIVEKIT_URL` (optional until live classes launch)
  - `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (optional; safe in-memory fallback active)

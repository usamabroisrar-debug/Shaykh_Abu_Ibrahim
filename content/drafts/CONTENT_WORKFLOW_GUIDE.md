# Content Management & Scholar Review Workflow Guide

## 1. Existing Admin Architecture & Security
- All article and course mutations in [actions.ts](file:///d:/Personal%20Projects/Shaykh_Abu_Ibrahim/src/app/(admin)/admin/actions.ts) (`createBlogAction`, `updateBlogAction`, `createCourseAction`, `updateCourseAction`) are gated by `requireAdminAccess()`, which enforces Admin / Super Admin role + mandatory **Admin Email OTP 2FA** + Upstash Redis distributed rate limiting.
- Public queries (`getPublishedBlogs()` in `blog.service.ts` and `getPublicCourses()` in `course.service.ts`) strictly filter `status = 'PUBLISHED'`. Draft records (`status = 'DRAFT'`) never appear on public pages or in `sitemap.xml`.

## 2. Safest Workflow to Review & Publish the 30 Article Drafts
1. Review each draft in [articles-editorial-drafts.json](file:///d:/Personal%20Projects/Shaykh_Abu_Ibrahim/content/drafts/articles-editorial-drafts.json) with a qualified scholar (verifying Quran/Hadith references and expanding body sections where desired).
2. Either:
   - Copy approved drafts into `/admin` → **Articles** → **Create Article** (keeping status `DRAFT` until final sign-off, then switching to `PUBLISHED`), **OR**
   - Run `node scripts/import-draft-articles.mjs --confirm` (dry-run by default) to insert missing slugs into PostgreSQL as `status = 'DRAFT'` so the scholar can review, edit, add Urdu/Arabic translations, and publish directly inside `/admin`.

## 3. Safest Workflow to Review & Apply Urdu / Arabic Course Translations
- **Preservation Rule**: 6 bilingual courses (`qaida-foundation-program`, `tajweed-improvement-track`, `hifz-support-revision-circle`, `nazra-quran-program`, `tafseer-guidance-program`, `dars-e-nizami-program`) already contain verified `localeContent.ur` and `localeContent.ar` entries and must **not** be overwritten.
- The 9 primary courses (`qaida-course`, `nazra-quran`, `hifz-ul-quran`, `tajweed-course`, `quran-translation`, `tafseer-course`, `hadith-studies`, `fiqh-essentials`, `dars-e-nizami`) currently lack `ur` and `ar` translations.
- Review [course-translations-review.json](file:///d:/Personal%20Projects/Shaykh_Abu_Ibrahim/content/drafts/course-translations-review.json) with a qualified scholar, then either paste into `/admin` → **Courses** → **Edit** or run `node scripts/apply-course-translations.mjs --confirm` (non-destructive: only fills empty `ur`/`ar` fields and never overwrites existing translations).

import { PublicShell } from "@/components/layout/PublicShell";
import { Button, Container, Section } from "@/components/shared";
import { buildMetadata } from "@/lib/metadata";

export const metadata = buildMetadata({
  title: "Page Not Found",
  description: "The requested page could not be found on Shaykh Abu Ibrahim Islamic Academy.",
  path: "/404",
  noIndex: true,
});

export default function NotFound() {
  return (
    <PublicShell locale="en">
      <Section>
        <Container>
          <div style={{ maxWidth: "620px", margin: "40px auto", textAlign: "center" }}>
            <p style={{ fontSize: "0.85rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--color-accent)" }}>
              404 — Page Not Found
            </p>
            <h1 style={{ marginTop: "8px", marginBottom: "12px" }}>
              We could not find that page
            </h1>
            <p style={{ color: "var(--color-text-muted)", marginBottom: "24px", lineHeight: 1.65 }}>
              The page may have moved or the link may be outdated. Explore our Quran, Tajweed,
              Hadith, and Fiqh courses, or browse our latest articles and daily reminders.
            </p>
            <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
              <Button href="/" variant="primary">
                Return Home
              </Button>
              <Button href="/courses" variant="secondary">
                Browse Courses
              </Button>
              <Button href="/blog" variant="secondary">
                Read Articles
              </Button>
            </div>
          </div>
        </Container>
      </Section>
    </PublicShell>
  );
}

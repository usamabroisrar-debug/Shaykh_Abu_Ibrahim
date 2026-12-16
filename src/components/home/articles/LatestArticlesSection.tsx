import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button, Container, Section, SectionTitle } from "@/components/shared";
import type { SiteLocale } from "@/lib/locale";
import { getPublishedBlogs, type PublicBlogPost } from "@/services/blog/blog.service";
import styles from "./LatestArticlesSection.module.css";

const categoryImageMap: Record<string, string> = {
  Quran: "/images/courses/quran-translation.webp",
  Tajweed: "/images/courses/tajweed-master.webp",
  Parenting: "/images/courses/qaida.webp",
  Spirituality: "/images/courses/tafseer-course.webp",
  "Study Habits": "/images/courses/hadith-studies.webp",
};

function hasUrdu(post: PublicBlogPost): boolean {
  if (typeof post.title === "object" && post.title !== null) {
    return Boolean(post.title.ur?.trim());
  }
  return /[\u0600-\u06FF]/.test(String(post.title || ""));
}

function hasEnglish(post: PublicBlogPost): boolean {
  if (typeof post.title === "object" && post.title !== null) {
    const enTitle = post.title.en?.trim() || "";
    return Boolean(enTitle) && !/^[\u0600-\u06FF\s]+$/.test(enTitle);
  }
  return !/[\u0600-\u06FF]/.test(String(post.title || ""));
}

function pickField(
  value: PublicBlogPost["title"] | PublicBlogPost["excerpt"],
  lang: "en" | "ur"
): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    return (value[lang] || value.en || value.ur || "").trim();
  }
  return "";
}

export async function LatestArticlesSection({ locale = "en" }: { locale?: SiteLocale }) {
  const blogs = await getPublishedBlogs();
  const urduPosts = blogs.filter(hasUrdu).slice(0, 3);
  const englishPosts = blogs.filter(hasEnglish).slice(0, 3);

  const sectionCopy = {
    en: {
      urduEyebrow: "Urdu Publications",
      urduTitle: "Latest Urdu Articles",
      urduDescription: "Scholarly articles, Fiqh rulings, and Islamic reminders in Urdu.",
      urduEmpty: "No Urdu articles are published yet. Publish Urdu articles from the Admin Dashboard.",
      urduAll: "All Urdu Articles",
      urduReadMore: "مزید پڑھیں",
      englishEyebrow: "English Publications",
      englishTitle: "Latest English Articles",
      englishDescription: "Authentic Islamic knowledge, Hadith, Seerah, and guidance in English.",
      englishEmpty: "No English articles are published yet. Publish English articles from the Admin Dashboard.",
      englishAll: "All English Articles",
      englishReadMore: "Read More",
    },
    ur: {
      urduEyebrow: "اردو اشاعت",
      urduTitle: "تازہ ترین اردو مضامین",
      urduDescription: "اردو زبان میں علمی مضامین، فقہی رہنمائی اور اصلاحی تحریریں۔",
      urduEmpty: "ابھی کوئی اردو مضمون شائع نہیں ہوا۔ ایڈمن ڈیش بورڈ سے شائع کریں۔",
      urduAll: "تمام اردو مضامین",
      urduReadMore: "مزید پڑھیں",
      englishEyebrow: "انگریزی اشاعت",
      englishTitle: "تازہ ترین انگریزی مضامین",
      englishDescription: "انگریزی زبان میں مستند اسلامی علوم، حدیث اور سیرت کے مضامین۔",
      englishEmpty: "ابھی کوئی انگریزی مضمون شائع نہیں ہوا۔ ایڈمن ڈیش بورڈ سے شائع کریں۔",
      englishAll: "تمام انگریزی مضامین",
      englishReadMore: "Read More",
    },
    ar: {
      urduEyebrow: "مقالات أردو",
      urduTitle: "أحدث المقالات بالأردية",
      urduDescription: "مقالات علمية وأحكام فقهية وإرشادات باللغة الأردية.",
      urduEmpty: "لم تُنشر مقالات أردية بعد.",
      urduAll: "جميع المقالات الأردية",
      urduReadMore: "مزید پڑھیں",
      englishEyebrow: "مقالات إنجليزية",
      englishTitle: "أحدث المقالات بالإنجليزية",
      englishDescription: "مقالات إسلامية موثوقة في الحديث والسيرة والفقه بالإنجليزية.",
      englishEmpty: "لم تُنشر مقالات إنجليزية بعد.",
      englishAll: "جميع المقالات الإنجليزية",
      englishReadMore: "Read More",
    },
  }[locale];

  return (
    <Section variant="white">
      <Container className={styles.section}>
        <div className={`${styles.group} ${styles.urduGroup}`}>
          <div className={styles.groupHeader}>
            <SectionTitle
              eyebrow={sectionCopy.urduEyebrow}
              title={sectionCopy.urduTitle}
              description={sectionCopy.urduDescription}
              align="left"
            />
            <Button href="/blog?lang=ur" variant="secondary">
              {sectionCopy.urduAll}
              <ArrowRight size={16} />
            </Button>
          </div>

          {urduPosts.length > 0 ? (
            <div className={styles.grid}>
              {urduPosts.map((post) => {
                const title = pickField(post.title, "ur");
                const excerpt = pickField(post.excerpt, "ur");
                const image = categoryImageMap[post.category] || "/images/courses/hadith-studies.webp";
                return (
                  <article key={post.id} className={styles.card}>
                    <div className={styles.imageWrap}>
                      <Image
                        src={image}
                        alt={title}
                        width={600}
                        height={360}
                        sizes="(max-width: 640px) calc(100vw - 32px), (max-width: 980px) 48vw, 360px"
                        className={styles.image}
                      />
                    </div>
                    <div className={styles.body}>
                      <div className={styles.meta}>
                        <span className={styles.category}>{post.category}</span>
                        <time dateTime={post.publishedAt}>{post.publishedAt}</time>
                      </div>
                      <h3 className={styles.title}>{title}</h3>
                      <p className={styles.excerpt}>{excerpt}</p>
                      <Link href={`/blog/${post.slug}`} className={styles.readMore}>
                        <span>{sectionCopy.urduReadMore}</span>
                        <ArrowRight size={15} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className={styles.emptyCard}>{sectionCopy.urduEmpty}</div>
          )}
        </div>

        <div className={styles.group}>
          <div className={styles.groupHeader}>
            <SectionTitle
              eyebrow={sectionCopy.englishEyebrow}
              title={sectionCopy.englishTitle}
              description={sectionCopy.englishDescription}
              align="left"
            />
            <Button href="/blog?lang=en" variant="secondary">
              {sectionCopy.englishAll}
              <ArrowRight size={16} />
            </Button>
          </div>

          {englishPosts.length > 0 ? (
            <div className={styles.grid}>
              {englishPosts.map((post) => {
                const title = pickField(post.title, "en");
                const excerpt = pickField(post.excerpt, "en");
                const image = categoryImageMap[post.category] || "/images/courses/fiqh.webp";
                return (
                  <article key={post.id} className={styles.card}>
                    <div className={styles.imageWrap}>
                      <Image
                        src={image}
                        alt={title}
                        width={600}
                        height={360}
                        sizes="(max-width: 640px) calc(100vw - 32px), (max-width: 980px) 48vw, 360px"
                        className={styles.image}
                      />
                    </div>
                    <div className={styles.body}>
                      <div className={styles.meta}>
                        <span className={styles.category}>{post.category}</span>
                        <time dateTime={post.publishedAt}>{post.publishedAt}</time>
                      </div>
                      <h3 className={styles.title}>{title}</h3>
                      <p className={styles.excerpt}>{excerpt}</p>
                      <Link href={`/blog/${post.slug}`} className={styles.readMore}>
                        <span>{sectionCopy.englishReadMore}</span>
                        <ArrowRight size={15} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className={styles.emptyCard}>{sectionCopy.englishEmpty}</div>
          )}
        </div>
      </Container>
    </Section>
  );
}

import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getPublishedBlogs } from "@/services/blog/blog.service";
import { getPublicBooks } from "@/services/book/book.service";
import { getPublicCourses } from "@/services/course/course.service";
import { getAllPublishedReminderSlugs } from "@/services/reminder/daily-reminder.service";
import { getPublicTeachers } from "@/services/teacher/teacher.service";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [courses, books, blogs, teachers, reminders] = await Promise.all([
    getPublicCourses(),
    getPublicBooks(),
    getPublishedBlogs(),
    getPublicTeachers(),
    getAllPublishedReminderSlugs(),
  ]);

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: siteConfig.url,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteConfig.url}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteConfig.url}/courses`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${siteConfig.url}/teachers`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteConfig.url}/books`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.75,
    },
    {
      url: `${siteConfig.url}/daily-reminders`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${siteConfig.url}/international`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteConfig.url}/blog`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${siteConfig.url}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${siteConfig.url}/admission`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.75,
    },
    {
      url: `${siteConfig.url}/privacy-policy`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.35,
    },
    {
      url: `${siteConfig.url}/disclaimer`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.35,
    },
    {
      url: `${siteConfig.url}/terms`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.35,
    },
  ];

  const coursePages = courses.map((course) => ({
    url: `${siteConfig.url}/courses/${course.slug}`,
    lastModified: new Date(course.updatedAt),
    changeFrequency: "monthly" as const,
    priority: 0.75,
  }));

  const teacherPages = teachers.map((teacher) => ({
    url: `${siteConfig.url}/teachers/${teacher.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.65,
  }));

  const bookPages = books.map((book) => ({
    url: `${siteConfig.url}/books/${book.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const blogPages = blogs.map((post) => ({
    url: `${siteConfig.url}/blog/${post.slug}`,
    lastModified: new Date(post.publishedAt),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const localizedPages: MetadataRoute.Sitemap = (["ur", "ar"] as const).flatMap((locale) =>
    ["", "/about", "/courses", "/teachers", "/books", "/blog", "/daily-reminders", "/admission", "/contact"].map(
      (subPath) => ({
        url: `${siteConfig.url}/locale/${locale}${subPath}`,
        lastModified: new Date(),
        changeFrequency: "weekly" as const,
        priority: subPath === "" ? 0.9 : 0.75,
      })
    )
  );

  const reminderPages = reminders.map((item) => ({
    url: `${siteConfig.url}/daily-reminders/${item.slug}`,
    lastModified: item.updatedAt,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticPages, ...localizedPages, ...coursePages, ...teacherPages, ...bookPages, ...reminderPages, ...blogPages];
}

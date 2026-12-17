"use client";

import { FormEvent, useState } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/shared";
import { siteConfig } from "@/config/site";
import type { SiteLocale } from "@/lib/locale";
import styles from "./AskQuestionSection.module.css";

const copyByLocale = {
  en: {
    name: "Full Name",
    namePlaceholder: "Muhammad Ahmed",
    whatsapp: "WhatsApp Number",
    whatsappPlaceholder: "+92 300 1234567",
    category: "Subject Category",
    categories: [
      { value: "Hadith", label: "Hadith" },
      { value: "Islamic Fiqh", label: "Islamic Fiqh" },
      { value: "Seerah and Islamic History", label: "Seerah and Islamic History" },
      { value: "Online Courses", label: "Online Courses" },
    ],
    question: "Question / Message",
    questionPlaceholder: "Write your Islamic question or course inquiry clearly...",
    submit: "Submit Question",
    submitting: "Submitting...",
    whatsappDirect: `Send on WhatsApp (${siteConfig.whatsappDisplay})`,
    failed: "Could not submit your question. Please check your details.",
    networkError: "Unable to submit right now. Please try again or contact via WhatsApp.",
  },
  ur: {
    name: "پورا نام",
    namePlaceholder: "محمد احمد",
    whatsapp: "واٹس ایپ نمبر",
    whatsappPlaceholder: "+92 300 1234567",
    category: "موضوع منتخب کریں",
    categories: [
      { value: "Hadith", label: "حدیث" },
      { value: "Islamic Fiqh", label: "فقہ اسلامی" },
      { value: "Seerah and Islamic History", label: "سیرت اور اسلامی تاریخ" },
      { value: "Online Courses", label: "آن لائن کورسز" },
    ],
    question: "سوال / پیغام",
    questionPlaceholder: "اپنا شرعی سوال یا کورس سے متعلق استفسار واضح طور پر لکھیں...",
    submit: "سوال جمع کریں",
    submitting: "بھیجا جا رہا ہے...",
    whatsappDirect: `واٹس ایپ پر بھیجیں (${siteConfig.whatsappDisplay})`,
    failed: "سوال جمع نہیں ہو سکا۔ براہ کرم معلومات چیک کریں۔",
    networkError: "اس وقت سوال ارسال نہیں ہو سکا۔ براہ کرم واٹس ایپ کے ذریعے رابطہ کریں۔",
  },
  ar: {
    name: "الاسم الكامل",
    namePlaceholder: "محمد أحمد",
    whatsapp: "رقم واتساب",
    whatsappPlaceholder: "+92 300 1234567",
    category: "الموضوع",
    categories: [
      { value: "Hadith", label: "الحديث الشريف" },
      { value: "Islamic Fiqh", label: "الفقه الإسلامي" },
      { value: "Seerah and Islamic History", label: "السيرة والتاريخ الإسلامي" },
      { value: "Online Courses", label: "الدورات الإلكترونية" },
    ],
    question: "السؤال / الرسالة",
    questionPlaceholder: "اكتب سؤالك الشرعي أو استفسارك بوضوح...",
    submit: "إرسال السؤال",
    submitting: "جارٍ الإرسال...",
    whatsappDirect: `إرسال عبر واتساب (${siteConfig.whatsappDisplay})`,
    failed: "تعذر إرسال السؤال. يرجى التحقق من البيانات.",
    networkError: "تعذر الإرسال الآن. يرجى المحاولة مرة أخرى أو التواصل عبر واتساب.",
  },
} as const;

export function AskQuestionForm({ locale = "en" }: { locale?: SiteLocale }) {
  const copy = copyByLocale[locale];
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [category, setCategory] = useState("Hadith");
  const [question, setQuestion] = useState("");
  const [website, setWebsite] = useState("");
  const [message, setMessage] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setWhatsappUrl("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, whatsapp, category, question, website }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.message || copy.failed);
        return;
      }

      setMessage(data.message);
      if (data.whatsappUrl) setWhatsappUrl(data.whatsappUrl);
      setName("");
      setWhatsapp("");
      setQuestion("");
    } catch {
      setError(copy.networkError);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.honeypot} aria-hidden="true">
        <label htmlFor="question-website">Website</label>
        <input
          id="question-website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className={styles.split}>
        <div className={styles.field}>
          <label htmlFor="question-name">{copy.name}</label>
          <input
            id="question-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={copy.namePlaceholder}
            required
            minLength={2}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="question-whatsapp">{copy.whatsapp}</label>
          <input
            id="question-whatsapp"
            type="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder={copy.whatsappPlaceholder}
            required
            minLength={7}
          />
        </div>
      </div>

      <div className={styles.field}>
        <label htmlFor="question-category">{copy.category}</label>
        <select
          id="question-category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {copy.categories.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="question-message">{copy.question}</label>
        <textarea
          id="question-message"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={copy.questionPlaceholder}
          required
          minLength={10}
          maxLength={1000}
        />
      </div>

      {message ? (
        <div className={styles.message} role="status" aria-live="polite">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className={styles.error} role="alert">
          {error}
        </div>
      ) : null}

      <div className={styles.actions}>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? copy.submitting : copy.submit}
        </Button>

        <a
          href={whatsappUrl || siteConfig.socials.whatsappChat}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.whatsappDirect}
        >
          <MessageCircle size={17} aria-hidden="true" />
          <span>{copy.whatsappDirect}</span>
        </a>
      </div>
    </form>
  );
}

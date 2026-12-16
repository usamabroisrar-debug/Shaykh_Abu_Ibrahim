import { getSiteOriginForMetadata } from "@/lib/site-url";

export const siteConfig = {
  name: "Al-Shaikh Abu Ibrahim Israr Ahmed",
  shortName: "Shaykh Abu Ibrahim",
  description:
    "Official Islamic educational platform of Al-Shaikh Abu Ibrahim Israr Ahmed — Urdu and English Islamic articles, online Quran & Arabic courses, and scholarly guidance.",
  url: getSiteOriginForMetadata(),
  locale: "en_US",
  ogImage: "/images/hero.webp",
  whatsappNumber: "+92 300 3454863",
  whatsappDisplay: "0300-3454863",
  keywords: [
    "Al-Shaikh Abu Ibrahim Israr Ahmed",
    "Shaykh Abu Ibrahim",
    "Online Quran Classes",
    "Quran Nazirah and Tajweed",
    "Islamic Articles Urdu English",
    "Hadith and Fiqh",
    "Arabic Language and Literature",
    "Islamic Education",
  ],
  socials: {
    youtube: "https://www.youtube.com/channel/UC_B6dIezHju6-2qSuG6yuUA",
    facebook: "https://www.facebook.com/share/1BMJ1oxrzp/",
    instagram: "https://www.instagram.com/shaykhabuibrahimofficial/",
    tiktok: "https://www.tiktok.com/@shaykhabuibrahim3/",
    whatsapp: "https://whatsapp.com/channel/0029Vb8oOKaCnA7q6AuQvl3U",
    whatsappChat: "https://wa.me/923003454863",
  },
};

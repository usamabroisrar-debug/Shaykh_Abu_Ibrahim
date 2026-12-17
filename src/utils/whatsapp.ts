export const ACADEMY_WHATSAPP_DIGITS = "923003454863";

export function buildCourseWhatsAppUrl(
  courseName: string,
  customMessage?: string
) {
  const cleanTitle = courseName.trim() || "Online Islamic Course";
  const text =
    customMessage?.trim() ||
    `Assalamu Alaikum, I am interested in enrolling in ${cleanTitle}. Please share the details.`;
  return `https://wa.me/${ACADEMY_WHATSAPP_DIGITS}?text=${encodeURIComponent(text)}`;
}

export function buildQuestionWhatsAppUrl(input: {
  name: string;
  whatsapp: string;
  category: string;
  question: string;
}) {
  const lines = [
    "Assalamu Alaikum, I have a question for Al-Shaikh Abu Ibrahim Israr Ahmed:",
    `Name: ${input.name.trim()}`,
    `WhatsApp: ${input.whatsapp.trim()}`,
    `Category: ${input.category.trim()}`,
    `Question: ${input.question.trim()}`,
  ];
  return `https://wa.me/${ACADEMY_WHATSAPP_DIGITS}?text=${encodeURIComponent(lines.join("\n"))}`;
}

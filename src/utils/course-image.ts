export function getCourseImagePath(path: string) {
  const cleaned = path.replace("-banner", "").replace("-thumb", "");

  if (cleaned.startsWith("/images/courses/") && /\.png$/i.test(cleaned)) {
    return cleaned.replace(/\.png$/i, ".webp");
  }

  return cleaned;
}

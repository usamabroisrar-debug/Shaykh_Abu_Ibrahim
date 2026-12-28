# Enterprise SEO Architecture, Keyword Map & Editorial Calendar
**Website:** https://shaykhabuibrahim.com/  
**Platform:** Shaykh Abu Ibrahim Islamic Learning Platform (Next.js 16 + Prisma + PostgreSQL)

---

## 1. Keyword-to-Page Mapping (Canonical Anti-Cannibalization Matrix)

Each primary keyword cluster is mapped to **one** canonical English URL, with reciprocal `ur` (`/locale/ur/...`) and `ar` (`/locale/ar/...`) equivalents.

| Intent | Primary Keyword(s) | Secondary / Long-Tail Keywords | Canonical Target URL |
| --- | --- | --- | --- |
| Navigational / Brand | Shaykh Abu Ibrahim, Al-Shaikh Abu Ibrahim Israr Ahmed | Shaykh Abu Ibrahim Academy, Shaykh Abu Ibrahim Online Classes | `/` |
| Academy Core | Online Quran Academy, Islamic Quran Academy, Quran Academy Online, Learn Quran Online, Quran Learning Academy, Quran Classes Online | Live one-on-one Quran classes, structured Islamic academy | `/` |
| Course Catalog | Islamic Courses Online, Online Islamic Education | Quran Courses for Kids & Adults, Structured Islamic Curriculum | `/courses` |
| Beginner Reading | Qaida Course, Learn Quran for Beginners | Noorani Qaida Online, Arabic Alphabet & Makharij for Kids and Adults | `/courses/qaida-course` |
| Quran Reading | Nazra Quran, Quran Reading Course | Quran Nazirah with Teacher, Fluent Quran Recitation | `/courses/nazra-quran` |
| Tajweed | Online Tajweed Classes, Learn Tajweed Online, Quran Recitation Course | Rules of Noon Sakinah, Madd, Makharij & Sifaat | `/courses/tajweed-course` |
| Memorization | Quran Memorization, Hifz ul Quran Online | Structured Hifz Program with Revision (Sabaq, Sabqi, Manzil) | `/courses/hifz-ul-quran` |
| Translation | Learn Quran with Translation, Quran Translation Course | Word-by-word Quran Tarjuma, Understanding Quranic Vocabulary | `/courses/quran-translation` |
| Exegesis | Quran Tafseer Course, Quran Studies Online | Classical Tafseer Study, Thematic & Linguistic Quranic Commentary | `/courses/tafseer-course` |
| Hadith | Learn Hadith Online, Online Hadith Classes, Hadith Studies Course, Sahih Hadith Studies | Mishkat, Riyad us Saliheen, Sahih Bukhari & Muslim Foundations | `/courses/hadith-studies` |
| Fiqh & Classical | Learn Fiqh Online, Islamic Fiqh Course, Online Islamic Studies, Dars e Nizami Online, Usul al Fiqh | Purification, Salah, Zakah, Muamalat, Classical Seminary Track | `/courses/fiqh-essentials`, `/courses/dars-e-nizami` |
| Scholar / About | Islamic Education Academy, About Shaykh Abu Ibrahim | Authentic Islamic Scholarship, Academy Methodology | `/about` |
| Faculty | Qualified Quran & Islamic Teachers | Verified Islamic Scholars & Tajweed Instructors | `/teachers` |
| Admissions | Online Quran Academy Admission, Free Trial Quran Class | Family Enrollment, Timezone Scheduling | `/admission` |
| International | Online Quran Academy Pakistan, USA, UK, Canada, Australia, New Zealand, Saudi Arabia, UAE, India | Live Quran Classes across PKT, EST, GMT, AEST, NZST, AST, GST | `/international` |
| Urdu Search Intent | آن لائن قرآن اکیڈمی، آن لائن تجوید کلاسز، ناظرہ قرآن، حفظ القرآن، درسِ نظامی آن لائن | بچوں اور بڑوں کے لیے آن لائن قرآن تعلیم | `/locale/ur`, `/locale/ur/courses` |
| Arabic Search Intent | أكاديمية تعليم القرآن عبر الإنترنت، دروس التجويد، تحفيظ القرآن، دروس الحديث والفقه | تعليم القرآن والعلوم الشرعية عن بعد | `/locale/ar`, `/locale/ar/courses` |
| Content Hub | Islamic Articles, Daily Islamic Reminders, Islamic Books | Fiqh Rulings, Hadith Reflections, Seerah, Arabic & Urdu Literature | `/blog`, `/daily-reminders`, `/books` |

---

## 2. Course Cannibalization Audit (15 Published Courses)

Database inspection identified 6 overlapping bilingual course pairs alongside 3 unique courses:
1. `qaida-course` (Primary) vs `qaida-foundation-program` (Bilingual Foundation Track)
2. `nazra-quran` (Primary) vs `nazra-quran-program` (Bilingual Reading Track)
3. `tajweed-course` (Primary) vs `tajweed-improvement-track` (Practical Fluency & Recitation Correction Track)
4. `hifz-ul-quran` (Primary) vs `hifz-support-revision-circle` (Hifz Revision / Manzil Support Circle)
5. `tafseer-course` (Primary) vs `tafseer-guidance-program` (Guided Tafseer Study Track)
6. `dars-e-nizami` (Primary) vs `dars-e-nizami-program` (Bilingual Classical Seminary Track)
7. Unique: `quran-translation`, `hadith-studies`, `fiqh-essentials`

**Policy:** Existing URLs and enrollments are preserved (zero deletions). Primary keyword targeting is anchored on the 9 core slugs (`qaida-course`, `nazra-quran`, `hifz-ul-quran`, `tajweed-course`, `quran-translation`, `tafseer-course`, `hadith-studies`, `fiqh-essentials`, `dars-e-nizami`), while secondary program slugs target distinct long-tail intent (bilingual foundation, practical recitation correction, Hifz revision circle).

---

## 3. 30-Article Islamic Education Editorial Calendar (8 Topic Clusters)

All articles require authentic classical references and review by a qualified scholar prior to publication.

### Cluster 1: Quran Learning (4 Articles)
1. How Beginners Should Start Reading the Quran with Noorani Qaida (`/blog/start-reading-quran-noorani-qaida`)
2. Common Pronunciation Mistakes in Arabic Letters and How to Correct Them (`/blog/common-arabic-letter-pronunciation-mistakes`)
3. Establishing a Consistent Daily Quran Reading Routine for Working Adults (`/blog/daily-quran-routine-for-adults`)
4. Helping Children Love Quran Lessons at Home: A Practical Guide for Parents (`/blog/helping-children-love-quran-lessons`)

### Cluster 2: Tajweed (4 Articles)
5. What Is Tajweed and Why Reciting the Quran Properly Matters (`/blog/what-is-tajweed-and-why-it-matters`)
6. Understanding Makharij al-Huruf: The Articulation Points of Arabic Letters (`/blog/understanding-makharij-al-huruf`)
7. Noon Sakinah and Tanween Rules Explained Clearly with Quranic Examples (`/blog/noon-sakinah-tanween-rules-explained`)
8. Rules of Madd (Elongation) in Quranic Recitation: A Beginner-Friendly Guide (`/blog/rules-of-madd-in-quran-recitation`)

### Cluster 3: Quran Memorization / Hifz (4 Articles)
9. The Proven Sabaq, Sabqi, and Manzil Method for Memorizing the Quran (`/blog/sabaq-sabqi-manzil-hifz-method`)
10. How Adults Can Memorize the Quran While Balancing Work and Family (`/blog/how-adults-can-memorize-the-quran`)
11. Strengthening Weak Portions in Hifz: Practical Revision Strategies (`/blog/strengthening-weak-portions-in-hifz`)
12. Adab of the Hamalat al-Quran: Etiquette and Sincerity in Memorization (`/blog/etiquette-and-sincerity-in-quran-memorization`)

### Cluster 4: Quran Tafseer & Translation (4 Articles)
13. Difference Between Quran Translation (Tarjuma) and Tafseer (`/blog/difference-between-quran-translation-and-tafseer`)
14. Key Principles of Authentic Quranic Exegesis (Usul al-Tafseer) (`/blog/principles-of-authentic-quran-tafseer`)
15. Reflecting on Surah Al-Fatihah: Linguistic Beauty and Practical Guidance (`/blog/reflecting-on-surah-al-fatihah`)
16. Context of Revelation (Asbab al-Nuzul) and Why It Prevents Misinterpretation (`/blog/asbab-al-nuzul-context-of-revelation`)

### Cluster 5: Hadith Education (4 Articles)
17. Introduction to the Sciences of Hadith (Mustalah al-Hadith) for Students (`/blog/introduction-to-sciences-of-hadith`)
18. Understanding Sahih, Hasan, and Da'if Classifications in Hadith (`/blog/sahih-hasan-daif-hadith-classifications`)
19. How Imam al-Bukhari and Imam Muslim Compiled Their Sahih Collections (`/blog/how-bukhari-and-muslim-compiled-sahih`)
20. Forty Hadith Foundations: Essential Prophetic Teachings for Daily Life (`/blog/essential-prophetic-teachings-for-daily-life`)

### Cluster 6: Fiqh (4 Articles)
21. Essential Fiqh of Purification (Taharah) and Wudu for Everyday Practice (`/blog/fiqh-of-purification-and-wudu`)
22. Common Questions in the Fiqh of Salah (Prayer) Answered with Evidence (`/blog/common-questions-fiqh-of-salah`)
23. Introduction to Usul al-Fiqh: How Scholars Derive Legal Rulings (`/blog/introduction-to-usul-al-fiqh`)
24. Principles of Zakah and Financial Responsibility in Islamic Law (`/blog/principles-of-zakah-and-financial-fiqh`)

### Cluster 7: Islamic Studies & Dars-e-Nizami (3 Articles)
25. What Is Dars-e-Nizami? Curriculum Overview for Modern Online Students (`/blog/what-is-dars-e-nizami-curriculum-overview`)
26. Etiquette of Seeking Knowledge (Adab al-Talib) in the Islamic Tradition (`/blog/adab-al-talib-etiquette-of-seeking-knowledge`)
27. Studying Seerah from Authentic Sources: Lessons for Contemporary Families (`/blog/studying-seerah-from-authentic-sources`)

### Cluster 8: Arabic Learning (3 Articles)
28. Why Learning Quranic Arabic Transforms Your Experience of Salah (`/blog/why-quranic-arabic-transforms-salah`)
29. Nahw and Sarf Explained: How Arabic Grammar and Morphology Work Together (`/blog/nahw-and-sarf-explained-for-beginners`)
30. Essential Arabic Vocabulary Patterns Every Quran Student Should Know (`/blog/essential-arabic-vocabulary-patterns-quran`)

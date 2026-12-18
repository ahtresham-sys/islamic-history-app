(function (root) {
  "use strict";

  const DB = (root.IslamicHistoryDB = root.IslamicHistoryDB || {});

  /**
   * Canonical metadata for Islamic History PDF books.
   * Availability of each volume is NEVER assumed here; it is verified
   * dynamically from real .pdf files in public/books/<folder>/.
   */
  DB.books = [
    {
      id: "tarikh-ibn-kaseer",
      folderPath: "public/books/tarikh-ibn-kaseer/",
      urlBase: "/books/tarikh-ibn-kaseer/",
      titleEn: "Tarikh Ibn-e-Kaseer",
      titleAr: "تاريخ ابن كثير",
      titleUr: "تاریخ ابن کثیر",
      subtitleEn: "Al-Bidayah wan-Nihayah — Complete Universal Islamic History",
      subtitleUr: "البدایہ والنہایہ — جامع اسلامی تاریخ",
      authorEn: "Imam Ibn Kathir",
      authorUr: "امام ابن کثیرؒ",
      translatorEn: "Professor Kokab Shadani",
      translatorUr: "پروفیسر کوکب شادانی",
      languageEn: "Urdu",
      languageUr: "اردو",
      expectedVolumes: 16,
      verifiedCompleteNoteEn: "16 volumes planned (Urdu translation of Al-Bidayah wan-Nihayah).",
      verifiedCompleteNoteUr: "۱۶ جلدیں (البدایہ والنہایہ کا مکمل اردو ترجمہ)۔",
      coverAccent: "gold",
      descriptionEn:
        "One of the most authoritative classical histories of Islam—spanning Creation, the Prophets, Seerah of Prophet Muhammad ﷺ, the Rightly Guided Caliphs, and centuries of Islamic civilization.",
      descriptionUr:
        "تاریخِ اسلام کی عظیم و مستند کتاب البدایہ والنہایہ کا اردو ترجمہ، جو تخلیقِ کائنات، قصص الانبیاء، سیرتِ نبوی ﷺ، خلافتِ راشدہ اور صدیوں کی اسلامی تاریخ پر محیط ہے۔"
    },
    {
      id: "usad-ul-ghabah",
      folderPath: "public/books/usad-ul-ghabah/",
      urlBase: "/books/usad-ul-ghabah/",
      titleEn: "Usad-ul-Ghabah",
      titleAr: "أسد الغابة في معرفة الصحابة",
      titleUr: "اسد الغابہ فی معرفۃ الصحابہ",
      subtitleEn: "The Lions of the Forest — Biographical Encyclopedia of the Sahabah",
      subtitleUr: "صحابہ کرامؓ کے احوال و مناقب کا مستند انسائیکلوپیڈیا",
      authorEn: "Ibn al-Athir",
      authorUr: "امام عزالدین ابن الاثیرؒ",
      translatorEn: "",
      translatorUr: "",
      languageEn: "Urdu",
      languageUr: "اردو",
      dynamicVolumes: true,
      expectedVolumes: null,
      verifiedCompleteNoteEn:
        "Volumes are detected automatically from the verified PDF files inside public/books/usad-ul-ghabah/.",
      verifiedCompleteNoteUr:
        "فولڈر public/books/usad-ul-ghabah/ میں موجود تصدیق شدہ پی ڈی ایف فائلوں کے مطابق جلدیں خودکار ظاہر ہوتی ہیں۔",
      coverAccent: "emerald",
      descriptionEn:
        "Izz al-Din Ibn al-Athir's monumental biographical dictionary documenting the lives, virtues, lineages, and historical accounts of over 7,500 Companions of Prophet Muhammad ﷺ.",
      descriptionUr:
        "امام ابن الاثیرؒ کی مایہ ناز تصنیف جس میں سات ہزار پانچ سو سے زائد صحابہ کرامؓ کے نام، نسب، فضائل اور مستند تاریخی حالات زندگی بیان کیے گئے ہیں۔"
    }
  ];
})(typeof window !== "undefined" ? window : globalThis);

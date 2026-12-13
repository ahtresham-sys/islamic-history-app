window.IslamicHistoryDB = window.IslamicHistoryDB || {};

/* =========================================================
   REAL-WORLD HISTORICAL PHOTOGRAPHY & LANDMARK MAPPINGS
   (Authentic site photographs with offline local fallback)
   ========================================================= */
window.IslamicHistoryDB.visuals = {
  landmarks: {
    makkah: {
      src: "images/photos/makkah.jpg",
      fallbackSrc: "images/makkah-kaaba.svg",
      altEn: "Real photograph of the Holy Ka'bah and Masjid al-Haram in Makkah",
      altUr: "مسجد الحرام اور خانہ کعبہ، مکہ مکرمہ کی اصل تصویر",
      captionEn: "Makkah al-Mukarramah — Al-Masjid al-Haram & the Sacred Ka'bah",
      captionUr: "مکہ مکرمہ — مسجد الحرام اور خانہ کعبہ کا روح پرور منظر"
    },
    jabalNour: {
      src: "images/photos/jabal-nour.jpg",
      fallbackSrc: "images/makkah-kaaba.svg",
      altEn: "Real photograph of Jabal al-Nour (Mountain of Light) in Makkah",
      altUr: "جبلِ نور (غارِ حرا)، مکہ مکرمہ کی اصل تصویر",
      captionEn: "Jabal al-Nour, Makkah — Site of Cave Hira & First Revelation",
      captionUr: "جبلِ نور، مکہ مکرمہ — غارِ حرا اور پہلی وحی کا مقام"
    },
    madinah: {
      src: "images/photos/madinah.jpg",
      fallbackSrc: "images/madinah-nabawi.svg",
      altEn: "Real photograph of the Green Dome at Al-Masjid an-Nabawi in Madinah",
      altUr: "مسجدِ نبوی ﷺ اور گنبدِ خضراء، مدینہ منورہ کی اصل تصویر",
      captionEn: "Madinah al-Munawwarah — Al-Masjid an-Nabawi & the Green Dome",
      captionUr: "مدینہ منورہ — مسجدِ نبوی ﷺ اور گنبدِ خضراء"
    },
    quba: {
      src: "images/photos/quba.jpg",
      fallbackSrc: "images/madinah-nabawi.svg",
      altEn: "Real photograph of Masjid Quba in Madinah",
      altUr: "مسجدِ قبا، مدینہ منورہ کی اصل تصویر",
      captionEn: "Masjid Quba, Madinah — First Mosque Built After the Hijrah (1 AH)",
      captionUr: "مسجدِ قبا، مدینہ منورہ — ہجرت کے بعد اسلام کی پہلی مسجد"
    },
    uhud: {
      src: "images/photos/uhud.jpg",
      fallbackSrc: "images/madinah-nabawi.svg",
      altEn: "Real photograph of Mount Uhud north of Madinah",
      altUr: "کوہِ احد، مدینہ منورہ کی اصل تصویر",
      captionEn: "Mount Uhud (Madinah) — Historic Site of the Battle of Uhud (3 AH)",
      captionUr: "کوہِ احد، مدینہ منورہ — غزوۂ احد کا تاریخی مقام (۳ ہجری)"
    },
    jerusalem: {
      src: "images/photos/jerusalem.jpg",
      fallbackSrc: "images/jerusalem-aqsa.svg",
      altEn: "Real photograph of the Dome of the Rock in Al-Aqsa Sanctuary, Jerusalem",
      altUr: "بیت المقدس (قبۃ الصخرہ و حرمِ قدسی) کی اصل تصویر",
      captionEn: "Al-Quds (Jerusalem) — Masjid al-Aqsa Precinct & Dome of the Rock",
      captionUr: "بیت المقدس — مسجدِ اقصیٰ و قبۃ الصخرہ، قبلۂ اول"
    },
    damascus: {
      src: "images/photos/damascus.jpg",
      fallbackSrc: "images/jerusalem-aqsa.svg",
      altEn: "Real photograph of the Great Umayyad Mosque in Damascus",
      altUr: "جامع اموی، دمشق کی اصل تصویر",
      captionEn: "Damascus (Great Umayyad Mosque) — Historic Capital of the Levant",
      captionUr: "دمشق (جامع اموی) — بلادِ شام کا تاریخی مرکز"
    },
    baghdad: {
      src: "images/photos/baghdad.jpg",
      fallbackSrc: "images/baghdad-wisdom.svg",
      altEn: "Real photograph of historic Al-Mustansiriya Madrasah in Baghdad",
      altUr: "تاریخی مدرسہ مستنصریہ، بغداد کی اصل تصویر",
      captionEn: "Baghdad (Al-Mustansiriya Madrasah) — Heritage of the Abbasid Golden Age",
      captionUr: "بغداد (مدرسہ مستنصریہ) — عباسی سنہری علمی دور کی یادگار"
    },
    andalus: {
      src: "images/photos/andalus.jpg",
      fallbackSrc: "images/andalus-cordoba.svg",
      altEn: "Real photograph of the red-and-white two-tiered arches of Cordoba Mosque in Al-Andalus",
      altUr: "جامع قرطبہ (اندلس) کے تاریخی محرابوں کی اصل تصویر",
      captionEn: "Great Mosque of Córdoba (Al-Andalus) — Iconic Horseshoe Arches",
      captionUr: "جامع مسجد قرطبہ (اندلس) — فنِ تعمیر کا شاہکار"
    },
    constantinople: {
      src: "images/photos/constantinople.jpg",
      fallbackSrc: "images/constantinople-istanbul.svg",
      altEn: "Real photograph of the Sultanahmet Mosque in Istanbul",
      altUr: "سلطان احمد مسجد، استنبول (قسطنطنیہ) کی اصل تصویر",
      captionEn: "Istanbul (Constantinople) — Imperial Ottoman Architecture & Skyline",
      captionUr: "قسطنطنیہ / استنبول — عثمانی طرزِ تعمیر کا عظیم مرکز"
    },
    rumeli: {
      src: "images/photos/rumeli.jpg",
      fallbackSrc: "images/constantinople-istanbul.svg",
      altEn: "Real photograph of Rumeli Hisari Fortress overlooking the Bosphorus in Istanbul",
      altUr: "قلعہ روم ایلی حصار اور آبنائے باسفورس کی اصل تصویر",
      captionEn: "Rumeli Hisari & the Bosphorus — Built Before the 1453 Conquest of Constantinople",
      captionUr: "قلعہ روم ایلی حصار اور باسفورس — فتحِ قسطنطنیہ (۱۴۵۳ء) کی تاریخی تیاری"
    }
  },

  /* Map content IDs -> authentic real-world location photo key */
  mediaMap: {
    "era-01-jahiliyyah-prophetic": "makkah",
    "era-02-rashidun": "madinah",
    "era-03-umayyad": "damascus",
    "era-04-abbasid-golden-age": "baghdad",
    "era-05-andalus-western-islam": "andalus",
    "era-06-ayyubid-mamluk": "jerusalem",
    "era-07-ottoman-mughal-safavid": "constantinople",
    "era-08-modern-ummah": "makkah",

    "prophet-muhammad": "madinah",
    "khadijah-bint-khuwaylid": "makkah",
    "fatimah-al-zahra": "madinah",
    "abu-bakr-al-siddiq": "madinah",
    "umar-ibn-al-khattab": "jerusalem",
    "uthman-ibn-affan": "madinah",
    "ali-ibn-abi-talib": "madinah",
    "abu-ayyub-al-ansari": "constantinople",
    "hamza-ibn-abd-al-muttalib": "uhud",
    "khalid-ibn-al-walid": "damascus",

    "seerah-01-lineage-birth": "makkah",
    "seerah-02-childhood-youth": "makkah",
    "seerah-03-marriage-khadijah": "makkah",
    "seerah-04-first-revelation": "jabalNour",
    "seerah-05-public-call-persecution": "makkah",
    "seerah-06-umar-boycott-sorrow": "makkah",
    "seerah-07-isra-miraj-aqabah": "jerusalem",
    "seerah-08-hijrah-madinah": "quba",
    "seerah-09-badr": "madinah",
    "seerah-10-uhud": "uhud",
    "seerah-11-khandaq": "madinah",
    "seerah-12-hudaybiyyah-khaybar": "makkah",
    "seerah-13-conquest-makkah": "makkah",
    "seerah-14-hunayn-tabuk": "makkah",
    "seerah-15-farewell-passing": "makkah",

    "war-01-badr": "madinah",
    "war-02-uhud": "uhud",
    "war-03-khandaq": "madinah",
    "war-04-khaybar": "madinah",
    "war-05-mutah": "damascus",
    "war-06-fath-makkah": "makkah",
    "war-07-hunayn": "makkah",
    "war-08-riddah-yamamah": "madinah",
    "war-09-damascus": "damascus",
    "war-10-yarmouk": "damascus",
    "war-11-qadisiyyah": "baghdad",
    "war-12-jerusalem-egypt": "jerusalem",
    "war-15-andalus": "andalus",
    "war-17-hattin-ain-jalut": "jerusalem",
    "war-18-constantinople": "rumeli"
  },

  /* Animated SVG diagrams intentionally disabled in favor of static real-world photography */
  getDiagram() {
    return null;
  }
};

(function () {
  "use strict";

  const DB = window.IslamicHistoryDB || {
    figures: [],
    seerahChapters: [],
    eras: [],
    wars: [],
    ur: { ui: {}, seerah: {}, eras: {}, figures: {}, wars: {} }
  };

  const UR_DB = DB.ur || { ui: {}, seerah: {}, eras: {}, figures: {}, wars: {} };

  // Build quick lookup maps
  const figuresById = new Map();
  DB.figures.forEach((f) => figuresById.set(f.id, f));

  const seerahById = new Map();
  DB.seerahChapters.forEach((c) => seerahById.set(c.id, c));

  const erasById = new Map();
  DB.eras.forEach((e) => erasById.set(e.id, e));

  const warsById = new Map();
  (DB.wars || []).forEach((w) => warsById.set(w.id, w));

  const hadithData = DB.hadithData || { collections: [], categories: [], narrators: [], items: [] };
  const hadithById = new Map();
  (hadithData.items || []).forEach((h) => hadithById.set(h.id, h));
  const narratorsById = new Map();
  (hadithData.narrators || []).forEach((n) => narratorsById.set(n.figureId, n));

  // Storage Keys
  const STORAGE_BOOKMARKS = "sirah_tarikh_bookmarks_v1";
  const STORAGE_THEME = "sirah_tarikh_theme_v1";
  const STORAGE_FONT = "sirah_tarikh_font_v1";
  const STORAGE_READ = "sirah_tarikh_read_v1";
  const STORAGE_LANG = "sirah_tarikh_lang_v1";
  const STORAGE_NOTES = "sirah_tarikh_notes_v1";
  const STORAGE_QUIZ_HIST = "sirah_tarikh_quiz_v1";
  const STORAGE_RECENT_HISTORY = "sirah_tarikh_recent_history_v1";
  const STORAGE_RECENT_HADITH = "sirah_tarikh_recent_hadith_v1";

  const CAT_UR = {
    "Prophet & Ahl al-Bayt": "نبی ﷺ و اہلِ بیتؓ",
    "Final Messenger": "خاتم النبیین ﷺ",
    "Ahl al-Bayt": "اہلِ بیتؓ",
    "Ashara Mubashara": "عشرہ مبشرہؓ",
    "Rightly Guided Caliphs": "خلفائے راشدینؓ",
    Caliph: "خلیفہ",
    Muhajirun: "مہاجرینؓ",
    Ansar: "انصارؓ",
    Commanders: "سپہ سالار",
    Scholars: "علماء و محدثین",
    Sahabiyat: "صحابیاتؓ",
    Sahabi: "صحابیؓ"
  };

  // Curated Historical Gems for Discovery
  const HISTORICAL_GEMS = [
    {
      badge: "Quranic Miracle & Mercy",
      title: "Why Surah al-Kawthar Was Revealed",
      text: "When the Prophet's ﷺ infant sons Al-Qasim and Abdullah passed away, Makkah's elites mocked him as 'cut off' without male heirs. Allah revealed Surah al-Kawthar—promising him eternal abundance and a global Ummah.",
      kind: "figure",
      id: "qasim-and-abdullah",
      cta: "Read Their Story"
    },
    {
      badge: "Preservation of the Quran",
      title: "From Scattered Parchments to One Mushaf",
      text: "After scores of Quran memorizers fell at the Battle of Yamamah (12 AH), Caliph Abu Bakr (RA) entrusted chief scribe Zayd ibn Thabit (RA) to compile every verse into one verified volume.",
      kind: "figure",
      id: "zayd-ibn-thabit",
      cta: "Read Zayd ibn Thabit's Profile"
    },
    {
      badge: "Peace & Unity",
      title: "The Young Caliph Who Chose Peace Over a Throne",
      text: "In 41 AH, Imam al-Hasan ibn Ali (RA) voluntarily stepped down from the caliphate to spare tens of thousands of Muslim lives—fulfilling his grandfather's ﷺ prophecy in 'The Year of Unity'.",
      kind: "figure",
      id: "hasan-ibn-ali",
      cta: "Read Imam al-Hasan's Biography"
    },
    {
      badge: "Father → Son Knowledge",
      title: "2,630 Hadiths & Walking in the Prophet's Footsteps",
      text: "Abdullah ibn Umar (RA) loved the Sunnah so deeply that during travel he would even pause to pray in the exact spots where Prophet Muhammad ﷺ once rested.",
      kind: "figure",
      id: "abdullah-ibn-umar",
      cta: "Read Ibn Umar's Story"
    },
    {
      badge: "First Written Hadith Scroll",
      title: "Al-Sahifah al-Sadiqah — Early Hadith Writing",
      text: "With the Prophet's ﷺ explicit permission ('Write, for by Him in Whose hand is my soul, nothing comes from this mouth except truth'), Abdullah ibn Amr (RA) compiled one of the earliest written Hadith scrolls.",
      kind: "figure",
      id: "abdullah-ibn-amr",
      cta: "Read Abdullah ibn Amr's Profile"
    },
    {
      badge: "Global Civilization",
      title: "World's Oldest University Founded in 859 CE",
      text: "While much of medieval Europe was illiterate, Fatima al-Fihri founded Al-Qarawiyyin in Fez (859 CE) and Córdoba boasted 70+ libraries, street lights, and pioneering surgical science.",
      kind: "era",
      id: "era-05-andalus-western-islam",
      cta: "Explore Al-Andalus Era"
    },
    {
      badge: "Intelligence Hero of Hijrah",
      title: "A Teenage Scout Outside Cave Thawr",
      text: "During the perilous three days Prophet Muhammad ﷺ and Abu Bakr (RA) hid in Cave Thawr, young Abdullah ibn Abi Bakr (RA) listened to Quraysh plans by day and briefed them secretly each night.",
      kind: "figure",
      id: "abdullah-ibn-abi-bakr",
      cta: "Read Abdullah ibn Abi Bakr's Story"
    },
    {
      badge: "Strategic Genius",
      title: "The Persian Idea That Saved Madinah",
      text: "Facing 10,000 coalition soldiers in 5 AH, Salman al-Farsi (RA) suggested digging a defensive trench—a tactic unknown in Arabia—that baffled the siege and protected Madinah.",
      kind: "seerah",
      id: "seerah-11-khandaq",
      cta: "Read Battle of the Trench"
    }
  ];

  const EN_UI = {
    brandTitle: "History Explorer • Sirah & Tarikh",
    brandSubtitle: "Discover Islamic History • Prophet Muhammad ﷺ • Sahabah • Battles & 8 Eras",
    searchPlaceholder: "Ask or search any name, war/ghazwah, waqiya, caliph, or era...",
    keyTermsBtn: "Key Terms",
    heroBtnSearch: "Search",
    tabs: {
      overview: "Home & Guided Path",
      seerah: "Prophet Muhammad ﷺ (Seerah)",
      hadith: "Hadith Library",
      "hadith-narrators": "Sahaba Narrators",
      "hadith-categories": "Hadith Categories",
      "hadith-collections": "Hadith Collections",
      "hadith-bookmarks": "Bookmarked Hadith",
      books: "Islamic History Books (اسلامی تاریخی کتب)",
      "book-notes": "My Notes (میرے نوٹس)",
      wars: "Battles & Wars (Ghazwat)",
      sahaba: "Sahabah (Companions)",
      sons: "Sons & Family Trees",
      eras: "1,400-Year History (Eras)",
      bookmarks: "Saved & History",
      quiz: "Knowledge Quiz"
    },
    heroKicker: "Complete Guided Islamic Historical Encyclopedia",
    heroHeading: "History Explorer",
    heroDesc:
      "Discover the rich history of Islam — Prophet Muhammad ﷺ, the Sahabah, their sons, decisive Ghazwat, and 1,400 years of civilization.",
    heroStatsLabels: [
      "Full Biographies",
      "Seerah Chapters",
      "Battles & Wars",
      "Sons & Tabi'un",
      "Civilizational Eras"
    ],
    heroBtnProphet: "Read Prophet Muhammad ﷺ Profile",
    heroBtnWars: "Battles & Wars History",
    heroBtnEras: "1,400-Year Timeline",
    heroBtnGem: "✨ Surprise Me with a Story",
    quickTopicsLabel: "Try these topics:",
    quickPills: {
      "prophet-muhammad": "🕌 Life of Prophet ﷺ",
      "abu-bakr-al-siddiq": "📖 Abu Bakr (RA)",
      "umar-ibn-al-khattab": "📖 Umar al-Faruq (RA)",
      "ali-ibn-abi-talib": "📖 Ali ibn Abi Talib (RA)",
      Badr: "⚔ Battle of Badr",
      Baghdad: "🏛 Islamic Golden Age",
      Jerusalem: "🕌 Jerusalem"
    },
    guidedEyebrow: "Step-by-Step Guided Roadmap",
    guidedTitle: "Complete History in 6 Easy Steps",
    guidedSubtitle:
      "New to Islamic history or studying deeply? Follow this chronological path from Makkah to today. Your reading progress saves automatically.",
    guidedProgressLabel: "Guided Core Progress",
    guidedReadWord: "read",
    guidedSteps: [
      {
        title: "Meet Prophet Muhammad ﷺ",
        desc: "Start with his complete life overview, noble character, and household.",
        ctaDone: "Review Biography →",
        ctaTodo: "Read Biography →",
        minRead: "10 min read",
        doneLabel: "✓ Completed"
      },
      {
        title: "15-Chapter Seerah Story",
        desc: "Follow his 23-year mission chronologically from Cave Hira to Arafat.",
        ctaDone: "Continue Chapters →",
        ctaTodo: "Open Seerah →",
        unit: "chapters"
      },
      {
        title: "Battles & Wars (Ghazwat)",
        desc: "Explore Badr, Uhud, Khandaq, Yarmouk, Qadisiyyah & Constantinople maps.",
        ctaDone: "Explore Battles →",
        ctaTodo: "Read Battles →",
        unit: "battles"
      },
      {
        title: "The 4 Caliphs & Sahabah",
        desc: "See how Abu Bakr, Umar, Uthman & Ali (RA) preserved the Quran & state.",
        ctaDone: "Meet the Caliphs →",
        ctaTodo: "Meet the Caliphs →",
        unit: "Caliphs"
      },
      {
        title: "Sons & Family Trees",
        desc: "Trace how Ibn Umar, Hasan & Husayn, and Ibn Abbas carried the torch.",
        ctaDone: "Trace Lineages →",
        ctaTodo: "Trace Lineages →",
        unit: "read"
      },
      {
        title: "1,400 Years of Eras",
        desc: "Journey across Damascus, Baghdad, Al-Andalus, Jerusalem & Istanbul.",
        ctaDone: "Explore 8 Eras →",
        ctaTodo: "Explore 8 Eras →",
        unit: "eras"
      }
    ],
    tourStart: "Start Guided Journey: Prophet Muhammad ﷺ",
    tourContinueSeerah: "Continue Journey: Seerah Ch.",
    tourContinueCaliph: "Continue Journey:",
    tourContinueEra: "Continue Journey: Era",
    tourReview: "Review Seerah from Chapter 1",
    glossaryPreviewEyebrow: "Easy Understanding",
    glossaryPreviewTitle: "Essential Terms at a Glance",
    glossaryFullBtn: "Full Study Guide →",
    miniGlossary: [
      "<strong>Seerah</strong> &mdash; Life story of Prophet Muhammad ﷺ",
      "<strong>Sahabah (RA)</strong> &mdash; Companions who saw &amp; believed in him",
      "<strong>Tabi'un</strong> &mdash; Next generation taught by the Sahabah",
      "<strong>Ahl al-Bayt</strong> &mdash; Noble household of the Prophet ﷺ",
      "<strong>1 AH (622 CE)</strong> &mdash; Start of Islamic Hijri calendar",
      "<strong>Ashara Mubashara</strong> &mdash; 10 Sahabah promised Paradise"
    ],
    spotlightEyebrow: "Curated Explorations",
    spotlightHeading: "Jump Straight Into a Theme",
    landmarkEyebrow: "Illustrated Historic Centers",
    landmarkHeading: "Explore Islam's Great Cities & Sanctuaries",
    spotlights: [
      {
        tag: "The Final Messenger ﷺ",
        title: "Prophet Muhammad ﷺ",
        desc: "Read his complete life story, role as Mercy to the Worlds, wives, children & 15 chronological chapters.",
        cta: "Open Biography →"
      },
      {
        tag: "Al-Khulafa al-Rashidun",
        title: "The Four Caliphs",
        desc: "Abu Bakr, Umar, Uthman & Ali (RA) — how they preserved the Quran, justice, and unity after 11 AH.",
        cta: "Meet the Caliphs →"
      },
      {
        tag: "Father → Son Legacy",
        title: "Sons of the Sahabah",
        desc: "Trace how Abdullah ibn Umar, Hasan & Husayn, Ibn Abbas, Urwah, and Usama ibn Zayd carried Islam forward.",
        cta: "Explore Descendants →"
      },
      {
        tag: "1,400 Years of Civilization",
        title: "Muslim World Timeline",
        desc: "From Madinah and Damascus to Baghdad's House of Wisdom, Al-Andalus, Jerusalem, and the Ottoman era.",
        cta: "View All 8 Eras →"
      }
    ],
    dirEyebrow: "Complete Directory",
    dirHeading: "Browse All Historical Figures",
    dirDesc: "Click any card to read their full biography, role in Islam, and interactive visual family tree.",
    overviewFilters: {
      all: "All Figures",
      "prophet-family": "Prophet & Ahl al-Bayt",
      caliph: "Caliphs",
      sahabi: "Sahabah",
      son: "Sons & Tabi'un"
    },
    seerahBannerPill: "The Final Messenger ﷺ",
    seerahBannerTitle: "Complete Chronological Seerah of Prophet Muhammad ﷺ",
    seerahBannerDesc:
      "Born in Makkah in the Year of the Elephant (570 CE) and passing in Madinah in 11 AH (632 CE), his 23-year mission transformed humanity spiritually, morally, socially, and legally. Read chapter by chapter below, or open his full biographical profile and noble family.",
    seerahOpenProfile: "Open Full Profile ﷺ",
    seerahReadCh1: "Read Chapter 1 →",
    seerahFamilyStripTitle: "Prophet Muhammad ﷺ — Noble Household (Click any name to read)",
    seerahChaptersEyebrow: "Read Like a Book",
    seerahChaptersTitle: "Chronological Seerah Chapters",
    seerahChaptersDesc:
      "Click any chapter to read the complete narrative, key lessons, and Sahabah involved—with Next/Previous chapter controls inside.",
    seerahPhaseArc: {
      all: { title: "Complete Journey", dates: "15 Chapters (570 – 632 CE)" },
      "Pre-Prophethood": { title: "1. Pre-Prophethood", dates: "Ch. 1–3 • 570–610 CE" },
      "Makkan Era": { title: "2. Makkan Era", dates: "Ch. 4–7 • 610–622 CE" },
      "Madinan Era": { title: "3. Madinan Era", dates: "Ch. 8–15 • 1–11 AH" }
    },
    seerahFilters: {
      all: "All Phases",
      "Pre-Prophethood": "Pre-Prophethood (570–610 CE)",
      "Makkan Era": "Makkan Era (1–13 BH)",
      "Madinan Era": "Madinan Era (1–11 AH)"
    },
    sahabaEyebrow: "Companions of the Prophet ﷺ",
    sahabaHeading: "The Noble Sahabah",
    sahabaDesc:
      "While over 100,000 companions met the Prophet ﷺ, this encyclopedia preserves in-depth biographies of key Companions across every sphere—each linked directly to their sons and descendants.",
    sahabaFilters: {
      all: "All Sahabah",
      "Rightly Guided Caliphs": "Rightly Guided Caliphs",
      "Ashara Mubashara": "Ashara Mubashara (10 Promised Paradise)",
      "Ahl al-Bayt": "Ahl al-Bayt & Mothers of Believers",
      Muhajirun: "Muhajirun (Emigrants)",
      Ansar: "Ansar (Helpers of Madinah)",
      Commanders: "Military Commanders",
      Scholars: "Scholars, Scribes & Narrators",
      Sahabiyat: "Female Companions (Sahabiyat)"
    },
    sonsEyebrow: "The Next Generation",
    sonsHeading: "Sons & Family Trees of the Sahabah",
    sonsDesc:
      "Discover how the children of the Prophet ﷺ and his Companions served Islam as Hadith masters, jurists, peacemakers, martyrs, and governors. Explore the interactive lineage chains below or open any biography.",
    lineageChainsEyebrow: "Interactive Father → Son → Grandson Chains",
    lineageChainsTitle: "Trace Major Families at a Glance",
    lineageChainsHint: "Click any person in a family chain to open their story",
    sonsFilters: {
      all: "All Sons & Descendants",
      Prophet: "Prophet's ﷺ Children & Grandsons",
      Khulafa: "Sons of the 4 Caliphs",
      Ashara: "Sons of Ashara & Commanders",
      Scholars: "Great Tabi'un Scholars"
    },
    erasEyebrow: "1,400+ Years of Civilization",
    erasHeading: "Full History of Muslim Civilization (570 CE – Present)",
    erasDesc:
      "Explore the complete historical arc across Caliphates, Sultanates, Scientific Golden Ages, and modern resilience. Click any era in the ribbon or timeline to read its turning points, milestones, and legacy.",
    eraRibbonTitle: "1,400-Year Timeline Overview — Click Any Era to Open",
    warsEyebrow: "Ghazwat, Conquests & Defining Battles",
    warsHeading: "Complete Islamic War History & Waqiyat",
    warsDesc:
      "Read the complete waqiya (story) of every major battle from Badr and Uhud to Yarmouk, Al-Qadisiyyah, Hattin, Ain Jalut, and Constantinople—including causes, commanders, forces, turning points, and lessons.",
    warsFilters: {
      all: "All 18 Battles & Wars",
      "Prophetic Ghazwat": "Prophetic Ghazwat (2–9 AH)",
      "Rashidun Conquests": "Rashidun Conquests (11–34 AH)",
      "Classical Islamic Battles": "Classical Islamic Battles (61 AH – 1453 CE)"
    },
    searchDropdown: {
      groupWars: "Battles & Wars (Full Waqiya)",
      groupFigures: "Historical Figures (Prophet, Sahabah & Sons)",
      groupSeerah: "Seerah Chapters",
      groupEras: "Historical Eras",
      openFullWaqiya: "Full Waqiya →",
      noResults: "No matching waqiya or biography found — try another name, battle, or era.",
      viewAllHint: "Click any result to open its complete story immediately"
    },
    bookmarksEyebrow: "Personal Reading List",
    bookmarksHeading: "Saved Profiles & Chapters",
    bookmarksDesc: "Profiles, Seerah chapters, and historical eras you have saved for study and reflection.",
    bookmarksEmpty:
      "You haven't saved any profiles or chapters yet. Click 'Save' inside any profile, chapter, or era to bookmark it.",
    history: {
      eyebrow: "Recent Activity",
      heading: "🕒 Your History",
      desc: "Here are your recent searches and opened topics:",
      clearAll: "Clear All",
      openBtn: "Open ↗",
      deleteBtn: "Delete",
      empty: "No history recorded yet. Search for any person, battle, or era to explore."
    },
    states: {
      emptyHeader: "Empty State",
      emptyTitle: "No Results Yet",
      goHome: "Go Home",
      loadingHeader: "Loading State",
      loadingTitle: "Searching...",
      loadingSub: "Please wait while we gather the historical record.",
      errorHeader: "Error State",
      errorTitle: "Something Went Wrong!",
      tryAgain: "Try Again",
      whyMattersTitle: "Why it Matters?",
      timelineBoxTitle: "Timeline of Important Dates",
      keyPeopleBoxTitle: "Key People",
      sourceDisclaimer: "Compiled from classical sources (Ibn Hisham, Al-Tabari, Ibn Kathir, Al-Bukhari & Muslim) — verify historical citations seamlessly."
    },
    quiz: {
      eyebrow: "Test Your Understanding",
      heading: "Islamic History Knowledge Quiz",
      desc: "Challenge yourself with verified bilingual questions across Seerah, Ghazwat, Sahabah, and the 8 Historical Eras.",
      topics: {
        all: "All Topics",
        seerah: "Seerah (Prophet ﷺ)",
        wars: "Battles & Wars",
        sahaba: "Sahabah & Scholars",
        eras: "1,400-Year Eras"
      },
      questionsLbl: "Questions:",
      startBtn: "Start New Quiz",
      submitBtn: "Submit Answers & Grade",
      scoreTitle: "Quiz Result",
      historyTitle: "Recent Quiz Attempts (Server Synced)",
      emptyHistory: "No quiz attempts recorded yet. Click Start New Quiz above!",
      openLesson: "Read Full Story / Waqiya →"
    },
    hadith: {
      eyebrow: "Authentic Sunnah & Narrators",
      heading: "Explore the Hadith of Prophet Muhammad ﷺ",
      subtitle: "Learn the teachings, wisdom and Sunnah of Prophet Muhammad ﷺ through authentic Hadith.",
      searchPlaceholder: "Search by Hadith wording, narrator, topic, or reference number (e.g. Bukhari 8, Patience)...",
      arabicFocusLabel: "Arabic Reading Mode",
      resetFilters: "Reset Filters",
      dailyBadge: "Featured Hadith of the Day",
      narratorsEyebrow: "Al-Mukthirun (Foremost Transmitters)",
      narratorsHeading: "Explore the Seven Major Sahaba Narrators",
      narratorsSubtitle:
        "Traditional attributed narration counts reflect repeated transmission chains (isnad routes) across classical compilations—distinct from unique authentic Hadith totals.",
      viewHadithBtn: "View Hadith",
      readBioBtn: "Read Biography",
      collectionsEyebrow: "Al-Kutub al-Sittah",
      collectionsHeading: "Browse Major Hadith Collections",
      collectionsSubtitle: "Select any major Hadith compilation to study verified narrations from that source.",
      categoriesEyebrow: "Study by Theme",
      categoriesHeading: "Hadith Categories",
      resultsEyebrow: "Verified Collection",
      resultsHeading: "Authentic Hadith Library",
      viewAll: "All Verified Hadith",
      viewFavs: "Saved Favourites",
      viewRecent: "Recently Viewed",
      hadithWord: "Hadith",
      audioListen: "🔊 Listen",
      audioStop: "⏹ Stop",
      shareBtn: "Share / Copy",
      copiedToast: "✓ Hadith & reference copied to clipboard",
      verifyHeading: "Verify Original Reference & Authenticity",
      explanationHeading: "Easy Student Explanation",
      urduHeading: "Urdu Translation (اردو ترجمہ)",
      englishHeading: "English Translation",
      arabicHeading: "Original Arabic Text",
      gradeLbl: "Authenticity Grade",
      narratorLbl: "Narrator (Sahabi)",
      collectionLbl: "Collection",
      refLbl: "Reference Number",
      earlyLifeHeading: "Early Life",
      prophetRelHeading: "Relationship with Prophet Muhammad ﷺ",
      knowledgeHeading: "Knowledge, Teachings & Attributed Count Note",
      narratedListHeading: "Verified Hadith Narrated by This Sahabi",
      colRefsHeading: "Primary Hadith Collection References",
      navLibrary: "Hadith Library",
      navNarrators: "Sahaba Narrators (7)",
      navCategories: "Categories (12)",
      navCollections: "Collections (6 Books)",
      navBookmarks: "Bookmarked Hadith",
      heroBtnHadith: "Hadith Library",
      heroBtnNarrators: "7 Sahaba Narrators",
      homeStripEyebrow: "Authentic Prophetic Traditions",
      homeStripHeading: "Hadith Library & Seven Major Sahaba Narrators",
      homeScreenTags: ["Screen 1", "Screen 2", "Screen 5", "Screen 6", "Screen 7"],
      homeScreenTitles: [
        "Hadith Library",
        "Sahaba Narrators (7)",
        "Hadith Categories (12)",
        "Hadith Collections (6 Books)",
        "Bookmarked Hadith"
      ],
      homeScreenDescs: [
        "Featured Hadith of the Day, full search by wording, narrator or reference, Urdu/English & Arabic mode.",
        "Abu Hurairah, Ibn Umar, Anas, Aisha, Ibn Abbas, Jabir & Abu Sa'id (RA) with attributed counts & biographies.",
        "Browse Salah, Fasting, Zakat, Hajj, Knowledge, Good Manners, Patience, Charity, Family & Akhirah.",
        "Explore Sahih al-Bukhari, Sahih Muslim, Sunan Abu Dawood, Tirmidhi, an-Nasa'i & Ibn Majah.",
        "Your saved favourite Hadith and recently viewed narrations ready for quick revision and audio playback."
      ],
      homeScreenCtas: [
        "Open Hadith Library →",
        "Explore 7 Narrators →",
        "Browse Categories →",
        "Browse Collections →",
        "Open Bookmarked Hadith →"
      ],
      screenCatResultsHeading: "Hadith in Selected Category",
      screenColResultsHeading: "Hadith in Selected Book",
      screenBmEyebrow: "Personal Hadith Study List",
      screenBmHeading: "Bookmarked Hadith & Recent Reading",
      screenBmSubtitle: "Your saved favourite Hadith and recently viewed narrations synced for quick study, listening, and review.",
      screenBmSavedTitle: "★ Saved Favourite Hadith",
      screenBmRecentTitle: "🕒 Recently Viewed Hadith",
      noSavedHadith: "No Hadith bookmarked yet. Click the ☆ button on any Hadith card or inside Hadith Details to save it here.",
      noRecentHadith: "No Hadith viewed yet. Open any Hadith card to read its details and it will appear here automatically."
    },
    notes: {
      heading: "Personal Study Notes & Reflections",
      placeholder: "Write your key takeaway, reflection, or study note on this chapter or biography...",
      saveBtn: "Save Reflection",
      deleteBtn: "Delete",
      empty: "No study notes yet for this entry.",
      savedToast: "✓ Study reflection saved"
    },
    account: {
      btnLabel: "Study Account",
      offlineLabel: "Offline Mode",
      syncedLabel: "Server Synced",
      guestTitle: "Guest Study Vault (Synced to Node.js DB)",
      signedInTitle: "Signed-In Study Account",
      registerTab: "Create Account",
      loginTab: "Sign In",
      logoutBtn: "Sign Out",
      trendingTitle: "Popular Search Topics (Server Analytics)"
    },
    modal: {
      back: "← Back to Search",
      markRead: "✓ Mark Read",
      markedRead: "✓ Read",
      save: "☆ Save",
      saved: "★ Saved",
      prevStart: "← Start",
      nextEnd: "End",
      roleHeading: "Role & Significance for Islam",
      bioHeading: "Full Historical Biography",
      contribHeading: "Key Contributions to the Ummah",
      eventsHeading: "Defining Battles & Life Timeline",
      quoteHeading: "Memorable Words & Narrations",
      familyHeading: "Interactive Family Tree (Click any highlighted person)",
      parents: "Parents",
      subjectSpouses: "Subject & Spouses",
      children: "Sons, Daughters & Descendants",
      fatherTag: "Father",
      motherTag: "Mother",
      spouseTag: "Spouse",
      childTag: "Child",
      noParents: "Parents not recorded",
      noChildren: "No surviving children / none recorded",
      chapterSummary: "Chapter Summary",
      chapterNarrative: "Detailed Historical Narrative",
      chapterLessons: "Key Lessons & Wisdom",
      chapterFigures: "Key Figures in This Chapter",
      eraOverview: "Era Overview",
      eraTurningPoint: "Defining Turning Point:",
      eraChronology: "Era Chronology at a Glance",
      eraNarrative: "Historical Narrative",
      eraAchievements: "Defining Contributions & Civilization Highlights",
      eraWhyMatters: "Why This Era Matters Today",
      eraFigures: "Key Figures Linked to This Era",
      warCause: "Cause & Historical Context",
      warWaqiya: "Complete Waqiya (Full Story & Tactics)",
      warTurningPoints: "Key Turning Points",
      warLessons: "Strategic & Spiritual Lessons",
      warFigures: "Key Sahabah & Commanders Involved",
      warDateLbl: "Date",
      warLocLbl: "Location",
      warCmdLbl: "Commanders",
      warForcesLbl: "Forces",
      warOutcomeLbl: "Outcome",
      warLabel: "Battle / Ghazwah",
      warsWord: "battles",
      jumpRole: "Role in Islam",
      jumpBio: "Full Biography",
      jumpContrib: "Contributions",
      jumpEvents: "Key Timeline",
      jumpFamily: "Family Tree",
      minRead: "min read",
      fullHistoryLink: "Full History →",
      viewProfile: "View Profile",
      biographyLink: "Biography",
      chapterLabel: "Seerah Chapter",
      eraLabel: "Era",
      ofWord: "of",
      shownWord: "shown",
      companionsWord: "companions",
      descendantsWord: "descendants",
      readWord: "read",
      chaptersWord: "chapters",
      erasWord: "eras",
      noMatches: "No matching records found. Try clearing your search or changing filters."
    },
    footerLine1:
      "<strong>Sirah &amp; Tarikh Encyclopedia</strong> &mdash; Compiled from classical Islamic historiography (Ibn Hisham, Al-Tabari, Ibn Sa'd, Ibn Kathir, Al-Dhahabi, Sahih al-Bukhari &amp; Sahih Muslim).",
    footerLine2:
      "Tip: Use <strong>&larr; / &rarr;</strong> arrow keys inside any chapter or biography to flip seamlessly, or click any family tree node to trace lineages.",
    lineageChains: [
      "Prophetic Household (Ahl al-Bayt)",
      "House of Abu Bakr al-Siddiq (RA)",
      "House of Umar al-Faruq (RA)",
      "House of Al-Zubayr & Asma (RA)",
      "House of Uthman ibn Affan (RA)",
      "Banu Hashim & Companions' Sons"
    ],
    studyGuide: {
      pill: "Beginner-Friendly Study Guide",
      title: "How to Read Islamic History Simply",
      subtitle: "Essential terms, calendar basics, and the 4-layer structure of our complete history.",
      layersHeading: "The Big Picture in 4 Simple Layers",
      layers: [
        "<strong>Layer 1 — The Prophetic Age (570–632 CE):</strong> Prophet Muhammad ﷺ receives the Quran in Makkah and builds a just community in Madinah (15 Seerah Chapters).",
        "<strong>Layer 2 — The Companions / Sahabah (632–661 CE):</strong> Abu Bakr, Umar, Uthman & Ali (RA) preserve the Quran, establish justice, and carry Islam outward.",
        "<strong>Layer 3 — Sons &amp; Tabi'un (650–750 CE):</strong> Children of the Companions—like Ibn Umar, Ibn Abbas, Urwah, Qasim, and Ali Zayn al-Abidin—preserve Hadith, Law, and Seerah.",
        "<strong>Layer 4 — Global Civilization (750 CE – Today):</strong> Baghdad's Golden Age, Al-Andalus, Salahuddin & Mamluks, Ottomans & Mughals, and today's 2-billion-strong Ummah."
      ],
      termsHeading: "Essential Key Terms",
      terms: [
        {
          term: "Seerah (السِّيرَةُ)",
          def: "The biography and chronological life journey of Prophet Muhammad ﷺ from his birth in Makkah (570 CE) to his passing in Madinah (632 CE / 11 AH)."
        },
        {
          term: "Sahabah (الصَّحَابَةُ)",
          def: "The Companions of Prophet Muhammad ﷺ—those who met him as believers and died upon faith. We say (RA) — 'May Allah be pleased with them'."
        },
        {
          term: "Tabi'un (التَّابِعُونَ)",
          def: "The Successors—the blessed next generation (including many sons and daughters of the Sahabah) who learned directly from the Companions."
        },
        {
          term: "Ahl al-Bayt (أَهْلُ الْبَيْتِ)",
          def: "The noble household and family of Prophet Muhammad ﷺ, including his wives (Mothers of the Believers), Fatimah, Ali, Hasan, and Husayn (RA)."
        },
        {
          term: "Muhajirun & Ansar",
          def: "Muhajirun were the early Muslims who migrated from Makkah; Ansar ('Helpers') were the Madinan believers who welcomed and shared everything with them."
        },
        {
          term: "Hijri Calendar (BH / AH)",
          def: "The Islamic lunar calendar begins at the Hijrah (migration to Madinah in 622 CE = 1 AH). 'BH' means Before Hijrah; 'AH' means After Hijrah."
        },
        {
          term: "Ashara Mubashara",
          def: "Ten distinguished Companions explicitly promised Paradise by name in one famous Prophetic narration (led by the 4 Caliphs, Talhah, Zubayr, Abdur-Rahman, Sa'd, Sa'id, and Abu Ubaydah)."
        },
        {
          term: "Caliphate & Shura",
          def: "Khalifah ('Successor') is the political & moral guardian of the Muslim community after the Prophet ﷺ. Shura means mutual consultation in choosing leadership and making decisions."
        }
      ],
      ctaHeading: "Ready to Start Reading?",
      cta1: "Read Prophet Muhammad ﷺ →",
      cta2: "Start Seerah Chapter 1 →",
      cta3: "Read Era 1 →"
    }
  };

  // App State
  const state = {
    activeTab: "overview",
    searchQuery: "",
    overviewFilter: "all",
    seerahPeriod: "all",
    sahabaCat: "all",
    sonsLineage: "all",
    warPeriod: "all",
    ddActiveIndex: -1,
    bookmarks: loadList(STORAGE_BOOKMARKS),
    readItems: loadList(STORAGE_READ),
    recentHistory: loadList(STORAGE_RECENT_HISTORY),
    recentHadith: loadList(STORAGE_RECENT_HADITH),
    hadithSearch: "",
    hadithNarrator: "all",
    hadithCollection: "all",
    hadithCategory: "all",
    hadithPersonalView: "all",
    hadithArabicFocus: false,
    speakingHadithId: null,
    fontSize: loadSetting(STORAGE_FONT, "md"),
    lang: loadSetting(STORAGE_LANG, "en"),
    gemIndex: 0,
    modalHistory: [],
    currentModalItem: null
  };

  // DOM Elements
  const els = {
    brandHome: document.getElementById("brandHome"),
    searchBoxContainer: document.getElementById("searchBoxContainer"),
    globalSearch: document.getElementById("globalSearch"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    searchDropdown: document.getElementById("searchDropdown"),
    heroSearchBtn: document.getElementById("heroSearchBtn"),
    heroSearchBtnLabel: document.getElementById("heroSearchBtnLabel"),
    recentHistoryPanel: document.getElementById("recentHistoryPanel"),
    recentHistoryList: document.getElementById("recentHistoryList"),
    clearHistoryBtn: document.getElementById("clearHistoryBtn"),
    studyGuideBtn: document.getElementById("studyGuideBtn"),
    studyGuideBtnLabel: document.getElementById("studyGuideBtnLabel"),
    accountBtn: document.getElementById("accountBtn"),
    accountBtnLabel: document.getElementById("accountBtnLabel"),
    syncStatusDot: document.getElementById("syncStatusDot"),
    authModal: document.getElementById("authModal"),
    authModalBreadcrumb: document.getElementById("authModalBreadcrumb"),
    authModalBody: document.getElementById("authModalBody"),
    authModalCloseBtn: document.getElementById("authModalCloseBtn"),
    quizTopicFilter: document.getElementById("quizTopicFilter"),
    quizCountSelect: document.getElementById("quizCountSelect"),
    quizCountText: document.getElementById("quizCountText"),
    startQuizBtn: document.getElementById("startQuizBtn"),
    quizArena: document.getElementById("quizArena"),
    quizHistoryContainer: document.getElementById("quizHistoryContainer"),
    openGlossaryFromHomeBtn: document.getElementById("openGlossaryFromHomeBtn"),
    themeToggle: document.getElementById("themeToggle"),
    themeIcon: document.getElementById("themeIcon"),
    fullscreenToggle: document.getElementById("fullscreenToggle"),
    fullscreenIcon: document.getElementById("fullscreenIcon"),
    mainTabs: document.getElementById("mainTabs"),
    menuToggleBtn: document.getElementById("menuToggleBtn"),
    closeDrawerBtn: document.getElementById("closeDrawerBtn"),
    appNavDrawer: document.getElementById("appNavDrawer"),
    navDrawerBackdrop: document.getElementById("navDrawerBackdrop"),
    activeSectionBadge: document.getElementById("activeSectionBadge"),
    activeSectionLabel: document.getElementById("activeSectionLabel"),
    drawerMenuHeading: document.getElementById("drawerMenuHeading"),
    heroStats: document.getElementById("heroStats"),
    startGuidedTourBtn: document.getElementById("startGuidedTourBtn"),
    startGuidedTourLabel: document.getElementById("startGuidedTourLabel"),
    randomGemBtn: document.getElementById("randomGemBtn"),
    searchBanner: document.getElementById("searchBanner"),
    searchSummaryText: document.getElementById("searchSummaryText"),
    searchQuickTabs: document.getElementById("searchQuickTabs"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),
    guidedOverallProgress: document.getElementById("guidedOverallProgress"),
    guidedStepsGrid: document.getElementById("guidedStepsGrid"),
    didYouKnowCard: document.getElementById("didYouKnowCard"),
    landmarkGallerySection: document.getElementById("landmarkGallerySection"),
    landmarkGalleryGrid: document.getElementById("landmarkGalleryGrid"),
    overviewCountPill: document.getElementById("overviewCountPill"),
    overviewRoleFilter: document.getElementById("overviewRoleFilter"),
    overviewGrid: document.getElementById("overviewGrid"),
    seerahPhaseArc: document.getElementById("seerahPhaseArc"),
    seerahFamilyStrip: document.getElementById("seerahFamilyStrip"),
    seerahProgressPill: document.getElementById("seerahProgressPill"),
    seerahPeriodFilter: document.getElementById("seerahPeriodFilter"),
    seerahTimeline: document.getElementById("seerahTimeline"),
    sahabaCountPill: document.getElementById("sahabaCountPill"),
    sahabaCategoryFilter: document.getElementById("sahabaCategoryFilter"),
    sahabaGrid: document.getElementById("sahabaGrid"),
    lineageChainsGrid: document.getElementById("lineageChainsGrid"),
    sonsCountPill: document.getElementById("sonsCountPill"),
    sonsFatherFilter: document.getElementById("sonsFatherFilter"),
    sonsGrid: document.getElementById("sonsGrid"),
    eraRibbon: document.getElementById("eraRibbon"),
    erasProgressPill: document.getElementById("erasProgressPill"),
    erasTimeline: document.getElementById("erasTimeline"),
    warsCountPill: document.getElementById("warsCountPill"),
    warsPeriodFilter: document.getElementById("warsPeriodFilter"),
    warsGrid: document.getElementById("warsGrid"),
    hadithSearchInput: document.getElementById("hadithSearchInput"),
    hadithArabicFocusBtn: document.getElementById("hadithArabicFocusBtn"),
    hadithArabicFocusLabel: document.getElementById("hadithArabicFocusLabel"),
    resetHadithFiltersBtn: document.getElementById("resetHadithFiltersBtn"),
    hadithAccuracyNote: document.getElementById("hadithAccuracyNote"),
    hadithOfDayBox: document.getElementById("hadithOfDayBox"),
    hadithNarratorsGrid: document.getElementById("hadithNarratorsGrid"),
    hadithCollectionsGrid: document.getElementById("hadithCollectionsGrid"),
    hadithCategoriesGrid: document.getElementById("hadithCategoriesGrid"),
    hadithPersonalViewFilter: document.getElementById("hadithPersonalViewFilter"),
    hadithActiveFiltersBar: document.getElementById("hadithActiveFiltersBar"),
    hadithCardsGrid: document.getElementById("hadithCardsGrid"),
    hadithCountPill: document.getElementById("hadithCountPill"),
    hadithFavCount: document.getElementById("hadithFavCount"),
    hadithRecentCount: document.getElementById("hadithRecentCount"),
    hadithDrawerFavBadge: document.getElementById("hadithDrawerFavBadge"),
    screenNarratorsAccuracy: document.getElementById("screenNarratorsAccuracy"),
    screenNarratorsGrid: document.getElementById("screenNarratorsGrid"),
    screenCategoriesGrid: document.getElementById("screenCategoriesGrid"),
    screenCategoriesHadithGrid: document.getElementById("screenCategoriesHadithGrid"),
    screenCatCountPill: document.getElementById("screenCatCountPill"),
    screenCollectionsGrid: document.getElementById("screenCollectionsGrid"),
    screenCollectionsHadithGrid: document.getElementById("screenCollectionsHadithGrid"),
    screenColCountPill: document.getElementById("screenColCountPill"),
    screenBookmarkedHadithGrid: document.getElementById("screenBookmarkedHadithGrid"),
    screenBmCountPill: document.getElementById("screenBmCountPill"),
    screenRecentHadithGrid: document.getElementById("screenRecentHadithGrid"),
    bookmarksGrid: document.getElementById("bookmarksGrid"),
    bookmarkCount: document.getElementById("bookmarkCount"),
    detailModal: document.getElementById("detailModal"),
    modalProgressBar: document.getElementById("modalProgressBar"),
    modalBackBtn: document.getElementById("modalBackBtn"),
    modalBreadcrumb: document.getElementById("modalBreadcrumb"),
    modalReadBtn: document.getElementById("modalReadBtn"),
    modalBookmarkBtn: document.getElementById("modalBookmarkBtn"),
    modalCloseBtn: document.getElementById("modalCloseBtn"),
    modalBody: document.getElementById("modalBody"),
    modalFooterNav: document.getElementById("modalFooterNav"),
    modalPrevItemBtn: document.getElementById("modalPrevItemBtn"),
    modalFooterPosition: document.getElementById("modalFooterPosition"),
    modalNextItemBtn: document.getElementById("modalNextItemBtn"),
    backToTopBtn: document.getElementById("backToTopBtn"),
    toastNotice: document.getElementById("toastNotice")
  };

  /* =========================================================
     LANGUAGE & LOCALIZATION HELPERS
     ========================================================= */
  function t() {
    if (state.lang === "ur" && UR_DB.ui && UR_DB.ui.brandTitle) {
      return UR_DB.ui;
    }
    return EN_UI;
  }

  function localizeCategory(cat) {
    if (state.lang === "ur") return CAT_UR[cat] || cat;
    return cat;
  }

  function localizeFigure(fig) {
    if (!fig || state.lang !== "ur") return fig;
    const tr = UR_DB.figures && UR_DB.figures[fig.id];
    if (!tr) return fig;
    return Object.assign({}, fig, tr);
  }

  function localizeSeerah(ch) {
    if (!ch || state.lang !== "ur") return ch;
    const tr = UR_DB.seerah && UR_DB.seerah[ch.id];
    if (!tr) return ch;
    return Object.assign({}, ch, tr);
  }

  function localizeEra(era) {
    if (!era || state.lang !== "ur") return era;
    const tr = UR_DB.eras && UR_DB.eras[era.id];
    if (!tr) return era;
    return Object.assign({}, era, tr);
  }

  function localizeWar(war) {
    if (!war || state.lang !== "ur") return war;
    const tr = UR_DB.wars && UR_DB.wars[war.id];
    if (!tr) return war;
    return Object.assign({}, war, tr);
  }

  function localizePersonName(personObj) {
    if (!personObj) return "";
    if (state.lang === "ur" && personObj.id && figuresById.has(personObj.id)) {
      return localizeFigure(figuresById.get(personObj.id)).name;
    }
    return personObj.name;
  }

  function applyStaticUiStrings() {
    const ui = t();
    const isUr = state.lang === "ur";

    document.querySelector(".brand-title").textContent = ui.brandTitle;
    document.querySelector(".brand-subtitle").textContent = ui.brandSubtitle;
    els.globalSearch.placeholder = ui.searchPlaceholder;
    if (els.studyGuideBtnLabel) els.studyGuideBtnLabel.textContent = ui.keyTermsBtn;

    document.querySelectorAll(".nav-tab").forEach((btn) => {
      const tab = btn.dataset.tab;
      const firstSpan = btn.querySelector("span:first-of-type");
      if (firstSpan && ui.tabs[tab]) firstSpan.textContent = ui.tabs[tab];
    });
    if (els.activeSectionLabel && ui.tabs[state.activeTab]) {
      els.activeSectionLabel.textContent = ui.tabs[state.activeTab];
    }
    if (els.drawerMenuHeading) {
      els.drawerMenuHeading.textContent = isUr ? "ایپ مینو" : "App Menu";
    }
    const drawerGuideBtn = document.querySelector("[data-drawer-guide]");
    if (drawerGuideBtn) drawerGuideBtn.textContent = isUr ? "📖 اہم اصطلاحات" : "📖 Key Terms";
    const drawerAccountBtn = document.querySelector("[data-drawer-account]");
    if (drawerAccountBtn) drawerAccountBtn.textContent = isUr ? "👤 اکاؤنٹ" : "👤 Account";

    document.querySelector(".hero-kicker").textContent = ui.heroKicker;
    document.querySelector(".hero-heading").textContent = ui.heroHeading;
    document.querySelector(".hero-description").innerHTML = ui.heroDesc;

    const heroBtnProphet = document.querySelector(".hero-quick-actions [data-jump-figure]");
    if (heroBtnProphet) heroBtnProphet.textContent = ui.heroBtnProphet;
    const heroBtnWars = document.querySelector(".hero-quick-actions [data-jump-tab='wars']");
    if (heroBtnWars) heroBtnWars.textContent = ui.heroBtnWars;
    const heroBtnEras = document.querySelector(".hero-quick-actions [data-jump-tab='eras']");
    if (heroBtnEras) heroBtnEras.textContent = ui.heroBtnEras;
    if (els.randomGemBtn) els.randomGemBtn.textContent = ui.heroBtnGem;
    if (els.heroSearchBtnLabel && ui.heroBtnSearch) els.heroSearchBtnLabel.textContent = ui.heroBtnSearch;

    document.querySelector(".quick-topics-label").textContent = ui.quickTopicsLabel;
    document.querySelectorAll("[data-quick-open]").forEach((btn) => {
      const id = btn.dataset.quickOpen;
      if (ui.quickPills[id]) btn.textContent = ui.quickPills[id];
    });
    document.querySelectorAll("[data-quick-search]").forEach((btn) => {
      const q = btn.dataset.quickSearch;
      if (ui.quickPills[q]) btn.textContent = ui.quickPills[q];
    });

    // Guided Journey header
    const guidedEl = document.getElementById("guidedJourneySection");
    if (guidedEl) {
      guidedEl.querySelector(".section-eyebrow").textContent = ui.guidedEyebrow;
      guidedEl.querySelector("h2").textContent = ui.guidedTitle;
      guidedEl.querySelector(".guided-subtitle").textContent = ui.guidedSubtitle;
    }

    // Glossary Preview Card
    const glPrev = document.querySelector(".glossary-preview-card");
    if (glPrev) {
      glPrev.querySelector(".section-eyebrow").textContent = ui.glossaryPreviewEyebrow;
      glPrev.querySelector("h3").textContent = ui.glossaryPreviewTitle;
      els.openGlossaryFromHomeBtn.textContent = ui.glossaryFullBtn;
      const chips = glPrev.querySelectorAll(".glossary-chip");
      ui.miniGlossary.forEach((html, i) => {
        if (chips[i]) chips[i].innerHTML = html;
      });
    }

    // Spotlight section
    const spotEl = document.getElementById("spotlightSection");
    if (spotEl) {
      spotEl.querySelector(".section-eyebrow").textContent = ui.spotlightEyebrow;
      spotEl.querySelector(".spotlight-header h2").textContent = ui.spotlightHeading;
      const cards = spotEl.querySelectorAll(".spotlight-card");
      ui.spotlights.forEach((s, i) => {
        if (!cards[i]) return;
        cards[i].querySelector(".spotlight-tag").textContent = s.tag;
        cards[i].querySelector("h3").textContent = s.title;
        cards[i].querySelector("p").textContent = s.desc;
        cards[i].querySelector(".spotlight-cta").textContent = s.cta;
      });
    }

    if (els.landmarkGallerySection) {
      els.landmarkGallerySection.querySelector(".section-eyebrow").textContent = ui.landmarkEyebrow;
      els.landmarkGallerySection.querySelector("h2").textContent = ui.landmarkHeading;
    }

    // Directory header & overview filters
    const overviewPanel = document.getElementById("tab-overview");
    const dirHeader = overviewPanel.querySelector(".section-header");
    if (dirHeader) {
      dirHeader.querySelector(".section-eyebrow").textContent = ui.dirEyebrow;
      dirHeader.querySelector("h2").firstChild.textContent = ui.dirHeading + " ";
      dirHeader.querySelector("p").textContent = ui.dirDesc;
    }
    els.overviewRoleFilter.querySelectorAll(".chip").forEach((c) => {
      if (ui.overviewFilters[c.dataset.filter]) c.textContent = ui.overviewFilters[c.dataset.filter];
    });

    // Seerah tab
    const seerahBanner = document.querySelector(".seerah-banner");
    if (seerahBanner) {
      seerahBanner.querySelector(".pill").textContent = ui.seerahBannerPill;
      seerahBanner.querySelector("h2").textContent = ui.seerahBannerTitle;
      seerahBanner.querySelector("p").textContent = ui.seerahBannerDesc;
      const sProfileBtn = seerahBanner.querySelector("[data-jump-figure]");
      if (sProfileBtn) sProfileBtn.textContent = ui.seerahOpenProfile;
      const sCh1Btn = seerahBanner.querySelector("[data-open-id]");
      if (sCh1Btn) sCh1Btn.textContent = ui.seerahReadCh1;
      seerahBanner.querySelector(".seerah-family-strip h3").textContent = ui.seerahFamilyStripTitle;
    }
    document.querySelectorAll("#seerahPhaseArc .phase-arc-box").forEach((box) => {
      const p = ui.seerahPhaseArc[box.dataset.setPeriod];
      if (p) {
        box.querySelector(".phase-arc-title").textContent = p.title;
        box.querySelector(".phase-arc-dates").textContent = p.dates;
      }
    });
    const seerahHeader = document.querySelector("#tab-seerah .section-header");
    if (seerahHeader) {
      seerahHeader.querySelector(".section-eyebrow").textContent = ui.seerahChaptersEyebrow;
      seerahHeader.querySelector("h3").firstChild.textContent = ui.seerahChaptersTitle + " ";
      seerahHeader.querySelector("p").textContent = ui.seerahChaptersDesc;
    }
    els.seerahPeriodFilter.querySelectorAll(".chip").forEach((c) => {
      if (ui.seerahFilters[c.dataset.period]) c.textContent = ui.seerahFilters[c.dataset.period];
    });

    // Sahabah tab
    const sahabaHeader = document.querySelector("#tab-sahaba .section-header");
    if (sahabaHeader) {
      sahabaHeader.querySelector(".section-eyebrow").textContent = ui.sahabaEyebrow;
      sahabaHeader.querySelector("h2").firstChild.textContent = ui.sahabaHeading + " ";
      sahabaHeader.querySelector("p").textContent = ui.sahabaDesc;
    }
    els.sahabaCategoryFilter.querySelectorAll(".chip").forEach((c) => {
      if (ui.sahabaFilters[c.dataset.cat]) c.textContent = ui.sahabaFilters[c.dataset.cat];
    });

    // Sons tab
    const sonsHeader = document.querySelector("#tab-sons .section-header");
    if (sonsHeader) {
      sonsHeader.querySelector(".section-eyebrow").textContent = ui.sonsEyebrow;
      sonsHeader.querySelector("h2").firstChild.textContent = ui.sonsHeading + " ";
      sonsHeader.querySelector("p").textContent = ui.sonsDesc;
    }
    const chainsBox = document.getElementById("lineageChainsBox");
    if (chainsBox) {
      chainsBox.querySelector(".section-eyebrow").textContent = ui.lineageChainsEyebrow;
      chainsBox.querySelector("h3").textContent = ui.lineageChainsTitle;
      chainsBox.querySelector(".card-meta").textContent = ui.lineageChainsHint;
    }
    els.sonsFatherFilter.querySelectorAll(".chip").forEach((c) => {
      if (ui.sonsFilters[c.dataset.lineage]) c.textContent = ui.sonsFilters[c.dataset.lineage];
    });

    // Eras tab
    const erasHeader = document.querySelector("#tab-eras .section-header");
    if (erasHeader) {
      erasHeader.querySelector(".section-eyebrow").textContent = ui.erasEyebrow;
      erasHeader.querySelector("h2").firstChild.textContent = ui.erasHeading + " ";
      erasHeader.querySelector("p").textContent = ui.erasDesc;
    }
    const ribbonTitle = document.querySelector(".era-ribbon-title");
    if (ribbonTitle) ribbonTitle.textContent = ui.eraRibbonTitle;

    // Wars tab
    const warsHeader = document.querySelector("#tab-wars .section-header");
    if (warsHeader) {
      warsHeader.querySelector(".section-eyebrow").textContent = ui.warsEyebrow;
      warsHeader.querySelector("h2").firstChild.textContent = ui.warsHeading + " ";
      warsHeader.querySelector("p").textContent = ui.warsDesc;
    }
    if (els.warsPeriodFilter) {
      els.warsPeriodFilter.querySelectorAll(".chip").forEach((c) => {
        if (ui.warsFilters[c.dataset.warPeriod]) c.textContent = ui.warsFilters[c.dataset.warPeriod];
      });
    }

    // Recent History & Bookmarks tab
    if (els.recentHistoryPanel && ui.history) {
      const rh = els.recentHistoryPanel.querySelector(".section-header");
      if (rh) {
        rh.querySelector(".section-eyebrow").textContent = ui.history.eyebrow;
        rh.querySelector("h2").textContent = ui.history.heading;
        rh.querySelector("p").textContent = ui.history.desc;
      }
      if (els.clearHistoryBtn) els.clearHistoryBtn.textContent = ui.history.clearAll;
    }
    const bmHeader = document.querySelector("#tab-bookmarks > .section-header");
    if (bmHeader) {
      bmHeader.querySelector(".section-eyebrow").textContent = ui.bookmarksEyebrow;
      bmHeader.querySelector("h2").textContent = ui.bookmarksHeading;
      bmHeader.querySelector("p").textContent = ui.bookmarksDesc;
    }

    // Quiz tab & Account button
    const quizHeader = document.querySelector("#tab-quiz .section-header");
    if (quizHeader && ui.quiz) {
      quizHeader.querySelector(".section-eyebrow").textContent = ui.quiz.eyebrow;
      quizHeader.querySelector("h2").textContent = ui.quiz.heading;
      quizHeader.querySelector("p").textContent = ui.quiz.desc;
    }
    if (els.quizTopicFilter && ui.quiz) {
      els.quizTopicFilter.querySelectorAll(".chip").forEach((c) => {
        if (ui.quiz.topics[c.dataset.quizTopic]) c.textContent = ui.quiz.topics[c.dataset.quizTopic];
      });
    }
    if (els.quizCountText && ui.quiz) els.quizCountText.textContent = ui.quiz.questionsLbl;
    if (els.startQuizBtn && ui.quiz) els.startQuizBtn.textContent = ui.quiz.startBtn;
    updateAccountButtonUi();
    if (state.activeTab === "quiz") {
      renderQuizArena();
      renderQuizHistory();
    }

    // Hadith Library Tab UI
    const hUi = ui.hadith || EN_UI.hadith;
    const hEyebrow = document.getElementById("hadithEyebrow");
    const hHeading = document.getElementById("hadithPageHeading");
    const hSub = document.getElementById("hadithPageSubtitle");
    if (hEyebrow) hEyebrow.textContent = hUi.eyebrow;
    if (hHeading) hHeading.textContent = hUi.heading;
    if (hSub) hSub.textContent = hUi.subtitle;
    if (els.hadithSearchInput) els.hadithSearchInput.placeholder = hUi.searchPlaceholder;
    if (els.hadithArabicFocusLabel) els.hadithArabicFocusLabel.textContent = hUi.arabicFocusLabel;
    if (els.resetHadithFiltersBtn) els.resetHadithFiltersBtn.textContent = hUi.resetFilters;
    if (els.hadithAccuracyNote) {
      els.hadithAccuracyNote.textContent = isUr ? hadithData.accuracyNoteUr : hadithData.accuracyNoteEn;
    }
    const setHText = (id, val) => {
      const el = document.getElementById(id);
      if (el && val) el.textContent = val;
    };
    setHText("narratorsEyebrow", hUi.narratorsEyebrow);
    setHText("narratorsHeading", hUi.narratorsHeading);
    setHText("narratorsSubtitle", hUi.narratorsSubtitle);
    setHText("collectionsEyebrow", hUi.collectionsEyebrow);
    setHText("collectionsHeading", hUi.collectionsHeading);
    setHText("collectionsSubtitle", hUi.collectionsSubtitle);
    setHText("categoriesEyebrow", hUi.categoriesEyebrow);
    setHText("categoriesHeading", hUi.categoriesHeading);
    setHText("hadithResultsEyebrow", hUi.resultsEyebrow);
    const resHead = document.getElementById("hadithResultsHeading");
    if (resHead && resHead.firstChild) resHead.firstChild.textContent = hUi.resultsHeading + " ";

    const heroBtnHadith = document.querySelector(".hero-quick-actions [data-jump-tab='hadith']");
    if (heroBtnHadith && hUi.heroBtnHadith) heroBtnHadith.textContent = "📜 " + hUi.heroBtnHadith;
    const heroBtnNar = document.querySelector(".hero-quick-actions [data-jump-tab='hadith-narrators']");
    if (heroBtnNar && hUi.heroBtnNarrators) heroBtnNar.textContent = "👥 " + hUi.heroBtnNarrators;

    const homeStrip = document.getElementById("homeHadithStrip");
    if (homeStrip) {
      setHText("homeHadithEyebrow", hUi.homeStripEyebrow);
      setHText("homeHadithHeading", hUi.homeStripHeading);
      const hCards = homeStrip.querySelectorAll(".hadith-home-screens-grid .spotlight-card");
      hCards.forEach((card, i) => {
        const tag = card.querySelector(".spotlight-tag");
        const titleEl = card.querySelector("h3");
        const descEl = card.querySelector("p");
        const ctaEl = card.querySelector(".spotlight-cta");
        if (tag && hUi.homeScreenTags && hUi.homeScreenTags[i]) tag.textContent = hUi.homeScreenTags[i];
        if (titleEl && hUi.homeScreenTitles && hUi.homeScreenTitles[i]) titleEl.textContent = hUi.homeScreenTitles[i];
        if (descEl && hUi.homeScreenDescs && hUi.homeScreenDescs[i]) descEl.textContent = hUi.homeScreenDescs[i];
        if (ctaEl && hUi.homeScreenCtas && hUi.homeScreenCtas[i]) ctaEl.textContent = hUi.homeScreenCtas[i];
      });
    }

    setHText("screenNarratorsEyebrow", hUi.narratorsEyebrow);
    setHText("screenNarratorsHeading", hUi.narratorsHeading);
    setHText("screenNarratorsSubtitle", hUi.narratorsSubtitle);
    setHText("screenCatEyebrow", hUi.categoriesEyebrow);
    setHText("screenCatHeading", hUi.categoriesHeading);
    setHText("screenCatSubtitle", hUi.subtitle);
    const catResEl = document.getElementById("screenCatResultsTitle");
    if (catResEl && catResEl.firstChild && hUi.screenCatResultsHeading) {
      catResEl.firstChild.textContent = hUi.screenCatResultsHeading + " ";
    }
    setHText("screenColEyebrow", hUi.collectionsEyebrow);
    setHText("screenColHeading", hUi.collectionsHeading);
    setHText("screenColSubtitle", hUi.collectionsSubtitle);
    const colResEl = document.getElementById("screenColResultsTitle");
    if (colResEl && colResEl.firstChild && hUi.screenColResultsHeading) {
      colResEl.firstChild.textContent = hUi.screenColResultsHeading + " ";
    }
    setHText("screenBmEyebrow", hUi.screenBmEyebrow);
    setHText("screenBmHeading", hUi.screenBmHeading);
    setHText("screenBmSubtitle", hUi.screenBmSubtitle);
    const bmSavedEl = document.getElementById("screenBmSavedTitle");
    if (bmSavedEl && bmSavedEl.firstChild && hUi.screenBmSavedTitle) {
      bmSavedEl.firstChild.textContent = hUi.screenBmSavedTitle + " ";
    }
    setHText("screenBmRecentTitle", hUi.screenBmRecentTitle);

    renderHadithLibrary();
    if (window.IslamicHistoryBooksModule) {
      window.IslamicHistoryBooksModule.applyStaticStrings();
      if (state.activeTab === "books") window.IslamicHistoryBooksModule.render();
    }

    // Modal Back & Reset buttons
    els.modalBackBtn.textContent = ui.modal.back;
    els.resetFiltersBtn.textContent = isUr ? "تلاش صاف کریں" : "Clear Search";

    // Footer
    const footerPs = document.querySelectorAll(".site-footer p");
    if (footerPs[0]) footerPs[0].innerHTML = ui.footerLine1;
    if (footerPs[1]) footerPs[1].innerHTML = ui.footerLine2;
  }

  function applyLanguage(lang) {
    state.lang = lang === "ur" ? "ur" : "en";
    document.documentElement.setAttribute("lang", state.lang);
    document.documentElement.setAttribute("dir", state.lang === "ur" ? "rtl" : "ltr");
    document.documentElement.setAttribute("data-lang", state.lang);

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.langChoice === state.lang);
    });

    try {
      localStorage.setItem(STORAGE_LANG, state.lang);
    } catch {
      // ignore
    }

    applyStaticUiStrings();
    renderHeroStats();
    renderLandmarkGallery();
    renderSeerahFamilyStrip();
    renderLineageChains();
    renderHistoricalGem();
    renderAll();

    if (els.searchDropdown && !els.searchDropdown.classList.contains("hidden")) {
      renderSearchDropdown();
    }

    if (state.currentModalItem && !els.detailModal.classList.contains("hidden")) {
      const { kind, id } = state.currentModalItem;
      openDetail(kind, id, false);
    }
  }

  /* =========================================================
     UTILITIES & STORAGE
     ========================================================= */
  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadList(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveList(key, arr) {
    try {
      localStorage.setItem(key, JSON.stringify(arr));
    } catch {
      // ignore
    }
  }

  function loadSetting(key, fallback) {
    try {
      return localStorage.getItem(key) || fallback;
    } catch {
      return fallback;
    }
  }

  function itemKey(kind, id) {
    return `${kind}:${id}`;
  }

  function isBookmarked(kind, id) {
    return state.bookmarks.includes(itemKey(kind, id));
  }

  let toastTimer = null;

  function showToast(msg) {
    if (!els.toastNotice || !msg) return;
    els.toastNotice.textContent = msg;
    els.toastNotice.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toastNotice.classList.add("hidden");
    }, 2200);
  }

  function toggleBookmark(kind, id) {
    if (kind === "guide") return;
    const key = itemKey(kind, id);
    const idx = state.bookmarks.indexOf(key);
    const added = idx === -1;
    if (added) state.bookmarks.push(key);
    else state.bookmarks.splice(idx, 1);
    saveList(STORAGE_BOOKMARKS, state.bookmarks);
    updateBookmarkCount();
    updateModalBookmarkButton();
    syncWorkspaceToServer();
    if (state.activeTab === "bookmarks") renderBookmarks();
    renderHadithCards();
    renderAllHadithScreens();
    showToast(
      state.lang === "ur"
        ? added
          ? "★ محفوظ فہرست میں شامل کر دیا گیا"
          : "محفوظ فہرست سے ہٹا دیا گیا"
        : added
          ? "★ Saved to your reading list"
          : "Removed from saved list"
    );
  }

  function updateBookmarkCount() {
    els.bookmarkCount.textContent = String(state.bookmarks.length);
  }

  function isRead(kind, id) {
    return state.readItems.includes(itemKey(kind, id));
  }

  function markAsRead(kind, id, shouldRender = true) {
    if (kind === "guide") return;
    const key = itemKey(kind, id);
    if (!state.readItems.includes(key)) {
      state.readItems.push(key);
      saveList(STORAGE_READ, state.readItems);
      updateModalReadButton();
      syncWorkspaceToServer();
      if (shouldRender) renderProgressViews();
    }
  }

  function toggleReadStatus(kind, id) {
    if (kind === "guide") return;
    const key = itemKey(kind, id);
    const idx = state.readItems.indexOf(key);
    const added = idx === -1;
    if (added) state.readItems.push(key);
    else state.readItems.splice(idx, 1);
    saveList(STORAGE_READ, state.readItems);
    updateModalReadButton();
    syncWorkspaceToServer();
    renderProgressViews();
    showToast(
      state.lang === "ur"
        ? added
          ? "✓ مطالعہ مکمل نشان زد ہو گیا"
          : "ناخواندہ نشان زد ہو گیا"
        : added
          ? "✓ Marked as read"
          : "Marked as unread"
    );
  }

  function estimateReadMinutes(textArray) {
    const words = (textArray || []).join(" ").trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 185));
  }

  /* =========================================================
     BILINGUAL SEARCH MATCHING
     ========================================================= */
  function matchesQuery(textParts, query) {
    if (!query) return true;
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return textParts.some((part) => part && String(part).toLowerCase().includes(q));
  }

  function figureMatchesQuery(fig, query) {
    if (!query) return true;
    const familyNames = [];
    if (fig.family) {
      if (fig.family.father) familyNames.push(fig.family.father.name);
      if (fig.family.mother) familyNames.push(fig.family.mother.name);
      (fig.family.spouses || []).forEach((s) => familyNames.push(s.name));
      (fig.family.children || []).forEach((c) => familyNames.push(c.name));
    }
    const urFig = UR_DB.figures && UR_DB.figures[fig.id];
    const urParts = urFig
      ? [
          urFig.name,
          urFig.title,
          urFig.era,
          urFig.birthPlace,
          urFig.summary,
          urFig.roleInIslam,
          ...(urFig.fullHistory || []),
          ...(urFig.contributions || [])
        ]
      : [];

    return matchesQuery(
      [
        fig.name,
        fig.arabicName,
        fig.title,
        fig.era,
        fig.birthPlace,
        fig.summary,
        fig.roleInIslam,
        ...(fig.categories || []),
        ...(fig.fullHistory || []),
        ...(fig.contributions || []),
        ...(fig.keyEvents || []),
        ...familyNames,
        ...urParts
      ],
      query
    );
  }

  function seerahMatchesQuery(ch, query) {
    if (!query) return true;
    const urCh = UR_DB.seerah && UR_DB.seerah[ch.id];
    const urParts = urCh
      ? [urCh.title, urCh.date, urCh.period, urCh.summary, ...(urCh.fullNarrative || []), ...(urCh.lessons || [])]
      : [];
    return matchesQuery(
      [ch.title, ch.date, ch.period, ch.summary, ...(ch.fullNarrative || []), ...(ch.lessons || []), ...urParts],
      query
    );
  }

  function eraMatchesQuery(era, query) {
    if (!query) return true;
    const urEra = UR_DB.eras && UR_DB.eras[era.id];
    const urParts = urEra
      ? [
          urEra.title,
          urEra.shortLabel,
          urEra.period,
          urEra.capital,
          urEra.summary,
          urEra.turningPoint,
          urEra.whyItMatters,
          ...(urEra.fullNarrative || []),
          ...(urEra.keyAchievements || [])
        ]
      : [];
    return matchesQuery(
      [
        era.title,
        era.arabicTitle,
        era.shortLabel,
        era.period,
        era.capital,
        era.summary,
        era.turningPoint,
        era.whyItMatters,
        ...(era.milestones || []),
        ...(era.fullNarrative || []),
        ...(era.keyAchievements || []),
        ...urParts
      ],
      query
    );
  }

  function warMatchesQuery(war, query) {
    if (!query) return true;
    const urWar = UR_DB.wars && UR_DB.wars[war.id];
    const urParts = urWar
      ? [
          urWar.name,
          urWar.date,
          urWar.periodCategory,
          urWar.location,
          urWar.commanders,
          urWar.outcome,
          urWar.summary,
          urWar.causeAndContext,
          ...(urWar.fullWaqiya || []),
          ...(urWar.turningPoints || []),
          ...(urWar.lessons || [])
        ]
      : [];
    return matchesQuery(
      [
        war.name,
        war.arabicName,
        war.date,
        war.periodCategory,
        war.location,
        war.commanders,
        war.forces,
        war.outcome,
        war.summary,
        war.causeAndContext,
        ...(war.fullWaqiya || []),
        ...(war.turningPoints || []),
        ...(war.lessons || []),
        ...urParts
      ],
      query
    );
  }

  /* =========================================================
     FILTERED LIST HELPERS
     ========================================================= */
  function getOverviewItems() {
    const q = state.searchQuery;
    return DB.figures.filter((fig) => {
      if (!figureMatchesQuery(fig, q)) return false;
      if (state.overviewFilter === "all") return true;
      if (state.overviewFilter === "prophet-family")
        return fig.type === "prophet-family" || (fig.categories || []).includes("Ahl al-Bayt");
      if (state.overviewFilter === "caliph")
        return (fig.categories || []).includes("Rightly Guided Caliphs") || (fig.categories || []).includes("Caliph");
      if (state.overviewFilter === "sahabi") return fig.type === "sahabi";
      if (state.overviewFilter === "son") return fig.type === "son";
      return true;
    });
  }

  function getSeerahItems() {
    const q = state.searchQuery;
    return DB.seerahChapters.filter((ch) => {
      if (!seerahMatchesQuery(ch, q)) return false;
      if (state.seerahPeriod === "all") return true;
      return ch.period === state.seerahPeriod;
    });
  }

  function getSahabaItems() {
    const q = state.searchQuery;
    return DB.figures.filter((fig) => {
      const isSahabaPool =
        fig.type === "sahabi" || fig.id === "khadijah-bint-khuwaylid" || fig.id === "fatimah-al-zahra";
      if (!isSahabaPool) return false;
      if (!figureMatchesQuery(fig, q)) return false;
      if (state.sahabaCat === "all") return true;
      return (fig.categories || []).includes(state.sahabaCat);
    });
  }

  function getSonsItems() {
    const q = state.searchQuery;
    return DB.figures.filter((fig) => {
      if (fig.type !== "son") return false;
      if (!figureMatchesQuery(fig, q)) return false;
      if (state.sonsLineage === "all") return true;
      return fig.lineageGroup === state.sonsLineage;
    });
  }

  function getErasItems() {
    return DB.eras.filter((era) => eraMatchesQuery(era, state.searchQuery));
  }

  function getWarsItems() {
    const q = state.searchQuery;
    return (DB.wars || []).filter((w) => {
      if (!warMatchesQuery(w, q)) return false;
      if (state.warPeriod === "all") return true;
      return w.periodCategory === state.warPeriod;
    });
  }

  /* =========================================================
     THEME & FONT SIZE
     ========================================================= */
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    els.themeIcon.innerHTML = theme === "dark" ? "&#9728;" : "&#9790;";
    try {
      localStorage.setItem(STORAGE_THEME, theme);
    } catch {
      // ignore
    }
  }

  function applyFontSize(size) {
    state.fontSize = size;
    document.documentElement.setAttribute("data-font-size", size);
    document.querySelectorAll(".font-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.font === size);
    });
    try {
      localStorage.setItem(STORAGE_FONT, size);
    } catch {
      // ignore
    }
  }

  /* =========================================================
     GUIDED ROADMAP, GEMS & PROGRESS
     ========================================================= */
  function getGuidedStats() {
    const prophetDone = isRead("figure", "prophet-muhammad");
    const seerahReadCount = DB.seerahChapters.filter((c) => isRead("seerah", c.id)).length;
    const warsReadCount = (DB.wars || []).filter((w) => isRead("war", w.id)).length;
    const caliphIds = ["abu-bakr-al-siddiq", "umar-ibn-al-khattab", "uthman-ibn-affan", "ali-ibn-abi-talib"];
    const caliphsReadCount = caliphIds.filter((id) => isRead("figure", id)).length;
    const sonsReadCount = DB.figures.filter((f) => f.type === "son" && isRead("figure", f.id)).length;
    const erasReadCount = DB.eras.filter((e) => isRead("era", e.id)).length;

    const totalItems = 1 + DB.seerahChapters.length + (DB.wars || []).length + caliphIds.length + DB.eras.length;
    const completedCore = (prophetDone ? 1 : 0) + seerahReadCount + warsReadCount + caliphsReadCount + erasReadCount;
    const pct = totalItems > 0 ? Math.round((completedCore / totalItems) * 100) : 0;

    return {
      prophetDone,
      seerahReadCount,
      warsReadCount,
      caliphIds,
      caliphsReadCount,
      sonsReadCount,
      erasReadCount,
      pct,
      totalReadAny: state.readItems.length
    };
  }

  function getNextGuidedAction() {
    const ui = t();
    if (!isRead("figure", "prophet-muhammad")) {
      return { kind: "figure", id: "prophet-muhammad", label: ui.tourStart };
    }
    const nextChapter = DB.seerahChapters.find((c) => !isRead("seerah", c.id));
    if (nextChapter) {
      return {
        kind: "seerah",
        id: nextChapter.id,
        label: `${ui.tourContinueSeerah} ${nextChapter.order}`
      };
    }
    const caliphIds = ["abu-bakr-al-siddiq", "umar-ibn-al-khattab", "uthman-ibn-affan", "ali-ibn-abi-talib"];
    const nextCaliph = caliphIds.find((id) => !isRead("figure", id));
    if (nextCaliph) {
      const fig = localizeFigure(figuresById.get(nextCaliph));
      return {
        kind: "figure",
        id: nextCaliph,
        label: `${ui.tourContinueCaliph} ${fig ? fig.name : "Caliph"}`
      };
    }
    const nextEra = DB.eras.find((e) => !isRead("era", e.id));
    if (nextEra) {
      return { kind: "era", id: nextEra.id, label: `${ui.tourContinueEra} ${nextEra.order}` };
    }
    return { kind: "seerah", id: "seerah-01-lineage-birth", label: ui.tourReview };
  }

  function renderGuidedJourney() {
    const ui = t();
    const g = getGuidedStats();
    const totalSons = DB.figures.filter((f) => f.type === "son").length;
    const nextAction = getNextGuidedAction();
    els.startGuidedTourLabel.textContent = nextAction.label;

    els.guidedOverallProgress.innerHTML = `
      <div class="guided-progress-top">
        <span>${escapeHtml(ui.guidedProgressLabel)}</span>
        <span>${g.pct}% (${g.totalReadAny} ${escapeHtml(ui.guidedReadWord)})</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width: ${g.pct}%;"></div>
      </div>
    `;

    const sMeta = ui.guidedSteps;
    const totalWars = (DB.wars || []).length;
    const steps = [
      {
        num: 1,
        title: sMeta[0].title,
        desc: sMeta[0].desc,
        status: g.prophetDone ? sMeta[0].doneLabel : sMeta[0].minRead,
        done: g.prophetDone,
        cta: g.prophetDone ? sMeta[0].ctaDone : sMeta[0].ctaTodo,
        actionAttr: `data-open-kind="figure" data-open-id="prophet-muhammad"`
      },
      {
        num: 2,
        title: sMeta[1].title,
        desc: sMeta[1].desc,
        status: `${g.seerahReadCount} / ${DB.seerahChapters.length} ${sMeta[1].unit}`,
        done: g.seerahReadCount === DB.seerahChapters.length,
        cta: g.seerahReadCount > 0 ? sMeta[1].ctaDone : sMeta[1].ctaTodo,
        actionAttr: `data-jump-tab="seerah"`
      },
      {
        num: 3,
        title: sMeta[2].title,
        desc: sMeta[2].desc,
        status: `${g.warsReadCount} / ${totalWars} ${sMeta[2].unit}`,
        done: totalWars > 0 && g.warsReadCount === totalWars,
        cta: g.warsReadCount > 0 ? sMeta[2].ctaDone : sMeta[2].ctaTodo,
        actionAttr: `data-jump-tab="wars"`
      },
      {
        num: 4,
        title: sMeta[3].title,
        desc: sMeta[3].desc,
        status: `${g.caliphsReadCount} / 4 ${sMeta[3].unit}`,
        done: g.caliphsReadCount === 4,
        cta: sMeta[3].ctaTodo,
        actionAttr: `data-jump-tab="sahaba" data-preset-filter="Rightly Guided Caliphs"`
      },
      {
        num: 5,
        title: sMeta[4].title,
        desc: sMeta[4].desc,
        status: `${g.sonsReadCount} / ${totalSons} ${sMeta[4].unit}`,
        done: g.sonsReadCount >= 5,
        cta: sMeta[4].ctaTodo,
        actionAttr: `data-jump-tab="sons"`
      },
      {
        num: 6,
        title: sMeta[5].title,
        desc: sMeta[5].desc,
        status: `${g.erasReadCount} / ${DB.eras.length} ${sMeta[5].unit}`,
        done: g.erasReadCount === DB.eras.length,
        cta: sMeta[5].ctaTodo,
        actionAttr: `data-jump-tab="eras"`
      }
    ];

    els.guidedStepsGrid.innerHTML = steps
      .map(
        (s) => `
        <article class="guided-step-card ${s.done ? "step-done" : ""}" tabindex="0" role="button" ${s.actionAttr}>
          <div>
            <div class="guided-step-top">
              <span class="step-number-badge">${s.done ? "&#10003;" : s.num}</span>
              <span class="step-status-pill">${escapeHtml(s.status)}</span>
            </div>
            <h3 class="guided-step-title" style="margin-top:0.55rem;">${escapeHtml(s.title)}</h3>
            <p class="guided-step-desc" style="margin-top:0.3rem;">${escapeHtml(s.desc)}</p>
          </div>
          <span class="guided-step-cta">${escapeHtml(s.cta)}</span>
        </article>
      `
      )
      .join("");
  }

  function renderHistoricalGem() {
    const idx = state.gemIndex % HISTORICAL_GEMS.length;
    const baseGem = HISTORICAL_GEMS[idx];
    const urGem = state.lang === "ur" && UR_DB.ui && UR_DB.ui.gems ? UR_DB.ui.gems[idx] : null;
    const gem = urGem ? Object.assign({}, baseGem, urGem) : baseGem;
    const prefix = state.lang === "ur" ? "کیا آپ جانتے ہیں؟" : "Did You Know?";
    const nextLbl = state.lang === "ur" ? "اگلا واقعہ ↻" : "Next Story ↻";
    const arrow = state.lang === "ur" ? "&larr;" : "&rarr;";

    els.didYouKnowCard.innerHTML = `
      <div>
        <div class="gem-header">
          <span class="section-eyebrow" style="margin-bottom:0;">${prefix} &bull; ${escapeHtml(gem.badge)}</span>
          <span class="read-time-badge">${idx + 1} / ${HISTORICAL_GEMS.length}</span>
        </div>
        <h3 class="gem-title">${escapeHtml(gem.title)}</h3>
        <p class="gem-text">${escapeHtml(gem.text)}</p>
      </div>
      <div class="gem-actions">
        <button class="btn btn-sm btn-primary" data-open-kind="${escapeHtml(gem.kind)}" data-open-id="${escapeHtml(gem.id)}">
          ${escapeHtml(gem.cta)} ${arrow}
        </button>
        <button class="btn btn-sm btn-outline" id="nextGemBtn">${nextLbl}</button>
      </div>
    `;
  }

  function renderHeroStats() {
    const ui = t();
    const sonsCount = DB.figures.filter((f) => f.type === "son").length;

    const values = [
      DB.figures.length,
      DB.seerahChapters.length,
      (DB.wars || []).length,
      sonsCount,
      DB.eras.length
    ];

    els.heroStats.innerHTML = values
      .map(
        (val, i) => `
        <div class="stat-box">
          <span class="stat-value">${escapeHtml(val)}</span>
          <span class="stat-label">${escapeHtml(ui.heroStatsLabels[i])}</span>
        </div>
      `
      )
      .join("");
  }

  function renderLandmarkGallery() {
    if (!els.landmarkGalleryGrid || !DB.visuals || !DB.visuals.landmarks) return;
    const isUr = state.lang === "ur";
    const lm = DB.visuals.landmarks;
    const cards = [
      {
        key: "makkah",
        title: isUr ? "مکہ مکرمہ و خانہ کعبہ" : "Makkah al-Mukarramah",
        sub: isUr ? "طلوعِ اسلام، وحی اور فتحِ مکہ" : "First Revelation & Fath Makkah",
        kind: "era",
        id: "era-01-jahiliyyah-prophetic"
      },
      {
        key: "madinah",
        title: isUr ? "مدینہ منورہ و مسجدِ نبوی ﷺ" : "Madinah al-Munawwarah",
        sub: isUr ? "ہجرت، میثاقِ مدینہ اور خلافتِ راشدہ" : "Hijrah & Rightly Guided Caliphate",
        kind: "era",
        id: "era-02-rashidun"
      },
      {
        key: "jerusalem",
        title: isUr ? "بیت المقدس (القدس)" : "Al-Quds (Jerusalem)",
        sub: isUr ? "اسراء و معراج، عہدنامۂ عمرؓ اور صلاح الدینؒ" : "Isra wal-Mi'raj, Umar's Pact & 1187",
        kind: "war",
        id: "war-12-jerusalem-egypt"
      },
      {
        key: "baghdad",
        title: isUr ? "بغداد اور بیت الحکمہ" : "Baghdad & House of Wisdom",
        sub: isUr ? "عباسی سنہری دور، حدیث اور سائنس" : "Golden Age of Science & Hadith",
        kind: "era",
        id: "era-04-abbasid-golden-age"
      },
      {
        key: "andalus",
        title: isUr ? "اندلس (قرطبہ و غرناطہ)" : "Al-Andalus (Córdoba & Granada)",
        sub: isUr ? "۸۰۰ سالہ یورپی علمی روشنیاں" : "800 Years of Scholarship in Iberia",
        kind: "era",
        id: "era-05-andalus-western-islam"
      },
      {
        key: "constantinople",
        title: isUr ? "قسطنطنیہ / استنبول" : "Constantinople / Istanbul",
        sub: isUr ? "۱۴۵۳ء کی فتح اور عثمانی عہد" : "1453 Conquest & Ottoman Stewardship",
        kind: "war",
        id: "war-18-constantinople"
      }
    ];

    els.landmarkGalleryGrid.innerHTML = cards
      .map((c, idx) => {
        const img = lm[c.key];
        if (!img) return "";
        return `
          <article class="landmark-card" tabindex="0" role="button" data-open-kind="${c.kind}" data-open-id="${c.id}">
            <div class="landmark-img-wrap">
              <img src="${escapeHtml(img.src)}" data-fallback="${escapeHtml(img.fallbackSrc || "")}" onerror="if(this.dataset.fallback&&this.src!==this.dataset.fallback){this.src=this.dataset.fallback;}" alt="${escapeHtml(isUr ? img.altUr : img.altEn)}" loading="lazy" />
            </div>
            <div class="landmark-card-body">
              <div class="landmark-card-title">${escapeHtml(c.title)}</div>
              <div class="landmark-card-sub">${escapeHtml(c.sub)}</div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderLandmarkBanner(itemId) {
    const v = DB.visuals;
    if (!v || !v.mediaMap || !v.landmarks) return "";
    const key = v.mediaMap[itemId];
    const lm = key ? v.landmarks[key] : null;
    if (!lm) return "";
    const isUr = state.lang === "ur";
    return `
      <figure class="modal-landmark-banner">
        <img src="${escapeHtml(lm.src)}" data-fallback="${escapeHtml(lm.fallbackSrc || "")}" onerror="if(this.dataset.fallback&&this.src!==this.dataset.fallback){this.src=this.dataset.fallback;}" alt="${escapeHtml(isUr ? lm.altUr : lm.altEn)}" />
        <figcaption class="modal-landmark-caption">${escapeHtml(isUr ? lm.captionUr : lm.captionEn)}</figcaption>
      </figure>
    `;
  }

  function renderTacticalDiagram(itemId) {
    return renderLandmarkBanner(itemId);
  }

  function renderSeerahFamilyStrip() {
    const familyIds = [
      "khadijah-bint-khuwaylid",
      "aisha-bint-abi-bakr",
      "hafsa-bint-umar",
      "umm-salamah",
      "qasim-and-abdullah",
      "ibrahim-ibn-muhammad",
      "zaynab-bint-muhammad",
      "ruqayyah-bint-muhammad",
      "umm-kulthum-bint-muhammad",
      "fatimah-al-zahra",
      "hasan-ibn-ali",
      "husayn-ibn-ali"
    ];

    const isUr = state.lang === "ur";
    els.seerahFamilyStrip.innerHTML = familyIds
      .map((id) => {
        const rawFig = figuresById.get(id);
        if (!rawFig) return "";
        const fig = localizeFigure(rawFig);
        let rel = isUr ? "زوجہ / صاحبزادی" : "Wife / Daughter";
        if (rawFig.type === "son") {
          rel =
            id.includes("hasan") || id.includes("husayn")
              ? isUr
                ? "نواسہ"
                : "Grandson"
              : isUr
                ? "اولاد"
                : "Child";
        }
        return `
          <button class="lineage-btn" data-open-kind="figure" data-open-id="${escapeHtml(rawFig.id)}">
            <span>${escapeHtml(fig.name)}</span>
            <span class="rel-tag">${escapeHtml(rel)}</span>
          </button>
        `;
      })
      .join("");
  }

  function renderLineageChains() {
    const ui = t();
    const arrow = state.lang === "ur" ? "&larr;" : "&rarr;";
    const chains = [
      {
        label: ui.lineageChains[0],
        nodes: ["prophet-muhammad", "fatimah-al-zahra", "hasan-ibn-ali", "husayn-ibn-ali", "ali-zayn-al-abidin"]
      },
      {
        label: ui.lineageChains[1],
        nodes: [
          "abu-bakr-al-siddiq",
          "aisha-bint-abi-bakr",
          "asma-bint-abi-bakr",
          "abdullah-ibn-abi-bakr",
          "muhammad-ibn-abi-bakr",
          "qasim-ibn-muhammad"
        ]
      },
      {
        label: ui.lineageChains[2],
        nodes: ["umar-ibn-al-khattab", "hafsa-bint-umar", "abdullah-ibn-umar", "asim-ibn-umar", "salim-ibn-abdullah"]
      },
      {
        label: ui.lineageChains[3],
        nodes: [
          "zubayr-ibn-al-awwam",
          "asma-bint-abi-bakr",
          "abdullah-ibn-al-zubayr",
          "urwah-ibn-al-zubayr",
          "musab-ibn-al-zubayr"
        ]
      },
      {
        label: ui.lineageChains[4],
        nodes: [
          "uthman-ibn-affan",
          "ruqayyah-bint-muhammad",
          "umm-kulthum-bint-muhammad",
          "aban-ibn-uthman",
          "amr-ibn-uthman"
        ]
      },
      {
        label: ui.lineageChains[5],
        nodes: [
          "abbas-ibn-abd-al-muttalib",
          "abdullah-ibn-abbas",
          "zayd-ibn-harithah",
          "usama-ibn-zayd",
          "zayd-ibn-thabit",
          "kharijah-ibn-zayd"
        ]
      }
    ];

    els.lineageChainsGrid.innerHTML = chains
      .map((chain) => {
        const buttons = chain.nodes
          .map((id) => figuresById.get(id))
          .filter(Boolean)
          .map((raw) => {
            const fig = localizeFigure(raw);
            const shortName = fig.name.split(" (")[0].replace(/^(Imam al-|Al-)/, "");
            return `<button class="chain-node" data-open-kind="figure" data-open-id="${escapeHtml(raw.id)}">${escapeHtml(
              shortName
            )}</button>`;
          })
          .join(`<span class="chain-arrow">${arrow}</span>`);

        return `
          <div class="lineage-chain-card">
            <div class="lineage-chain-label">${escapeHtml(chain.label)}</div>
            <div class="lineage-chain-flow">${buttons}</div>
          </div>
        `;
      })
      .join("");
  }

  function renderEraRibbon() {
    const ui = t();
    els.eraRibbon.innerHTML = DB.eras
      .map((rawEra) => {
        const era = localizeEra(rawEra);
        const done = isRead("era", rawEra.id);
        return `
          <button class="era-ribbon-node ${done ? "era-read" : ""}" data-open-kind="era" data-open-id="${escapeHtml(rawEra.id)}">
            <span class="era-node-num">${escapeHtml(ui.modal.eraLabel)} ${rawEra.order} ${done ? "&#10003;" : ""}</span>
            <span class="era-node-label">${escapeHtml(era.shortLabel || era.title)}</span>
            <span class="era-node-date">${escapeHtml(era.shortDate || era.period)}</span>
          </button>
        `;
      })
      .join("");
  }

  /* =========================================================
     CARD & TIMELINE RENDERERS
     ========================================================= */
  function renderFigureCard(rawFig) {
    const ui = t();
    const fig = localizeFigure(rawFig);

    const childrenCount =
      rawFig.family && Array.isArray(rawFig.family.children)
        ? rawFig.family.children.filter((c) => c.id && figuresById.has(c.id)).length
        : 0;

    const fatherLinked =
      rawFig.family && rawFig.family.father && rawFig.family.father.id && figuresById.has(rawFig.family.father.id)
        ? localizePersonName(rawFig.family.father)
        : null;

    let lineageHint = state.lang === "ur" ? "سوانح و خاندانی شجرہ دیکھیں" : "Click for biography & family tree";
    if (childrenCount > 0) {
      lineageHint =
        state.lang === "ur"
          ? `${childrenCount} منسلک اولاد`
          : `${childrenCount} linked descendant${childrenCount > 1 ? "s" : ""}`;
    } else if (fatherLinked) {
      lineageHint = state.lang === "ur" ? `فرزندِ ${fatherLinked}` : `Child of ${fatherLinked}`;
    }

    const badges = (rawFig.categories || [])
      .slice(0, 3)
      .map((cat, idx) => `<span class="pill ${idx === 0 ? "pill-gold" : ""}">${escapeHtml(localizeCategory(cat))}</span>`)
      .join("");

    const readBadge = isRead("figure", rawFig.id)
      ? `<span class="read-done-badge">${escapeHtml(ui.modal.markedRead)}</span>`
      : "";
    const readMin = estimateReadMinutes(fig.fullHistory);
    const roleLabel = state.lang === "ur" ? "کردار:" : "Role:";

    return `
      <article class="figure-card" tabindex="0" role="button" data-open-kind="figure" data-open-id="${escapeHtml(rawFig.id)}">
        <div>
          <div class="card-top">
            <div>
              <h3 class="card-title">${escapeHtml(fig.name)}</h3>
              <div class="card-honorific">${escapeHtml(fig.title)}</div>
            </div>
            <div class="card-arabic" lang="ar" dir="rtl">${escapeHtml(fig.arabicName)}</div>
          </div>
          <div class="card-meta">${escapeHtml(fig.era)} &bull; ${readMin} ${escapeHtml(ui.modal.minRead)} ${readBadge}</div>
          <div class="card-badges">${badges}</div>
          <p class="card-summary">${escapeHtml(fig.summary)}</p>
          ${
            fig.roleInIslam
              ? `<div class="card-role-preview"><strong>${roleLabel}</strong> ${escapeHtml(fig.roleInIslam)}</div>`
              : ""
          }
        </div>
        <div class="card-footer-lineage">
          <span>${escapeHtml(lineageHint)}</span>
          <span class="read-more-link">${escapeHtml(ui.modal.fullHistoryLink)}</span>
        </div>
      </article>
    `;
  }

  function renderEmptyState(msg) {
    const ui = t();
    const st = ui.states || EN_UI.states;
    return `
      <div class="state-card">
        <div class="state-card-header">${escapeHtml(st.emptyHeader)}</div>
        <div class="state-card-body">
          <div class="state-card-icon" aria-hidden="true">&#128269;</div>
          <h3>${escapeHtml(st.emptyTitle)}</h3>
          <p>${escapeHtml(msg)}</p>
          <button type="button" class="btn btn-primary" data-jump-tab="overview">${escapeHtml(st.goHome)}</button>
        </div>
      </div>
    `;
  }

  function renderLoadingState() {
    const st = t().states || EN_UI.states;
    return `
      <div class="state-card">
        <div class="state-card-header">${escapeHtml(st.loadingHeader)}</div>
        <div class="state-card-body">
          <div class="state-card-spinner" aria-hidden="true"></div>
          <h3>${escapeHtml(st.loadingTitle)}</h3>
          <p>${escapeHtml(st.loadingSub)}</p>
        </div>
      </div>
    `;
  }

  function renderErrorState(msg) {
    const st = t().states || EN_UI.states;
    return `
      <div class="state-card state-error">
        <div class="state-card-header">${escapeHtml(st.errorHeader)}</div>
        <div class="state-card-body">
          <div class="state-card-icon" aria-hidden="true">&#9888;</div>
          <h3>${escapeHtml(st.errorTitle)}</h3>
          <p>${escapeHtml(msg)}</p>
          <button type="button" class="btn btn-danger" id="stateRetryBtn">&#8635; ${escapeHtml(st.tryAgain)}</button>
        </div>
      </div>
    `;
  }

  function recordRecentVisit({ kind, id, title }) {
    if (!kind || !id || kind === "guide") return;
    const cleaned = state.recentHistory.filter((item) => !(item.kind === kind && item.id === id));
    cleaned.unshift({
      entryId: `${kind}:${id}:${Date.now()}`,
      kind,
      id,
      title: String(title || id),
      visitedAt: new Date().toISOString()
    });
    state.recentHistory = cleaned.slice(0, 12);
    saveList(STORAGE_RECENT_HISTORY, state.recentHistory);
    if (state.activeTab === "bookmarks") renderRecentHistory();
  }

  function renderRecentHistory() {
    if (!els.recentHistoryList) return;
    const ui = t();
    const hUi = ui.history || EN_UI.history;
    if (els.clearHistoryBtn) {
      els.clearHistoryBtn.classList.toggle("hidden", state.recentHistory.length === 0);
    }

    if (state.recentHistory.length === 0) {
      els.recentHistoryList.innerHTML = `<p class="card-meta">${escapeHtml(hUi.empty)}</p>`;
      return;
    }

    els.recentHistoryList.innerHTML = state.recentHistory
      .map(
        (h) => `
      <div class="history-row-card">
        <div class="history-row-left">
          <span class="history-row-icon" aria-hidden="true">&#128269;</span>
          <div>
            <div class="history-row-title">${escapeHtml(h.title)}</div>
            <div class="history-row-time">${escapeHtml(new Date(h.visitedAt).toLocaleString())}</div>
          </div>
        </div>
        <div class="history-row-actions">
          <button class="btn btn-sm btn-primary" data-open-kind="${escapeHtml(h.kind)}" data-open-id="${escapeHtml(h.id)}">${escapeHtml(hUi.openBtn)}</button>
          <button class="btn btn-sm btn-delete-outline" data-delete-history="${escapeHtml(h.entryId)}">${escapeHtml(hUi.deleteBtn)}</button>
        </div>
      </div>
    `
      )
      .join("");
  }

  function hideSearchDropdown() {
    if (els.searchDropdown) {
      els.searchDropdown.classList.add("hidden");
      state.ddActiveIndex = -1;
    }
  }

  function rankItemMatch(title, urTitle, summary, qLower) {
    const tEn = (title || "").toLowerCase();
    const tUr = (urTitle || "").toLowerCase();
    if (tEn.startsWith(qLower) || tUr.startsWith(qLower)) return 3;
    if (tEn.includes(qLower) || tUr.includes(qLower)) return 2;
    if ((summary || "").toLowerCase().includes(qLower)) return 1;
    return 0;
  }

  function renderSearchDropdown() {
    if (!els.searchDropdown) return;
    const q = state.searchQuery.trim();
    if (!q) {
      hideSearchDropdown();
      return;
    }

    const ui = t();
    const ddLabels = ui.searchDropdown;
    const qLower = q.toLowerCase();
    const arrow = state.lang === "ur" ? "&larr;" : "&rarr;";

    const warHits = (DB.wars || [])
      .filter((w) => warMatchesQuery(w, q))
      .map((w) => {
        const lw = localizeWar(w);
        const urW = UR_DB.wars && UR_DB.wars[w.id];
        return {
          kind: "war",
          id: w.id,
          title: lw.name,
          typeBadge: ui.modal.warLabel,
          meta: `${lw.date} • ${lw.location}`,
          snippet: lw.summary,
          score: rankItemMatch(w.name, urW?.name, lw.summary, qLower) + 0.5
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    const figHits = DB.figures
      .filter((f) => figureMatchesQuery(f, q))
      .map((f) => {
        const lf = localizeFigure(f);
        const urF = UR_DB.figures && UR_DB.figures[f.id];
        return {
          kind: "figure",
          id: f.id,
          title: lf.name,
          typeBadge: localizeCategory((f.categories && f.categories[0]) || "Sahabi"),
          meta: `${lf.title} • ${lf.era}`,
          snippet: lf.summary,
          score: rankItemMatch(f.name, urF?.name, lf.summary, qLower)
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    const seerahHits = DB.seerahChapters
      .filter((c) => seerahMatchesQuery(c, q))
      .map((c) => {
        const lc = localizeSeerah(c);
        const urC = UR_DB.seerah && UR_DB.seerah[c.id];
        return {
          kind: "seerah",
          id: c.id,
          title: `${ui.modal.chapterLabel} ${c.order}: ${lc.title}`,
          typeBadge: lc.period,
          meta: lc.date,
          snippet: lc.summary,
          score: rankItemMatch(c.title, urC?.title, lc.summary, qLower)
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    const eraHits = DB.eras
      .filter((e) => eraMatchesQuery(e, q))
      .map((e) => {
        const le = localizeEra(e);
        const urE = UR_DB.eras && UR_DB.eras[e.id];
        return {
          kind: "era",
          id: e.id,
          title: le.title,
          typeBadge: `${ui.modal.eraLabel} ${e.order}`,
          meta: `${le.period} • ${le.capital}`,
          snippet: le.summary,
          score: rankItemMatch(e.title, urE?.title, le.summary, qLower)
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const hadithHits = (hadithData.items || [])
      .filter((h) =>
        matchesQuery(
          [
            h.titleEn,
            h.titleUr,
            h.arabic,
            h.english,
            h.urdu,
            h.narratorNameEn,
            h.narratorNameUr,
            h.collection,
            h.referenceNumber,
            ...(h.categories || [])
          ],
          q
        )
      )
      .map((h) => ({
        kind: "hadith",
        id: h.id,
        title: state.lang === "ur" ? h.titleUr : h.titleEn,
        typeBadge: h.collection,
        meta: `${state.lang === "ur" ? h.narratorNameUr : h.narratorNameEn} • ${h.referenceNumber}`,
        snippet: state.lang === "ur" ? h.urdu : h.english,
        score: rankItemMatch(h.titleEn, h.titleUr, h.english, qLower) + 0.3
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    const groups = [
      { title: state.lang === "ur" ? "احادیثِ مبارکہ" : "Authentic Hadith", items: hadithHits },
      { title: ddLabels.groupWars, items: warHits },
      { title: ddLabels.groupFigures, items: figHits },
      { title: ddLabels.groupSeerah, items: seerahHits },
      { title: ddLabels.groupEras, items: eraHits }
    ].filter((g) => g.items.length > 0);

    if (groups.length === 0) {
      els.searchDropdown.innerHTML = `<div class="search-dd-empty">${escapeHtml(ddLabels.noResults)}</div>`;
      els.searchDropdown.classList.remove("hidden");
      state.ddActiveIndex = -1;
      return;
    }

    let flatIdx = 0;
    const groupsHtml = groups
      .map((g) => {
        const rows = g.items
          .map((item) => {
            const idx = flatIdx++;
            return `
              <button
                type="button"
                class="search-dd-item ${idx === state.ddActiveIndex ? "dd-active" : ""}"
                role="option"
                data-dd-index="${idx}"
                data-dd-kind="${escapeHtml(item.kind)}"
                data-dd-id="${escapeHtml(item.id)}"
              >
                <div class="search-dd-item-main">
                  <div class="search-dd-title-row">
                    <span class="search-dd-title">${escapeHtml(item.title)}</span>
                    <span class="search-dd-type">${escapeHtml(item.typeBadge)}</span>
                  </div>
                  <div class="search-dd-meta">${escapeHtml(item.meta)}</div>
                  <div class="search-dd-snippet">${escapeHtml(item.snippet)}</div>
                </div>
                <span class="search-dd-go">${escapeHtml(ddLabels.openFullWaqiya)}</span>
              </button>
            `;
          })
          .join("");
        return `<div class="search-dd-group-title">${escapeHtml(g.title)}</div>${rows}`;
      })
      .join("");

    els.searchDropdown.innerHTML = `
      <div class="search-dd-header">
        <span>${escapeHtml(ddLabels.viewAllHint)}</span>
        <span>${flatIdx} ${state.lang === "ur" ? "بہترین نتائج" : "top matches"} ${arrow}</span>
      </div>
      ${groupsHtml}
      <div class="search-dd-footer">
        <span>${state.lang === "ur" ? "تیر (↑↓) اور Enter سے کھولیں" : "Use ↑↓ arrows & Enter to open"}</span>
        <span>Esc ${state.lang === "ur" ? "بند کریں" : "to close"}</span>
      </div>
    `;
    els.searchDropdown.classList.remove("hidden");
  }

  function updateSearchBanner() {
    const ui = t();
    const q = state.searchQuery.trim();
    const overviewMatches = DB.figures.filter((f) => figureMatchesQuery(f, q)).length;
    const seerahMatches = DB.seerahChapters.filter((c) => seerahMatchesQuery(c, q)).length;
    const warsMatches = (DB.wars || []).filter((w) => warMatchesQuery(w, q)).length;
    const sahabaMatches = DB.figures.filter(
      (f) => (f.type === "sahabi" || f.id === "khadijah-bint-khuwaylid" || f.id === "fatimah-al-zahra") && figureMatchesQuery(f, q)
    ).length;
    const sonsMatches = DB.figures.filter((f) => f.type === "son" && figureMatchesQuery(f, q)).length;
    const eraMatches = DB.eras.filter((e) => eraMatchesQuery(e, q)).length;

    const badgeMap = {
      overview: overviewMatches,
      seerah: seerahMatches,
      wars: warsMatches,
      sahaba: sahabaMatches,
      sons: sonsMatches,
      eras: eraMatches
    };

    document.querySelectorAll("[data-tab-badge]").forEach((badge) => {
      const tab = badge.dataset.tabBadge;
      if (!q) {
        badge.classList.add("hidden");
        badge.textContent = "";
      } else {
        badge.textContent = String(badgeMap[tab] || 0);
        badge.classList.remove("hidden");
      }
    });

    if (!q) {
      els.searchBanner.classList.add("hidden");
      els.clearSearchBtn.classList.add("hidden");
      return;
    }

    els.clearSearchBtn.classList.remove("hidden");
    els.searchSummaryText.innerHTML =
      state.lang === "ur"
        ? `تلاش <strong>"${escapeHtml(q)}"</strong> کے نتائج: <strong>${warsMatches}</strong> جنگیں، <strong>${overviewMatches}</strong> شخصیات، <strong>${seerahMatches}</strong> ابوابِ سیرت، <strong>${eraMatches}</strong> ادوار۔`
        : `Search results for <strong>"${escapeHtml(q)}"</strong>: <strong>${warsMatches}</strong> battle(s), <strong>${overviewMatches}</strong> figure(s), <strong>${seerahMatches}</strong> Seerah chapter(s), <strong>${eraMatches}</strong> era(s).`;

    const quickTabButtons = [
      { tab: "wars", label: `${ui.tabs.wars.split(" (")[0]} (${warsMatches})`, count: warsMatches },
      { tab: "seerah", label: `${ui.tabs.seerah.split(" (")[0]} (${seerahMatches})`, count: seerahMatches },
      { tab: "sahaba", label: `${ui.tabs.sahaba.split(" (")[0]} (${sahabaMatches})`, count: sahabaMatches },
      { tab: "sons", label: `${ui.tabs.sons} (${sonsMatches})`, count: sonsMatches },
      { tab: "eras", label: `${ui.tabs.eras.split(" (")[0]} (${eraMatches})`, count: eraMatches }
    ]
      .filter((item) => item.count > 0)
      .map(
        (item) =>
          `<button class="chip ${state.activeTab === item.tab ? "active" : ""}" data-jump-tab="${item.tab}">${escapeHtml(
            item.label
          )}</button>`
      )
      .join("");

    els.searchQuickTabs.innerHTML = quickTabButtons;
    els.searchBanner.classList.remove("hidden");
  }

  function renderOverview() {
    const ui = t();
    const items = getOverviewItems();
    els.overviewCountPill.textContent = `${items.length} ${ui.modal.shownWord}`;

    if (items.length === 0) {
      els.overviewGrid.innerHTML = renderEmptyState(ui.modal.noMatches);
      return;
    }
    els.overviewGrid.innerHTML = items.map(renderFigureCard).join("");
  }

  function renderSeerah() {
    const ui = t();
    const chapters = getSeerahItems();
    const readCount = DB.seerahChapters.filter((c) => isRead("seerah", c.id)).length;
    els.seerahProgressPill.textContent = `${readCount} / ${DB.seerahChapters.length} ${ui.modal.readWord}`;

    document.querySelectorAll(".phase-arc-box").forEach((box) => {
      box.classList.toggle("active-phase", box.dataset.setPeriod === state.seerahPeriod);
    });

    if (chapters.length === 0) {
      els.seerahTimeline.innerHTML = renderEmptyState(ui.modal.noMatches);
      return;
    }

    els.seerahTimeline.innerHTML = chapters
      .map((rawCh) => {
        const ch = localizeSeerah(rawCh);
        const readMin = estimateReadMinutes(ch.fullNarrative);
        const doneBadge = isRead("seerah", rawCh.id)
          ? `<span class="read-done-badge">${escapeHtml(ui.modal.markedRead)}</span>`
          : "";
        const linkedNames = (rawCh.linkedFigures || [])
          .slice(0, 3)
          .map((id) => figuresById.get(id))
          .filter(Boolean)
          .map((f) => `<span class="pill">${escapeHtml(localizeFigure(f).name.split(" (")[0])}</span>`)
          .join("");

        return `
          <article class="timeline-item" tabindex="0" role="button" data-open-kind="seerah" data-open-id="${escapeHtml(rawCh.id)}">
            <div class="timeline-top-row">
              <div class="timeline-date">${escapeHtml(ui.modal.chapterLabel)} ${rawCh.order} &bull; ${escapeHtml(ch.period)} &bull; ${escapeHtml(ch.date)}</div>
              <div style="display:flex; gap:0.4rem; align-items:center;">
                ${doneBadge}
                <span class="timeline-read-pill">${readMin} ${escapeHtml(ui.modal.minRead)}</span>
              </div>
            </div>
            <h3 class="timeline-title">${escapeHtml(ch.title)}</h3>
            <p class="timeline-summary">${escapeHtml(ch.summary)}</p>
            ${linkedNames ? `<div class="card-badges" style="margin-top:0.7rem; margin-bottom:0;">${linkedNames}</div>` : ""}
          </article>
        `;
      })
      .join("");
  }

  function renderSahaba() {
    const ui = t();
    const list = getSahabaItems();
    els.sahabaCountPill.textContent = `${list.length} ${ui.modal.companionsWord}`;

    if (list.length === 0) {
      els.sahabaGrid.innerHTML = renderEmptyState(ui.modal.noMatches);
      return;
    }
    els.sahabaGrid.innerHTML = list.map(renderFigureCard).join("");
  }

  function renderSons() {
    const ui = t();
    const list = getSonsItems();
    els.sonsCountPill.textContent = `${list.length} ${ui.modal.descendantsWord}`;

    if (list.length === 0) {
      els.sonsGrid.innerHTML = renderEmptyState(ui.modal.noMatches);
      return;
    }
    els.sonsGrid.innerHTML = list.map(renderFigureCard).join("");
  }

  function renderEras() {
    const ui = t();
    const eras = getErasItems();
    const readCount = DB.eras.filter((e) => isRead("era", e.id)).length;
    els.erasProgressPill.textContent = `${readCount} / ${DB.eras.length} ${ui.modal.readWord}`;
    renderEraRibbon();

    if (eras.length === 0) {
      els.erasTimeline.innerHTML = renderEmptyState(ui.modal.noMatches);
      return;
    }

    const centerLbl = state.lang === "ur" ? "مرکز:" : "Center:";
    els.erasTimeline.innerHTML = eras
      .map((rawEra) => {
        const era = localizeEra(rawEra);
        const readMin = estimateReadMinutes(era.fullNarrative);
        const doneBadge = isRead("era", rawEra.id)
          ? `<span class="read-done-badge">${escapeHtml(ui.modal.markedRead)}</span>`
          : "";
        return `
          <article class="timeline-item" tabindex="0" role="button" data-open-kind="era" data-open-id="${escapeHtml(rawEra.id)}">
            <div class="timeline-top-row">
              <div class="timeline-date">${escapeHtml(era.period)} &bull; ${centerLbl} ${escapeHtml(era.capital)}</div>
              <div style="display:flex; gap:0.4rem; align-items:center;">
                ${doneBadge}
                <span class="timeline-read-pill">${readMin} ${escapeHtml(ui.modal.minRead)}</span>
              </div>
            </div>
            <h3 class="timeline-title">${escapeHtml(era.title)} <span class="arabic-inline" lang="ar" dir="rtl">${escapeHtml(era.arabicTitle)}</span></h3>
            <p class="timeline-summary">${escapeHtml(era.summary)}</p>
          </article>
        `;
      })
      .join("");
  }

  function renderWarCard(rawWar) {
    const ui = t();
    const war = localizeWar(rawWar);
    const readMin = estimateReadMinutes(war.fullWaqiya);
    const readBadge = isRead("war", rawWar.id)
      ? `<span class="read-done-badge">${escapeHtml(ui.modal.markedRead)}</span>`
      : "";
    const fullWaqiyaLbl = state.lang === "ur" ? "مکمل واقعہ ←" : "Full Waqiya →";

    return `
      <article class="figure-card" tabindex="0" role="button" data-open-kind="war" data-open-id="${escapeHtml(rawWar.id)}">
        <div>
          <div class="card-top">
            <div>
              <h3 class="card-title">${escapeHtml(war.name)}</h3>
              <div class="card-honorific">${escapeHtml(war.periodCategory)} &bull; ${escapeHtml(war.date)}</div>
            </div>
            <div class="card-arabic" lang="ar" dir="rtl">${escapeHtml(war.arabicName)}</div>
          </div>
          <div class="card-meta">${escapeHtml(war.location)} &bull; ${readMin} ${escapeHtml(ui.modal.minRead)} ${readBadge}</div>
          <div class="war-card-stats">
            <div><strong>${escapeHtml(ui.modal.warForcesLbl)}:</strong> ${escapeHtml(war.forces)}</div>
            <div><strong>${escapeHtml(ui.modal.warOutcomeLbl)}:</strong> ${escapeHtml(war.outcome)}</div>
          </div>
          <p class="card-summary">${escapeHtml(war.summary)}</p>
        </div>
        <div class="card-footer-lineage">
          <span>${escapeHtml(ui.modal.warLabel)} #${rawWar.order}</span>
          <span class="read-more-link">${escapeHtml(fullWaqiyaLbl)}</span>
        </div>
      </article>
    `;
  }

  function renderWars() {
    if (!els.warsGrid) return;
    const ui = t();
    const list = getWarsItems();
    if (els.warsCountPill) els.warsCountPill.textContent = `${list.length} ${ui.modal.warsWord}`;

    if (list.length === 0) {
      els.warsGrid.innerHTML = renderEmptyState(ui.modal.noMatches);
      return;
    }
    els.warsGrid.innerHTML = list.map(renderWarCard).join("");
  }

  function renderBookmarks() {
    const ui = t();
    renderRecentHistory();
    if (state.bookmarks.length === 0) {
      els.bookmarksGrid.innerHTML = renderEmptyState(ui.bookmarksEmpty);
      return;
    }

    const cards = [];
    state.bookmarks.forEach((key) => {
      const sep = key.indexOf(":");
      if (sep === -1) return;
      const kind = key.slice(0, sep);
      const id = key.slice(sep + 1);

      if (kind === "figure" && figuresById.has(id)) {
        cards.push(renderFigureCard(figuresById.get(id)));
      } else if (kind === "seerah" && seerahById.has(id)) {
        const rawCh = seerahById.get(id);
        const ch = localizeSeerah(rawCh);
        cards.push(`
          <article class="figure-card" tabindex="0" role="button" data-open-kind="seerah" data-open-id="${escapeHtml(rawCh.id)}">
            <div>
              <div class="card-badges"><span class="pill pill-gold">${escapeHtml(ui.modal.chapterLabel)} ${rawCh.order}</span></div>
              <h3 class="card-title">${escapeHtml(ch.title)}</h3>
              <div class="card-meta">${escapeHtml(ch.period)} &bull; ${escapeHtml(ch.date)}</div>
              <p class="card-summary">${escapeHtml(ch.summary)}</p>
            </div>
            <div class="card-footer-lineage">
              <span>${state.lang === "ur" ? "سیرتِ نبوی ﷺ" : "Prophetic Biography"}</span>
              <span class="read-more-link">${escapeHtml(ui.modal.fullHistoryLink)}</span>
            </div>
          </article>
        `);
      } else if (kind === "war" && warsById.has(id)) {
        cards.push(renderWarCard(warsById.get(id)));
      } else if (kind === "hadith" && hadithById.has(id)) {
        cards.push(renderHadithCard(hadithById.get(id)));
      } else if (kind === "era" && erasById.has(id)) {
        const rawEra = erasById.get(id);
        const era = localizeEra(rawEra);
        cards.push(`
          <article class="figure-card" tabindex="0" role="button" data-open-kind="era" data-open-id="${escapeHtml(rawEra.id)}">
            <div>
              <div class="card-badges"><span class="pill pill-gold">${escapeHtml(ui.modal.eraLabel)} ${rawEra.order}</span></div>
              <h3 class="card-title">${escapeHtml(era.title)}</h3>
              <div class="card-meta">${escapeHtml(era.period)}</div>
              <p class="card-summary">${escapeHtml(era.summary)}</p>
            </div>
            <div class="card-footer-lineage">
              <span>${escapeHtml(era.capital)}</span>
              <span class="read-more-link">${escapeHtml(ui.modal.fullHistoryLink)}</span>
            </div>
          </article>
        `);
      }
    });

    els.bookmarksGrid.innerHTML = cards.length > 0 ? cards.join("") : renderEmptyState(ui.bookmarksEmpty);
  }

  function renderProgressViews() {
    renderGuidedJourney();
    renderOverview();
    renderSeerah();
    renderWars();
    renderSahaba();
    renderSons();
    renderEras();
    if (state.activeTab === "bookmarks") renderBookmarks();
  }

  function renderAll() {
    updateSearchBanner();
    renderGuidedJourney();
    renderOverview();
    renderSeerah();
    renderWars();
    renderSahaba();
    renderSons();
    renderEras();
    renderHadithLibrary();
    if (window.IslamicHistoryBooksModule) {
      window.IslamicHistoryBooksModule.applyStaticStrings();
      if (state.activeTab === "books") window.IslamicHistoryBooksModule.render();
    }
    renderBookmarks();
  }

  /* =========================================================
     HADITH LIBRARY, 7 NARRATORS, COLLECTIONS & AUDIO ENGINE
     ========================================================= */
  function getDailyHadith() {
    const list = hadithData.items || [];
    if (list.length === 0) return null;
    const now = new Date();
    const dayIndex = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    return list[Math.abs(dayIndex) % list.length];
  }

  function getFilteredHadith() {
    const favSet = new Set(
      state.bookmarks.filter((k) => k.startsWith("hadith:")).map((k) => k.slice("hadith:".length))
    );
    const recentSet = new Set(state.recentHadith || []);

    return (hadithData.items || []).filter((h) => {
      if (state.hadithPersonalView === "favorites" && !favSet.has(h.id)) return false;
      if (state.hadithPersonalView === "recent" && !recentSet.has(h.id)) return false;
      if (state.hadithNarrator !== "all" && h.narratorId !== state.hadithNarrator) return false;
      if (state.hadithCollection !== "all" && h.collection !== state.hadithCollection) return false;
      if (state.hadithCategory !== "all" && !(h.categories || []).includes(state.hadithCategory)) return false;
      const q = (state.hadithSearch || "").trim();
      if (q) {
        return matchesQuery(
          [
            h.titleEn,
            h.titleUr,
            h.arabic,
            h.english,
            h.urdu,
            h.explanationEn,
            h.explanationUr,
            h.narratorNameEn,
            h.narratorNameUr,
            h.collection,
            h.referenceNumber,
            ...(h.categories || [])
          ],
          q
        );
      }
      return true;
    });
  }

  function renderHadithDaily() {
    if (!els.hadithOfDayBox) return;
    const h = getDailyHadith();
    if (!h) {
      els.hadithOfDayBox.innerHTML = "";
      return;
    }
    const isUr = state.lang === "ur";
    const hUi = t().hadith || EN_UI.hadith;
    const trans = isUr ? h.urdu : h.english;
    const narrator = isUr ? h.narratorNameUr : h.narratorNameEn;
    const title = isUr ? h.titleUr : h.titleEn;

    els.hadithOfDayBox.innerHTML = `
      <div class="hadith-daily-card">
        <div class="detail-top-tags">
          <span class="pill pill-gold">&#9733; ${escapeHtml(hUi.dailyBadge)} &bull; #${h.hadithNumber}</span>
          <span class="read-time-badge">${escapeHtml(h.referenceNumber)}</span>
        </div>
        <h3 style="margin-top:0.35rem; margin-bottom:0.5rem;">${escapeHtml(title)}</h3>
        <div class="hadith-card-arabic-preview">${escapeHtml(h.arabic)}</div>
        <p class="hadith-card-translation-preview" style="font-size:1.05rem; margin-bottom:0.85rem;">${escapeHtml(trans)}</p>
        <div class="card-footer-lineage">
          <span>${escapeHtml(narrator)} &bull; <strong>${escapeHtml(isUr ? h.gradeUr : h.grade)}</strong></span>
          <button type="button" class="btn btn-sm btn-primary" data-open-kind="hadith" data-open-id="${escapeHtml(h.id)}">
            ${escapeHtml(t().modal.fullHistoryLink)}
          </button>
        </div>
      </div>
    `;
  }

  function buildNarratorCardHtml(n) {
    const isUr = state.lang === "ur";
    const hUi = t().hadith || EN_UI.hadith;
    const rawFig = figuresById.get(n.figureId);
    const fig = rawFig ? localizeFigure(rawFig) : null;
    const name = fig ? fig.name : n.figureId;
    const bioSummary = isUr ? n.summaryUr : n.summaryEn;
    const countBadge = isUr ? n.countLabelUr : n.countLabelEn;
    const isActive = state.hadithNarrator === n.figureId;

    return `
      <article class="narrator-card ${isActive ? "active" : ""}" style="${isActive ? "border-color: var(--accent-gold); background: var(--accent-gold-bg);" : ""}">
        <div>
          <div class="narrator-count-badge" title="${escapeHtml(isUr ? hadithData.accuracyNoteUr : hadithData.accuracyNoteEn)}">
            &#128220; ${escapeHtml(countBadge)}
          </div>
          <div class="card-arabic" lang="ar" dir="rtl" style="font-size:1.18rem; margin-bottom:0.2rem;">${escapeHtml(rawFig ? rawFig.arabicName : "")}</div>
          <h4 class="card-title">${escapeHtml(name)}</h4>
          <p class="card-summary" style="-webkit-line-clamp:3; margin-bottom:0;">${escapeHtml(bioSummary)}</p>
        </div>
        <div class="narrator-actions">
          <button type="button" class="btn btn-sm btn-primary" data-filter-narrator="${escapeHtml(n.figureId)}">${escapeHtml(hUi.viewHadithBtn)}</button>
          <button type="button" class="btn btn-sm btn-outline" data-open-kind="figure" data-open-id="${escapeHtml(n.figureId)}">${escapeHtml(hUi.readBioBtn)}</button>
        </div>
      </article>
    `;
  }

  function buildCollectionCardHtml(col) {
    const isUr = state.lang === "ur";
    const isActive = state.hadithCollection === col.id;
    return `
      <button type="button" class="collection-card ${isActive ? "active" : ""}" data-filter-collection="${escapeHtml(col.id)}">
        <div class="collection-arabic" lang="ar" dir="rtl">${escapeHtml(col.arabic)}</div>
        <div class="collection-title">${escapeHtml(isUr ? col.titleUr : col.titleEn)}</div>
        <div class="card-meta" style="margin-bottom:0.35rem;">${escapeHtml(isUr ? col.compilerUr : col.compilerEn)}</div>
        <div style="font-size:0.88rem; color:var(--text-secondary); line-height:1.55;">${escapeHtml(isUr ? col.descUr : col.descEn)}</div>
      </button>
    `;
  }

  function buildCategoryCardHtml(cat) {
    const isUr = state.lang === "ur";
    const isActive = state.hadithCategory === cat.id;
    return `
      <button type="button" class="hadith-cat-card ${isActive ? "active" : ""}" data-filter-hadith-cat="${escapeHtml(cat.id)}">
        <span class="hadith-cat-icon" aria-hidden="true">${cat.icon}</span>
        <span>${escapeHtml(isUr ? cat.titleUr : cat.titleEn)}</span>
      </button>
    `;
  }

  function renderHadithNarrators() {
    if (!els.hadithNarratorsGrid) return;
    els.hadithNarratorsGrid.innerHTML = (hadithData.narrators || []).map(buildNarratorCardHtml).join("");
  }

  function renderHadithCollections() {
    if (!els.hadithCollectionsGrid) return;
    els.hadithCollectionsGrid.innerHTML = (hadithData.collections || []).map(buildCollectionCardHtml).join("");
  }

  function renderHadithCategories() {
    if (!els.hadithCategoriesGrid) return;
    els.hadithCategoriesGrid.innerHTML = (hadithData.categories || []).map(buildCategoryCardHtml).join("");
  }

  function renderHadithCard(h) {
    const isUr = state.lang === "ur";
    const hUi = t().hadith || EN_UI.hadith;
    const saved = isBookmarked("hadith", h.id);
    const isSpeaking = state.speakingHadithId === h.id;
    const catsHtml = (h.categories || [])
      .slice(0, 3)
      .map((catId) => {
        const catObj = (hadithData.categories || []).find((c) => c.id === catId);
        const label = catObj ? (isUr ? catObj.titleUr : catObj.titleEn) : catId;
        return `<span class="pill">${escapeHtml(label)}</span>`;
      })
      .join("");

    return `
      <article class="figure-card" tabindex="0" role="button" data-open-kind="hadith" data-open-id="${escapeHtml(h.id)}">
        <div>
          <div class="detail-top-tags" style="margin-bottom:0.55rem;">
            <span class="pill pill-gold">#${h.hadithNumber} &bull; ${escapeHtml(h.referenceNumber)}</span>
            <span class="read-time-badge">${escapeHtml(isUr ? h.gradeUr : h.grade)}</span>
          </div>
          <h3 class="card-title">${escapeHtml(isUr ? h.titleUr : h.titleEn)}</h3>
          <div class="card-meta">${escapeHtml(isUr ? h.narratorNameUr : h.narratorNameEn)}</div>
          <div class="hadith-card-arabic-preview" lang="ar" dir="rtl">${escapeHtml(h.arabic)}</div>
          <p class="card-summary hadith-card-translation-preview">${escapeHtml(isUr ? h.urdu : h.english)}</p>
          <div class="card-badges">${catsHtml}</div>
        </div>
        <div class="card-footer-lineage">
          <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-outline" data-hadith-audio="${escapeHtml(h.id)}">${escapeHtml(isSpeaking ? hUi.audioStop : hUi.audioListen)}</button>
            <button type="button" class="btn btn-sm ${saved ? "btn-primary" : "btn-outline"}" data-hadith-bookmark="${escapeHtml(h.id)}">${saved ? "★" : "☆"}</button>
          </div>
          <span class="read-more-link">${escapeHtml(t().modal.fullHistoryLink)}</span>
        </div>
      </article>
    `;
  }

  function renderHadithCards() {
    if (!els.hadithCardsGrid) return;
    const hUi = t().hadith || EN_UI.hadith;
    const favCount = state.bookmarks.filter((k) => k.startsWith("hadith:")).length;
    const recCount = (state.recentHadith || []).length;

    if (els.hadithFavCount) els.hadithFavCount.textContent = String(favCount);
    if (els.hadithRecentCount) els.hadithRecentCount.textContent = String(recCount);

    if (els.hadithPersonalViewFilter) {
      const btns = els.hadithPersonalViewFilter.querySelectorAll("[data-hadith-view]");
      if (btns[0]) btns[0].textContent = hUi.viewAll;
      if (btns[1]) btns[1].innerHTML = `${escapeHtml(hUi.viewFavs)} (<span id="hadithFavCount">${favCount}</span>)`;
      if (btns[2]) btns[2].innerHTML = `${escapeHtml(hUi.viewRecent)} (<span id="hadithRecentCount">${recCount}</span>)`;
      btns.forEach((b) => b.classList.toggle("active", b.dataset.hadithView === state.hadithPersonalView));
    }

    const hasFilter =
      Boolean(state.hadithSearch.trim()) ||
      state.hadithNarrator !== "all" ||
      state.hadithCollection !== "all" ||
      state.hadithCategory !== "all" ||
      state.hadithPersonalView !== "all";
    if (els.resetHadithFiltersBtn) els.resetHadithFiltersBtn.classList.toggle("hidden", !hasFilter);

    if (els.hadithActiveFiltersBar) {
      const chips = [];
      if (state.hadithNarrator !== "all") {
        const fig = figuresById.get(state.hadithNarrator);
        chips.push(`<span class="pill pill-gold">${escapeHtml(hUi.narratorLbl)}: ${escapeHtml(fig ? localizeFigure(fig).name : state.hadithNarrator)}</span>`);
      }
      if (state.hadithCollection !== "all") {
        chips.push(`<span class="pill pill-gold">${escapeHtml(hUi.collectionLbl)}: ${escapeHtml(state.hadithCollection)}</span>`);
      }
      if (state.hadithCategory !== "all") {
        chips.push(`<span class="pill pill-gold">${escapeHtml(state.hadithCategory)}</span>`);
      }
      els.hadithActiveFiltersBar.innerHTML = chips.join(" ");
      els.hadithActiveFiltersBar.classList.toggle("hidden", chips.length === 0);
    }

    const list = getFilteredHadith();
    if (els.hadithCountPill) els.hadithCountPill.textContent = `${list.length} ${hUi.hadithWord}`;
    els.hadithCardsGrid.innerHTML = list.length ? list.map(renderHadithCard).join("") : renderEmptyState(t().modal.noMatches);
  }

  function renderHadithSubnav() {
    const hUi = t().hadith || EN_UI.hadith;
    const favCount = state.bookmarks.filter((k) => k.startsWith("hadith:")).length;
    const navItems = [
      { tab: "hadith", icon: "📜", label: hUi.navLibrary || "Hadith Library" },
      { tab: "hadith-narrators", icon: "👥", label: hUi.navNarrators || "Sahaba Narrators" },
      { tab: "hadith-categories", icon: "🗂️", label: hUi.navCategories || "Categories" },
      { tab: "hadith-collections", icon: "📚", label: hUi.navCollections || "Collections" },
      { tab: "hadith-bookmarks", icon: "★", label: `${hUi.navBookmarks || "Bookmarked Hadith"} (${favCount})` }
    ];
    document.querySelectorAll(".hadith-subnav-host").forEach((host) => {
      const current = host.dataset.hadithSubnav || state.activeTab;
      host.innerHTML = `<nav class="hadith-subnav" aria-label="Hadith Sections">${navItems
        .map(
          (item) =>
            `<button type="button" class="hadith-subnav-btn ${current === item.tab ? "is-active" : ""}" data-jump-tab="${item.tab}"><span>${item.icon}</span><span>${escapeHtml(item.label)}</span></button>`
        )
        .join("")}</nav>`;
    });
  }

  function renderHadithNarratorsScreen() {
    const isUr = state.lang === "ur";
    if (els.screenNarratorsAccuracy) {
      els.screenNarratorsAccuracy.textContent = isUr ? hadithData.accuracyNoteUr : hadithData.accuracyNoteEn;
    }
    if (els.screenNarratorsGrid) {
      els.screenNarratorsGrid.innerHTML = (hadithData.narrators || []).map(buildNarratorCardHtml).join("");
    }
  }

  function renderHadithCategoriesScreen() {
    const hUi = t().hadith || EN_UI.hadith;
    if (els.screenCategoriesGrid) {
      els.screenCategoriesGrid.innerHTML = (hadithData.categories || []).map(buildCategoryCardHtml).join("");
    }
    if (els.screenCategoriesHadithGrid) {
      const list = (hadithData.items || []).filter(
        (h) => state.hadithCategory === "all" || (h.categories || []).includes(state.hadithCategory)
      );
      if (els.screenCatCountPill) els.screenCatCountPill.textContent = `${list.length} ${hUi.hadithWord}`;
      els.screenCategoriesHadithGrid.innerHTML = list.length
        ? list.map(renderHadithCard).join("")
        : renderEmptyState(t().modal.noMatches);
    }
  }

  function renderHadithCollectionsScreen() {
    const hUi = t().hadith || EN_UI.hadith;
    if (els.screenCollectionsGrid) {
      els.screenCollectionsGrid.innerHTML = (hadithData.collections || []).map(buildCollectionCardHtml).join("");
    }
    if (els.screenCollectionsHadithGrid) {
      const list = (hadithData.items || []).filter(
        (h) => state.hadithCollection === "all" || h.collection === state.hadithCollection
      );
      if (els.screenColCountPill) els.screenColCountPill.textContent = `${list.length} ${hUi.hadithWord}`;
      els.screenCollectionsHadithGrid.innerHTML = list.length
        ? list.map(renderHadithCard).join("")
        : renderEmptyState(t().modal.noMatches);
    }
  }

  function renderHadithBookmarksScreen() {
    const hUi = t().hadith || EN_UI.hadith;
    const favItems = state.bookmarks
      .filter((k) => k.startsWith("hadith:"))
      .map((k) => hadithById.get(k.slice("hadith:".length)))
      .filter(Boolean);

    if (els.hadithDrawerFavBadge) els.hadithDrawerFavBadge.textContent = String(favItems.length);
    if (els.screenBmCountPill) els.screenBmCountPill.textContent = `${favItems.length} ${hUi.hadithWord}`;
    if (els.screenBookmarkedHadithGrid) {
      els.screenBookmarkedHadithGrid.innerHTML = favItems.length
        ? favItems.map(renderHadithCard).join("")
        : renderEmptyState(hUi.noSavedHadith || t().bookmarksEmpty);
    }
    if (els.screenRecentHadithGrid) {
      const recentItems = (state.recentHadith || []).map((id) => hadithById.get(id)).filter(Boolean);
      els.screenRecentHadithGrid.innerHTML = recentItems.length
        ? recentItems.map(renderHadithCard).join("")
        : renderEmptyState(hUi.noRecentHadith || t().modal.noMatches);
    }
  }

  function renderAllHadithScreens() {
    renderHadithSubnav();
    renderHadithNarratorsScreen();
    renderHadithCategoriesScreen();
    renderHadithCollectionsScreen();
    renderHadithBookmarksScreen();
  }

  function renderHadithLibrary() {
    if (els.hadithCardsGrid) {
      renderHadithDaily();
      renderHadithNarrators();
      renderHadithCollections();
      renderHadithCategories();
      renderHadithCards();
    }
    renderAllHadithScreens();
  }

  function toggleHadithAudio(hadithId) {
    const h = hadithById.get(hadithId);
    if (!h) return;
    if (!("speechSynthesis" in window)) {
      showToast(state.lang === "ur" ? "آپ کا براؤزر آڈیو سپیچ کی سہولت نہیں رکھتا" : "Speech audio is not supported in this browser.");
      return;
    }

    if (state.speakingHadithId === hadithId) {
      window.speechSynthesis.cancel();
      state.speakingHadithId = null;
      renderHadithCards();
      if (state.currentModalItem?.kind === "hadith") openDetail("hadith", hadithId, false);
      return;
    }

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(h.arabic);
    const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
    const arVoice = voices.find((v) => (v.lang || "").toLowerCase().startsWith("ar"));
    if (arVoice) {
      utter.voice = arVoice;
      utter.lang = arVoice.lang;
    } else {
      utter.text = state.lang === "ur" ? h.urdu : h.english;
      utter.lang = state.lang === "ur" ? "ur-PK" : "en-US";
    }
    utter.rate = 0.9;
    utter.onend = () => {
      state.speakingHadithId = null;
      renderHadithCards();
    };
    utter.onerror = () => {
      state.speakingHadithId = null;
      renderHadithCards();
      renderAllHadithScreens();
    };
    state.speakingHadithId = hadithId;
    window.speechSynthesis.speak(utter);
    renderHadithCards();
    renderAllHadithScreens();
  }

  async function shareHadith(hadithId) {
    const h = hadithById.get(hadithId);
    if (!h) return;
    const hUi = t().hadith || EN_UI.hadith;
    const shareText = `${h.titleEn}\n\n${h.arabic}\n\n${h.english}\n\n${h.urdu}\n\nReference: ${h.referenceNumber} (${h.grade})`;
    if (navigator.share) {
      try {
        await navigator.share({ title: h.titleEn, text: shareText });
        return;
      } catch (_ignore) {}
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
      }
      showToast(hUi.copiedToast);
    } catch (_err) {
      showToast(hUi.copiedToast);
    }
  }

  /* =========================================================
     TAB SWITCHING
     ========================================================= */
  function openNavDrawer() {
    if (!els.appNavDrawer || !els.navDrawerBackdrop) return;
    els.appNavDrawer.classList.add("open");
    els.appNavDrawer.setAttribute("aria-hidden", "false");
    els.navDrawerBackdrop.classList.remove("hidden");
    if (els.menuToggleBtn) els.menuToggleBtn.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  }

  function closeNavDrawer() {
    if (!els.appNavDrawer || !els.navDrawerBackdrop) return;
    els.appNavDrawer.classList.remove("open");
    els.appNavDrawer.setAttribute("aria-hidden", "true");
    els.navDrawerBackdrop.classList.add("hidden");
    if (els.menuToggleBtn) els.menuToggleBtn.setAttribute("aria-expanded", "false");
    if (
      (!els.detailModal || els.detailModal.classList.contains("hidden")) &&
      (!els.authModal || els.authModal.classList.contains("hidden"))
    ) {
      document.body.style.overflow = "";
    }
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    const ui = t();
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    if (els.activeSectionLabel && ui.tabs[tabName]) {
      els.activeSectionLabel.textContent = ui.tabs[tabName];
    }
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tab-${tabName}`);
    });
    updateSearchBanner();
    closeNavDrawer();
    if (tabName === "hadith") renderHadithLibrary();
    if (tabName === "hadith-narrators") {
      renderHadithSubnav();
      renderHadithNarratorsScreen();
    }
    if (tabName === "hadith-categories") {
      renderHadithSubnav();
      renderHadithCategoriesScreen();
    }
    if (tabName === "hadith-collections") {
      renderHadithSubnav();
      renderHadithCollectionsScreen();
    }
    if (tabName === "hadith-bookmarks") {
      renderHadithSubnav();
      renderHadithBookmarksScreen();
    }
    if (tabName === "books" && window.IslamicHistoryBooksModule) {
      window.IslamicHistoryBooksModule.render();
    }
    if (tabName === "book-notes" && window.IslamicHistoryBooksModule) {
      window.IslamicHistoryBooksModule.renderMyNotesPage();
    }
    if (tabName === "bookmarks") renderBookmarks();
    if (tabName === "quiz") {
      renderQuizArena();
      renderQuizHistory();
    }
  }

  /* =========================================================
     MODAL RENDERERS & INTERACTIVE FAMILY TREE
     ========================================================= */
  function renderPersonLink(personObj, relationTag) {
    const ui = t();
    if (!personObj || !personObj.name) return "";
    const displayName = localizePersonName(personObj);
    if (personObj.id && figuresById.has(personObj.id)) {
      const arrow = state.lang === "ur" ? "&larr;" : "&rarr;";
      return `
        <button class="lineage-btn" data-open-kind="figure" data-open-id="${escapeHtml(personObj.id)}">
          <span>${escapeHtml(displayName)}</span>
          ${relationTag ? `<span class="rel-tag">${escapeHtml(relationTag)}</span>` : `<span class="rel-tag">${escapeHtml(ui.modal.viewProfile)} ${arrow}</span>`}
        </button>
      `;
    }
    return `<span class="lineage-btn" style="cursor:default; opacity:0.86;">${escapeHtml(displayName)}</span>`;
  }

  function renderVisualFamilyTree(rawFig, fig) {
    const ui = t();
    const fam = rawFig.family || {};
    const hasParents = !!(fam.father || fam.mother);
    const spouses = fam.spouses || [];
    const children = fam.children || [];

    const parentsHtml = hasParents
      ? `${fam.father ? renderPersonLink(fam.father, ui.modal.fatherTag) : ""}${
          fam.mother ? renderPersonLink(fam.mother, ui.modal.motherTag) : ""
        }`
      : `<span class="card-meta" style="margin:0;">${escapeHtml(ui.modal.noParents)}</span>`;

    const spousesHtml =
      spouses.length > 0 ? spouses.map((s) => renderPersonLink(s, ui.modal.spouseTag)).join("") : "";

    const childrenHtml =
      children.length > 0
        ? children.map((c) => renderPersonLink(c, ui.modal.childTag)).join("")
        : `<span class="card-meta" style="margin:0;">${escapeHtml(ui.modal.noChildren)}</span>`;

    return `
      <div class="family-tree-diagram">
        <div class="tree-tier">
          <div class="tree-tier-label">${escapeHtml(ui.modal.parents)}</div>
          <div class="tree-tier-nodes">${parentsHtml}</div>
        </div>

        <div class="tree-connector" aria-hidden="true"></div>

        <div class="tree-tier">
          <div class="tree-tier-label">${escapeHtml(ui.modal.subjectSpouses)}</div>
          <div class="tree-tier-nodes" style="align-items:center;">
            <span class="tree-self-node">${escapeHtml(fig.name.split(" (")[0])}</span>
            ${spousesHtml}
          </div>
        </div>

        <div class="tree-connector" aria-hidden="true"></div>

        <div class="tree-tier">
          <div class="tree-tier-label">${escapeHtml(ui.modal.children)}</div>
          <div class="tree-tier-nodes">${childrenHtml}</div>
        </div>
      </div>
    `;
  }

  function getLandmarkAsset(itemId) {
    const v = DB.visuals;
    if (!v || !v.mediaMap || !v.landmarks) return null;
    const key = v.mediaMap[itemId];
    return key ? v.landmarks[key] || null : null;
  }

  function renderStitchPeopleGrid(figIds) {
    const st = t().states || EN_UI.states;
    const cards = (figIds || [])
      .map((id) => figuresById.get(id))
      .filter(Boolean)
      .slice(0, 6)
      .map((fig) => {
        const loc = localizeFigure(fig);
        const initial = (loc.name || "?").trim().charAt(0).toUpperCase();
        return `
          <button class="key-person-tile" data-open-kind="figure" data-open-id="${escapeHtml(fig.id)}">
            <span class="key-person-avatar" aria-hidden="true">${escapeHtml(initial)}</span>
            <span class="key-person-name">${escapeHtml(loc.name)}</span>
          </button>
        `;
      })
      .join("");

    if (!cards) return "";
    return `
      <div class="highlight-card">
        <div class="highlight-card-title">&#128101; ${escapeHtml(st.keyPeopleBoxTitle)}</div>
        <div class="key-people-grid">${cards}</div>
      </div>
    `;
  }

  function renderStitchWhyMatters(text) {
    if (!text) return "";
    const st = t().states || EN_UI.states;
    return `
      <div class="why-matters-banner">
        <span class="why-matters-icon" aria-hidden="true">&#128161;</span>
        <div>
          <div class="why-matters-title">${escapeHtml(st.whyMattersTitle)}</div>
          <p class="why-matters-text">${escapeHtml(text)}</p>
        </div>
      </div>
    `;
  }

  function renderFactDisclaimerBar() {
    const st = t().states || EN_UI.states;
    return `
      <div class="fact-disclaimer-bar">
        <span aria-hidden="true">&#9432;</span>
        <span>${escapeHtml(st.sourceDisclaimer)}</span>
      </div>
    `;
  }

  function renderStitchHeaderHero(itemId, { topTagsHtml, arabicTitle, title, subtitle }) {
    const lm = getLandmarkAsset(itemId);
    const isUr = state.lang === "ur";
    const mainBlock = `
      <div>
        ${topTagsHtml}
        ${arabicTitle ? `<div class="detail-arabic" lang="ar" dir="rtl">${escapeHtml(arabicTitle)}</div>` : ""}
        <h2 class="detail-title" id="modalTitle">${escapeHtml(title)}</h2>
        <p class="detail-subtitle">${subtitle}</p>
      </div>
    `;

    if (!lm) return mainBlock;
    return `
      <div class="answer-hero-split">
        <div class="answer-hero-thumb">
          <img src="${escapeHtml(lm.src)}" data-fallback="${escapeHtml(lm.fallbackSrc || "")}" onerror="if(this.dataset.fallback&&this.src!==this.dataset.fallback){this.src=this.dataset.fallback;}" alt="${escapeHtml(isUr ? lm.altUr : lm.altEn)}" />
        </div>
        ${mainBlock}
      </div>
    `;
  }

  function renderFigureModal(rawFig) {
    const ui = t();
    const st = ui.states || EN_UI.states;
    const fig = localizeFigure(rawFig);
    const readMin = estimateReadMinutes(fig.fullHistory);
    const badges = (rawFig.categories || [])
      .map((c, idx) => `<span class="pill ${idx === 0 ? "pill-gold" : ""}">${escapeHtml(localizeCategory(c))}</span>`)
      .join("");

    const paragraphs = (fig.fullHistory || []).map((p) => `<p>${escapeHtml(p)}</p>`).join("");
    const contributions = (fig.contributions || []).map((c) => `<li>${escapeHtml(c)}</li>`).join("");
    const events = (fig.keyEvents || []).map((e) => `<div class="mini-timeline-item">${escapeHtml(e)}</div>`).join("");

    const familyPeopleIds = [];
    if (rawFig.family) {
      if (rawFig.family.father && rawFig.family.father.id) familyPeopleIds.push(rawFig.family.father.id);
      if (rawFig.family.mother && rawFig.family.mother.id) familyPeopleIds.push(rawFig.family.mother.id);
      (rawFig.family.spouses || []).forEach((s) => s.id && familyPeopleIds.push(s.id));
      (rawFig.family.children || []).forEach((c) => c.id && familyPeopleIds.push(c.id));
    }
    const keyPeopleCard = renderStitchPeopleGrid(familyPeopleIds);

    const quoteHtml =
      fig.quote && fig.quote.text
        ? `
        <section class="detail-section" id="sec-quote">
          <h3>${escapeHtml(ui.modal.quoteHeading)}</h3>
          <blockquote class="quote-box">
            "${escapeHtml(fig.quote.text)}"
            <footer style="margin-top:0.45rem; font-style:normal; font-size:0.85rem; color:var(--text-secondary);">
              &mdash; ${escapeHtml(fig.quote.source || "")}
            </footer>
          </blockquote>
        </section>
      `
        : "";

    const eraLbl = state.lang === "ur" ? "تاریخی دور" : "Historical Era";
    const lifeLbl = state.lang === "ur" ? "مدتِ حیات" : "Lifespan";
    const placeLbl = state.lang === "ur" ? "وطن / مدفن" : "Origin / Resting Place";

    const headerHeroHtml = renderStitchHeaderHero(rawFig.id, {
      topTagsHtml: `<div class="detail-top-tags"><div class="card-badges" style="margin-bottom:0;">${badges}</div><span class="read-time-badge">${readMin} ${escapeHtml(ui.modal.minRead)}</span></div>`,
      arabicTitle: fig.arabicName,
      title: fig.name,
      subtitle: `${escapeHtml(fig.honorific)} &mdash; <strong>${escapeHtml(fig.title)}</strong>`
    });

    const highlightsBentoHtml =
      events || keyPeopleCard
        ? `<div class="answer-highlights-grid">
            ${
              events
                ? `<div class="highlight-card" id="sec-events">
                    <div class="highlight-card-title">&#128197; ${escapeHtml(st.timelineBoxTitle)}</div>
                    <div class="mini-timeline">${events}</div>
                  </div>`
                : ""
            }
            ${keyPeopleCard}
          </div>`
        : "";

    const narratorMeta = narratorsById.get(rawFig.id);
    const narratedBySahabi = (hadithData.items || []).filter((h) => h.narratorId === rawFig.id);
    const hUi = ui.hadith || EN_UI.hadith;
    const isUr = state.lang === "ur";

    const narratorExtraHtml =
      narratorMeta || narratedBySahabi.length > 0
        ? `
        ${
          narratorMeta
            ? `<section class="detail-section">
                <div class="narrator-count-badge">&#128220; ${escapeHtml(isUr ? narratorMeta.countLabelUr : narratorMeta.countLabelEn)}</div>
                <div class="hadith-accuracy-banner" style="margin-bottom:1.1rem;">
                  ${escapeHtml(isUr ? hadithData.accuracyNoteUr : hadithData.accuracyNoteEn)}
                </div>
                <div class="answer-highlights-grid">
                  <div class="highlight-card">
                    <div class="highlight-card-title">&#127793; ${escapeHtml(hUi.earlyLifeHeading)}</div>
                    <p style="margin:0; font-size:var(--read-font-size); line-height:1.7;">${escapeHtml(isUr ? narratorMeta.earlyLifeUr : narratorMeta.earlyLifeEn)}</p>
                  </div>
                  <div class="highlight-card">
                    <div class="highlight-card-title">&#128332; ${escapeHtml(hUi.prophetRelHeading)}</div>
                    <p style="margin:0; font-size:var(--read-font-size); line-height:1.7;">${escapeHtml(isUr ? narratorMeta.prophetRelationshipUr : narratorMeta.prophetRelationshipEn)}</p>
                  </div>
                </div>
                <div class="highlight-card" style="margin-bottom:1.35rem;">
                  <div class="highlight-card-title">&#128218; ${escapeHtml(hUi.knowledgeHeading)}</div>
                  <p style="margin-bottom:0.75rem; font-size:var(--read-font-size); line-height:1.7;">${escapeHtml(isUr ? narratorMeta.knowledgeAndTeachingsUr : narratorMeta.knowledgeAndTeachingsEn)}</p>
                  <div class="meta-cell-label" style="margin-bottom:0.35rem;">${escapeHtml(hUi.colRefsHeading)}</div>
                  <div class="lineage-chips">
                    ${(narratorMeta.collectionRefsEn || []).map((col) => `<span class="pill pill-gold">${escapeHtml(col)}</span>`).join("")}
                  </div>
                </div>
              </section>`
            : ""
        }
        ${
          narratedBySahabi.length > 0
            ? `<section class="detail-section">
                <h3>&#128220; ${escapeHtml(hUi.narratedListHeading)} (${narratedBySahabi.length})</h3>
                <div class="cards-grid">${narratedBySahabi.map(renderHadithCard).join("")}</div>
              </section>`
            : ""
        }
      `
        : "";

    return `
      <header class="detail-header">
        ${headerHeroHtml}

        <div class="detail-meta-grid">
          <div>
            <span class="meta-cell-label">${eraLbl}</span>
            <span class="meta-cell-value">${escapeHtml(fig.era)}</span>
          </div>
          <div>
            <span class="meta-cell-label">${lifeLbl}</span>
            <span class="meta-cell-value">${escapeHtml(fig.lifespan)}</span>
          </div>
          <div>
            <span class="meta-cell-label">${placeLbl}</span>
            <span class="meta-cell-value">${escapeHtml(fig.birthPlace)}</span>
          </div>
        </div>
      </header>

      <div class="detail-jump-bar" aria-label="Jump to section">
        <button class="jump-pill" data-scroll-sec="sec-role">${escapeHtml(ui.modal.jumpRole)}</button>
        <button class="jump-pill" data-scroll-sec="sec-bio">${escapeHtml(ui.modal.jumpBio)}</button>
        ${contributions ? `<button class="jump-pill" data-scroll-sec="sec-contrib">${escapeHtml(ui.modal.jumpContrib)}</button>` : ""}
        ${events ? `<button class="jump-pill" data-scroll-sec="sec-events">${escapeHtml(ui.modal.jumpEvents)}</button>` : ""}
        <button class="jump-pill" data-scroll-sec="sec-family">${escapeHtml(ui.modal.jumpFamily)}</button>
      </div>

      ${renderStitchWhyMatters(fig.roleInIslam)}
      ${highlightsBentoHtml}

      <section class="detail-section" id="sec-role">
        <h3>${escapeHtml(ui.modal.roleHeading)}</h3>
        <div class="role-box">
          <p style="margin-bottom:0;">${escapeHtml(fig.roleInIslam)}</p>
        </div>
      </section>

      <section class="detail-section editorial-prose" id="sec-bio">
        <h3>${escapeHtml(ui.modal.bioHeading)}</h3>
        ${paragraphs}
      </section>

      ${
        contributions
          ? `<section class="detail-section" id="sec-contrib">
              <h3>${escapeHtml(ui.modal.contribHeading)}</h3>
              <ul class="detail-list">${contributions}</ul>
            </section>`
          : ""
      }

      ${quoteHtml}

      <section class="detail-section" id="sec-family">
        <h3>${escapeHtml(ui.modal.familyHeading)}</h3>
        ${renderVisualFamilyTree(rawFig, fig)}
      </section>

      ${narratorExtraHtml}

      ${renderFactDisclaimerBar()}
    `;
  }

  function renderHadithModal(h) {
    const ui = t();
    const hUi = ui.hadith || EN_UI.hadith;
    const isUr = state.lang === "ur";
    const saved = isBookmarked("hadith", h.id);
    const isSpeaking = state.speakingHadithId === h.id;
    const focusClass = state.hadithArabicFocus ? "arabic-focus-active" : "";

    const catsHtml = (h.categories || [])
      .map((catId) => {
        const catObj = (hadithData.categories || []).find((c) => c.id === catId);
        const label = catObj ? (isUr ? catObj.titleUr : catObj.titleEn) : catId;
        return `<span class="pill">${escapeHtml(label)}</span>`;
      })
      .join("");

    const narratorLinkHtml = h.narratorId && figuresById.has(h.narratorId)
      ? `<button type="button" class="lineage-btn" data-open-kind="figure" data-open-id="${escapeHtml(h.narratorId)}">${escapeHtml(isUr ? h.narratorNameUr : h.narratorNameEn)} &rarr;</button>`
      : escapeHtml(isUr ? h.narratorNameUr : h.narratorNameEn);

    return `
      <div class="hadith-reading-card ${focusClass}">
        <header class="detail-header">
          <div class="detail-top-tags">
            <span class="pill pill-gold">#${h.hadithNumber} &bull; ${escapeHtml(h.referenceNumber)}</span>
            <span class="read-time-badge">${escapeHtml(isUr ? h.gradeUr : h.grade)}</span>
          </div>
          <h2 class="detail-title" id="modalTitle">${escapeHtml(isUr ? h.titleUr : h.titleEn)}</h2>
          <div class="card-badges" style="margin-top:0.55rem;">${catsHtml}</div>

          <div class="detail-meta-grid">
            <div>
              <span class="meta-cell-label">${escapeHtml(hUi.narratorLbl)}</span>
              <span class="meta-cell-value">${narratorLinkHtml}</span>
            </div>
            <div>
              <span class="meta-cell-label">${escapeHtml(hUi.collectionLbl)}</span>
              <span class="meta-cell-value">${escapeHtml(h.collection)}</span>
            </div>
            <div>
              <span class="meta-cell-label">${escapeHtml(hUi.refLbl)}</span>
              <span class="meta-cell-value">${escapeHtml(h.referenceNumber)}</span>
            </div>
            <div>
              <span class="meta-cell-label">${escapeHtml(hUi.gradeLbl)}</span>
              <span class="meta-cell-value">${escapeHtml(isUr ? h.gradeUr : h.grade)}</span>
            </div>
          </div>
        </header>

        <div class="hadith-action-toolbar">
          <button type="button" class="btn btn-sm btn-primary" data-hadith-audio="${escapeHtml(h.id)}">${escapeHtml(isSpeaking ? hUi.audioStop : hUi.audioListen)}</button>
          <button type="button" class="btn btn-sm ${saved ? "btn-primary" : "btn-outline"}" data-hadith-bookmark="${escapeHtml(h.id)}">${escapeHtml(saved ? ui.modal.saved : ui.modal.save)}</button>
          <button type="button" class="btn btn-sm btn-outline" data-hadith-share="${escapeHtml(h.id)}">&#128279; ${escapeHtml(hUi.shareBtn)}</button>
          <button type="button" class="btn btn-sm ${state.hadithArabicFocus ? "btn-primary" : "btn-outline"}" id="modalArabicFocusToggle">&#1593; ${escapeHtml(hUi.arabicFocusLabel)}</button>
        </div>

        <section class="detail-section">
          <h3>${escapeHtml(hUi.arabicHeading)}</h3>
          <div class="hadith-arabic-box" lang="ar" dir="rtl">${escapeHtml(h.arabic)}</div>
        </section>

        <div class="hadith-translations-grid">
          <div class="hadith-translation-panel">
            <h4>${escapeHtml(hUi.englishHeading)}</h4>
            <p style="font-size:var(--read-font-size); line-height:1.78; margin:0;">${escapeHtml(h.english)}</p>
          </div>
          <div class="hadith-translation-panel">
            <h4>${escapeHtml(hUi.urduHeading)}</h4>
            <p class="hadith-urdu-text" lang="ur" dir="rtl" style="margin:0;">${escapeHtml(h.urdu)}</p>
          </div>
        </div>

        ${renderStitchWhyMatters(isUr ? h.explanationUr : h.explanationEn)}

        <div class="hadith-verify-box">
          <strong>${escapeHtml(hUi.verifyHeading)}:</strong>
          <p style="margin:0.35rem 0 0; font-size:0.95rem; color:var(--text-secondary);">
            ${escapeHtml(isUr ? h.referenceNoteUr : h.referenceNoteEn)}
          </p>
        </div>
      </div>
    `;
  }

  function renderSeerahModal(rawCh) {
    const ui = t();
    const ch = localizeSeerah(rawCh);
    const readMin = estimateReadMinutes(ch.fullNarrative);
    const narrative = (ch.fullNarrative || []).map((p) => `<p>${escapeHtml(p)}</p>`).join("");
    const lessons = (ch.lessons || []).map((l) => `<li>${escapeHtml(l)}</li>`).join("");
    const linkedHtml = (rawCh.linkedFigures || [])
      .map((id) => figuresById.get(id))
      .filter(Boolean)
      .map((fig) => renderPersonLink({ id: fig.id, name: localizeFigure(fig).name }, ui.modal.viewProfile))
      .join("");

    const headerHeroHtml = renderStitchHeaderHero(rawCh.id, {
      topTagsHtml: `<div class="detail-top-tags"><span class="pill pill-gold">${escapeHtml(ui.modal.chapterLabel)} ${rawCh.order} ${escapeHtml(ui.modal.ofWord)} ${DB.seerahChapters.length} &bull; ${escapeHtml(ch.period)}</span><span class="read-time-badge">${readMin} ${escapeHtml(ui.modal.minRead)}</span></div>`,
      arabicTitle: "",
      title: ch.title,
      subtitle: `${escapeHtml(ch.date)} &mdash; ${escapeHtml(ch.summary)}`
    });

    return `
      <header class="detail-header">
        ${headerHeroHtml}
      </header>

      ${renderStitchWhyMatters((ch.lessons && ch.lessons[0]) || ch.summary)}

      ${(rawCh.linkedFigures || []).length ? `<div style="margin-bottom:1.4rem;">${renderStitchPeopleGrid(rawCh.linkedFigures)}</div>` : ""}

      <section class="detail-section">
        <h3>${escapeHtml(ui.modal.chapterSummary)}</h3>
        <div class="role-box"><p style="margin-bottom:0;">${escapeHtml(ch.summary)}</p></div>
      </section>

      <section class="detail-section editorial-prose">
        <h3>${escapeHtml(ui.modal.chapterNarrative)}</h3>
        ${narrative}
      </section>

      ${
        lessons
          ? `<section class="detail-section">
              <h3>${escapeHtml(ui.modal.chapterLessons)}</h3>
              <ul class="detail-list">${lessons}</ul>
            </section>`
          : ""
      }

      ${
        linkedHtml
          ? `<section class="detail-section">
              <h3>${escapeHtml(ui.modal.chapterFigures)}</h3>
              <div class="lineage-chips">${linkedHtml}</div>
            </section>`
          : ""
      }

      ${renderFactDisclaimerBar()}
    `;
  }

  function renderEraModal(rawEra) {
    const ui = t();
    const st = ui.states || EN_UI.states;
    const era = localizeEra(rawEra);
    const readMin = estimateReadMinutes(era.fullNarrative);
    const narrative = (era.fullNarrative || []).map((p) => `<p>${escapeHtml(p)}</p>`).join("");
    const achievements = (era.keyAchievements || []).map((a) => `<li>${escapeHtml(a)}</li>`).join("");
    const milestones = (era.milestones || []).map((m) => `<div class="mini-timeline-item">${escapeHtml(m)}</div>`).join("");
    const linkedHtml = (rawEra.keyFigures || []).map((f) => renderPersonLink(f, ui.modal.biographyLink)).join("");
    const centerLbl = state.lang === "ur" ? "مرکز:" : "Center:";
    const keyPeopleCard = renderStitchPeopleGrid((rawEra.keyFigures || []).map((f) => f.id));

    const headerHeroHtml = renderStitchHeaderHero(rawEra.id, {
      topTagsHtml: `<div class="detail-top-tags"><span class="pill pill-gold">${escapeHtml(ui.modal.eraLabel)} ${rawEra.order} ${escapeHtml(ui.modal.ofWord)} ${DB.eras.length}</span><span class="read-time-badge">${readMin} ${escapeHtml(ui.modal.minRead)}</span></div>`,
      arabicTitle: era.arabicTitle,
      title: era.title,
      subtitle: `${escapeHtml(era.period)} &bull; ${centerLbl} <strong>${escapeHtml(era.capital)}</strong>`
    });

    return `
      <header class="detail-header">
        ${headerHeroHtml}
      </header>

      ${renderStitchWhyMatters(era.whyItMatters || era.turningPoint || era.summary)}

      ${
        milestones || keyPeopleCard
          ? `<div class="answer-highlights-grid">
              ${
                milestones
                  ? `<div class="highlight-card">
                      <div class="highlight-card-title">&#128197; ${escapeHtml(st.timelineBoxTitle)}</div>
                      <div class="mini-timeline">${milestones}</div>
                    </div>`
                  : ""
              }
              ${keyPeopleCard}
            </div>`
          : ""
      }

      <section class="detail-section">
        <h3>${escapeHtml(ui.modal.eraOverview)}</h3>
        <div class="role-box"><p style="margin-bottom:0;">${escapeHtml(era.summary)}</p></div>
        ${
          era.turningPoint
            ? `<div class="turning-point-box"><strong>${escapeHtml(ui.modal.eraTurningPoint)}</strong> ${escapeHtml(era.turningPoint)}</div>`
            : ""
        }
      </section>

      <section class="detail-section editorial-prose">
        <h3>${escapeHtml(ui.modal.eraNarrative)}</h3>
        ${narrative}
      </section>

      ${
        achievements
          ? `<section class="detail-section">
              <h3>${escapeHtml(ui.modal.eraAchievements)}</h3>
              <ul class="detail-list">${achievements}</ul>
            </section>`
          : ""
      }

      ${
        linkedHtml
          ? `<section class="detail-section">
              <h3>${escapeHtml(ui.modal.eraFigures)}</h3>
              <div class="lineage-chips">${linkedHtml}</div>
            </section>`
          : ""
      }

      ${renderFactDisclaimerBar()}
    `;
  }

  function renderWarModal(rawWar) {
    const ui = t();
    const st = ui.states || EN_UI.states;
    const war = localizeWar(rawWar);
    const readMin = estimateReadMinutes(war.fullWaqiya);
    const waqiyaHtml = (war.fullWaqiya || []).map((p) => `<p>${escapeHtml(p)}</p>`).join("");
    const turnsHtml = (war.turningPoints || []).map((tp) => `<div class="mini-timeline-item">${escapeHtml(tp)}</div>`).join("");
    const lessonsHtml = (war.lessons || []).map((l) => `<li>${escapeHtml(l)}</li>`).join("");
    const linkedHtml = (rawWar.linkedFigures || [])
      .map((id) => figuresById.get(id))
      .filter(Boolean)
      .map((fig) => renderPersonLink({ id: fig.id, name: localizeFigure(fig).name }, ui.modal.viewProfile))
      .join("");
    const keyPeopleCard = renderStitchPeopleGrid(rawWar.linkedFigures || []);

    const quoteHtml =
      war.quote && war.quote.text
        ? `
        <section class="detail-section">
          <h3>${escapeHtml(ui.modal.quoteHeading)}</h3>
          <blockquote class="quote-box">
            "${escapeHtml(war.quote.text)}"
            <footer style="margin-top:0.45rem; font-style:normal; font-size:0.85rem; color:var(--text-secondary);">
              &mdash; ${escapeHtml(war.quote.source || "")}
            </footer>
          </blockquote>
        </section>
      `
        : "";

    const headerHeroHtml = renderStitchHeaderHero(rawWar.id, {
      topTagsHtml: `<div class="detail-top-tags"><span class="pill pill-gold">${escapeHtml(ui.modal.warLabel)} #${rawWar.order} &bull; ${escapeHtml(war.periodCategory)}</span><span class="read-time-badge">${readMin} ${escapeHtml(ui.modal.minRead)}</span></div>`,
      arabicTitle: war.arabicName,
      title: war.name,
      subtitle: escapeHtml(war.summary)
    });

    return `
      <header class="detail-header">
        ${headerHeroHtml}

        <div class="detail-meta-grid">
          <div>
            <span class="meta-cell-label">${escapeHtml(ui.modal.warDateLbl)}</span>
            <span class="meta-cell-value">${escapeHtml(war.date)}</span>
          </div>
          <div>
            <span class="meta-cell-label">${escapeHtml(ui.modal.warLocLbl)}</span>
            <span class="meta-cell-value">${escapeHtml(war.location)}</span>
          </div>
          <div>
            <span class="meta-cell-label">${escapeHtml(ui.modal.warCmdLbl)}</span>
            <span class="meta-cell-value">${escapeHtml(war.commanders)}</span>
          </div>
          <div>
            <span class="meta-cell-label">${escapeHtml(ui.modal.warForcesLbl)}</span>
            <span class="meta-cell-value">${escapeHtml(war.forces)}</span>
          </div>
          <div style="grid-column: 1 / -1;">
            <span class="meta-cell-label">${escapeHtml(ui.modal.warOutcomeLbl)}</span>
            <span class="meta-cell-value">${escapeHtml(war.outcome)}</span>
          </div>
        </div>
      </header>

      <div class="detail-jump-bar" aria-label="Jump to section">
        <button class="jump-pill" data-scroll-sec="sec-war-cause">${escapeHtml(ui.modal.warCause)}</button>
        <button class="jump-pill" data-scroll-sec="sec-war-waqiya">${escapeHtml(ui.modal.warWaqiya)}</button>
        ${turnsHtml ? `<button class="jump-pill" data-scroll-sec="sec-war-turns">${escapeHtml(ui.modal.warTurningPoints)}</button>` : ""}
        ${lessonsHtml ? `<button class="jump-pill" data-scroll-sec="sec-war-lessons">${escapeHtml(ui.modal.warLessons)}</button>` : ""}
      </div>

      ${renderStitchWhyMatters((war.lessons && war.lessons[0]) || war.outcome)}

      ${
        turnsHtml || keyPeopleCard
          ? `<div class="answer-highlights-grid">
              ${
                turnsHtml
                  ? `<div class="highlight-card" id="sec-war-turns">
                      <div class="highlight-card-title">&#128197; ${escapeHtml(ui.modal.warTurningPoints)}</div>
                      <div class="mini-timeline">${turnsHtml}</div>
                    </div>`
                  : ""
              }
              ${keyPeopleCard}
            </div>`
          : ""
      }

      <section class="detail-section" id="sec-war-cause">
        <h3>${escapeHtml(ui.modal.warCause)}</h3>
        <div class="role-box"><p style="margin-bottom:0;">${escapeHtml(war.causeAndContext)}</p></div>
      </section>

      <section class="detail-section editorial-prose" id="sec-war-waqiya">
        <h3>${escapeHtml(ui.modal.warWaqiya)}</h3>
        ${waqiyaHtml}
      </section>

      ${
        lessonsHtml
          ? `<section class="detail-section" id="sec-war-lessons">
              <h3>${escapeHtml(ui.modal.warLessons)}</h3>
              <ul class="detail-list">${lessonsHtml}</ul>
            </section>`
          : ""
      }

      ${quoteHtml}

      ${
        linkedHtml
          ? `<section class="detail-section">
              <h3>${escapeHtml(ui.modal.warFigures)}</h3>
              <div class="lineage-chips">${linkedHtml}</div>
            </section>`
          : ""
      }

      ${renderFactDisclaimerBar()}
    `;
  }

  function renderStudyGuideModal() {
    const sg = t().studyGuide;
    return `
      <header class="detail-header">
        <span class="pill pill-gold">${escapeHtml(sg.pill)}</span>
        <h2 class="detail-title" id="modalTitle" style="margin-top:0.45rem;">${escapeHtml(sg.title)}</h2>
        <p class="detail-subtitle">${escapeHtml(sg.subtitle)}</p>
      </header>

      <section class="detail-section">
        <h3>${escapeHtml(sg.layersHeading)}</h3>
        <div class="mini-timeline">
          ${sg.layers.map((layer) => `<div class="mini-timeline-item">${layer}</div>`).join("")}
        </div>
      </section>

      <section class="detail-section">
        <h3>${escapeHtml(sg.termsHeading)}</h3>
        <div class="glossary-grid">
          ${sg.terms
            .map(
              (termItem) => `
              <div class="glossary-card">
                <div class="glossary-term">${escapeHtml(termItem.term)}</div>
                <p class="glossary-def">${escapeHtml(termItem.def)}</p>
              </div>
            `
            )
            .join("")}
        </div>
      </section>

      <section class="detail-section">
        <h3>${escapeHtml(sg.ctaHeading)}</h3>
        <div class="lineage-chips">
          <button class="btn btn-primary" data-open-kind="figure" data-open-id="prophet-muhammad">${escapeHtml(sg.cta1)}</button>
          <button class="btn btn-outline" data-open-kind="seerah" data-open-id="seerah-01-lineage-birth">${escapeHtml(sg.cta2)}</button>
          <button class="btn btn-outline" data-open-kind="era" data-open-id="era-01-jahiliyyah-prophetic">${escapeHtml(sg.cta3)}</button>
        </div>
      </section>
    `;
  }

  /* =========================================================
     MODAL CONTROLS, PROGRESS BAR & PREV/NEXT SEQUENCE
     ========================================================= */
  function getSequenceForModalItem(item) {
    const ui = t();
    if (!item || item.kind === "guide") return [];
    if (item.kind === "seerah") {
      return DB.seerahChapters.map((c) => {
        const lc = localizeSeerah(c);
        return { kind: "seerah", id: c.id, label: `${ui.modal.chapterLabel} ${c.order}: ${lc.title}` };
      });
    }
    if (item.kind === "era") {
      return DB.eras.map((e) => {
        const le = localizeEra(e);
        return { kind: "era", id: e.id, label: le.shortLabel || le.title };
      });
    }
    if (item.kind === "war") {
      return (DB.wars || []).map((w) => {
        const lw = localizeWar(w);
        return { kind: "war", id: w.id, label: `${w.order}. ${lw.name}` };
      });
    }
    if (item.kind === "hadith") {
      return (hadithData.items || []).map((h) => ({
        kind: "hadith",
        id: h.id,
        label: `#${h.hadithNumber}. ${state.lang === "ur" ? h.titleUr : h.titleEn}`
      }));
    }
    if (item.kind === "figure") {
      let pool = DB.figures;
      if (state.activeTab === "sahaba") pool = getSahabaItems();
      else if (state.activeTab === "sons") pool = getSonsItems();
      else if (state.activeTab === "overview") pool = getOverviewItems();

      if (!pool.some((f) => f.id === item.id)) pool = DB.figures;
      return pool.map((f) => ({
        kind: "figure",
        id: f.id,
        label: localizeFigure(f).name.split(" (")[0]
      }));
    }
    return [];
  }

  function updateModalFooterNav() {
    const ui = t();
    const seq = getSequenceForModalItem(state.currentModalItem);
    const idx = seq.findIndex(
      (x) => x.kind === state.currentModalItem?.kind && x.id === state.currentModalItem?.id
    );

    if (idx === -1 || seq.length <= 1) {
      els.modalFooterNav.classList.add("hidden");
      return;
    }

    els.modalFooterNav.classList.remove("hidden");
    const prevItem = idx > 0 ? seq[idx - 1] : null;
    const nextItem = idx < seq.length - 1 ? seq[idx + 1] : null;
    const prevArrow = state.lang === "ur" ? "&rarr;" : "&larr;";
    const nextArrow = state.lang === "ur" ? "&larr;" : "&rarr;";

    els.modalPrevItemBtn.disabled = !prevItem;
    els.modalPrevItemBtn.style.opacity = prevItem ? "1" : "0.45";
    els.modalPrevItemBtn.innerHTML = prevItem
      ? `${prevArrow} ${escapeHtml(prevItem.label.slice(0, 26))}`
      : escapeHtml(ui.modal.prevStart);
    els.modalPrevItemBtn.dataset.navKind = prevItem ? prevItem.kind : "";
    els.modalPrevItemBtn.dataset.navId = prevItem ? prevItem.id : "";

    els.modalNextItemBtn.disabled = !nextItem;
    els.modalNextItemBtn.style.opacity = nextItem ? "1" : "0.45";
    els.modalNextItemBtn.innerHTML = nextItem
      ? `${escapeHtml(nextItem.label.slice(0, 26))} ${nextArrow}`
      : escapeHtml(ui.modal.nextEnd);
    els.modalNextItemBtn.dataset.navKind = nextItem ? nextItem.kind : "";
    els.modalNextItemBtn.dataset.navId = nextItem ? nextItem.id : "";

    els.modalFooterPosition.textContent = `${idx + 1} ${ui.modal.ofWord} ${seq.length}`;
  }

  function updateModalBookmarkButton() {
    const ui = t();
    if (!state.currentModalItem || state.currentModalItem.kind === "guide") {
      els.modalBookmarkBtn.classList.add("hidden");
      return;
    }
    els.modalBookmarkBtn.classList.remove("hidden");
    const { kind, id } = state.currentModalItem;
    const saved = isBookmarked(kind, id);
    els.modalBookmarkBtn.textContent = saved ? ui.modal.saved : ui.modal.save;
    els.modalBookmarkBtn.classList.toggle("btn-primary", saved);
    els.modalBookmarkBtn.classList.toggle("btn-outline", !saved);
  }

  function updateModalReadButton() {
    const ui = t();
    if (!state.currentModalItem || state.currentModalItem.kind === "guide") {
      els.modalReadBtn.classList.add("hidden");
      return;
    }
    els.modalReadBtn.classList.remove("hidden");
    const { kind, id } = state.currentModalItem;
    const done = isRead(kind, id);
    els.modalReadBtn.textContent = done ? ui.modal.markedRead : ui.modal.markRead;
    els.modalReadBtn.classList.toggle("btn-primary", done);
    els.modalReadBtn.classList.toggle("btn-outline", !done);
  }

  function updateModalScrollProgress() {
    const body = els.modalBody;
    const scrollable = body.scrollHeight - body.clientHeight;
    const pct = scrollable <= 0 ? 100 : Math.min(100, Math.round((body.scrollTop / scrollable) * 100));
    els.modalProgressBar.style.width = `${pct}%`;

    if (pct >= 88 && state.currentModalItem && state.currentModalItem.kind !== "guide") {
      markAsRead(state.currentModalItem.kind, state.currentModalItem.id, true);
    }
  }

  function openDetail(kind, id, pushToHistory = true) {
    const ui = t();
    let html = "";
    let label = "";

    if (kind === "figure" && figuresById.has(id)) {
      const fig = figuresById.get(id);
      html = renderFigureModal(fig);
      label = localizeFigure(fig).name;
    } else if (kind === "seerah" && seerahById.has(id)) {
      const ch = seerahById.get(id);
      html = renderSeerahModal(ch);
      label = `${ui.modal.chapterLabel} ${ch.order}: ${localizeSeerah(ch).title}`;
    } else if (kind === "era" && erasById.has(id)) {
      const era = erasById.get(id);
      html = renderEraModal(era);
      label = localizeEra(era).title;
    } else if (kind === "war" && warsById.has(id)) {
      const war = warsById.get(id);
      html = renderWarModal(war);
      label = localizeWar(war).name;
    } else if (kind === "hadith" && hadithById.has(id)) {
      const h = hadithById.get(id);
      html = renderHadithModal(h);
      label = `${h.referenceNumber}: ${state.lang === "ur" ? h.titleUr : h.titleEn}`;
      const rh = (state.recentHadith || []).filter((x) => x !== h.id);
      rh.unshift(h.id);
      state.recentHadith = rh.slice(0, 12);
      saveList(STORAGE_RECENT_HADITH, state.recentHadith);
      renderHadithCards();
      renderHadithBookmarksScreen();
    } else if (kind === "guide") {
      html = renderStudyGuideModal();
      label = ui.studyGuide.title;
    } else {
      return;
    }

    if (pushToHistory && state.currentModalItem) {
      state.modalHistory.push(state.currentModalItem);
    }

    state.currentModalItem = { kind, id, label };
    els.modalBody.innerHTML =
      kind === "guide"
        ? html
        : `${html}<section id="modalNotesHost" class="notes-section" data-notes-kind="${escapeHtml(kind)}" data-notes-id="${escapeHtml(id)}"></section>`;
    els.modalBody.scrollTop = 0;
    els.modalBreadcrumb.textContent = label;
    els.modalBackBtn.classList.toggle("hidden", state.modalHistory.length === 0);

    updateModalBookmarkButton();
    updateModalReadButton();
    updateModalFooterNav();

    els.detailModal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    requestAnimationFrame(updateModalScrollProgress);
    if (kind !== "guide") {
      recordRecentVisit({ kind, id, title: label });
      loadAndRenderModalNotes(kind, id, label);
    }
  }

  function closeDetail() {
    els.detailModal.classList.add("hidden");
    document.body.style.overflow = "";
    state.modalHistory = [];
    state.currentModalItem = null;
  }

  function goBackInModal() {
    if (state.modalHistory.length === 0) return;
    const prev = state.modalHistory.pop();
    openDetail(prev.kind, prev.id, false);
  }

  /* =========================================================
     EVENT LISTENERS
     ========================================================= */
  function bindEvents() {
    els.brandHome.addEventListener("click", () => {
      switchTab("overview");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    els.themeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      applyTheme(current === "dark" ? "light" : "dark");
    });

    if (els.fullscreenToggle) {
      els.fullscreenToggle.addEventListener("click", () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => null);
        } else {
          document.exitFullscreen().catch(() => null);
        }
      });
      document.addEventListener("fullscreenchange", () => {
        const isFs = Boolean(document.fullscreenElement);
        if (els.fullscreenIcon) els.fullscreenIcon.innerHTML = isFs ? "&#x2715;" : "&#x26F6;";
        els.fullscreenToggle.title = isFs ? "Exit Full Screen" : "Toggle Full Screen";
      });
    }

    els.studyGuideBtn.addEventListener("click", () => openDetail("guide", "glossary", false));
    els.openGlossaryFromHomeBtn.addEventListener("click", () => openDetail("guide", "glossary", false));

    els.startGuidedTourBtn.addEventListener("click", () => {
      const next = getNextGuidedAction();
      openDetail(next.kind, next.id, false);
    });

    els.randomGemBtn.addEventListener("click", () => {
      state.gemIndex = (state.gemIndex + 1) % HISTORICAL_GEMS.length;
      renderHistoricalGem();
      const gem = HISTORICAL_GEMS[state.gemIndex];
      openDetail(gem.kind, gem.id, false);
    });

    els.mainTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".nav-tab");
      if (!btn) return;
      switchTab(btn.dataset.tab);
      if (btn.dataset.tab === "overview") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        const mainEl = document.getElementById("mainContent");
        if (mainEl) mainEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    if (els.menuToggleBtn) {
      els.menuToggleBtn.addEventListener("click", () => {
        if (els.appNavDrawer && els.appNavDrawer.classList.contains("open")) closeNavDrawer();
        else openNavDrawer();
      });
    }
    if (els.activeSectionBadge) {
      els.activeSectionBadge.addEventListener("click", openNavDrawer);
    }
    if (els.closeDrawerBtn) {
      els.closeDrawerBtn.addEventListener("click", closeNavDrawer);
    }
    if (els.navDrawerBackdrop) {
      els.navDrawerBackdrop.addEventListener("click", closeNavDrawer);
    }

    document.addEventListener("click", (e) => {
      const replayBtn = e.target.closest("[data-replay-diagram]");
      if (replayBtn) {
        const host = replayBtn.closest(".tactical-diagram-box");
        const wrap = host ? host.querySelector(".tactical-svg-wrap") : null;
        if (wrap && DB.visuals) {
          const diag = DB.visuals.getDiagram(replayBtn.dataset.replayDiagram, state.lang);
          if (diag) {
            wrap.innerHTML = "";
            void wrap.offsetWidth;
            wrap.innerHTML = diag.svg;
          }
        }
        return;
      }

      const ddBtn = e.target.closest("[data-dd-kind][data-dd-id]");
      if (ddBtn) {
        const { ddKind, ddId } = ddBtn.dataset;
        hideSearchDropdown();
        openDetail(ddKind, ddId, true);
        return;
      }

      if (e.target.closest("[data-drawer-guide]")) {
        closeNavDrawer();
        openDetail("guide", "glossary", false);
        return;
      }

      if (e.target.closest("[data-drawer-account]")) {
        closeNavDrawer();
        openAuthModal();
        return;
      }

      if (els.searchBoxContainer && !els.searchBoxContainer.contains(e.target)) {
        hideSearchDropdown();
      }

      const langBtn = e.target.closest("[data-lang-choice]");
      if (langBtn) {
        applyLanguage(langBtn.dataset.langChoice);
        showToast(langBtn.dataset.langChoice === "ur" ? "زبان: اردو منتخب ہو گئی" : "Language: English");
        return;
      }

      if (e.target.closest("#nextGemBtn")) {
        state.gemIndex = (state.gemIndex + 1) % HISTORICAL_GEMS.length;
        renderHistoricalGem();
        return;
      }

      const fontBtn = e.target.closest(".font-btn");
      if (fontBtn) {
        applyFontSize(fontBtn.dataset.font);
        return;
      }

      const scrollSecBtn = e.target.closest("[data-scroll-sec]");
      if (scrollSecBtn) {
        const target = document.getElementById(scrollSecBtn.dataset.scrollSec);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      const quickOpen = e.target.closest("[data-quick-open]");
      if (quickOpen) {
        openDetail("figure", quickOpen.dataset.quickOpen, false);
        return;
      }

      const quickSearch = e.target.closest("[data-quick-search]");
      if (quickSearch) {
        closeAuthModal();
        const q = quickSearch.dataset.quickSearch;
        els.globalSearch.value = q;
        state.searchQuery = q;
        renderAll();
        renderSearchDropdown();
        els.globalSearch.focus();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const phaseArc = e.target.closest("[data-set-period]");
      if (phaseArc) {
        const period = phaseArc.dataset.setPeriod;
        state.seerahPeriod = period;
        els.seerahPeriodFilter.querySelectorAll(".chip").forEach((c) => {
          c.classList.toggle("active", c.dataset.period === period);
        });
        renderSeerah();
        return;
      }

      const jumpFig = e.target.closest("[data-jump-figure]");
      if (jumpFig) {
        openDetail("figure", jumpFig.dataset.jumpFigure, false);
        return;
      }

      const jumpTab = e.target.closest("[data-jump-tab]");
      if (jumpTab) {
        const targetTab = jumpTab.dataset.jumpTab;
        const preset = jumpTab.dataset.presetFilter;
        switchTab(targetTab);
        if (targetTab === "sahaba" && preset) {
          state.sahabaCat = preset;
          els.sahabaCategoryFilter.querySelectorAll(".chip").forEach((c) => {
            c.classList.toggle("active", c.dataset.cat === preset);
          });
          renderSahaba();
        }
        document.getElementById("mainContent").scrollIntoView({ behavior: "smooth" });
        return;
      }

      const openTarget = e.target.closest("[data-open-kind][data-open-id]");
      if (openTarget) {
        openDetail(openTarget.dataset.openKind, openTarget.dataset.openId, true);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && els.appNavDrawer && els.appNavDrawer.classList.contains("open")) {
        closeNavDrawer();
        return;
      }
      if (e.key === "Escape" && els.authModal && !els.authModal.classList.contains("hidden")) {
        closeAuthModal();
        return;
      }
      const modalOpen = !els.detailModal.classList.contains("hidden");
      if (modalOpen) {
        if (e.key === "Escape") {
          closeDetail();
          return;
        }
        if (e.key === "ArrowLeft" && !els.modalPrevItemBtn.disabled) {
          const { navKind, navId } = els.modalPrevItemBtn.dataset;
          if (navKind && navId) openDetail(navKind, navId, false);
          return;
        }
        if (e.key === "ArrowRight" && !els.modalNextItemBtn.disabled) {
          const { navKind, navId } = els.modalNextItemBtn.dataset;
          if (navKind && navId) openDetail(navKind, navId, false);
          return;
        }
      }

      if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-open-kind][data-open-id], [data-jump-tab], [data-jump-figure]")) {
        e.preventDefault();
        e.target.click();
      }
    });

    let searchPingTimer = null;
    let bookSearchTimer = null;
    els.globalSearch.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      state.ddActiveIndex = -1;
      renderAll();
      renderSearchDropdown();
      clearTimeout(bookSearchTimer);
      const trimmedQ = state.searchQuery.trim();
      bookSearchTimer = setTimeout(() => {
        if (window.IslamicHistoryBooksModule) {
          window.IslamicHistoryBooksModule.runGlobalSearch(trimmedQ);
        }
      }, 280);
      clearTimeout(searchPingTimer);
      if (backend.online && trimmedQ.length >= 2) {
        searchPingTimer = setTimeout(() => {
          apiFetch(`/api/search?q=${encodeURIComponent(trimmedQ)}&lang=${state.lang}&limit=8`).catch(() => null);
        }, 450);
      }
    });

    if (els.heroSearchBtn) {
      els.heroSearchBtn.addEventListener("click", () => {
        if (window.IslamicHistoryBooksModule && state.searchQuery.trim()) {
          window.IslamicHistoryBooksModule.runGlobalSearch(state.searchQuery.trim(), true);
          document.getElementById("globalBookSearchPanel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
    }

    els.globalSearch.addEventListener("focus", () => {
      if (state.searchQuery.trim()) {
        renderSearchDropdown();
      }
    });

    els.globalSearch.addEventListener("keydown", (e) => {
      if (!els.searchDropdown || els.searchDropdown.classList.contains("hidden")) return;
      const items = Array.from(els.searchDropdown.querySelectorAll(".search-dd-item"));
      if (items.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        state.ddActiveIndex = (state.ddActiveIndex + 1) % items.length;
        items.forEach((el, i) => el.classList.toggle("dd-active", i === state.ddActiveIndex));
        items[state.ddActiveIndex].scrollIntoView({ block: "nearest" });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        state.ddActiveIndex = state.ddActiveIndex <= 0 ? items.length - 1 : state.ddActiveIndex - 1;
        items.forEach((el, i) => el.classList.toggle("dd-active", i === state.ddActiveIndex));
        items[state.ddActiveIndex].scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") {
        e.preventDefault();
        const chosen = items[state.ddActiveIndex >= 0 ? state.ddActiveIndex : 0];
        if (chosen) {
          hideSearchDropdown();
          openDetail(chosen.dataset.ddKind, chosen.dataset.ddId, true);
        }
      } else if (e.key === "Escape") {
        hideSearchDropdown();
      }
    });

    els.clearSearchBtn.addEventListener("click", () => {
      els.globalSearch.value = "";
      state.searchQuery = "";
      hideSearchDropdown();
      renderAll();
      if (window.IslamicHistoryBooksModule) window.IslamicHistoryBooksModule.runGlobalSearch("");
      els.globalSearch.focus();
    });

    els.resetFiltersBtn.addEventListener("click", () => {
      els.globalSearch.value = "";
      state.searchQuery = "";
      if (window.IslamicHistoryBooksModule) window.IslamicHistoryBooksModule.runGlobalSearch("");
      state.overviewFilter = "all";
      state.seerahPeriod = "all";
      state.sahabaCat = "all";
      state.sonsLineage = "all";
      state.warPeriod = "all";
      hideSearchDropdown();
      document.querySelectorAll(".filter-group .chip").forEach((c) => {
        const isFirst =
          c.dataset.filter === "all" ||
          c.dataset.period === "all" ||
          c.dataset.cat === "all" ||
          c.dataset.lineage === "all" ||
          c.dataset.warPeriod === "all";
        c.classList.toggle("active", isFirst);
      });
      renderAll();
    });

    function wireFilterGroup(container, stateKey, dataAttr, renderFn) {
      if (!container) return;
      container.addEventListener("click", (e) => {
        const chip = e.target.closest(".chip");
        if (!chip) return;
        state[stateKey] = chip.dataset[dataAttr];
        container.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === chip));
        renderFn();
      });
    }

    wireFilterGroup(els.overviewRoleFilter, "overviewFilter", "filter", renderOverview);
    wireFilterGroup(els.seerahPeriodFilter, "seerahPeriod", "period", renderSeerah);
    wireFilterGroup(els.sahabaCategoryFilter, "sahabaCat", "cat", renderSahaba);
    wireFilterGroup(els.sonsFatherFilter, "sonsLineage", "lineage", renderSons);
    wireFilterGroup(els.warsPeriodFilter, "warPeriod", "warPeriod", renderWars);

    els.modalCloseBtn.addEventListener("click", closeDetail);
    els.modalBackBtn.addEventListener("click", goBackInModal);
    els.modalBody.addEventListener("scroll", updateModalScrollProgress);

    els.modalBookmarkBtn.addEventListener("click", () => {
      if (!state.currentModalItem) return;
      toggleBookmark(state.currentModalItem.kind, state.currentModalItem.id);
    });

    els.modalReadBtn.addEventListener("click", () => {
      if (!state.currentModalItem) return;
      toggleReadStatus(state.currentModalItem.kind, state.currentModalItem.id);
    });

    els.modalPrevItemBtn.addEventListener("click", () => {
      const { navKind, navId } = els.modalPrevItemBtn.dataset;
      if (navKind && navId) openDetail(navKind, navId, false);
    });

    els.modalNextItemBtn.addEventListener("click", () => {
      if (state.currentModalItem && state.currentModalItem.kind !== "guide") {
        markAsRead(state.currentModalItem.kind, state.currentModalItem.id, true);
      }
      const { navKind, navId } = els.modalNextItemBtn.dataset;
      if (navKind && navId) openDetail(navKind, navId, false);
    });

    els.detailModal.addEventListener("click", (e) => {
      if (e.target === els.detailModal) closeDetail();
    });

    if (els.backToTopBtn) {
      window.addEventListener(
        "scroll",
        () => {
          els.backToTopBtn.classList.toggle("hidden", window.scrollY < 380);
        },
        { passive: true }
      );
      els.backToTopBtn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    bindFullStackEvents();
  }

  /* =========================================================
     FULL-STACK NODE.JS API BRIDGE (NOTES, QUIZ & AUTH SYNC)
     ========================================================= */
  const backend = {
    online: false,
    user: null,
    authMode: "login",
    quizTopic: "all",
    activeQuiz: null,
    quizSelections: {},
    quizGrading: null,
    trending: []
  };

  async function apiFetch(pathname, options = {}) {
    if (window.location.protocol === "file:") {
      throw new Error("Offline file mode");
    }
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(pathname, { credentials: "same-origin", ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function updateAccountButtonUi() {
    const ui = t();
    if (!els.accountBtnLabel || !els.syncStatusDot) return;
    els.syncStatusDot.classList.toggle("online", backend.online);
    els.syncStatusDot.classList.toggle("offline", !backend.online);

    if (backend.user) {
      els.accountBtnLabel.textContent = backend.user.name;
    } else if (backend.online) {
      els.accountBtnLabel.textContent = ui.account ? ui.account.btnLabel : "Study Account";
    } else {
      els.accountBtnLabel.textContent = ui.account ? ui.account.offlineLabel : "Offline Mode";
    }
  }

  async function syncWorkspaceToServer() {
    if (!backend.online) return;
    try {
      await apiFetch("/api/study/state", {
        method: "PUT",
        body: JSON.stringify({
          bookmarks: state.bookmarks,
          readItems: state.readItems,
          bookProgress: window.IslamicHistoryBooksModule ? window.IslamicHistoryBooksModule.getProgress() : undefined,
          lang: state.lang
        })
      });
    } catch (_err) {
      // keep localStorage copy intact
    }
  }

  async function initBackendBridge() {
    updateAccountButtonUi();
    if (window.location.protocol === "file:") return;
    try {
      const health = await apiFetch("/api/health");
      if (!health || !health.ok) return;
      backend.online = true;

      const [meRes, stateRes] = await Promise.all([
        apiFetch("/api/auth/me").catch(() => null),
        apiFetch("/api/study/state").catch(() => null)
      ]);
      if (meRes && meRes.user) backend.user = meRes.user;

      if (stateRes && stateRes.state) {
        const mergedBm = Array.from(new Set([...state.bookmarks, ...(stateRes.state.bookmarks || [])]));
        const mergedRead = Array.from(new Set([...state.readItems, ...(stateRes.state.readItems || [])]));
        state.bookmarks = mergedBm;
        state.readItems = mergedRead;
        saveList(STORAGE_BOOKMARKS, state.bookmarks);
        saveList(STORAGE_READ, state.readItems);
        if (stateRes.state.bookProgress && window.IslamicHistoryBooksModule) {
          window.IslamicHistoryBooksModule.mergeRemoteProgress(stateRes.state.bookProgress);
        }
        updateBookmarkCount();
        renderProgressViews();
        if (mergedBm.length !== (stateRes.state.bookmarks || []).length || mergedRead.length !== (stateRes.state.readItems || []).length) {
          syncWorkspaceToServer();
        }
      }
      updateAccountButtonUi();
      if (state.activeTab === "quiz") renderQuizHistory();
    } catch (_err) {
      backend.online = false;
      updateAccountButtonUi();
    }
  }

  function loadOfflineNotes() {
    return loadList(STORAGE_NOTES);
  }

  async function loadAndRenderModalNotes(kind, itemId, itemLabel) {
    const host = document.getElementById("modalNotesHost");
    if (!host) return;
    const ui = t();
    const notesUi = ui.notes || EN_UI.notes;
    let notes = [];

    if (backend.online) {
      try {
        const res = await apiFetch(`/api/notes?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(itemId)}`);
        notes = res.notes || [];
      } catch (_err) {
        notes = loadOfflineNotes().filter((n) => n.kind === kind && n.itemId === itemId);
      }
    } else {
      notes = loadOfflineNotes().filter((n) => n.kind === kind && n.itemId === itemId);
    }

    const listHtml = notes.length
      ? notes
          .map(
            (n) => `
          <div class="note-card">
            <div class="note-card-meta">
              <span>${new Date(n.createdAt).toLocaleString()}</span>
              <button class="btn btn-sm btn-outline" data-delete-note="${escapeHtml(n.noteId)}">${escapeHtml(notesUi.deleteBtn)}</button>
            </div>
            <p style="margin:0; white-space:pre-wrap;">${escapeHtml(n.body)}</p>
          </div>`
          )
          .join("")
      : `<p class="card-meta">${escapeHtml(notesUi.empty)}</p>`;

    host.innerHTML = `
      <h3>${escapeHtml(notesUi.heading)}</h3>
      <form class="notes-composer" id="modalNoteForm" data-note-title="${escapeHtml(itemLabel)}">
        <textarea id="modalNoteTextarea" class="notes-textarea" rows="3" placeholder="${escapeHtml(notesUi.placeholder)}" required></textarea>
        <div>
          <button type="submit" class="btn btn-sm btn-primary">${escapeHtml(notesUi.saveBtn)}</button>
        </div>
      </form>
      <div class="notes-list">${listHtml}</div>
    `;
  }

  function buildOfflineQuiz(topic, lang, count) {
    const isUr = lang === "ur";
    const warsPool = DB.wars || [];
    const qs = [];
    warsPool.slice(0, count).forEach((w) => {
      const loc = localizeWar(w);
      const others = warsPool.filter((x) => x.id !== w.id).slice(0, 3).map((x) => localizeWar(x));
      const opts = [loc, ...others].sort(() => Math.random() - 0.5);
      qs.push({
        qid: `local_war_${w.id}`,
        topic: "wars",
        relatedKind: "war",
        relatedId: w.id,
        correctOptionId: w.id,
        explanation: `${loc.name} (${loc.date}) — ${loc.outcome}`,
        prompt: isUr ? `"${loc.name}" کس مقام پر واقع ہوا؟` : `Where did "${loc.name}" take place?`,
        options: opts.map((o) => ({ id: o.id, label: o.location }))
      });
    });
    return { topic, lang, offline: true, questions: qs.slice(0, count) };
  }

  async function startNewQuiz() {
    const count = Number(els.quizCountSelect ? els.quizCountSelect.value : 5) || 5;
    backend.quizSelections = {};
    backend.quizGrading = null;

    if (backend.online) {
      if (els.quizArena) els.quizArena.innerHTML = renderLoadingState();
      try {
        const res = await apiFetch(
          `/api/quiz/questions?topic=${encodeURIComponent(backend.quizTopic)}&lang=${state.lang}&count=${count}`
        );
        backend.activeQuiz = res.quiz;
      } catch (err) {
        if (els.quizArena) els.quizArena.innerHTML = renderErrorState(err.message);
        backend.activeQuiz = buildOfflineQuiz(backend.quizTopic, state.lang, count);
      }
    } else {
      backend.activeQuiz = buildOfflineQuiz(backend.quizTopic, state.lang, count);
    }
    renderQuizArena();
  }

  async function submitActiveQuiz() {
    if (!backend.activeQuiz) return;
    if (backend.online && !backend.activeQuiz.offline && backend.activeQuiz.challengeToken) {
      try {
        const res = await apiFetch("/api/quiz/submit", {
          method: "POST",
          body: JSON.stringify({
            challengeToken: backend.activeQuiz.challengeToken,
            answers: backend.quizSelections
          })
        });
        backend.quizGrading = { attempt: res.attempt, results: res.results };
        renderQuizArena();
        renderQuizHistory();
        return;
      } catch (err) {
        showToast(err.message);
        return;
      }
    }

    const results = backend.activeQuiz.questions.map((q) => {
      const selected = backend.quizSelections[q.qid] || null;
      return {
        qid: q.qid,
        selectedOptionId: selected,
        correctOptionId: q.correctOptionId,
        isCorrect: selected === q.correctOptionId,
        explanation: q.explanation,
        relatedKind: q.relatedKind,
        relatedId: q.relatedId
      };
    });
    const score = results.filter((r) => r.isCorrect).length;
    const total = results.length;
    const attempt = {
      topic: backend.quizTopic,
      lang: state.lang,
      score,
      total,
      percentage: total ? Math.round((score / total) * 100) : 0,
      completedAt: new Date().toISOString()
    };
    const localHist = loadList(STORAGE_QUIZ_HIST);
    localHist.unshift(attempt);
    saveList(STORAGE_QUIZ_HIST, localHist.slice(0, 15));
    backend.quizGrading = { attempt, results };
    renderQuizArena();
    renderQuizHistory();
  }

  function renderQuizArena() {
    if (!els.quizArena) return;
    const ui = t();
    const quizUi = ui.quiz || EN_UI.quiz;

    if (!backend.activeQuiz) {
      els.quizArena.innerHTML = "";
      return;
    }

    const gradingMap = new Map();
    if (backend.quizGrading && backend.quizGrading.results) {
      backend.quizGrading.results.forEach((r) => gradingMap.set(r.qid, r));
    }

    const bannerHtml = backend.quizGrading
      ? `<div class="quiz-result-banner">
          <div>
            <strong>${escapeHtml(quizUi.scoreTitle)}: ${backend.quizGrading.attempt.score} / ${backend.quizGrading.attempt.total} (${backend.quizGrading.attempt.percentage}%)</strong>
          </div>
          <button class="btn btn-sm btn-primary" id="retakeQuizBtn">${escapeHtml(quizUi.startBtn)}</button>
        </div>`
      : "";

    const questionsHtml = (backend.activeQuiz.questions || [])
      .map((q, idx) => {
        const graded = gradingMap.get(q.qid);
        const selected = backend.quizSelections[q.qid];
        const optsHtml = q.options
          .map((opt) => {
            const cls = ["quiz-option-btn"];
            if (selected === opt.id) cls.push("selected");
            if (graded) {
              if (opt.id === graded.correctOptionId) cls.push("correct");
              else if (selected === opt.id && !graded.isCorrect) cls.push("wrong");
            }
            return `<button class="${cls.join(" ")}" data-quiz-qid="${escapeHtml(q.qid)}" data-quiz-opt="${escapeHtml(opt.id)}" ${graded ? "disabled" : ""}>${escapeHtml(opt.label)}</button>`;
          })
          .join("");

        const explHtml = graded
          ? `<div style="margin-top:0.75rem; font-size:0.88rem; color:var(--text-secondary);">
              <p style="margin:0 0 0.4rem;">${escapeHtml(graded.explanation || "")}</p>
              ${
                graded.relatedKind && graded.relatedId
                  ? `<button class="btn btn-sm btn-outline" data-open-kind="${escapeHtml(graded.relatedKind)}" data-open-id="${escapeHtml(graded.relatedId)}">${escapeHtml(quizUi.openLesson)}</button>`
                  : ""
              }
            </div>`
          : "";

        return `
          <div class="quiz-question-card">
            <div class="quiz-q-title">${idx + 1}. ${escapeHtml(q.prompt)}</div>
            <div class="quiz-options-grid">${optsHtml}</div>
            ${explHtml}
          </div>`;
      })
      .join("");

    const submitHtml = !backend.quizGrading
      ? `<div><button class="btn btn-primary" id="submitQuizBtn">${escapeHtml(quizUi.submitBtn)}</button></div>`
      : "";

    els.quizArena.innerHTML = `${bannerHtml}${questionsHtml}${submitHtml}`;
  }

  async function renderQuizHistory() {
    if (!els.quizHistoryContainer) return;
    const ui = t();
    const quizUi = ui.quiz || EN_UI.quiz;
    let history = [];

    if (backend.online) {
      try {
        const res = await apiFetch("/api/quiz/history");
        history = res.history || [];
      } catch (_err) {
        history = loadList(STORAGE_QUIZ_HIST);
      }
    } else {
      history = loadList(STORAGE_QUIZ_HIST);
    }

    const rows = history.length
      ? `<div class="quiz-history-list">${history
          .slice(0, 8)
          .map(
            (h) => `
          <div class="quiz-history-row">
            <span><strong>${escapeHtml(h.topic)}</strong> &bull; ${escapeHtml(new Date(h.completedAt).toLocaleString())}</span>
            <span class="pill pill-gold">${h.score}/${h.total} (${h.percentage}%)</span>
          </div>`
          )
          .join("")}</div>`
      : `<p class="card-meta" style="margin-top:0.5rem;">${escapeHtml(quizUi.emptyHistory)}</p>`;

    els.quizHistoryContainer.innerHTML = `<h3>${escapeHtml(quizUi.historyTitle)}</h3>${rows}`;
  }

  async function openAuthModal() {
    if (!els.authModal || !els.authModalBody) return;
    const ui = t();
    const accUi = ui.account || EN_UI.account;
    els.authModalBreadcrumb.textContent = accUi.btnLabel;

    if (backend.online) {
      try {
        const pop = await apiFetch("/api/analytics/popular");
        backend.trending = pop.trending || [];
      } catch (_e) {}
    }

    renderAuthModalBody();
    els.authModal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeAuthModal() {
    if (!els.authModal) return;
    els.authModal.classList.add("hidden");
    document.body.style.overflow = "";
  }

  function renderAuthModalBody(errorMsg = "") {
    if (!els.authModalBody) return;
    const ui = t();
    const accUi = ui.account || EN_UI.account;

    const statusText = backend.user
      ? `${accUi.signedInTitle}: ${backend.user.name} (${backend.user.email})`
      : backend.online
        ? accUi.guestTitle
        : accUi.offlineLabel;

    const trendingHtml = backend.trending.length
      ? `<div style="margin-top:1.1rem;">
          <h4>${escapeHtml(accUi.trendingTitle)}</h4>
          <div class="quick-pills" style="margin-top:0.45rem;">
            ${backend.trending.map((tr) => `<button class="quick-pill" data-quick-search="${escapeHtml(tr.term)}">${escapeHtml(tr.term)} (${tr.count})</button>`).join("")}
          </div>
        </div>`
      : "";

    let bodyFormHtml = "";
    if (!backend.online) {
      bodyFormHtml = `<p class="card-meta">Start the Node.js server (<code>npm start</code>) and open <code>http://127.0.0.1:3000</code> to enable synced study accounts, server-side search, and database persistence.</p>`;
    } else if (backend.user) {
      bodyFormHtml = `<button class="btn btn-outline" id="authLogoutBtn">${escapeHtml(accUi.logoutBtn)}</button>`;
    } else {
      const isReg = backend.authMode === "register";
      bodyFormHtml = `
        <div class="auth-tabs-row">
          <button class="btn btn-sm ${!isReg ? "btn-primary" : "btn-outline"}" data-auth-mode="login">${escapeHtml(accUi.loginTab)}</button>
          <button class="btn btn-sm ${isReg ? "btn-primary" : "btn-outline"}" data-auth-mode="register">${escapeHtml(accUi.registerTab)}</button>
        </div>
        ${errorMsg ? `<p style="color:#dc2626; font-size:0.88rem; margin-bottom:0.65rem;">${escapeHtml(errorMsg)}</p>` : ""}
        <form id="authSubmitForm" class="auth-form-grid">
          ${isReg ? `<input class="auth-input" type="text" id="authNameInput" placeholder="Full Name" required minlength="2" />` : ""}
          <input class="auth-input" type="email" id="authEmailInput" placeholder="Email address" required />
          <input class="auth-input" type="password" id="authPasswordInput" placeholder="Password (min 6 chars)" required minlength="6" />
          <button type="submit" class="btn btn-primary">${escapeHtml(isReg ? accUi.registerTab : accUi.loginTab)}</button>
        </form>
      `;
    }

    els.authModalBody.innerHTML = `
      <div class="auth-status-banner">
        <div style="display:flex; align-items:center; gap:0.55rem;">
          <span class="sync-dot ${backend.online ? "online" : "offline"}"></span>
          <strong>${escapeHtml(statusText)}</strong>
        </div>
        <span class="pill pill-gold">${escapeHtml(backend.online ? accUi.syncedLabel : accUi.offlineLabel)}</span>
      </div>
      ${bodyFormHtml}
      ${trendingHtml}
    `;
  }

  function bindFullStackEvents() {
    if (els.accountBtn) {
      els.accountBtn.addEventListener("click", openAuthModal);
    }
    if (els.authModalCloseBtn) {
      els.authModalCloseBtn.addEventListener("click", closeAuthModal);
    }
    if (els.authModal) {
      els.authModal.addEventListener("click", (e) => {
        if (e.target === els.authModal) closeAuthModal();
      });
    }
    if (els.quizTopicFilter) {
      els.quizTopicFilter.addEventListener("click", (e) => {
        const chip = e.target.closest(".chip");
        if (!chip) return;
        backend.quizTopic = chip.dataset.quizTopic;
        els.quizTopicFilter.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === chip));
      });
    }
    if (els.hadithSearchInput) {
      els.hadithSearchInput.addEventListener("input", (e) => {
        state.hadithSearch = e.target.value;
        renderHadithCards();
      });
    }
    if (els.hadithArabicFocusBtn) {
      els.hadithArabicFocusBtn.addEventListener("click", () => {
        state.hadithArabicFocus = !state.hadithArabicFocus;
        els.hadithArabicFocusBtn.classList.toggle("btn-primary", state.hadithArabicFocus);
        els.hadithArabicFocusBtn.setAttribute("aria-pressed", String(state.hadithArabicFocus));
        const sec = document.getElementById("tab-hadith");
        if (sec) sec.classList.toggle("arabic-focus-active", state.hadithArabicFocus);
      });
    }
    if (els.resetHadithFiltersBtn) {
      els.resetHadithFiltersBtn.addEventListener("click", () => {
        state.hadithSearch = "";
        state.hadithNarrator = "all";
        state.hadithCollection = "all";
        state.hadithCategory = "all";
        state.hadithPersonalView = "all";
        if (els.hadithSearchInput) els.hadithSearchInput.value = "";
        renderHadithLibrary();
    if (window.IslamicHistoryBooksModule) {
      window.IslamicHistoryBooksModule.applyStaticStrings();
      if (state.activeTab === "books") window.IslamicHistoryBooksModule.render();
    }
      });
    }
    if (els.hadithPersonalViewFilter) {
      els.hadithPersonalViewFilter.addEventListener("click", (e) => {
        const chip = e.target.closest("[data-hadith-view]");
        if (!chip) return;
        state.hadithPersonalView = chip.dataset.hadithView;
        renderHadithCards();
      });
    }
    if (els.startQuizBtn) {
      els.startQuizBtn.addEventListener("click", startNewQuiz);
    }
    if (els.heroSearchBtn) {
      els.heroSearchBtn.addEventListener("click", () => {
        const q = els.globalSearch ? els.globalSearch.value.trim() : "";
        if (!q) {
          if (els.globalSearch) els.globalSearch.focus();
          return;
        }
        renderSearchDropdown();
        const firstItem = els.searchDropdown ? els.searchDropdown.querySelector(".search-dd-item") : null;
        if (firstItem && firstItem.dataset.ddKind && firstItem.dataset.ddId) {
          hideSearchDropdown();
          openDetail(firstItem.dataset.ddKind, firstItem.dataset.ddId, true);
        } else if (els.globalSearch) {
          els.globalSearch.focus();
        }
      });
    }
    if (els.clearHistoryBtn) {
      els.clearHistoryBtn.addEventListener("click", () => {
        state.recentHistory = [];
        saveList(STORAGE_RECENT_HISTORY, []);
        renderRecentHistory();
        showToast(state.lang === "ur" ? "تاریخ صاف کر دی گئی" : "History cleared");
      });
    }

    document.addEventListener("click", async (e) => {
      const qOpt = e.target.closest("[data-quiz-qid][data-quiz-opt]");
      if (qOpt) {
        backend.quizSelections[qOpt.dataset.quizQid] = qOpt.dataset.quizOpt;
        renderQuizArena();
        return;
      }
      if (e.target.closest("#submitQuizBtn")) {
        submitActiveQuiz();
        return;
      }
      if (e.target.closest("#retakeQuizBtn")) {
        startNewQuiz();
        return;
      }
      const delNoteBtn = e.target.closest("[data-delete-note]");
      if (delNoteBtn && state.currentModalItem) {
        const noteId = delNoteBtn.dataset.deleteNote;
        if (backend.online) {
          try {
            await apiFetch(`/api/notes/${encodeURIComponent(noteId)}`, { method: "DELETE" });
          } catch (_err) {}
        } else {
          const updated = loadOfflineNotes().filter((n) => n.noteId !== noteId);
          saveList(STORAGE_NOTES, updated);
        }
        loadAndRenderModalNotes(state.currentModalItem.kind, state.currentModalItem.id, state.currentModalItem.label);
        return;
      }
      const delHistBtn = e.target.closest("[data-delete-history]");
      if (delHistBtn) {
        const targetEntryId = delHistBtn.dataset.deleteHistory;
        state.recentHistory = state.recentHistory.filter((item) => item.entryId !== targetEntryId);
        saveList(STORAGE_RECENT_HISTORY, state.recentHistory);
        renderRecentHistory();
        return;
      }
      if (e.target.closest("#stateRetryBtn")) {
        initBackendBridge();
        if (state.activeTab === "quiz") startNewQuiz();
        return;
      }

      const audioBtn = e.target.closest("[data-hadith-audio]");
      if (audioBtn) {
        e.stopPropagation();
        toggleHadithAudio(audioBtn.dataset.hadithAudio);
        return;
      }

      const bmHadithBtn = e.target.closest("[data-hadith-bookmark]");
      if (bmHadithBtn) {
        e.stopPropagation();
        toggleBookmark("hadith", bmHadithBtn.dataset.hadithBookmark);
        renderHadithCards();
        if (state.currentModalItem?.kind === "hadith") openDetail("hadith", bmHadithBtn.dataset.hadithBookmark, false);
        return;
      }

      const shareBtn = e.target.closest("[data-hadith-share]");
      if (shareBtn) {
        e.stopPropagation();
        shareHadith(shareBtn.dataset.hadithShare);
        return;
      }

      if (e.target.closest("#modalArabicFocusToggle")) {
        state.hadithArabicFocus = !state.hadithArabicFocus;
        if (els.hadithArabicFocusBtn) {
          els.hadithArabicFocusBtn.classList.toggle("btn-primary", state.hadithArabicFocus);
          els.hadithArabicFocusBtn.setAttribute("aria-pressed", String(state.hadithArabicFocus));
        }
        if (els.hadithCardsGrid) {
          els.hadithCardsGrid.closest("#tab-hadith")?.classList.toggle("arabic-focus-active", state.hadithArabicFocus);
        }
        if (state.currentModalItem?.kind === "hadith") openDetail("hadith", state.currentModalItem.id, false);
        return;
      }

      const narBtn = e.target.closest("[data-filter-narrator]");
      if (narBtn) {
        const nid = narBtn.dataset.filterNarrator;
        const fromNarratorScreen = Boolean(narBtn.closest("#tab-hadith-narrators"));
        state.hadithNarrator = !fromNarratorScreen && state.hadithNarrator === nid ? "all" : nid;
        renderHadithNarrators();
        renderHadithCards();
        renderAllHadithScreens();
        if (fromNarratorScreen) {
          switchTab("hadith");
        }
        els.hadithCardsGrid?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      const colBtn = e.target.closest("[data-filter-collection]");
      if (colBtn) {
        const cid = colBtn.dataset.filterCollection;
        const fromColScreen = Boolean(colBtn.closest("#tab-hadith-collections"));
        state.hadithCollection = state.hadithCollection === cid ? "all" : cid;
        renderHadithCollections();
        renderHadithCards();
        renderAllHadithScreens();
        const target = fromColScreen ? els.screenCollectionsHadithGrid : els.hadithCardsGrid;
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      const catBtn = e.target.closest("[data-filter-hadith-cat]");
      if (catBtn) {
        const catId = catBtn.dataset.filterHadithCat;
        const fromCatScreen = Boolean(catBtn.closest("#tab-hadith-categories"));
        state.hadithCategory = state.hadithCategory === catId ? "all" : catId;
        renderHadithCategories();
        renderHadithCards();
        renderAllHadithScreens();
        const target = fromCatScreen ? els.screenCategoriesHadithGrid : els.hadithCardsGrid;
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      const modeBtn = e.target.closest("[data-auth-mode]");
      if (modeBtn) {
        backend.authMode = modeBtn.dataset.authMode;
        renderAuthModalBody();
        return;
      }
      if (e.target.closest("#authLogoutBtn")) {
        await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
        backend.user = null;
        updateAccountButtonUi();
        renderAuthModalBody();
        initBackendBridge();
      }
    });

    document.addEventListener("submit", async (e) => {
      if (e.target && e.target.id === "modalNoteForm" && state.currentModalItem) {
        e.preventDefault();
        const ta = document.getElementById("modalNoteTextarea");
        const body = ta ? ta.value.trim() : "";
        if (body.length < 2) return;
        const { kind, id, label } = state.currentModalItem;

        if (backend.online) {
          try {
            await apiFetch("/api/notes", {
              method: "POST",
              body: JSON.stringify({ kind, itemId: id, itemTitle: label, body })
            });
          } catch (err) {
            showToast(err.message);
            return;
          }
        } else {
          const allNotes = loadOfflineNotes();
          allNotes.unshift({
            noteId: `local_${Date.now()}`,
            kind,
            itemId: id,
            itemTitle: label,
            body,
            createdAt: new Date().toISOString()
          });
          saveList(STORAGE_NOTES, allNotes);
        }
        const ui = t();
        showToast((ui.notes || EN_UI.notes).savedToast);
        loadAndRenderModalNotes(kind, id, label);
        return;
      }

      if (e.target && e.target.id === "authSubmitForm") {
        e.preventDefault();
        const nameEl = document.getElementById("authNameInput");
        const emailEl = document.getElementById("authEmailInput");
        const passEl = document.getElementById("authPasswordInput");
        const endpoint = backend.authMode === "register" ? "/api/auth/register" : "/api/auth/login";
        const payload =
          backend.authMode === "register"
            ? { name: nameEl ? nameEl.value : "", email: emailEl.value, password: passEl.value }
            : { email: emailEl.value, password: passEl.value };

        try {
          const res = await apiFetch(endpoint, { method: "POST", body: JSON.stringify(payload) });
          backend.user = res.user;
          updateAccountButtonUi();
          await initBackendBridge();
          renderAuthModalBody();
          showToast(`Signed in as ${res.user.name}`);
        } catch (err) {
          renderAuthModalBody(err.message);
        }
      }
    });
  }

  /* =========================================================
     INIT
     ========================================================= */
  function init() {
    const savedTheme = loadSetting(STORAGE_THEME, "light");
    applyTheme(savedTheme === "dark" ? "dark" : "light");
    applyFontSize(["sm", "md", "lg"].includes(state.fontSize) ? state.fontSize : "md");
    updateBookmarkCount();
    if (window.IslamicHistoryBooksModule) {
      window.IslamicHistoryBooksModule.init({
        getLang: () => state.lang,
        getBooksUi: () => (t().books || null),
        syncBookProgress: () => syncWorkspaceToServer(),
        switchToBooksTab: () => switchTab("books"),
        setGlobalSearchQuery: (q) => {
          els.globalSearch.value = q;
          state.searchQuery = q;
          renderAll();
          hideSearchDropdown();
        }
      });
    }
    bindEvents();
    applyLanguage(state.lang);
    initBackendBridge();
  }

  init();
})();

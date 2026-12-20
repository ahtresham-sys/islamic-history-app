(function (root) {
  "use strict";

  const STORAGE_BOOK_PROGRESS = "sirah_tarikh_book_progress_v1";
  const STORAGE_OCR_CACHE_PREFIX = "sirah_tarikh_ocr_v1:";

  const DEFAULT_BOOKS_UI = {
    eyebrow: "Classical Islamic Historiography (PDF Library)",
    heading: "Islamic History Books",
    subtitle:
      "Read classical multi-volume Urdu Islamic history works from original verified PDF volumes with page-by-page navigation, zoom, download, and reading progress tracking.",
    heroBtn: "Islamic History Books",
    homeTitle: "Islamic History Books",
    homeDesc: "Tarikh Ibn-e-Kaseer (16 Vols) & Usad-ul-Ghabah (Urdu) — Volume Picker, PDF Reader & Progress.",
    homeCta: "Open Books Library →",
    refreshBtn: "Refresh Verified PDFs",
    searchPlaceholder: "Search book title, Arabic/Urdu name, author, or volume number (e.g. Tarikh, Volume 3, تاریخ)...",
    searchBtn: "Search",
    clearBtn: "Clear",
    authorLbl: "Author",
    translatorLbl: "Translator",
    languageLbl: "Language",
    volumesLbl: "Verified Volumes",
    readBookBtn: "Select Volumes & Read",
    continueBtn: "Continue Reading",
    backToBooks: "← Back to All Books",
    availableBadge: "Available",
    unavailableBadge: "Unavailable",
    completeBadge: "Complete",
    partialBadge: "Partial",
    readVolBtn: "Read Volume",
    downloadBtn: "Download PDF",
    folderHintPrefix: "Some or all verified PDF volumes are not yet present. Place your real PDF files inside:",
    missingVolNote: "PDF file not found in folder yet.",
    lastReadPrefix: "Last Read",
    pageWord: "Page",
    volumeWord: "Volume",
    noPdfAdded: "PDF coming soon",
    noPdfAddedDesc: "PDF volumes for this book are currently being prepared and will be available soon.",
    ocrNoticeScanned:
      "Scanned image PDF detected (no embedded text layer). Search will only include pages after optional OCR completes.",
    myNotesBtn: "📝 My Notes",
    notesPanelTitle: "📝 نوٹس",
    notesPageLabel: "Page:",
    notePlaceholder: "Write your note in Urdu, Arabic, or English...",
    saveNoteBtn: "Save Note",
    updateNoteBtn: "Update Note",
    cancelEditBtn: "Cancel",
    editBtn: "Edit",
    deleteBtn: "Delete",
    jumpPageBtn: "Open Page",
    emptyVolNotes: "No notes yet for this volume.",
    myNotesEyebrow: "Personal Book Study Vault",
    myNotesHeading: "My Notes",
    myNotesSubtitle: "Review, filter, search, edit, or export your saved study notes across all Islamic History Books.",
    myNotesSearchPlaceholder: "Search notes by Urdu, Arabic, English text, book title, or page...",
    noMyNotes: "No book notes saved yet. Open any volume in the PDF reader and add a note in the نوٹس panel.",
    exportTxtBtn: "⇩ Export .TXT",
    exportJsonBtn: "⇩ Export .JSON",
    allBooksChip: "All Books",
    tarikhBookName: "Tarikh Ibn-e-Kaseer",
    usadBookName: "Usad-ul-Ghabah",
    confirmDeleteNote: "Delete this saved note?",
    shortcutsTitle: "⌨ Keyboard Shortcuts",
    singlePageMode: "Single Page",
    fitWidthMode: "Fit Width",
    prevVolumeBtn: "← Previous Volume",
    nextVolumeBtn: "Next Volume →",
    invalidPageMsg: "Please enter a valid page number:"
  };

  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_BOOK_PROGRESS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            lastBookId: parsed.lastBookId || null,
            lastVolumeNumber: parsed.lastVolumeNumber || null,
            lastPage: Math.max(1, Number(parsed.lastPage) || 1),
            volumes: parsed.volumes && typeof parsed.volumes === "object" ? parsed.volumes : {}
          };
        }
      }
    } catch (_ignore) {}
    return { lastBookId: null, lastVolumeNumber: null, lastPage: 1, volumes: {} };
  }

  function saveProgress(prog) {
    try {
      localStorage.setItem(STORAGE_BOOK_PROGRESS, JSON.stringify(prog));
    } catch (_ignore) {}
  }

  const state = {
    books: [],
    loaded: false,
    loading: false,
    selectedBookId: null,
    searchQuery: "",
    booksTabFilter: "all",
    globalSearchQuery: "",
    globalBookFilter: "all",
    indexStats: null,
    myNotesBookFilter: "all",
    myNotesSearchQuery: "",
    progress: loadProgress(),
    reader: {
      open: false,
      notesOpen: true,
      shortcutsOpen: false,
      editingNoteId: null,
      bookId: null,
      volumeNumber: null,
      fileUrl: null,
      pdfDoc: null,
      currentPage: 1,
      totalPages: 0,
      scale: 1.0,
      fitWidth: false,
      viewMode: "single",
      renderTask: null,
      docCache: new Map(),
      ocrPages: new Map(), // key: `${bookId}:v${vol}:${page}` -> text
      searchAbort: false
    }
  };

  let pdfJsLoadingPromise = null;
  let tesseractLoadingPromise = null;
  let hostBridge = null;

  function getLang() {
    return hostBridge && typeof hostBridge.getLang === "function" ? hostBridge.getLang() : "en";
  }

  function getUi() {
    const lang = getLang();
    if (hostBridge && typeof hostBridge.getBooksUi === "function") {
      return hostBridge.getBooksUi() || DEFAULT_BOOKS_UI;
    }
    if (lang === "ur" && root.IslamicHistoryDB?.ur?.ui?.books) {
      return root.IslamicHistoryDB.ur.ui.books;
    }
    return DEFAULT_BOOKS_UI;
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function buildOfflineBooksFallback() {
    const rawBooks = (root.IslamicHistoryDB && root.IslamicHistoryDB.books) || [];
    return rawBooks.map((b) => ({
      ...b,
      totalVolumes: 0,
      availableCount: 0,
      isComplete: false,
      status: "unavailable",
      volumes: []
    }));
  }

  function buildFromManifest(manifest, isFileProtocol = false) {
    const rawBooks = (root.IslamicHistoryDB && root.IslamicHistoryDB.books) || [];
    const manifestBooks = (manifest && manifest.books) || {};
    const makeUrl = (slug, fileName) =>
      `${isFileProtocol ? "public/books/" : "/books/"}${encodeURIComponent(slug)}/${encodeURIComponent(fileName)}`;

    return rawBooks.map((meta) => {
      const mVols = Array.isArray(manifestBooks[meta.id]) ? manifestBooks[meta.id] : [];
      const vols = mVols
        .filter((v) => v && v.fileName)
        .map((v, idx) => {
          const num = Number(v.volumeNumber) || idx + 1;
          return {
            volumeNumber: num,
            titleEn: v.titleEn || (v.bookPageRange ? `Part ${num} (Pages ${v.bookPageRange})` : `Volume ${num}`),
            titleUr: v.titleUr || (v.bookPageRange ? `حصہ ${num} (صفحات ${v.bookPageRange})` : `جلد ${num}`),
            startPage: v.startPage || 1,
            bookStartPage: v.bookStartPage || null,
            bookEndPage: v.bookEndPage || null,
            bookPageRange: v.bookPageRange || null,
            available: true,
            validPdf: true,
            fileName: v.fileName,
            fileUrl: makeUrl(meta.id, v.fileName),
            sizeBytes: v.sizeBytes || 0,
            sizeLabel: v.sizeLabel || null
          };
        });

      const availableCount = vols.length;
      const isComplete = availableCount > 0;
      return {
        ...meta,
        totalVolumes: availableCount,
        expectedVolumes: availableCount,
        availableCount,
        isComplete,
        status: availableCount === 0 ? "unavailable" : "complete",
        volumes: vols
      };
    });
  }

  function isExternalUrl(url) {
    return /^https?:\/\//i.test(String(url || ""));
  }

  function buildDownloadUrl(fileUrl) {
    if (!fileUrl) return "#";
    return isExternalUrl(fileUrl) ? fileUrl : `${fileUrl}?download=1`;
  }

  async function loadCatalog(forceRefresh = false) {
    if (state.loading && !forceRefresh) return;
    if (state.loaded && !forceRefresh) return;
    state.loading = true;
    try {
      if (window.location.protocol !== "file:") {
        // Primary: backend API respects PDF_BASE_URL (Vercel external R2/Supabase or local /books)
        try {
          const res = await fetch("/api/books", { credentials: "same-origin", cache: "no-cache" });
          if (res.ok) {
            const data = await res.json();
            if (data && Array.isArray(data.books)) {
              state.books = data.books;
              state.loaded = true;
              state.loading = false;
              return;
            }
          }
        } catch (_ignore) {}

        // Secondary: static manifest.json fallback (e.g. pure static preview)
        try {
          const mRes = await fetch("/books/manifest.json", { credentials: "same-origin", cache: "no-cache" });
          if (mRes.ok) {
            const manifest = await mRes.json();
            if (manifest && manifest.books) {
              state.books = buildFromManifest(manifest);
              state.loaded = true;
              state.loading = false;
              return;
            }
          }
        } catch (_ignore) {}
      }
    } catch (_err) {
      // Fallback below
    }

    if (root.IslamicHistoryDB && root.IslamicHistoryDB.booksManifest) {
      state.books = buildFromManifest(root.IslamicHistoryDB.booksManifest, window.location.protocol === "file:");
    } else {
      state.books = buildOfflineBooksFallback();
    }
    state.loaded = true;
    state.loading = false;
  }

  function volProgressKey(bookId, volumeNumber) {
    return `${bookId}:v${volumeNumber}`;
  }

  function recordReadingProgress(bookId, volumeNumber, page, numPages) {
    const key = volProgressKey(bookId, volumeNumber);
    const now = new Date().toISOString();
    state.progress.lastBookId = bookId;
    state.progress.lastVolumeNumber = Number(volumeNumber);
    state.progress.lastPage = Math.max(1, Number(page) || 1);
    state.progress.volumes[key] = {
      page: state.progress.lastPage,
      numPages: Math.max(0, Number(numPages) || 0),
      scale: Number((state.reader.scale || 1).toFixed(2)),
      fitWidth: Boolean(state.reader.fitWidth),
      viewMode: state.reader.viewMode === "fit-width" ? "fit-width" : "single",
      updatedAt: now
    };
    saveProgress(state.progress);
    if (hostBridge && typeof hostBridge.syncBookProgress === "function") {
      hostBridge.syncBookProgress(state.progress);
    }
  }

  function renderContinueBanner() {
    const banner = byId("booksContinueBanner");
    if (!banner) return;
    const ui = getUi();
    const isUr = getLang() === "ur";
    const { lastBookId, lastVolumeNumber, lastPage } = state.progress;
    const book = state.books.find((b) => b.id === lastBookId);
    const vol = book?.volumes?.find((v) => v.volumeNumber === Number(lastVolumeNumber) && v.available);

    if (!book || !vol) {
      banner.classList.add("hidden");
      banner.innerHTML = "";
      return;
    }

    const rec = state.progress.volumes[volProgressKey(book.id, vol.volumeNumber)];
    const pct = rec && rec.numPages > 0 ? Math.min(100, Math.round((lastPage / rec.numPages) * 100)) : 0;
    const bookTitle = isUr ? book.titleUr : book.titleEn;
    const volLabel = isUr ? vol.titleUr : vol.titleEn;

    banner.classList.remove("hidden");
    banner.innerHTML = `
      <div>
        <div class="section-eyebrow" style="margin-bottom:0.2rem;">&#128214; ${escapeHtml(ui.lastReadPrefix)}</div>
        <strong style="font-size:1.05rem;">${escapeHtml(bookTitle)} &mdash; ${escapeHtml(volLabel)}</strong>
        <div class="card-meta" style="margin:0.2rem 0 0;">
          ${escapeHtml(ui.pageWord)} ${lastPage}${rec && rec.numPages ? ` / ${rec.numPages} (${pct}%)` : ""}
        </div>
      </div>
      <button type="button" class="btn btn-primary" data-open-book-vol="${escapeHtml(book.id)}" data-vol-num="${vol.volumeNumber}" data-start-page="${lastPage}">
        &#9654; ${escapeHtml(ui.continueBtn)}
      </button>
    `;
  }

  async function fetchBookPassages(query, bookId = "all") {
    if (window.location.protocol === "file:") {
      return { query, totalHits: 0, results: [], stats: null, offline: true };
    }
    const res = await fetch(
      `/api/book-search?q=${encodeURIComponent(query)}&bookId=${encodeURIComponent(bookId)}&limit=25`,
      { credentials: "same-origin" }
    );
    if (!res.ok) throw new Error(`Book search failed (${res.status})`);
    return res.json();
  }

  async function refreshIndexStatus() {
    if (window.location.protocol === "file:") return;
    try {
      const res = await fetch("/api/book-search/status", { credentials: "same-origin" });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.stats) {
        state.indexStats = data.stats;
        updateIndexStatusLabels();
      }
    } catch (_ignore) {}
  }

  function updateIndexStatusLabels() {
    const stats = state.indexStats;
    const isUr = getLang() === "ur";
    const text = stats
      ? isUr
        ? `مصدقہ پی ڈی ایف: ${stats.totalPdfsProcessed} | تلاش کے قابل صفحات: ${stats.searchablePages}`
        : `Indexed PDFs: ${stats.totalPdfsProcessed} | Searchable OCR pages: ${stats.searchablePages}`
      : isUr
        ? "آن لائن سرور موڈ میں پی ڈی ایف انڈیکس دستیاب ہوگا"
        : "Start Node.js server to query indexed PDF passages";

    const gStatus = byId("globalBookIndexStatus");
    const bStatus = byId("booksIndexStatus");
    if (gStatus) gStatus.textContent = text;
    if (bStatus) bStatus.textContent = text;
  }

  function renderPassageResultsMarkup(payload, q) {
    const isUr = getLang() === "ur";
    const ui = getUi();
    const results = payload?.results || [];
    if (!results.length) {
      const noRes = isUr
        ? `"${q}" کے لیے انڈیکس شدہ صفحات میں کوئی نتیجہ نہیں ملا۔`
        : `No matching passages found for "${q}" in currently indexed book pages.`;
      return `<div class="books-search-hit"><span>${escapeHtml(noRes)}</span></div>`;
    }

    return results
      .map((item) => {
        const bTitle = isUr ? item.bookTitleUr : item.bookTitleEn;
        const vTitle = isUr ? item.volumeTitleUr : item.volumeTitleEn;
        const pageLbl = isUr ? `صفحہ ${item.pageNumber}` : `Page ${item.pageNumber}`;
        const readBtn = isUr ? "مکمل صفحہ پڑھیں" : "Read Full Page";
        const snippetHtml = item.snippetHtml || escapeHtml(item.snippetText || "");

        return `
          <article class="book-search-passage-card">
            <div class="book-search-passage-head">
              <div style="display:flex; flex-wrap:wrap; align-items:center; gap:0.45rem;">
                <strong>${escapeHtml(bTitle)}</strong>
                <span class="pill pill-gold">${escapeHtml(vTitle)}</span>
                <span class="read-time-badge">${escapeHtml(pageLbl)}</span>
              </div>
              <button
                type="button"
                class="btn btn-sm btn-primary"
                data-jump-book-page="${escapeHtml(item.bookId)}"
                data-vol-num="${item.volumeNumber}"
                data-page-num="${item.pageNumber}"
              >
                &#128214; ${escapeHtml(readBtn)} &rarr;
              </button>
            </div>
            <p class="book-search-passage-snippet" dir="auto">${snippetHtml}</p>
          </article>
        `;
      })
      .join("");
  }

  async function runGlobalSearch(rawQuery) {
    const panel = byId("globalBookSearchPanel");
    const listEl = byId("globalBookSearchList");
    const countEl = byId("globalBookSearchCount");
    const loadingEl = byId("globalBookSearchLoading");
    if (!panel || !listEl) return;

    const q = String(rawQuery || "").trim();
    state.globalSearchQuery = q;

    if (!q) {
      panel.classList.add("hidden");
      listEl.innerHTML = "";
      if (countEl) countEl.textContent = "";
      return;
    }

    panel.classList.remove("hidden");
    updateIndexStatusLabels();
    if (loadingEl) loadingEl.classList.remove("hidden");

    try {
      const data = await fetchBookPassages(q, state.globalBookFilter);
      if (state.globalSearchQuery.trim() !== q) return;
      if (data.stats) {
        state.indexStats = data.stats;
        updateIndexStatusLabels();
      }
      if (loadingEl) loadingEl.classList.add("hidden");
      const isUr = getLang() === "ur";
      if (countEl) {
        countEl.textContent = isUr ? `${data.totalHits || 0} نتائج` : `${data.totalHits || 0} match(es)`;
      }
      listEl.innerHTML = renderPassageResultsMarkup(data, q);
    } catch (err) {
      if (loadingEl) loadingEl.classList.add("hidden");
      listEl.innerHTML = `<div class="books-search-hit"><span>${escapeHtml(err?.message || "Book search error")}</span></div>`;
    }
  }

  async function renderBooksSearch() {
    const resultsEl = byId("booksSearchResults");
    const clearBtn = byId("booksClearSearchBtn");
    const countEl = byId("booksSearchCount");
    const loadingEl = byId("booksSearchLoading");
    if (!resultsEl) return;

    const q = (state.searchQuery || "").trim();
    const qLower = q.toLowerCase();
    if (clearBtn) clearBtn.classList.toggle("hidden", !q);
    if (!q) {
      resultsEl.classList.add("hidden");
      resultsEl.innerHTML = "";
      if (countEl) countEl.classList.add("hidden");
      if (loadingEl) loadingEl.classList.add("hidden");
      return;
    }

    const isUr = getLang() === "ur";
    const ui = getUi();
    const metaHits = [];

    for (const book of state.books) {
      if (state.booksTabFilter !== "all" && book.id !== state.booksTabFilter) continue;
      const bookHay = [
        book.titleEn,
        book.titleAr,
        book.titleUr,
        book.authorEn,
        book.authorUr,
        book.translatorEn,
        book.translatorUr,
        book.descriptionEn,
        book.descriptionUr
      ]
        .join(" ")
        .toLowerCase();

      if (bookHay.includes(qLower)) {
        const countStr =
          book.volumes.length === 0
            ? ui.noPdfAdded
            : `${book.availableCount} / ${book.volumes.length} ${ui.volumesLbl}`;
        metaHits.push(`
          <div class="books-search-hit">
            <div>
              <strong>${escapeHtml(isUr ? book.titleUr : book.titleEn)}</strong>
              <span class="card-meta" style="margin:0 0.5rem;">${escapeHtml(countStr)}</span>
            </div>
            <button type="button" class="btn btn-sm btn-primary" data-select-book="${escapeHtml(book.id)}">${escapeHtml(ui.readBookBtn)}</button>
          </div>
        `);
      }

      for (const vol of book.volumes) {
        const volHay = `${book.titleEn} ${book.titleUr} volume ${vol.volumeNumber} جلد ${vol.volumeNumber} ${vol.fileName || ""}`.toLowerCase();
        if (volHay.includes(qLower) || (/^\d{1,2}$/.test(qLower) && Number(qLower) === vol.volumeNumber)) {
          metaHits.push(`
            <div class="books-search-hit">
              <div>
                <strong>${escapeHtml(isUr ? book.titleUr : book.titleEn)} &mdash; ${escapeHtml(isUr ? vol.titleUr : vol.titleEn)}</strong>
                <span class="pill ${vol.available ? "pill-gold" : ""}" style="margin:0 0.45rem;">
                  ${escapeHtml(vol.available ? `${ui.availableBadge}${vol.sizeLabel ? ` • ${vol.sizeLabel}` : ""}` : ui.unavailableBadge)}
                </span>
              </div>
              ${
                vol.available
                  ? `<button type="button" class="btn btn-sm btn-primary" data-open-book-vol="${escapeHtml(book.id)}" data-vol-num="${vol.volumeNumber}" data-start-page="${vol.startPage || 1}">${escapeHtml(ui.readVolBtn)}</button>`
                  : `<span class="card-meta" style="margin:0;">${escapeHtml(ui.missingVolNote)}</span>`
              }
            </div>
          `);
        }
      }
    }

    resultsEl.classList.remove("hidden");
    if (loadingEl) loadingEl.classList.remove("hidden");

    let passageData = { totalHits: 0, results: [] };
    try {
      passageData = await fetchBookPassages(q, state.booksTabFilter);
      if (passageData.stats) {
        state.indexStats = passageData.stats;
        updateIndexStatusLabels();
      }
    } catch (_ignore) {}

    if ((state.searchQuery || "").trim() !== q) return;
    if (loadingEl) loadingEl.classList.add("hidden");

    const passageHtml = (passageData.results || []).length > 0 ? renderPassageResultsMarkup(passageData, q) : "";
    const totalMatches = metaHits.length + (passageData.totalHits || 0);
    if (countEl) {
      countEl.classList.remove("hidden");
      countEl.textContent = isUr ? `${totalMatches} نتائج` : `${totalMatches} match(es)`;
    }

    if (metaHits.length === 0 && !passageHtml) {
      resultsEl.innerHTML = `<div class="books-search-hit"><span>${escapeHtml(isUr ? "کوئی مماثل کتاب، جلد یا عبارت نہیں ملی۔" : `No matching books or indexed passages found for "${q}".`)}</span></div>`;
    } else {
      resultsEl.innerHTML = `${metaHits.slice(0, 8).join("")}${passageHtml}`;
    }
  }

  function formatVolumeSummary(book, ui) {
    const total = (book.volumes || []).length;
    if (total === 0) return ui.noPdfAdded;
    if (total === 1) return `1 ${ui.volumeWord} • ${ui.availableBadge}`;
    return `${book.availableCount} / ${total} ${ui.volumesLbl}`;
  }

  function renderBooksCards() {
    const grid = byId("booksCardsGrid");
    if (!grid) return;
    const isUr = getLang() === "ur";
    const ui = getUi();

    grid.innerHTML = state.books
      .map((book) => {
        const firstAvailable = book.volumes.find((v) => v.available);
        const totalVols = book.volumes.length;
        const badgeText =
          totalVols === 0
            ? ui.noPdfAdded
            : `${formatVolumeSummary(book, ui)} • ${book.status === "complete" ? ui.completeBadge : ui.partialBadge}`;
        const metaVolValue = totalVols === 0 ? ui.noPdfAdded : `${book.availableCount} / ${totalVols}`;
        const translatorHtml = book.translatorEn
          ? `<div><span class="meta-cell-label">${escapeHtml(ui.translatorLbl)}</span><div style="font-weight:600;">${escapeHtml(isUr ? book.translatorUr : book.translatorEn)}</div></div>`
          : "";

        return `
          <article class="book-card">
            <div class="book-cover ${book.coverAccent === "emerald" ? "accent-emerald" : ""}">
              <div class="book-cover-frame">
                <div class="book-cover-arabic" lang="ar" dir="rtl">${escapeHtml(book.titleAr)}</div>
                <div class="book-cover-urdu" lang="ur" dir="rtl">${escapeHtml(book.titleUr)}</div>
                <div class="book-cover-en">${escapeHtml(book.titleEn)}</div>
              </div>
            </div>

            <div class="book-card-body">
              <div class="detail-top-tags">
                <span class="pill ${book.availableCount > 0 ? "pill-gold" : ""}">
                  ${escapeHtml(badgeText)}
                </span>
              </div>

              <h3 class="card-title" style="margin:0;">${escapeHtml(isUr ? book.titleUr : book.titleEn)}</h3>
              <p class="card-summary" style="margin:0; -webkit-line-clamp:3;">${escapeHtml(isUr ? book.descriptionUr : book.descriptionEn)}</p>

              <div class="book-meta-list">
                <div>
                  <span class="meta-cell-label">${escapeHtml(ui.authorLbl)}</span>
                  <div style="font-weight:600;">${escapeHtml(isUr ? book.authorUr : book.authorEn)}</div>
                </div>
                ${translatorHtml}
                <div>
                  <span class="meta-cell-label">${escapeHtml(ui.languageLbl)}</span>
                  <div style="font-weight:600;">${escapeHtml(isUr ? book.languageUr : book.languageEn)}</div>
                </div>
                <div>
                  <span class="meta-cell-label">${escapeHtml(ui.volumesLbl)}</span>
                  <div style="font-weight:600;">${escapeHtml(metaVolValue)}</div>
                </div>
              </div>

              <div class="book-card-actions">
                <button type="button" class="btn btn-primary" data-select-book="${escapeHtml(book.id)}">
                  &#128214; ${escapeHtml(ui.readBookBtn)}
                </button>
                ${
                  firstAvailable
                    ? `<a class="btn btn-outline" href="${escapeHtml(buildDownloadUrl(firstAvailable.fileUrl))}" download="${escapeHtml(firstAvailable.fileName || "book.pdf")}" ${isExternalUrl(firstAvailable.fileUrl) ? 'target="_blank" rel="noopener"' : ""}>
                        &#8681; ${escapeHtml(ui.downloadBtn)} (${escapeHtml(isUr ? firstAvailable.titleUr : firstAvailable.titleEn)})
                      </a>`
                    : `<button type="button" class="btn btn-outline" disabled title="${escapeHtml(book.folderPath)}">
                        &#8681; ${escapeHtml(ui.noPdfAdded)}
                      </button>`
                }
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderVolumeSelection() {
    const libView = byId("booksLibraryView");
    const volView = byId("bookVolumesView");
    if (!libView || !volView) return;

    const book = state.books.find((b) => b.id === state.selectedBookId);
    if (!book) {
      libView.classList.remove("hidden");
      volView.classList.add("hidden");
      return;
    }

    libView.classList.add("hidden");
    volView.classList.remove("hidden");

    const isUr = getLang() === "ur";
    const ui = getUi();
    const totalVols = book.volumes.length;
    const headerVolBadge =
      totalVols === 0 ? ui.noPdfAdded : `${book.availableCount} / ${totalVols} ${ui.availableBadge}`;

    const statusPill = byId("bookVolumesStatusPill");
    if (statusPill) {
      statusPill.textContent = headerVolBadge;
    }

    const summaryEl = byId("selectedBookSummaryCard");
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:1rem; align-items:center;">
          <div>
            <div class="card-arabic" lang="ar" dir="rtl" style="font-size:1.4rem;">${escapeHtml(book.titleAr)}</div>
            <h3 style="margin:0.15rem 0;">${escapeHtml(isUr ? book.titleUr : book.titleEn)}</h3>
            <p class="card-meta" style="margin:0.25rem 0 0;">
              ${escapeHtml(ui.authorLbl)}: <strong>${escapeHtml(isUr ? book.authorUr : book.authorEn)}</strong>
              ${book.translatorEn ? ` &bull; ${escapeHtml(ui.translatorLbl)}: <strong>${escapeHtml(isUr ? book.translatorUr : book.translatorEn)}</strong>` : ""}
              &bull; ${escapeHtml(ui.languageLbl)}: <strong>${escapeHtml(isUr ? book.languageUr : book.languageEn)}</strong>
            </p>
          </div>
          <div class="pill ${book.availableCount > 0 ? "pill-gold" : ""}">
            ${escapeHtml(headerVolBadge)}
          </div>
        </div>
      `;
    }

    const missingBanner = byId("bookVolumesMissingBanner");
    if (missingBanner) {
      if (totalVols > 0 && book.availableCount < totalVols) {
        missingBanner.classList.remove("hidden");
        missingBanner.innerHTML = `${escapeHtml(ui.folderHintPrefix)} <code>${escapeHtml(book.folderPath)}</code>`;
      } else {
        missingBanner.classList.add("hidden");
      }
    }

    const grid = byId("bookVolumesGrid");
    if (!grid) return;

    if (totalVols === 0) {
      grid.innerHTML = `
        <div class="card-surface" style="grid-column: 1 / -1; padding: 1.5rem; text-align: center;">
          <h4 style="margin-bottom: 0.4rem;">${escapeHtml(ui.noPdfAdded)}</h4>
          <p class="card-meta" style="margin: 0;">${escapeHtml(ui.noPdfAddedDesc)}</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = book.volumes
      .map((vol) => {
        const volProg = state.progress.volumes[volProgressKey(book.id, vol.volumeNumber)];
        const volTitle = isUr ? vol.titleUr : vol.titleEn;
        const pct = volProg && volProg.numPages > 0 ? Math.min(100, Math.round((volProg.page / volProg.numPages) * 100)) : 0;

        return `
          <article class="volume-card ${vol.available ? "" : "is-unavailable"}">
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.35rem;">
                <span class="volume-card-title">${escapeHtml(volTitle)}</span>
                <span class="pill ${vol.available ? "pill-gold" : ""}">
                  ${escapeHtml(vol.available ? ui.availableBadge : ui.unavailableBadge)}
                </span>
              </div>
              <div class="card-meta" style="margin:0;">
                ${
                  vol.available
                    ? `${escapeHtml(vol.fileName || "")}${vol.sizeLabel ? ` &bull; ${escapeHtml(vol.sizeLabel)}` : ""}`
                    : escapeHtml(ui.missingVolNote)
                }
              </div>
              ${
                vol.available && volProg
                  ? `<div style="margin-top:0.55rem;">
                      <div class="card-meta" style="margin:0 0 0.2rem;">
                        ${escapeHtml(ui.lastReadPrefix)}: ${escapeHtml(ui.pageWord)} ${volProg.page}${volProg.numPages ? ` / ${volProg.numPages}` : ""}
                      </div>
                      ${volProg.numPages ? `<div class="modal-progress-track" style="height:5px; border-radius:99px;"><div class="modal-progress-bar" style="width:${pct}%"></div></div>` : ""}
                    </div>`
                  : ""
              }
            </div>

            <div style="display:flex; flex-wrap:wrap; gap:0.45rem; margin-top:0.35rem;">
              <button
                type="button"
                class="btn btn-sm ${vol.available ? "btn-primary" : "btn-outline"}"
                data-open-book-vol="${escapeHtml(book.id)}"
                data-vol-num="${vol.volumeNumber}"
                data-start-page="${volProg ? volProg.page : (vol.startPage || 1)}"
                ${vol.available ? "" : "disabled"}
              >
                ${escapeHtml(volProg && volProg.page > 1 ? `${ui.continueBtn} (p.${volProg.page})` : ui.readVolBtn)}
              </button>
              ${
                vol.available
                  ? `<a class="btn btn-sm btn-outline" href="${escapeHtml(buildDownloadUrl(vol.fileUrl))}" download="${escapeHtml(vol.fileName || "volume.pdf")}" ${isExternalUrl(vol.fileUrl) ? 'target="_blank" rel="noopener"' : ""}>&#8681;</a>`
                  : ""
              }
            </div>
          </article>
        `;
      })
      .join("");
  }

  function applyStaticStrings() {
    const ui = getUi();
    const set = (id, val) => {
      const el = byId(id);
      if (el && val) el.textContent = val;
    };
    set("booksEyebrow", ui.eyebrow);
    const h = byId("booksPageHeading");
    if (h && h.firstChild) h.firstChild.textContent = ui.heading + " ";
    set("booksPageSubtitle", ui.subtitle);
    set("booksRefreshBtn", `↻ ${ui.refreshBtn}`);
    set("booksSearchBtn", ui.searchBtn);
    set("booksClearSearchBtn", ui.clearBtn);
    set("booksBackToLibraryBtn", ui.backToBooks);
    const inp = byId("booksSearchInput");
    if (inp && ui.searchPlaceholder) inp.placeholder = ui.searchPlaceholder;
    const heroBtn = document.querySelector(".hero-quick-actions [data-jump-tab='books']");
    if (heroBtn && ui.heroBtn) heroBtn.textContent = `📕 ${ui.heroBtn}`;
    set("homeCardBooks", ui.homeTitle);
    set("homeCardBooksDesc", ui.homeDesc);
    const homeBooksCard = document.querySelector("#homeCardBooks")?.closest(".spotlight-card")?.querySelector(".spotlight-cta");
    if (homeBooksCard && ui.homeCta) homeBooksCard.textContent = ui.homeCta;

    set("booksMyNotesBtn", ui.myNotesBtn);
    set("myNotesEyebrow", ui.myNotesEyebrow);
    const mnHead = byId("myNotesHeading");
    if (mnHead && mnHead.firstChild) mnHead.firstChild.textContent = ui.myNotesHeading + " ";
    set("myNotesSubtitle", ui.myNotesSubtitle);
    set("exportNotesTxtBtn", ui.exportTxtBtn);
    set("exportNotesJsonBtn", ui.exportJsonBtn);
    const mnSearch = byId("myNotesSearchInput");
    if (mnSearch && ui.myNotesSearchPlaceholder) mnSearch.placeholder = ui.myNotesSearchPlaceholder;
    const allChip = document.querySelector("#myNotesBookFilter [data-my-notes-book='all']");
    if (allChip && ui.allBooksChip) allChip.textContent = ui.allBooksChip;
    const tarikhChip = document.querySelector("#myNotesBookFilter [data-my-notes-book='tarikh-ibn-kaseer']");
    if (tarikhChip && ui.tarikhBookName) tarikhChip.textContent = ui.tarikhBookName;
    const usadChip = document.querySelector("#myNotesBookFilter [data-my-notes-book='usad-ul-ghabah']");
    if (usadChip && ui.usadBookName) usadChip.textContent = ui.usadBookName;

    updateNotesBadges();
    if (state.reader.open) {
      updateReaderToolbarUi();
      renderReaderNotesPanel();
    }
  }

  async function renderBooksSection(forceRefresh = false) {
    applyStaticStrings();
    if (!state.loaded || forceRefresh) {
      await loadCatalog(forceRefresh);
    }
    renderContinueBanner();
    refreshIndexStatus();
    renderBooksSearch();
    renderBooksCards();
    renderVolumeSelection();
  }

  /* =========================================================
     PDF.JS VIEWER, ZOOM, SEARCH & OPTIONAL SCANNED OCR
     ========================================================= */
  function ensurePdfJsLoaded() {
    if (root.pdfjsLib) {
      root.pdfjsLib.GlobalWorkerOptions.workerSrc = "js/vendor/pdf.worker.min.js";
      return Promise.resolve(root.pdfjsLib);
    }
    if (pdfJsLoadingPromise) return pdfJsLoadingPromise;
    pdfJsLoadingPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "js/vendor/pdf.min.js";
      script.async = true;
      script.onload = () => {
        if (!root.pdfjsLib) {
          reject(new Error("PDF.js failed to initialize."));
          return;
        }
        root.pdfjsLib.GlobalWorkerOptions.workerSrc = "js/vendor/pdf.worker.min.js";
        resolve(root.pdfjsLib);
      };
      script.onerror = () => reject(new Error("Failed to load local PDF.js library."));
      document.head.appendChild(script);
    });
    return pdfJsLoadingPromise;
  }

  function ensureTesseractLoaded() {
    if (root.Tesseract) return Promise.resolve(root.Tesseract);
    if (tesseractLoadingPromise) return tesseractLoadingPromise;
    tesseractLoadingPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
      script.async = true;
      script.onload = () => {
        if (!root.Tesseract) reject(new Error("Tesseract OCR failed to initialize."));
        else resolve(root.Tesseract);
      };
      script.onerror = () => reject(new Error("Could not load Tesseract.js OCR script (requires internet access)."));
      document.head.appendChild(script);
    });
    return tesseractLoadingPromise;
  }

  function setReaderStateMessage(type, html) {
    const loadEl = byId("readerLoadingState");
    const errEl = byId("readerErrorState");
    const wrapEl = byId("readerCanvasWrap");
    const embedEl = byId("readerEmbedFrame");
    if (loadEl) loadEl.classList.toggle("hidden", type !== "loading");
    if (errEl) errEl.classList.toggle("hidden", type !== "error");
    if (wrapEl) wrapEl.classList.toggle("hidden", type !== "canvas");
    if (embedEl) embedEl.classList.toggle("hidden", type !== "iframe");
    if (type === "loading" && loadEl) loadEl.innerHTML = html;
    if (type === "error" && errEl) errEl.innerHTML = html;
  }

  function buildReaderSkeletonHtml(msgText) {
    return `
      <div class="pdf-skeleton-card" aria-hidden="true">
        <div class="pdf-skeleton-line" style="width:62%; margin:0 auto;"></div>
        <div class="pdf-skeleton-page-box"></div>
        <div class="pdf-skeleton-line" style="width:85%;"></div>
        <div class="pdf-skeleton-line" style="width:72%;"></div>
      </div>
      <p style="margin:0; font-weight:600;">${escapeHtml(msgText)}</p>
    `;
  }

  function isBookRtl(book) {
    if (book && book.languageEn === "Urdu") return true;
    return getLang() === "ur" || document.documentElement.dir === "rtl";
  }

  function showReaderToast(msg) {
    const toast = byId("toastNotice");
    if (!toast || !msg) return;
    toast.textContent = msg;
    toast.classList.remove("hidden");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.add("hidden"), 2600);
  }

  function renderShortcutsModalContent() {
    const titleEl = byId("readerShortcutsTitle");
    const bodyEl = byId("readerShortcutsBody");
    const isUr = getLang() === "ur";
    const ui = getUi();
    if (titleEl) titleEl.textContent = ui.shortcutsTitle || "⌨ Keyboard Shortcuts";
    if (!bodyEl) return;

    const rows = isUr
      ? [
          ["Arrow Down / PageDown / Space", "اگلا صفحہ"],
          ["Arrow Up / PageUp", "پچھلا صفحہ"],
          ["Arrow Left / Right (صفحہ وار موڈ)", "اگلا / پچھلا صفحہ (اردو دائیں سے بائیں)"],
          ["Home / End", "پہلا صفحہ / آخری صفحہ"],
          ["+ / -", "زوم ان / زوم آؤٹ"],
          ["/", "صفحہ نمبر باکس پر جائیں"],
          ["N", "نوٹس پینل کھولیں / بند کریں"],
          ["F", "فل اسکرین"],
          ["?", "کی بورڈ شارٹ کٹس"],
          ["Esc", "پینلز یا ریڈر بند کریں"]
        ]
      : [
          ["Arrow Down / PageDown / Space", "Next page"],
          ["Arrow Up / PageUp", "Previous page"],
          ["Arrow Left / Right (Single-Page RTL)", "Next / Previous page (Urdu RTL)"],
          ["Home / End", "First page / Last page"],
          ["+ / -", "Zoom in / Zoom out"],
          ["/", "Focus Go to page input"],
          ["N", "Toggle Notes panel"],
          ["F", "Toggle Fullscreen"],
          ["?", "Show Keyboard Shortcuts"],
          ["Esc", "Close active panel / modal"]
        ];

    bodyEl.innerHTML = rows
      .map(
        ([k, desc]) =>
          `<div class="pdf-shortcut-row"><span>${escapeHtml(desc)}</span><kbd class="pdf-shortcut-kbd">${escapeHtml(k)}</kbd></div>`
      )
      .join("");
  }

  function renderVolumeBoundaryNav() {
    const el = byId("readerVolBoundaryNav");
    if (!el) return;
    const { bookId, volumeNumber, currentPage, totalPages } = state.reader;
    const book = state.books.find((b) => b.id === bookId);
    if (!book || !totalPages) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }

    const availVols = (book.volumes || []).filter((v) => v.available);
    const idx = availVols.findIndex((v) => v.volumeNumber === Number(volumeNumber));
    const prevVol = idx > 0 ? availVols[idx - 1] : null;
    const nextVol = idx >= 0 && idx < availVols.length - 1 ? availVols[idx + 1] : null;
    const isUr = getLang() === "ur";
    const ui = getUi();

    const showPrev = currentPage === 1 && prevVol;
    const showNext = currentPage >= totalPages && nextVol;

    if (!showPrev && !showNext) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }

    let html = "";
    if (showPrev) {
      const label = isUr ? prevVol.titleUr : prevVol.titleEn;
      html += `<button type="button" class="btn btn-sm btn-outline" data-open-book-vol="${escapeHtml(book.id)}" data-vol-num="${prevVol.volumeNumber}" data-start-page="1">${escapeHtml(ui.prevVolumeBtn || "← Previous Volume")} (${escapeHtml(label)})</button>`;
    }
    if (showNext) {
      const label = isUr ? nextVol.titleUr : nextVol.titleEn;
      html += `<button type="button" class="btn btn-sm btn-primary" data-open-book-vol="${escapeHtml(book.id)}" data-vol-num="${nextVol.volumeNumber}" data-start-page="1">${escapeHtml(ui.nextVolumeBtn || "Next Volume →")} (${escapeHtml(label)})</button>`;
    }
    el.innerHTML = html;
    el.classList.remove("hidden");
  }

  function updateReaderToolbarUi() {
    const { bookId, volumeNumber, currentPage, totalPages, scale, fitWidth, viewMode } = state.reader;
    const book = state.books.find((b) => b.id === bookId);
    const vol = book?.volumes?.find((v) => v.volumeNumber === Number(volumeNumber));
    const isUr = getLang() === "ur";
    const ui = getUi();

    const closeBtn = byId("readerCloseBtn");
    const titleEl = byId("readerBookTitle");
    const metaEl = byId("readerVolumeMeta");
    const rangeEl = byId("readerBookPageRangeBadge");
    const pageInput = byId("readerPageInput");
    const totalEl = byId("readerTotalPages");
    const indicatorEl = byId("readerPageIndicator");
    const mobIndicatorEl = byId("readerMobilePageIndicator");
    const prevBtn = byId("readerPrevPageBtn");
    const nextBtn = byId("readerNextPageBtn");
    const mobPrevBtn = byId("readerMobilePrevBtn");
    const mobNextBtn = byId("readerMobileNextBtn");
    const zoomLbl = byId("readerZoomLabel");
    const fitBtn = byId("readerFitWidthBtn");
    const viewBtn = byId("readerViewModeBtn");
    const searchBtn = byId("readerSearchToggleBtn");
    const dlEl = byId("readerDownloadLink");
    const barEl = byId("readerProgressBar");

    if (closeBtn) {
      closeBtn.textContent = isUr ? "← واپس" : "← Back";
      closeBtn.setAttribute("aria-label", isUr ? "فہرست جلدیں پر واپس جائیں" : "Back to book volumes");
    }
    if (book && titleEl) titleEl.textContent = isUr ? book.titleUr : book.titleEn;
    if (book && metaEl) {
      const volTitle = vol ? (isUr ? vol.titleUr : vol.titleEn) : `${isUr ? "جلد" : "Volume"} ${volumeNumber}`;
      metaEl.textContent = `${volTitle} (${isUr ? book.languageUr : book.languageEn})`;
    }
    if (rangeEl) {
      if (vol && vol.bookPageRange) {
        rangeEl.textContent = isUr
          ? `کتاب کے صفحات ${vol.bookPageRange}`
          : `Book pages ${vol.bookPageRange}`;
        rangeEl.classList.remove("hidden");
      } else {
        rangeEl.classList.add("hidden");
        rangeEl.textContent = "";
      }
    }

    const pageSummary = `${currentPage} / ${totalPages || "--"}`;
    if (pageInput) {
      pageInput.value = String(currentPage);
      pageInput.max = String(Math.max(1, totalPages || 9999));
    }
    if (totalEl) totalEl.textContent = `/ ${totalPages || "--"}`;
    if (indicatorEl) indicatorEl.textContent = pageSummary;
    if (mobIndicatorEl) mobIndicatorEl.textContent = pageSummary;

    const prevText = isUr ? "← پچھلا" : "← Prev";
    const nextText = isUr ? "اگلا →" : "Next →";
    const atStart = currentPage <= 1;
    const atEnd = totalPages > 0 && currentPage >= totalPages;

    if (prevBtn) {
      prevBtn.textContent = prevText;
      prevBtn.disabled = atStart;
    }
    if (nextBtn) {
      nextBtn.textContent = nextText;
      nextBtn.disabled = atEnd;
    }
    if (mobPrevBtn) {
      mobPrevBtn.textContent = prevText;
      mobPrevBtn.disabled = atStart;
    }
    if (mobNextBtn) {
      mobNextBtn.textContent = nextText;
      mobNextBtn.disabled = atEnd;
    }

    if (zoomLbl) zoomLbl.textContent = `${Math.round(scale * 100)}%`;
    if (viewBtn) {
      viewBtn.textContent = viewMode === "fit-width" ? (ui.fitWidthMode || "Fit Width") : (ui.singlePageMode || "Single Page");
      viewBtn.classList.toggle("btn-primary", viewMode === "single");
    }
    if (fitBtn) {
      fitBtn.textContent = ui.fitWidthMode || (isUr ? "چوڑائی فٹ" : "Fit Width");
      fitBtn.classList.toggle("btn-primary", fitWidth);
    }
    if (searchBtn) searchBtn.textContent = isUr ? "🔍 تلاش" : "🔍 Search";
    const notesToggleBtn = byId("readerNotesToggleBtn");
    if (notesToggleBtn) {
      notesToggleBtn.textContent = ui.notesPanelTitle || "📝 نوٹس";
      notesToggleBtn.classList.toggle("btn-primary", Boolean(state.reader.notesOpen));
    }
    if (dlEl) dlEl.textContent = isUr ? "⇩ ڈاؤن لوڈ" : "⇩ Download";
    if (barEl && totalPages > 0) {
      barEl.style.width = `${Math.min(100, Math.round((currentPage / totalPages) * 100))}%`;
    }

    const panel = byId("readerNotesPanel");
    if (panel) panel.classList.toggle("is-collapsed", !state.reader.notesOpen);
    set("readerNotesHeading", ui.notesPanelTitle || "📝 نوٹس");
    set("readerNotePageLabel", ui.notesPageLabel || "Page:");
    const ta = byId("readerNoteTextarea");
    if (ta && ui.notePlaceholder) ta.placeholder = ui.notePlaceholder;
    const subBtn = byId("readerNoteSubmitBtn");
    if (subBtn) subBtn.textContent = state.reader.editingNoteId ? (ui.updateNoteBtn || "Update Note") : (ui.saveNoteBtn || "Save Note");
    const cancelBtn = byId("readerNoteCancelEditBtn");
    if (cancelBtn) {
      cancelBtn.textContent = ui.cancelEditBtn || "Cancel";
      cancelBtn.classList.toggle("hidden", !state.reader.editingNoteId);
    }
    if (!state.reader.editingNoteId) {
      const npInp = byId("readerNotePageInput");
      if (npInp) npInp.value = String(currentPage);
    }

    renderShortcutsModalContent();
    renderVolumeBoundaryNav();
  }

  function set(id, val) {
    const el = byId(id);
    if (el && val) el.textContent = val;
  }

  function getNotesStore() {
    return root.IslamicHistoryBookNotes || null;
  }

  function updateNotesBadges() {
    const store = getNotesStore();
    if (!store) return;
    const total = store.list().length;
    const drawerBadge = byId("bookNotesDrawerBadge");
    if (drawerBadge) drawerBadge.textContent = String(total);
  }

  function renderReaderNotesPanel() {
    const store = getNotesStore();
    const listEl = byId("readerNotesList");
    const countEl = byId("readerNotesCountPill");
    if (!store || !listEl) return;

    const ui = getUi();
    const lang = getLang();
    const notes = store.list({
      bookId: state.reader.bookId,
      volumeNumber: state.reader.volumeNumber
    });
    if (countEl) countEl.textContent = String(notes.length);
    updateNotesBadges();

    if (notes.length === 0) {
      listEl.innerHTML = `<p class="card-meta" style="margin:0.5rem 0; text-align:center;">${escapeHtml(ui.emptyVolNotes)}</p>`;
      return;
    }

    listEl.innerHTML = notes
      .map((n) => {
        const pgLbl = `${ui.pageWord} ${n.pageNumber}`;
        const dateStr = store.formatDate(n.createdAt, lang);
        return `
          <article class="reader-note-card">
            <div class="reader-note-card-top">
              <button type="button" class="pill pill-gold reader-note-page-link" data-note-jump-page="${n.pageNumber}" title="${escapeHtml(ui.jumpPageBtn)}">${escapeHtml(pgLbl)} &rarr;</button>
              <span class="card-meta" style="margin:0; font-size:0.78rem;">${escapeHtml(dateStr)}</span>
            </div>
            <p class="reader-note-text" dir="auto">${escapeHtml(n.text)}</p>
            <div class="reader-note-card-actions">
              <button type="button" class="btn btn-sm btn-outline" data-note-jump-page="${n.pageNumber}">${escapeHtml(ui.jumpPageBtn)}</button>
              <div style="display:flex; gap:0.35rem;">
                <button type="button" class="btn btn-sm btn-outline" data-note-edit="${escapeHtml(n.id)}">${escapeHtml(ui.editBtn)}</button>
                <button type="button" class="btn btn-sm btn-danger" data-note-delete="${escapeHtml(n.id)}">${escapeHtml(ui.deleteBtn)}</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  async function renderMyNotesPage() {
    if (!state.loaded) await loadCatalog(false);
    const store = getNotesStore();
    const gridEl = byId("myNotesGrid");
    const countEl = byId("myNotesCountPill");
    const clearBtn = byId("myNotesClearSearchBtn");
    if (!store || !gridEl) return;

    const ui = getUi();
    const lang = getLang();
    const isUr = lang === "ur";
    const q = (state.myNotesSearchQuery || "").trim();
    if (clearBtn) clearBtn.classList.toggle("hidden", !q);

    const notes = store.list({
      bookId: state.myNotesBookFilter,
      query: q
    });
    if (countEl) countEl.textContent = String(notes.length);
    updateNotesBadges();

    if (notes.length === 0) {
      gridEl.innerHTML = `
        <div class="card-surface" style="grid-column: 1 / -1; padding: 1.75rem; text-align: center;">
          <p class="card-meta" style="margin:0;">${escapeHtml(q ? (isUr ? "تلاش کے مطابق کوئی نوٹ نہیں ملا۔" : `No notes matched "${q}".`) : ui.noMyNotes)}</p>
        </div>
      `;
      return;
    }

    const booksMap = new Map(state.books.map((b) => [b.id, b]));
    gridEl.innerHTML = notes
      .map((n) => {
        const b = booksMap.get(n.bookId);
        const bookName = b ? (isUr ? b.titleUr : `${b.titleEn} (${b.titleUr})`) : n.bookTitle || n.bookId;
        const volLbl = `${ui.volumeWord} ${n.volumeNumber}`;
        const pgLbl = `${ui.pageWord} ${n.pageNumber}`;
        const dateStr = store.formatDate(n.createdAt, lang);

        return `
          <article class="reader-note-card" style="cursor:default;">
            <div class="reader-note-card-top">
              <strong style="font-size:0.95rem;">${escapeHtml(bookName)}</strong>
              <span class="pill pill-gold">${escapeHtml(volLbl)} &bull; ${escapeHtml(pgLbl)}</span>
            </div>
            <div class="card-meta" style="margin:0 0 0.45rem; font-size:0.8rem;">${escapeHtml(dateStr)}</div>
            <p class="reader-note-text" dir="auto">${escapeHtml(n.text)}</p>
            <div class="reader-note-card-actions">
              <button
                type="button"
                class="btn btn-sm btn-primary"
                data-jump-book-page="${escapeHtml(n.bookId)}"
                data-vol-num="${n.volumeNumber}"
                data-page-num="${n.pageNumber}"
              >
                &#128214; ${escapeHtml(ui.jumpPageBtn)} (${escapeHtml(pgLbl)})
              </button>
              <div style="display:flex; gap:0.35rem;">
                <button type="button" class="btn btn-sm btn-outline" data-my-note-edit="${escapeHtml(n.id)}">${escapeHtml(ui.editBtn)}</button>
                <button type="button" class="btn btn-sm btn-danger" data-note-delete="${escapeHtml(n.id)}">${escapeHtml(ui.deleteBtn)}</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function exportAllNotes(format) {
    const store = getNotesStore();
    if (!store) return;
    const allNotes = store.list();
    const booksMap = new Map(state.books.map((b) => [b.id, b]));
    const isJson = format === "json";
    const content = isJson
      ? store.exportAsJson(allNotes)
      : store.exportAsTxt(allNotes, booksMap, getLang());
    const mime = isJson ? "application/json;charset=utf-8" : "text/plain;charset=utf-8";
    const fileName = `islamic-history-notes.${isJson ? "json" : "txt"}`;

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function renderCurrentPdfPage() {
    const { pdfDoc, currentPage, bookId, volumeNumber } = state.reader;
    const canvas = byId("readerCanvas");
    const stage = byId("readerStage");
    if (!pdfDoc || !canvas || !stage) return;

    if (state.reader.renderTask) {
      try {
        state.reader.renderTask.cancel();
      } catch (_ignore) {}
      state.reader.renderTask = null;
    }

    try {
      const page = await pdfDoc.getPage(currentPage);
      const baseViewport = page.getViewport({ scale: 1 });
      if (state.reader.fitWidth) {
        const availableWidth = Math.max(280, stage.clientWidth - 40);
        state.reader.scale = Math.max(0.45, Math.min(2.6, availableWidth / baseViewport.width));
      } else if (state.reader.viewMode === "single" && !state.reader.manualZoom) {
        const availableWidth = Math.max(280, stage.clientWidth - 36);
        const availableHeight = Math.max(320, stage.clientHeight - 36);
        const fitScale = Math.min(availableWidth / baseViewport.width, availableHeight / baseViewport.height);
        state.reader.scale = Math.max(0.45, Math.min(2.2, fitScale));
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: state.reader.scale });
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      setReaderStateMessage("canvas", "");
      updateReaderToolbarUi();

      const task = page.render({ canvasContext: ctx, viewport });
      state.reader.renderTask = task;
      await task.promise;
      state.reader.renderTask = null;

      recordReadingProgress(bookId, volumeNumber, currentPage, pdfDoc.numPages);
      updateReaderToolbarUi();
    } catch (err) {
      if (err && err.name === "RenderingCancelledException") return;
      setReaderStateMessage(
        "error",
        `<p><strong>Could not render page ${currentPage}.</strong></p><p>${escapeHtml(err?.message || "Unknown PDF error")}</p>`
      );
    }
  }

  async function openVolumeReader(bookId, volumeNumber, explicitPage = null) {
    state.progress = loadProgress();
    const book = state.books.find((b) => b.id === bookId);
    const vol = book?.volumes?.find((v) => v.volumeNumber === Number(volumeNumber));
    if (!book || !vol) return;

    const isUr = getLang() === "ur";
    const attemptedUrl = vol.fileUrl || `${book.folderPath}${vol.fileName || ""}`;
    const savedRec = state.progress.volumes[volProgressKey(bookId, vol.volumeNumber)];
    const initialPage = Math.max(1, Number(explicitPage || (savedRec && savedRec.page) || vol.startPage || 1));

    const modal = byId("bookReaderModal");
    if (!modal) return;
    modal.classList.remove("hidden");
    document.body.style.overflow = "hidden";

    state.selectedBookId = bookId;
    state.reader.open = true;
    state.reader.shortcutsOpen = false;
    byId("readerShortcutsModal")?.classList.add("hidden");
    state.reader.editingNoteId = null;
    if (typeof window.innerWidth === "number" && window.innerWidth <= 900) {
      state.reader.notesOpen = false;
    }
    state.reader.bookId = bookId;
    state.reader.volumeNumber = vol.volumeNumber;
    state.reader.fileUrl = vol.fileUrl;
    state.reader.currentPage = initialPage;
    state.reader.totalPages = 0;
    state.reader.viewMode = savedRec && savedRec.viewMode === "fit-width" ? "fit-width" : "single";
    state.reader.fitWidth = savedRec && typeof savedRec.fitWidth === "boolean" ? savedRec.fitWidth : state.reader.viewMode === "fit-width";
    state.reader.manualZoom = Boolean(savedRec && !state.reader.fitWidth && typeof savedRec.scale === "number");
    if (savedRec && typeof savedRec.scale === "number" && savedRec.scale >= 0.45 && savedRec.scale <= 3.0) {
      state.reader.scale = savedRec.scale;
    } else {
      state.reader.scale = 1.0;
    }

    renderReaderNotesPanel();

    if (!vol.available || !vol.fileUrl) {
      updateReaderToolbarUi();
      setReaderStateMessage(
        "error",
        `<p><strong>${escapeHtml(isUr ? "پی ڈی ایف فائل لوڈ نہیں ہو سکی" : "Failed to load PDF file.")}</strong></p>
         <p>${escapeHtml(isUr ? "آزمایا گیا راستہ:" : "Attempted file path:")} <code>${escapeHtml(attemptedUrl)}</code></p>`
      );
      return;
    }

    const dl = byId("readerDownloadLink");
    if (dl) {
      dl.href = buildDownloadUrl(vol.fileUrl);
      dl.setAttribute("download", vol.fileName || "book.pdf");
      if (isExternalUrl(vol.fileUrl)) {
        dl.setAttribute("target", "_blank");
        dl.setAttribute("rel", "noopener");
      } else {
        dl.removeAttribute("target");
      }
    }

    const volSelect = byId("readerVolumeSelect");
    if (volSelect) {
      volSelect.innerHTML = book.volumes
        .map(
          (v) =>
            `<option value="${v.volumeNumber}" ${v.volumeNumber === vol.volumeNumber ? "selected" : ""} ${v.available ? "" : "disabled"}>${escapeHtml(isUr ? v.titleUr : v.titleEn)}${v.available ? "" : ` (${escapeHtml(getUi().unavailableBadge)})`}</option>`
        )
        .join("");
    }

    const embedEl = byId("readerEmbedFrame");
    if (embedEl) embedEl.src = "about:blank";

    setReaderStateMessage(
      "loading",
      buildReaderSkeletonHtml(isUr ? "پی ڈی ایف جلد لوڈ ہو رہی ہے..." : "Loading PDF volume...")
    );
    updateReaderToolbarUi();

    try {
      const pdfjsLib = await ensurePdfJsLoaded();
      let pdfDoc = state.reader.docCache.get(vol.fileUrl);
      if (!pdfDoc) {
        const loadingTask = pdfjsLib.getDocument({
          url: vol.fileUrl,
          withCredentials: false,
          rangeChunkSize: 65536,
          disableAutoFetch: true,
          disableStream: false
        });
        pdfDoc = await loadingTask.promise;
        state.reader.docCache.set(vol.fileUrl, pdfDoc);
      }

      if (state.reader.fileUrl !== vol.fileUrl || !state.reader.open) return;

      state.reader.pdfDoc = pdfDoc;
      state.reader.totalPages = pdfDoc.numPages;
      state.reader.currentPage = Math.min(Math.max(1, initialPage), pdfDoc.numPages);
      updateReaderToolbarUi();
      await renderCurrentPdfPage();
    } catch (err) {
      // Fallback to native embedded PDF viewer when file:// CORS blocks PDF.js workers
      if (window.location.protocol === "file:" && embedEl) {
        embedEl.src = `${vol.fileUrl}#page=${initialPage}`;
        setReaderStateMessage("iframe", "");
        recordReadingProgress(bookId, vol.volumeNumber, initialPage, 0);
        return;
      }

      const corsNote = isExternalUrl(vol.fileUrl)
        ? isUr
          ? "بیرونی سٹوریج (R2 / Supabase) پر CORS (Access-Control-Allow-Origin اور Range) چیک کریں۔"
          : "If using external storage (R2 / Supabase), verify bucket CORS allows GET, HEAD, Range from this origin."
        : "";

      setReaderStateMessage(
        "error",
        `<p><strong>${escapeHtml(isUr ? "پی ڈی ایف فائل لوڈ نہیں ہو سکی" : "Failed to load PDF volume.")}</strong></p>
         <p>${escapeHtml(isUr ? "آزمایا گیا راستہ:" : "Tried path:")} <code>${escapeHtml(vol.fileUrl)}</code></p>
         <p class="card-meta">${escapeHtml(err?.message || "Verify that the PDF file exists and is valid.")}</p>
         ${corsNote ? `<p class="card-meta">${escapeHtml(corsNote)}</p>` : ""}
         <div style="display:flex; gap:0.5rem; justify-content:center; flex-wrap:wrap; margin-top:0.75rem;">
           <button type="button" class="btn btn-sm btn-outline" data-retry-reader="1">${escapeHtml(isUr ? "دوبارہ کوشش کریں" : "Retry")}</button>
           <a class="btn btn-sm btn-primary" href="${escapeHtml(vol.fileUrl)}" target="_blank" rel="noopener">${escapeHtml(isUr ? "براہ راست کھولیں" : "Open Direct PDF")}</a>
         </div>`
      );
    }
  }

  function closeReader() {
    const modal = byId("bookReaderModal");
    if (!modal) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    const returnBookId = state.reader.bookId || state.selectedBookId;
    if (state.reader.pdfDoc && state.reader.bookId && state.reader.volumeNumber) {
      recordReadingProgress(
        state.reader.bookId,
        state.reader.volumeNumber,
        state.reader.currentPage,
        state.reader.totalPages
      );
    }
    state.reader.open = false;
    state.reader.searchAbort = true;
    modal.classList.add("hidden");
    document.body.style.overflow = "";

    // Always return cleanly to the same book's volume list (not home)
    if (hostBridge && typeof hostBridge.switchToBooksTab === "function") {
      hostBridge.switchToBooksTab();
    }
    if (returnBookId) {
      state.selectedBookId = returnBookId;
    }
    renderContinueBanner();
    renderVolumeSelection();
  }

  function goToReaderPage(pageNum) {
    if (!state.reader.pdfDoc) return;
    const clamped = Math.min(Math.max(1, Number(pageNum) || 1), state.reader.pdfDoc.numPages);
    if (clamped === state.reader.currentPage) return;
    state.reader.currentPage = clamped;
    const stage = byId("readerStage");
    if (stage) stage.scrollTop = 0;
    renderCurrentPdfPage();
  }

  function getOcrCacheKey(bookId, volumeNumber, pageNum) {
    return `${bookId}:v${volumeNumber}:${pageNum}`;
  }

  function readOcrText(bookId, volumeNumber, pageNum) {
    const memKey = getOcrCacheKey(bookId, volumeNumber, pageNum);
    if (state.reader.ocrPages.has(memKey)) return state.reader.ocrPages.get(memKey);
    try {
      const val = localStorage.getItem(STORAGE_OCR_CACHE_PREFIX + memKey);
      if (val !== null) {
        state.reader.ocrPages.set(memKey, val);
        return val;
      }
    } catch (_ignore) {}
    return null;
  }

  function saveOcrText(bookId, volumeNumber, pageNum, text) {
    const memKey = getOcrCacheKey(bookId, volumeNumber, pageNum);
    state.reader.ocrPages.set(memKey, text);
    try {
      localStorage.setItem(STORAGE_OCR_CACHE_PREFIX + memKey, text);
    } catch (_ignore) {}
  }

  async function searchInsideCurrentPdf() {
    const { pdfDoc, bookId, volumeNumber } = state.reader;
    const input = byId("readerTextSearchInput");
    const statusEl = byId("readerSearchStatus");
    const matchesEl = byId("readerSearchMatches");
    if (!pdfDoc || !input || !statusEl || !matchesEl) return;

    const query = input.value.trim().toLowerCase();
    if (!query) return;

    state.reader.searchAbort = false;
    matchesEl.innerHTML = "";
    statusEl.textContent = "Checking PDF text layer...";

    const matches = [];
    let extractedCharsSample = 0;
    const total = pdfDoc.numPages;

    for (let p = 1; p <= total; p += 1) {
      if (state.reader.searchAbort || state.reader.pdfDoc !== pdfDoc) return;
      let text = "";
      try {
        const page = await pdfDoc.getPage(p);
        const tc = await page.getTextContent();
        text = tc.items.map((it) => it.str || "").join(" ");
        extractedCharsSample += text.trim().length;
      } catch (_ignore) {}

      const ocrText = readOcrText(bookId, volumeNumber, p);
      if (ocrText) text = `${text} ${ocrText}`.trim();

      if (text && text.toLowerCase().includes(query)) {
        matches.push(p);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip";
        btn.textContent = `Page ${p}`;
        btn.dataset.readerJumpPage = String(p);
        matchesEl.appendChild(btn);
      }

      if (p % 10 === 0 || p === total) {
        statusEl.textContent = `Scanned ${p} / ${total} pages — ${matches.length} match(es) found.`;
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    if (extractedCharsSample < 20 && matches.length === 0) {
      statusEl.textContent = getUi().ocrNoticeScanned;
    } else if (matches.length === 0) {
      statusEl.textContent = `No matches found for "${input.value.trim()}".`;
    } else {
      statusEl.textContent = `Found "${input.value.trim()}" on ${matches.length} page(s). Click a page to jump.`;
    }
  }

  async function runOcrPages(pageNumbers) {
    const { pdfDoc, bookId, volumeNumber } = state.reader;
    const statusEl = byId("readerSearchStatus");
    if (!pdfDoc || !statusEl) return;

    statusEl.textContent = "Loading Urdu/Arabic OCR engine (Tesseract.js)...";
    try {
      const Tesseract = await ensureTesseractLoaded();
      const offCanvas = document.createElement("canvas");
      const offCtx = offCanvas.getContext("2d");

      for (const pageNum of pageNumbers) {
        if (pageNum < 1 || pageNum > pdfDoc.numPages) continue;
        statusEl.textContent = `Running OCR (Urdu/Arabic) on Page ${pageNum}...`;
        const page = await pdfDoc.getPage(pageNum);
        const vp = page.getViewport({ scale: 1.8 });
        offCanvas.width = Math.floor(vp.width);
        offCanvas.height = Math.floor(vp.height);
        await page.render({ canvasContext: offCtx, viewport: vp }).promise;
        const result = await Tesseract.recognize(offCanvas, "urd+ara");
        const text = (result && result.data && result.data.text) || "";
        saveOcrText(bookId, volumeNumber, pageNum, text);
      }
      statusEl.textContent = `OCR completed for page(s): ${pageNumbers.join(", ")}. You can now search these pages.`;
    } catch (err) {
      statusEl.textContent = `OCR error: ${err?.message || "Failed to process OCR."}`;
    }
  }

  function bindEvents() {
    document.addEventListener("click", async (e) => {
      const selBook = e.target.closest("[data-select-book]");
      if (selBook) {
        state.selectedBookId = selBook.dataset.selectBook;
        renderVolumeSelection();
        byId("bookVolumesView")?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      const jumpBookPage = e.target.closest("[data-jump-book-page]");
      if (jumpBookPage) {
        const bId = jumpBookPage.dataset.jumpBookPage;
        const vNum = Number(jumpBookPage.dataset.volNum);
        const pNum = Number(jumpBookPage.dataset.pageNum) || 1;
        if (hostBridge && typeof hostBridge.switchToBooksTab === "function") {
          hostBridge.switchToBooksTab();
        }
        await loadCatalog(false);
        state.selectedBookId = bId;
        renderBooksCards();
        renderVolumeSelection();
        await openVolumeReader(bId, vNum, pNum);
        return;
      }

      const suggestBtn = e.target.closest("[data-suggest-book-search]");
      if (suggestBtn) {
        const q = suggestBtn.dataset.suggestBookSearch;
        if (suggestBtn.closest("#tab-books")) {
          const inp = byId("booksSearchInput");
          if (inp) inp.value = q;
          state.searchQuery = q;
          renderBooksSearch();
        } else {
          if (hostBridge && typeof hostBridge.setGlobalSearchQuery === "function") {
            hostBridge.setGlobalSearchQuery(q);
          }
          runGlobalSearch(q);
        }
        return;
      }

      const gFilter = e.target.closest("[data-global-book-filter]");
      if (gFilter) {
        state.globalBookFilter = gFilter.dataset.globalBookFilter || "all";
        byId("globalBookFilterGroup")
          ?.querySelectorAll(".chip")
          .forEach((c) => c.classList.toggle("active", c === gFilter));
        if (state.globalSearchQuery) runGlobalSearch(state.globalSearchQuery);
        return;
      }

      const tabFilter = e.target.closest("[data-books-tab-filter]");
      if (tabFilter) {
        state.booksTabFilter = tabFilter.dataset.booksTabFilter || "all";
        byId("booksFilterGroup")
          ?.querySelectorAll(".chip")
          .forEach((c) => c.classList.toggle("active", c === tabFilter));
        if (state.searchQuery) renderBooksSearch();
        return;
      }

      const openVol = e.target.closest("[data-open-book-vol]");
      if (openVol && !openVol.disabled) {
        const bId = openVol.dataset.openBookVol;
        const vNum = Number(openVol.dataset.volNum);
        const startPg = openVol.dataset.startPage ? Number(openVol.dataset.startPage) : null;
        openVolumeReader(bId, vNum, startPg);
        return;
      }

      if (e.target.closest("[data-retry-reader]") && state.reader.bookId && state.reader.volumeNumber) {
        if (state.reader.fileUrl) state.reader.docCache.delete(state.reader.fileUrl);
        openVolumeReader(state.reader.bookId, state.reader.volumeNumber, state.reader.currentPage);
        return;
      }

      const jumpPageBtn = e.target.closest("[data-reader-jump-page]");
      if (jumpPageBtn) {
        goToReaderPage(Number(jumpPageBtn.dataset.readerJumpPage));
        return;
      }

      const noteEditBtn = e.target.closest("[data-note-edit]");
      if (noteEditBtn) {
        e.stopPropagation();
        const store = getNotesStore();
        const target = store?.list().find((n) => n.id === noteEditBtn.dataset.noteEdit);
        if (target) {
          state.reader.editingNoteId = target.id;
          state.reader.notesOpen = true;
          updateReaderToolbarUi();
          const pgInp = byId("readerNotePageInput");
          const ta = byId("readerNoteTextarea");
          if (pgInp) pgInp.value = String(target.pageNumber);
          if (ta) {
            ta.value = target.text;
            ta.focus();
          }
        }
        return;
      }

      const myNoteEditBtn = e.target.closest("[data-my-note-edit]");
      if (myNoteEditBtn) {
        const store = getNotesStore();
        const target = store?.list().find((n) => n.id === myNoteEditBtn.dataset.myNoteEdit);
        if (target) {
          await loadCatalog(false);
          state.reader.notesOpen = true;
          await openVolumeReader(target.bookId, target.volumeNumber, target.pageNumber);
          state.reader.editingNoteId = target.id;
          updateReaderToolbarUi();
          const pgInp = byId("readerNotePageInput");
          const ta = byId("readerNoteTextarea");
          if (pgInp) pgInp.value = String(target.pageNumber);
          if (ta) {
            ta.value = target.text;
            ta.focus();
          }
        }
        return;
      }

      const noteDeleteBtn = e.target.closest("[data-note-delete]");
      if (noteDeleteBtn) {
        e.stopPropagation();
        const store = getNotesStore();
        const ui = getUi();
        if (store && window.confirm(ui.confirmDeleteNote || "Delete this saved note?")) {
          store.remove(noteDeleteBtn.dataset.noteDelete);
          if (state.reader.editingNoteId === noteDeleteBtn.dataset.noteDelete) {
            state.reader.editingNoteId = null;
          }
          renderReaderNotesPanel();
          renderMyNotesPage();
        }
        return;
      }

      const noteJumpCard = e.target.closest("[data-note-jump-page]");
      if (noteJumpCard) {
        goToReaderPage(Number(noteJumpCard.dataset.noteJumpPage));
        return;
      }

      const mnFilter = e.target.closest("[data-my-notes-book]");
      if (mnFilter) {
        state.myNotesBookFilter = mnFilter.dataset.myNotesBook || "all";
        byId("myNotesBookFilter")
          ?.querySelectorAll(".chip")
          .forEach((c) => c.classList.toggle("active", c === mnFilter));
        renderMyNotesPage();
        return;
      }
    });

    byId("booksBackToLibraryBtn")?.addEventListener("click", () => {
      state.selectedBookId = null;
      renderVolumeSelection();
    });

    byId("booksRefreshBtn")?.addEventListener("click", () => {
      renderBooksSection(true);
    });

    byId("booksSearchBtn")?.addEventListener("click", () => {
      state.searchQuery = byId("booksSearchInput")?.value || "";
      renderBooksSearch();
    });

    byId("booksSearchInput")?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderBooksSearch();
    });

    byId("booksClearSearchBtn")?.addEventListener("click", () => {
      const inp = byId("booksSearchInput");
      if (inp) inp.value = "";
      state.searchQuery = "";
      renderBooksSearch();
    });

    byId("readerCloseBtn")?.addEventListener("click", closeReader);
    byId("bookReaderModal")?.addEventListener("click", (e) => {
      if (e.target === byId("bookReaderModal")) closeReader();
    });

    const submitGoToPage = () => {
      const inp = byId("readerPageInput");
      if (!inp || !state.reader.pdfDoc) return;
      const raw = Number(inp.value);
      const total = state.reader.pdfDoc.numPages || 1;
      if (!Number.isInteger(raw) || raw < 1 || raw > total) {
        const ui = getUi();
        showReaderToast(`${ui.invalidPageMsg || "Please enter a valid page number:"} 1 - ${total}`);
        inp.value = String(state.reader.currentPage);
        return;
      }
      goToReaderPage(raw);
    };

    byId("readerPrevPageBtn")?.addEventListener("click", () => goToReaderPage(state.reader.currentPage - 1));
    byId("readerNextPageBtn")?.addEventListener("click", () => goToReaderPage(state.reader.currentPage + 1));
    byId("readerMobilePrevBtn")?.addEventListener("click", () => goToReaderPage(state.reader.currentPage - 1));
    byId("readerMobileNextBtn")?.addEventListener("click", () => goToReaderPage(state.reader.currentPage + 1));
    byId("readerMobileNotesBtn")?.addEventListener("click", () => {
      state.reader.notesOpen = !state.reader.notesOpen;
      updateReaderToolbarUi();
      if (state.reader.pdfDoc && (state.reader.fitWidth || state.reader.viewMode === "single")) {
        renderCurrentPdfPage();
      }
    });

    byId("readerPageGoBtn")?.addEventListener("click", submitGoToPage);
    byId("readerPageInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitGoToPage();
      }
    });
    byId("readerPageInput")?.addEventListener("change", submitGoToPage);

    byId("readerVolumeSelect")?.addEventListener("change", (e) => {
      const newVol = Number(e.target.value);
      openVolumeReader(state.reader.bookId, newVol, null);
    });

    // Recalculate Fit-to-Width or Single-Page fit cleanly on mobile orientation change or resize
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      if (!state.reader.open || !state.reader.pdfDoc) return;
      if (!state.reader.fitWidth && (state.reader.viewMode !== "single" || state.reader.manualZoom)) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => renderCurrentPdfPage(), 140);
    });

    // Mobile horizontal swipe for comfortable page flipping (follows Urdu RTL logic)
    const stageEl = byId("readerStage");
    if (stageEl) {
      let touchStartX = 0;
      let touchStartY = 0;
      stageEl.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length === 1) {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
          }
        },
        { passive: true }
      );
      stageEl.addEventListener(
        "touchend",
        (e) => {
          if (!state.reader.open || e.changedTouches.length !== 1) return;
          const canSwipeHoriz = state.reader.viewMode === "single" || stageEl.scrollWidth <= stageEl.clientWidth + 8;
          if (!canSwipeHoriz) return;
          const dx = e.changedTouches[0].clientX - touchStartX;
          const dy = e.changedTouches[0].clientY - touchStartY;
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            const book = state.books.find((b) => b.id === state.reader.bookId);
            const rtl = isBookRtl(book);
            const forward = rtl ? dx > 0 : dx < 0;
            goToReaderPage(state.reader.currentPage + (forward ? 1 : -1));
          }
        },
        { passive: true }
      );
    }

    byId("readerZoomInBtn")?.addEventListener("click", () => {
      state.reader.fitWidth = false;
      state.reader.manualZoom = true;
      state.reader.scale = Math.min(3.0, state.reader.scale + 0.2);
      renderCurrentPdfPage();
    });

    byId("readerZoomOutBtn")?.addEventListener("click", () => {
      state.reader.fitWidth = false;
      state.reader.manualZoom = true;
      state.reader.scale = Math.max(0.45, state.reader.scale - 0.2);
      renderCurrentPdfPage();
    });

    byId("readerViewModeBtn")?.addEventListener("click", () => {
      state.reader.viewMode = state.reader.viewMode === "single" ? "fit-width" : "single";
      state.reader.fitWidth = state.reader.viewMode === "fit-width";
      state.reader.manualZoom = false;
      renderCurrentPdfPage();
    });

    byId("readerFitWidthBtn")?.addEventListener("click", () => {
      state.reader.fitWidth = !state.reader.fitWidth;
      state.reader.viewMode = state.reader.fitWidth ? "fit-width" : "single";
      state.reader.manualZoom = false;
      renderCurrentPdfPage();
    });

    const toggleFullscreen = () => {
      const dlg = byId("bookReaderDialog");
      if (!dlg) return;
      if (!document.fullscreenElement) {
        dlg.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    };
    byId("readerFullscreenBtn")?.addEventListener("click", toggleFullscreen);

    const toggleShortcutsModal = (forceOpen) => {
      const modal = byId("readerShortcutsModal");
      if (!modal) return;
      const next = typeof forceOpen === "boolean" ? forceOpen : modal.classList.contains("hidden");
      state.reader.shortcutsOpen = next;
      modal.classList.toggle("hidden", !next);
      if (next) renderShortcutsModalContent();
    };
    byId("readerShortcutsBtn")?.addEventListener("click", () => toggleShortcutsModal());
    byId("readerShortcutsCloseBtn")?.addEventListener("click", () => toggleShortcutsModal(false));
    byId("readerShortcutsModal")?.addEventListener("click", (e) => {
      if (e.target === byId("readerShortcutsModal")) toggleShortcutsModal(false);
    });

    byId("readerSearchToggleBtn")?.addEventListener("click", () => {
      byId("readerSearchDrawer")?.classList.toggle("hidden");
    });

    byId("readerTextSearchBtn")?.addEventListener("click", searchInsideCurrentPdf);
    byId("readerTextSearchInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        searchInsideCurrentPdf();
      }
    });

    byId("readerOcrPageBtn")?.addEventListener("click", () => {
      runOcrPages([state.reader.currentPage]);
    });

    byId("readerOcrBatchBtn")?.addEventListener("click", () => {
      const start = state.reader.currentPage;
      const pages = [start, start + 1, start + 2, start + 3, start + 4];
      runOcrPages(pages);
    });

    byId("readerNotesToggleBtn")?.addEventListener("click", () => {
      state.reader.notesOpen = !state.reader.notesOpen;
      updateReaderToolbarUi();
      if (state.reader.fitWidth && state.reader.pdfDoc) {
        renderCurrentPdfPage();
      }
    });

    byId("readerNotesCloseBtn")?.addEventListener("click", () => {
      state.reader.notesOpen = false;
      updateReaderToolbarUi();
      if (state.reader.fitWidth && state.reader.pdfDoc) {
        renderCurrentPdfPage();
      }
    });

    byId("readerNoteCancelEditBtn")?.addEventListener("click", () => {
      state.reader.editingNoteId = null;
      const ta = byId("readerNoteTextarea");
      if (ta) ta.value = "";
      updateReaderToolbarUi();
    });

    byId("readerNoteForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const store = getNotesStore();
      const ta = byId("readerNoteTextarea");
      const pgInp = byId("readerNotePageInput");
      if (!store || !ta || !state.reader.bookId) return;
      const text = ta.value.trim();
      if (!text) return;
      const pageNumber = Math.max(1, Number(pgInp?.value || state.reader.currentPage) || 1);
      const book = state.books.find((b) => b.id === state.reader.bookId);
      const isUr = getLang() === "ur";
      const bookTitle = book ? (isUr ? book.titleUr : book.titleEn) : state.reader.bookId;

      if (state.reader.editingNoteId) {
        store.update(state.reader.editingNoteId, { pageNumber, text });
        state.reader.editingNoteId = null;
      } else {
        store.add({
          bookId: state.reader.bookId,
          bookTitle,
          volumeNumber: state.reader.volumeNumber,
          pageNumber,
          text
        });
      }
      ta.value = "";
      updateReaderToolbarUi();
      renderReaderNotesPanel();
      renderMyNotesPage();
    });

    byId("myNotesSearchInput")?.addEventListener("input", (e) => {
      state.myNotesSearchQuery = e.target.value;
      renderMyNotesPage();
    });

    byId("myNotesClearSearchBtn")?.addEventListener("click", () => {
      const inp = byId("myNotesSearchInput");
      if (inp) inp.value = "";
      state.myNotesSearchQuery = "";
      renderMyNotesPage();
    });

    byId("exportNotesTxtBtn")?.addEventListener("click", () => exportAllNotes("txt"));
    byId("exportNotesJsonBtn")?.addEventListener("click", () => exportAllNotes("json"));

    document.addEventListener("keydown", (e) => {
      if (!state.reader.open) return;
      const target = e.target;
      const isTyping = target && (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable);

      if (e.key === "Escape") {
        e.preventDefault();
        if (isTyping) {
          target.blur();
          return;
        }
        const scModal = byId("readerShortcutsModal");
        const searchDrawer = byId("readerSearchDrawer");
        if (scModal && !scModal.classList.contains("hidden")) {
          toggleShortcutsModal(false);
        } else if (searchDrawer && !searchDrawer.classList.contains("hidden")) {
          searchDrawer.classList.add("hidden");
        } else if (state.reader.notesOpen) {
          state.reader.notesOpen = false;
          updateReaderToolbarUi();
          if (state.reader.pdfDoc && (state.reader.fitWidth || state.reader.viewMode === "single")) {
            renderCurrentPdfPage();
          }
        } else {
          closeReader();
        }
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      const book = state.books.find((b) => b.id === state.reader.bookId);
      const rtl = isBookRtl(book);

      if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        goToReaderPage(state.reader.currentPage + 1);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        goToReaderPage(state.reader.currentPage - 1);
      } else if (e.key === "ArrowLeft" && state.reader.viewMode === "single") {
        e.preventDefault();
        goToReaderPage(state.reader.currentPage + (rtl ? 1 : -1));
      } else if (e.key === "ArrowRight" && state.reader.viewMode === "single") {
        e.preventDefault();
        goToReaderPage(state.reader.currentPage + (rtl ? -1 : 1));
      } else if (e.key === "Home") {
        e.preventDefault();
        goToReaderPage(1);
      } else if (e.key === "End" && state.reader.totalPages > 0) {
        e.preventDefault();
        goToReaderPage(state.reader.totalPages);
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        state.reader.fitWidth = false;
        state.reader.manualZoom = true;
        state.reader.scale = Math.min(3.0, state.reader.scale + 0.2);
        renderCurrentPdfPage();
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        state.reader.fitWidth = false;
        state.reader.manualZoom = true;
        state.reader.scale = Math.max(0.45, state.reader.scale - 0.2);
        renderCurrentPdfPage();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === "/") {
        e.preventDefault();
        const inp = byId("readerPageInput");
        if (inp) {
          inp.focus();
          inp.select();
        }
      } else if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        state.reader.notesOpen = !state.reader.notesOpen;
        updateReaderToolbarUi();
        if (state.reader.pdfDoc && (state.reader.fitWidth || state.reader.viewMode === "single")) {
          renderCurrentPdfPage();
        }
      } else if (e.key === "?") {
        e.preventDefault();
        toggleShortcutsModal();
      }
    });
  }

  function mergeRemoteProgress(remoteProg) {
    if (!remoteProg || typeof remoteProg !== "object") return;
    const mergedVols = { ...(remoteProg.volumes || {}), ...(state.progress.volumes || {}) };
    state.progress = {
      lastBookId: state.progress.lastBookId || remoteProg.lastBookId || null,
      lastVolumeNumber: state.progress.lastVolumeNumber || remoteProg.lastVolumeNumber || null,
      lastPage: state.progress.lastPage || remoteProg.lastPage || 1,
      volumes: mergedVols
    };
    saveProgress(state.progress);
  }

  root.IslamicHistoryBooksModule = {
    init(bridge) {
      hostBridge = bridge;
      bindEvents();
      applyStaticStrings();
      refreshIndexStatus();
    },
    render: renderBooksSection,
    renderMyNotesPage,
    openVolumeReader,
    closeReader,
    runGlobalSearch,
    applyStaticStrings,
    getProgress: () => state.progress,
    mergeRemoteProgress
  };
})(window);

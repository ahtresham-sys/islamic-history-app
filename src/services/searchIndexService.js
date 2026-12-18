"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ARABIC_DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/**
 * Normalize Urdu, Arabic, and English text for resilient cross-variant search.
 * Preserves Urdu-specific letters like گ چ پ ژ ٹ ڈ ڑ ں while folding Alef/Yeh/Heh/Kaf variants.
 */
function normalizeSearchText(input) {
  if (!input) return "";
  let s = String(input).normalize("NFKC").toLowerCase();
  s = s.replace(ARABIC_DIACRITICS_RE, "");

  // Normalize Arabic/Urdu orthographic variants cleanly
  s = s
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىيئۓے]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[ةۀہ]/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

  // Collapse punctuation cleanly into single spaces
  s = s.replace(/[^\p{L}\p{N}\s]+/gu, " ").replace(/\s+/g, " ").trim();
  return s;
}

/**
 * Common bilingual Islamic history name & event variations (English <-> Urdu/Arabic).
 * Every phrase still matches strictly against real extracted PDF text.
 */
const QUERY_VARIATIONS = [
  ["battle of badr", "غزوہ بدر", "غزوه بدر", "جنگ بدر", "غزوۂ بدر"],
  ["battle of uhud", "غزوہ احد", "غزوه احد", "جنگ احد"],
  ["battle of khandaq", "battle of the trench", "غزوہ خندق", "غزوہ احزاب", "جنگ خندق"],
  ["conquest of makkah", "fath makkah", "فتح مکہ", "فتح مكه"],
  ["hazrat umar", "umar ibn al khattab", "umar al farooq", "حضرت عمر", "عمر فاروق", "عمر بن خطاب"],
  ["hazrat abu bakr", "abu bakr al siddiq", "حضرت ابو بکر", "ابو بکر صدیق", "ابوبکر صدیق"],
  ["hazrat uthman", "uthman ibn affan", "حضرت عثمان", "عثمان بن عفان", "عثمان غنی"],
  ["hazrat ali", "ali ibn abi talib", "حضرت علی", "علی بن ابی طالب", "علی المرتضی"],
  ["hazrat khalid bin waleed", "khalid bin waleed", "khalid ibn al walid", "حضرت خالد بن ولید", "خالد بن ولید"],
  ["prophet muhammad", "rasoolullah", "نبی کریم", "رسول اللہ", "حضرت محمد"],
  ["yarmouk", "battle of yarmouk", "جنگ یرموک"],
  ["qadisiyyah", "battle of qadisiyyah", "جنگ قادسیہ"],
  ["karbala", "کربلا", "واقعہ کربلا"],
  ["hijrah", "ہجرت مدینہ"]
];

const NORMALIZED_VARIATION_GROUPS = QUERY_VARIATIONS.map((group) => group.map(normalizeSearchText));

function expandQueryVariants(rawQuery) {
  const normQ = normalizeSearchText(rawQuery);
  if (!normQ) return [];

  const variants = new Set([normQ]);
  for (const group of NORMALIZED_VARIATION_GROUPS) {
    if (group.some((item) => item === normQ || normQ.includes(item) || (normQ.length >= 4 && item.includes(normQ)))) {
      group.forEach((v) => {
        if (v) variants.add(v);
      });
    }
  }
  return Array.from(variants);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildHighlightedSnippet(rawText, matchTerms) {
  const clean = String(rawText || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";

  const lower = clean.toLowerCase();
  const normText = normalizeSearchText(clean);

  // Locate best anchor position in raw text
  let anchorIdx = -1;
  const sortedTerms = [...matchTerms].filter(Boolean).sort((a, b) => b.length - a.length);
  for (const term of sortedTerms) {
    const idx = lower.indexOf(term.toLowerCase());
    if (idx !== -1) {
      anchorIdx = idx;
      break;
    }
  }

  let start = 0;
  let end = Math.min(clean.length, 320);
  if (anchorIdx > 80) {
    start = Math.max(0, anchorIdx - 110);
    end = Math.min(clean.length, anchorIdx + 210);
  } else if (anchorIdx === -1 && normText) {
    // Approximate offset by finding a matching normalized token's first word characters
    for (const term of sortedTerms) {
      const words = term.split(" ").filter((w) => w.length >= 2);
      for (const w of words) {
        const probe = w.slice(0, 3);
        const i = clean.indexOf(probe);
        if (i !== -1) {
          start = Math.max(0, i - 110);
          end = Math.min(clean.length, i + 210);
          break;
        }
      }
      if (start > 0) break;
    }
  }

  let slice = clean.slice(start, end);
  if (start > 0) slice = "..." + slice;
  if (end < clean.length) slice = slice + "...";

  let highlighted = escapeHtml(slice);
  const highlightTokens = Array.from(
    new Set(
      sortedTerms
        .flatMap((t) => [t, ...t.split(/\s+/)])
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  )
    .sort((a, b) => b.length - a.length)
    .slice(0, 10);

  for (const tok of highlightTokens) {
    // Escape regex special characters cleanly and skip matching inside existing tags
    const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    try {
      const re = new RegExp(`(?![^<]*>)(${esc})`, "gi");
      highlighted = highlighted.replace(re, "<mark>$1</mark>");
    } catch (_ignore) {}
  }

  return highlighted;
}

class SearchIndexService {
  constructor(rootDir, booksService) {
    this.rootDir = rootDir;
    this.booksService = booksService;
    this.indexPath = path.join(rootDir, "data", "book-search-index.json");
    this.data = this._loadIndex();
  }

  _loadIndex() {
    try {
      if (fs.existsSync(this.indexPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.indexPath, "utf8"));
        if (parsed && Array.isArray(parsed.pages)) {
          return {
            meta: parsed.meta || {},
            pages: parsed.pages.map((p) => ({
              ...p,
              normalized: p.normalized || normalizeSearchText(p.text)
            }))
          };
        }
      }
    } catch (_ignore) {}
    return {
      meta: {
        version: 1,
        updatedAt: null,
        totalPdfsProcessed: 0,
        ocrProcessedPdfs: 0,
        totalPagesIndexed: 0,
        searchablePages: 0,
        failedPdfs: [],
        books: {}
      },
      pages: []
    };
  }

  reload() {
    this.data = this._loadIndex();
    return this.getPublicStats();
  }

  /**
   * Public-safe index statistics — NEVER exposes internal filesystem or index file paths.
   */
  getPublicStats() {
    const books = this.booksService.listBooks();
    const bookStats = {};
    for (const b of books) {
      const pagesForBook = this.data.pages.filter((p) => p.bookId === b.id);
      const searchableForBook = pagesForBook.filter((p) => p.normalized && p.normalized.length >= 10);
      bookStats[b.id] = {
        bookId: b.id,
        titleEn: b.titleEn,
        titleUr: b.titleUr,
        availableVolumes: b.availableCount,
        expectedVolumes: b.expectedVolumes,
        indexedPages: pagesForBook.length,
        searchablePages: searchableForBook.length
      };
    }

    return {
      updatedAt: this.data.meta?.updatedAt || null,
      totalPdfsProcessed: Number(this.data.meta?.totalPdfsProcessed || 0),
      ocrProcessedPdfs: Number(this.data.meta?.ocrProcessedPdfs || 0),
      totalPagesIndexed: this.data.pages.length,
      searchablePages: this.data.pages.filter((p) => p.normalized && p.normalized.length >= 10).length,
      failedPdfsCount: Array.isArray(this.data.meta?.failedPdfs) ? this.data.meta.failedPdfs.length : 0,
      books: bookStats
    };
  }

  search(rawQuery, { bookId = "all", volumeNumber = null, limit = 30 } = {}) {
    const q = String(rawQuery || "").trim();
    if (!q) return { query: q, totalHits: 0, results: [], stats: this.getPublicStats() };

    const booksMap = new Map(this.booksService.listBooks().map((b) => [b.id, b]));
    const variants = expandQueryVariants(q);
    const primaryNorm = normalizeSearchText(q);
    const primaryTokens = primaryNorm.split(" ").filter((w) => w.length >= 2);
    const maxResults = Math.min(Math.max(1, Number(limit) || 30), 60);

    const scored = [];
    for (const page of this.data.pages) {
      if (bookId && bookId !== "all" && page.bookId !== bookId) continue;
      if (volumeNumber && Number(page.volumeNumber) !== Number(volumeNumber)) continue;

      const norm = page.normalized || "";
      if (!norm) continue;

      let score = 0;
      const matchedTerms = [];

      // 1. Exact phrase match on primary query (highest rank)
      if (primaryNorm && norm.includes(primaryNorm)) {
        score += 100;
        matchedTerms.push(q);
      } else if (primaryTokens.length >= 2 && primaryTokens.every((t) => norm.includes(t))) {
        // 2. All query words appear on the same page
        score += 60;
        matchedTerms.push(...q.split(/\s+/));
      } else {
        // 3. Cross-language / spelling variation phrase or multi-token match
        for (const v of variants) {
          if (v === primaryNorm) continue;
          if (norm.includes(v)) {
            score += v.includes(" ") ? 50 : 32;
            matchedTerms.push(v);
            break;
          }
          const vTokens = v.split(" ").filter((w) => w.length >= 2);
          if (vTokens.length >= 2 && vTokens.every((t) => norm.includes(t))) {
            score += 42;
            matchedTerms.push(...vTokens);
            break;
          }
        }
      }

      // 4. Partial token fallback for single/multi-word Urdu/Arabic/English keywords
      if (score === 0 && primaryTokens.length > 0) {
        let partialHits = 0;
        for (const tok of primaryTokens) {
          if (tok.length >= 3 && norm.includes(tok)) {
            partialHits += 1;
            matchedTerms.push(tok);
          }
        }
        if (partialHits > 0) {
          score += partialHits * 15;
        }
      }

      if (score > 0) {
        const book = booksMap.get(page.bookId);
        const vol = book?.volumes?.find((v) => v.volumeNumber === Number(page.volumeNumber) && v.available)
          || book?.volumes?.find((v) => v.available);

        scored.push({
          score,
          bookId: page.bookId,
          bookTitleEn: book ? book.titleEn : page.bookId,
          bookTitleUr: book ? book.titleUr : page.bookId,
          bookTitleAr: book ? book.titleAr : "",
          volumeNumber: page.volumeNumber,
          volumeTitleEn: vol ? vol.titleEn : `Volume ${page.volumeNumber}`,
          volumeTitleUr: vol ? vol.titleUr : `جلد ${page.volumeNumber}`,
          pageNumber: page.pageNumber,
          source: page.source || "ocr",
          fileUrl: vol ? vol.fileUrl : null,
          snippetHtml: buildHighlightedSnippet(page.text, [q, ...matchedTerms]),
          snippetText: String(page.text || "").replace(/\s+/g, " ").trim().slice(0, 320)
        });
      }
    }

    scored.sort((a, b) => b.score - a.score || a.volumeNumber - b.volumeNumber || a.pageNumber - b.pageNumber);

    return {
      query: q,
      totalHits: scored.length,
      results: scored.slice(0, maxResults),
      stats: this.getPublicStats()
    };
  }
}

module.exports = { SearchIndexService, normalizeSearchText, expandQueryVariants };

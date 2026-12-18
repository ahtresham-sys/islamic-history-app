"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 || idx === 0 ? Math.round(val) : val.toFixed(1)} ${units[idx]}`;
}

function normalizeDigits(str) {
  const map = {
    "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
    "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
    "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9"
  };
  return String(str || "").replace(/[۰-۹٠-٩]/g, (ch) => map[ch] || ch);
}

function extractVolumeNumber(fileName) {
  const base = normalizeDigits(path.basename(fileName, path.extname(fileName)));
  const kwMatch = base.match(/(?:vol(?:ume)?|jild|part|book|ch|v)[\s._-]*0*(\d{1,3})/i);
  if (kwMatch) return Number(kwMatch[1]);
  const allNums = base.match(/(\d{1,3})/g);
  if (allNums && allNums.length > 0) {
    return Number(allNums[allNums.length - 1]);
  }
  return null;
}

function isValidPdfFile(filePath) {
  let fd;
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size < 5) {
      return { valid: false, sizeBytes: 0, reason: "Empty or missing file" };
    }
    fd = fs.openSync(filePath, "r");
    const headerBuf = Buffer.alloc(8);
    const bytesRead = fs.readSync(fd, headerBuf, 0, 8, 0);
    const header = headerBuf.slice(0, bytesRead).toString("ascii");
    if (!header.includes("%PDF-")) {
      return { valid: false, sizeBytes: stat.size, reason: "Invalid PDF signature" };
    }
    return { valid: true, sizeBytes: stat.size, reason: null };
  } catch (err) {
    return { valid: false, sizeBytes: 0, reason: err.message };
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch (_ignore) {}
    }
  }
}

class BooksService {
  constructor(rootDir, options = {}) {
    this.rootDir = rootDir;
    this.pdfBaseUrl = String(options.pdfBaseUrl || "/books").trim().replace(/\/+$/, "") || "/books";
    this.booksMeta = this._loadBooksMeta();
  }

  buildPdfUrl(bookId, fileName) {
    return `${this.pdfBaseUrl}/${encodeURIComponent(bookId)}/${encodeURIComponent(fileName)}`;
  }

  _loadBooksMeta() {
    const sandbox = { window: { IslamicHistoryDB: {} } };
    sandbox.globalThis = sandbox;
    const filePath = path.join(this.rootDir, "js", "data", "books.js");
    if (fs.existsSync(filePath)) {
      const code = fs.readFileSync(filePath, "utf8");
      vm.runInContext(code, vm.createContext(sandbox), { filename: filePath });
    }
    return (sandbox.window.IslamicHistoryDB && sandbox.window.IslamicHistoryDB.books) || [];
  }

  _scanBookFolder(meta) {
    const folderAbs = path.join(this.rootDir, "public", "books", meta.id);
    const discovered = [];

    if (fs.existsSync(folderAbs)) {
      let entries = [];
      try {
        entries = fs.readdirSync(folderAbs, { withFileTypes: true });
      } catch (_err) {
        entries = [];
      }

      for (const entry of entries) {
        if (!entry.isFile()) continue;
        if (path.extname(entry.name).toLowerCase() !== ".pdf") continue;
        const absPath = path.join(folderAbs, entry.name);
        const check = isValidPdfFile(absPath);
        const volNum = extractVolumeNumber(entry.name);
        discovered.push({
          fileName: entry.name,
          absPath,
          fileUrl: this.buildPdfUrl(meta.id, entry.name),
          parsedVolume: volNum,
          validPdf: check.valid,
          sizeBytes: check.sizeBytes,
          sizeLabel: formatBytes(check.sizeBytes),
          errorReason: check.reason
        });
      }
    }

    // Serverless fallback (e.g. Vercel Lambda where raw PDFs are on external CDN/storage, not inside Lambda filesystem)
    if (discovered.length === 0) {
      const manifestPath = path.join(this.rootDir, "public", "books", "manifest.json");
      if (fs.existsSync(manifestPath)) {
        try {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
          const entries = (manifest.books && manifest.books[meta.id]) || [];
          for (const e of entries) {
            discovered.push({
              fileName: e.fileName,
              absPath: null,
              fileUrl: this.buildPdfUrl(meta.id, e.fileName),
              parsedVolume: e.volumeNumber,
              validPdf: true,
              sizeBytes: e.sizeBytes || 0,
              sizeLabel: e.sizeLabel || formatBytes(e.sizeBytes || 0),
              errorReason: null
            });
          }
        } catch (_ignore) {}
      }
    }

    discovered.sort((a, b) => {
      if (a.parsedVolume !== null && b.parsedVolume !== null && a.parsedVolume !== b.parsedVolume) {
        return a.parsedVolume - b.parsedVolume;
      }
      return a.fileName.localeCompare(b.fileName, undefined, { numeric: true });
    });

    const validFiles = discovered.filter((d) => d.validPdf);
    let volumes = [];

    if (meta.dynamicVolumes || !meta.expectedVolumes) {
      volumes = validFiles.map((item, idx) => {
        const volNum = item.parsedVolume !== null ? item.parsedVolume : idx + 1;
        return {
          volumeNumber: volNum,
          titleEn: `Volume ${volNum}`,
          titleUr: `جلد ${volNum}`,
          startPage: 1,
          available: true,
          validPdf: true,
          fileName: item.fileName,
          fileUrl: item.fileUrl,
          sizeBytes: item.sizeBytes,
          sizeLabel: item.sizeLabel
        };
      });
    } else {
      const byVolume = new Map();
      const unmappedValid = [];
      for (const item of validFiles) {
        if (item.parsedVolume >= 1 && item.parsedVolume <= meta.expectedVolumes && !byVolume.has(item.parsedVolume)) {
          byVolume.set(item.parsedVolume, item);
        } else {
          unmappedValid.push(item);
        }
      }

      for (let v = 1; v <= meta.expectedVolumes; v += 1) {
        let matched = byVolume.get(v) || null;
        if (!matched && unmappedValid.length > 0 && byVolume.size === 0) {
          matched = unmappedValid.shift();
        }
        volumes.push({
          volumeNumber: v,
          titleEn: `Volume ${v}`,
          titleUr: `جلد ${v}`,
          startPage: 1,
          available: Boolean(matched),
          validPdf: Boolean(matched),
          fileName: matched ? matched.fileName : null,
          fileUrl: matched ? matched.fileUrl : null,
          sizeBytes: matched ? matched.sizeBytes : 0,
          sizeLabel: matched ? matched.sizeLabel : null
        });
      }

      for (const extra of unmappedValid) {
        const nextNum =
          extra.parsedVolume && extra.parsedVolume > meta.expectedVolumes ? extra.parsedVolume : volumes.length + 1;
        volumes.push({
          volumeNumber: nextNum,
          titleEn: `Volume ${nextNum}`,
          titleUr: `جلد ${nextNum}`,
          startPage: 1,
          available: true,
          validPdf: true,
          fileName: extra.fileName,
          fileUrl: extra.fileUrl,
          sizeBytes: extra.sizeBytes,
          sizeLabel: extra.sizeLabel
        });
      }
    }

    const availableCount = volumes.filter((vol) => vol.available).length;
    const totalVolumes = volumes.length;
    const isComplete = totalVolumes > 0 && availableCount >= totalVolumes;
    const status = totalVolumes === 0 || availableCount === 0 ? "unavailable" : isComplete ? "complete" : "partial";

    return {
      ...meta,
      expectedVolumes: totalVolumes,
      availableCount,
      isComplete,
      status,
      volumes
    };
  }

  listBooks() {
    return this.booksMeta.map((meta) => this._scanBookFolder(meta));
  }

  getBook(bookId) {
    const meta = this.booksMeta.find((b) => b.id === bookId);
    if (!meta) return null;
    return this._scanBookFolder(meta);
  }

  searchBooks(query, lang = "en") {
    const q = normalizeDigits(String(query || "").trim().toLowerCase());
    const books = this.listBooks();
    if (!q) return [];

    const results = [];
    for (const book of books) {
      const haystack = [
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

      const bookTitleMatched = haystack.includes(q);
      const volNumMatch = q.match(/(?:vol(?:ume)?|jild|v)?\s*(\d{1,2})/);
      const targetVol = volNumMatch ? Number(volNumMatch[1]) : null;

      if (bookTitleMatched) {
        results.push({
          type: "book",
          bookId: book.id,
          title: lang === "ur" ? book.titleUr : book.titleEn,
          subtitle: lang === "ur" ? book.authorUr : book.authorEn,
          availableCount: book.availableCount,
          expectedVolumes: book.expectedVolumes
        });
      }

      for (const vol of book.volumes) {
        const volHay = `${book.titleEn} ${book.titleUr} volume ${vol.volumeNumber} جلد ${vol.volumeNumber} ${vol.fileName || ""}`.toLowerCase();
        if (volHay.includes(q) || (targetVol && vol.volumeNumber === targetVol && (bookTitleMatched || q.includes("vol") || q.includes("جلد") || /^\d{1,2}$/.test(q)))) {
          results.push({
            type: "volume",
            bookId: book.id,
            volumeNumber: vol.volumeNumber,
            available: vol.available,
            fileUrl: vol.fileUrl,
            title: `${lang === "ur" ? book.titleUr : book.titleEn} — ${lang === "ur" ? vol.titleUr : vol.titleEn}`,
            subtitle: vol.available
              ? `${vol.fileName} (${vol.sizeLabel})`
              : lang === "ur"
                ? "پی ڈی ایف دستیاب نہیں"
                : "PDF unavailable"
          });
        }
      }
    }
    return results.slice(0, 30);
  }
}

module.exports = { BooksService };

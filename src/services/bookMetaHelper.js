"use strict";

const path = require("node:path");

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

function naturalCompare(a, b) {
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

/**
 * Parse volume number or split page-range (e.g. "-1-1498", "-1998-2996") from PDF filenames.
 */
function extractVolumeAndRange(fileName) {
  const base = normalizeDigits(path.basename(fileName, path.extname(fileName)));

  const rangeMatch = base.match(/[-_\s](\d{1,4})\s*[-–]\s*(\d{1,4})$/);
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    if (Number.isFinite(start) && Number.isFinite(end) && end > start && end >= 50) {
      return {
        parsedVolume: null,
        bookStartPage: start,
        bookEndPage: end,
        bookPageRange: `${start}-${end}`
      };
    }
  }

  const kwMatch = base.match(/(?:vol(?:ume)?|jild|part|book|ch|v)[\s._-]*0*(\d{1,3})/i);
  if (kwMatch) {
    return {
      parsedVolume: Number(kwMatch[1]),
      bookStartPage: null,
      bookEndPage: null,
      bookPageRange: null
    };
  }

  const allNums = base.match(/(\d{1,3})/g);
  if (allNums && allNums.length > 0) {
    return {
      parsedVolume: Number(allNums[allNums.length - 1]),
      bookStartPage: null,
      bookEndPage: null,
      bookPageRange: null
    };
  }

  return {
    parsedVolume: null,
    bookStartPage: null,
    bookEndPage: null,
    bookPageRange: null
  };
}

function compareParsedVolumes(a, b) {
  if (a.bookStartPage !== null && b.bookStartPage !== null && a.bookStartPage !== b.bookStartPage) {
    return a.bookStartPage - b.bookStartPage;
  }
  if (a.parsedVolume !== null && b.parsedVolume !== null && a.parsedVolume !== b.parsedVolume) {
    return a.parsedVolume - b.parsedVolume;
  }
  return naturalCompare(a.fileName, b.fileName);
}

function buildVolumeTitles({ volNum, bookPageRange }) {
  if (bookPageRange) {
    return {
      titleEn: `Part ${volNum} (Pages ${bookPageRange})`,
      titleUr: `حصہ ${volNum} (صفحات ${bookPageRange})`
    };
  }
  return {
    titleEn: `Volume ${volNum}`,
    titleUr: `جلد ${volNum}`
  };
}

module.exports = {
  formatBytes,
  normalizeDigits,
  naturalCompare,
  extractVolumeAndRange,
  compareParsedVolumes,
  buildVolumeTitles
};

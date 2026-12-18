"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..");
const BOOKS_ROOT = path.join(ROOT_DIR, "public", "books");
const MANIFEST_PATH = path.join(BOOKS_ROOT, "manifest.json");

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

function hasPdfSignature(filePath) {
  let fd;
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size < 5) return { valid: false, sizeBytes: 0 };
    fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(8);
    const read = fs.readSync(fd, buf, 0, 8, 0);
    return {
      valid: buf.slice(0, read).toString("ascii").includes("%PDF-"),
      sizeBytes: stat.size
    };
  } catch (_err) {
    return { valid: false, sizeBytes: 0 };
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch (_ignore) {}
    }
  }
}

function naturalCompare(a, b) {
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

function generateManifest() {
  if (!fs.existsSync(BOOKS_ROOT)) {
    fs.mkdirSync(BOOKS_ROOT, { recursive: true });
  }

  const bookDirs = fs
    .readdirSync(BOOKS_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort(naturalCompare);

  const books = {};
  const entries = [];

  for (const slug of bookDirs) {
    const dirAbs = path.join(BOOKS_ROOT, slug);
    const pdfNames = fs
      .readdirSync(dirAbs, { withFileTypes: true })
      .filter((f) => f.isFile() && path.extname(f.name).toLowerCase() === ".pdf")
      .map((f) => f.name)
      .sort(naturalCompare);

    const parsed = pdfNames
      .map((fileName) => {
        const absPath = path.join(dirAbs, fileName);
        const check = hasPdfSignature(absPath);
        const parsedVolume = extractVolumeNumber(fileName);
        return {
          bookSlug: slug,
          parsedVolume,
          fileName,
          sizeBytes: check.sizeBytes,
          sizeLabel: formatBytes(check.sizeBytes),
          validPdf: check.valid,
          url: `/books/${encodeURIComponent(slug)}/${encodeURIComponent(fileName)}`
        };
      })
      .filter((item) => item.validPdf);

    parsed.sort((a, b) => {
      if (a.parsedVolume !== null && b.parsedVolume !== null && a.parsedVolume !== b.parsedVolume) {
        return a.parsedVolume - b.parsedVolume;
      }
      return naturalCompare(a.fileName, b.fileName);
    });

    const bookVolumes = parsed.map((item, idx) => {
      const volNum = item.parsedVolume !== null ? item.parsedVolume : idx + 1;
      return {
        bookSlug: slug,
        volumeNumber: volNum,
        titleEn: `Volume ${volNum}`,
        titleUr: `جلد ${volNum}`,
        startPage: 1,
        fileName: item.fileName,
        sizeBytes: item.sizeBytes,
        sizeLabel: item.sizeLabel,
        url: item.url
      };
    });

    books[slug] = bookVolumes;
    entries.push(...bookVolumes);
  }

  const forceOverwrite = process.argv.includes("--force");
  if (entries.length === 0 && !forceOverwrite && fs.existsSync(MANIFEST_PATH)) {
    try {
      const existing = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
      if (existing && (existing.totalFiles > 0 || (Array.isArray(existing.volumes) && existing.volumes.length > 0))) {
        console.log(
          `No PDFs found in public/books/; preserving existing committed manifest.json (${existing.totalFiles || existing.volumes.length} entries).`
        );
        return existing;
      }
    } catch (_ignore) {}
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    baseUrl: "/books/",
    totalFiles: entries.length,
    books,
    volumes: entries
  };

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  const jsMirrorPath = path.join(ROOT_DIR, "js", "data", "books-manifest.js");
  const jsContent =
    `(function(r){r.IslamicHistoryDB=r.IslamicHistoryDB||{};r.IslamicHistoryDB.booksManifest=${JSON.stringify(manifest)};})(typeof window!=="undefined"?window:globalThis);\n`;
  fs.writeFileSync(jsMirrorPath, jsContent, "utf8");
  return manifest;
}

if (require.main === module) {
  const manifest = generateManifest();
  if (manifest && manifest.books) {
    console.log(`Manifest active (${manifest.totalFiles || (manifest.volumes || []).length} volume entries):`);
    for (const [slug, vols] of Object.entries(manifest.books)) {
      console.log(`  - ${slug}: ${vols.length} volume(s)`);
    }
  }
}

module.exports = { generateManifest };

"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const readline = require("node:readline");
const { createWorker } = require("tesseract.js");

const { BooksService } = require("../src/services/booksService");
const { normalizeSearchText } = require("../src/services/searchIndexService");

const ROOT_DIR = path.resolve(__dirname, "..");
const INDEX_PATH = path.join(ROOT_DIR, "data", "book-search-index.json");
const TESSDATA_DIR = path.join(ROOT_DIR, "data", "tessdata");
const PY_WORKER_PATH = path.join(ROOT_DIR, "scripts", "pdf_page_worker.py");

function parseArgs(argv) {
  const opts = {
    workers: Math.min(6, Math.max(2, (os.cpus().length || 4) - 2)),
    force: false,
    bookId: "all",
    volumeNum: 0,
    maxPagesPerPdf: 0, // 0 = all pages
    startPage: 1,
    pagesList: null // optional explicit pages e.g. "1-15,50-80"
  };
  for (const arg of argv.slice(2)) {
    if (arg === "--force") opts.force = true;
    else if (arg.startsWith("--workers=")) opts.workers = Math.max(1, Number(arg.split("=")[1]) || 4);
    else if (arg.startsWith("--book=")) opts.bookId = arg.split("=")[1];
    else if (arg.startsWith("--vol=")) opts.volumeNum = Math.max(0, Number(arg.split("=")[1]) || 0);
    else if (arg.startsWith("--max-pages=")) opts.maxPagesPerPdf = Math.max(0, Number(arg.split("=")[1]) || 0);
    else if (arg.startsWith("--start-page=")) opts.startPage = Math.max(1, Number(arg.split("=")[1]) || 1);
    else if (arg.startsWith("--pages=")) opts.pagesList = arg.split("=")[1];
  }
  return opts;
}

function expandPageRanges(spec, totalPages) {
  if (!spec) return null;
  const set = new Set();
  for (const part of spec.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.includes("-")) {
      const [a, b] = trimmed.split("-").map(Number);
      if (a >= 1 && b >= a) {
        for (let p = a; p <= Math.min(b, totalPages); p += 1) set.add(p);
      }
    } else {
      const p = Number(trimmed);
      if (p >= 1 && p <= totalPages) set.add(p);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

function resolveCombinedVolumeNumber(bookId, defaultVol) {
  if (bookId !== "usad-ul-ghabah") return defaultVol;
  return defaultVol || 1;
}

function loadExistingIndex() {
  try {
    if (fs.existsSync(INDEX_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(INDEX_PATH, "utf8"));
      if (parsed && Array.isArray(parsed.pages)) return parsed;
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
      files: {}
    },
    pages: []
  };
}

function saveIndexAtomic(indexData) {
  fs.mkdirSync(path.dirname(INDEX_PATH), { recursive: true });
  const pages = Array.from(indexData.pageMap.values());
  const searchablePages = pages.filter((p) => p.normalized && p.normalized.length >= 10).length;
  const filesMeta = indexData.meta.files || {};
  const fileValues = Object.values(filesMeta);

  const payload = {
    meta: {
      version: 1,
      updatedAt: new Date().toISOString(),
      totalPdfsProcessed: fileValues.length,
      ocrProcessedPdfs: fileValues.filter((f) => f.usedOcr).length,
      totalPagesIndexed: pages.length,
      searchablePages,
      failedPdfs: indexData.meta.failedPdfs || [],
      files: filesMeta
    },
    pages
  };

  const tmp = `${INDEX_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(payload), "utf8");
  fs.renameSync(tmp, INDEX_PATH);
}

function spawnPythonPageExtractor() {
  const py = spawn("python", [PY_WORKER_PATH], { stdio: ["pipe", "pipe", "pipe"] });
  const rl = readline.createInterface({ input: py.stdout });
  const queue = [];

  rl.on("line", (line) => {
    const resolve = queue.shift();
    if (resolve) {
      try {
        resolve(JSON.parse(line));
      } catch (err) {
        resolve({ ok: false, error: err.message });
      }
    }
  });

  py.stderr.on("data", (d) => {
    const msg = d.toString().trim();
    if (msg) console.error("[py-worker]", msg);
  });

  const ask = (reqObj) =>
    new Promise((resolve) => {
      queue.push(resolve);
      py.stdin.write(JSON.stringify(reqObj) + "\n");
    });

  return { py, ask };
}

async function main() {
  const opts = parseArgs(process.argv);
  const booksService = new BooksService(ROOT_DIR);
  const books = booksService.listBooks().filter((b) => opts.bookId === "all" || b.id === opts.bookId);

  // Deduplicate actual physical PDF files (Usad-ul-Ghabah combined edition points all 3 parts to 1 physical file)
  const pdfJobs = [];
  const seenFiles = new Set();
  for (const book of books) {
    for (const vol of book.volumes) {
      if (!vol.available || !vol.fileName) continue;
      if (opts.volumeNum > 0 && vol.volumeNumber !== opts.volumeNum) continue;
      const absPath = path.join(ROOT_DIR, "public", "books", book.id, vol.fileName);
      if (seenFiles.has(absPath)) continue;
      seenFiles.add(absPath);
      const stat = fs.statSync(absPath);
      pdfJobs.push({
        bookId: book.id,
        bookTitle: book.titleEn,
        defaultVol: vol.volumeNumber,
        fileName: vol.fileName,
        absPath,
        sizeBytes: stat.size,
        mtimeMs: Math.round(stat.mtimeMs)
      });
    }
  }

  console.log(`Discovered ${pdfJobs.length} unique physical PDF file(s). Using ${opts.workers} OCR worker(s).`);

  const existing = loadExistingIndex();
  const pageMap = new Map(existing.pages.map((p) => [p.id, p]));
  const indexState = {
    meta: existing.meta || { files: {}, failedPdfs: [] },
    pageMap
  };
  if (!indexState.meta.files) indexState.meta.files = {};
  indexState.meta.failedPdfs = [];

  const pyPool = Array.from({ length: opts.workers }, () => spawnPythonPageExtractor());
  const ocrWorkers = await Promise.all(
    Array.from({ length: opts.workers }, () =>
      createWorker("urd", 1, {
        langPath: TESSDATA_DIR,
        cachePath: TESSDATA_DIR
      })
    )
  );

  try {
    let jobIdx = 0;
    for (const job of pdfJobs) {
      jobIdx += 1;
      const infoRes = await pyPool[0].ask({ cmd: "info", path: job.absPath });
      if (!infoRes.ok) {
        console.error(`[FAIL] ${job.fileName}: ${infoRes.error}`);
        indexState.meta.failedPdfs.push({ fileName: job.fileName, error: infoRes.error });
        continue;
      }

      const numPages = infoRes.numPages;
      let targetPages = expandPageRanges(opts.pagesList, numPages);
      if (!targetPages) {
        const endP = opts.maxPagesPerPdf > 0 ? Math.min(numPages, opts.startPage + opts.maxPagesPerPdf - 1) : numPages;
        targetPages = [];
        for (let p = opts.startPage; p <= endP; p += 1) targetPages.push(p);
      }

      const pendingPages = opts.force
        ? targetPages
        : targetPages.filter((p) => {
            const volNum = resolveCombinedVolumeNumber(job.bookId, job.defaultVol, p);
            const id = `${job.bookId}:v${volNum}:p${p}`;
            const prev = pageMap.get(id);
            return !prev || !prev.text;
          });

      console.log(
        `\n[${jobIdx}/${pdfJobs.length}] ${job.fileName} (${numPages} pages) — indexing ${pendingPages.length} page(s)...`
      );

      let usedOcr = Boolean(indexState.meta.files[job.fileName]?.usedOcr);
      let cursor = 0;
      let processedSinceSave = 0;
      const tStart = Date.now();

      const runWorker = async (workerIdx) => {
        const py = pyPool[workerIdx];
        const ocr = ocrWorkers[workerIdx];

        while (cursor < pendingPages.length) {
          const p = pendingPages[cursor];
          cursor += 1;

          const extracted = await py.ask({ cmd: "page", path: job.absPath, page: p, maxWidth: 1350 });
          if (!extracted.ok) continue;

          let finalText = extracted.text || "";
          let source = extracted.source === "text" ? "text" : "ocr";

          if (extracted.source !== "text" && extracted.pngBase64) {
            usedOcr = true;
            const pngBuf = Buffer.from(extracted.pngBase64, "base64");
            const ocrRes = await ocr.recognize(pngBuf);
            finalText = (ocrRes?.data?.text || "").replace(/\s+/g, " ").trim();
          }

          const volNum = resolveCombinedVolumeNumber(job.bookId, job.defaultVol, p);
          const id = `${job.bookId}:v${volNum}:p${p}`;
          pageMap.set(id, {
            id,
            bookId: job.bookId,
            volumeNumber: volNum,
            pageNumber: p,
            fileName: job.fileName,
            source,
            text: finalText,
            normalized: normalizeSearchText(finalText)
          });

          processedSinceSave += 1;
          if (processedSinceSave >= 25) {
            processedSinceSave = 0;
            indexState.meta.files[job.fileName] = {
              bookId: job.bookId,
              defaultVol: job.defaultVol,
              numPages,
              sizeBytes: job.sizeBytes,
              mtimeMs: job.mtimeMs,
              usedOcr
            };
            saveIndexAtomic(indexState);
            const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
            process.stdout.write(`  progress: ${cursor}/${pendingPages.length} (${elapsed}s)\r`);
          }
        }
      };

      await Promise.all(Array.from({ length: opts.workers }, (_, i) => runWorker(i)));

      indexState.meta.files[job.fileName] = {
        bookId: job.bookId,
        defaultVol: job.defaultVol,
        numPages,
        sizeBytes: job.sizeBytes,
        mtimeMs: job.mtimeMs,
        usedOcr
      };
      saveIndexAtomic(indexState);
      console.log(`  done: ${pendingPages.length} processed in ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
    }
  } finally {
    await Promise.all(ocrWorkers.map((w) => w.terminate().catch(() => {})));
    pyPool.forEach((p) => p.py.kill());
  }

  const finalSaved = JSON.parse(fs.readFileSync(INDEX_PATH, "utf8"));
  console.log("\n=== INDEXING COMPLETE ===");
  console.log("PDFs processed:", finalSaved.meta.totalPdfsProcessed);
  console.log("PDFs processed using OCR:", finalSaved.meta.ocrProcessedPdfs);
  console.log("Total pages indexed:", finalSaved.meta.totalPagesIndexed);
  console.log("Searchable pages:", finalSaved.meta.searchablePages);
  console.log("Failed PDFs:", finalSaved.meta.failedPdfs.length);
}

main().catch((err) => {
  console.error("Fatal indexer error:", err);
  process.exit(1);
});

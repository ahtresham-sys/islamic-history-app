/**
 * Resumable free-tier Gemini Vision OCR pipeline for Islamic History PDF books.
 *
 * Processing order:
 *   1. usad-ul-ghabah (all available volumes sequentially)
 *   2. tarikh-ibn-kaseer (volumes 1, 2, 3... sequentially, one volume at a time)
 *
 * Outputs:
 *   - data/ocr/<book-slug>/<volume>.json -> array of { page, text }
 *   - ocr-progress.json -> live progress, volume counts, observed RPM/RPD limits, estimated days left
 *
 * Usage:
 *   npm run ocr
 *   node scripts/ocr-books.js --max-pages=20
 *   node scripts/ocr-books.js --probe-limits
 */

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const ROOT_DIR = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(ROOT_DIR, "public", "books", "manifest.json");
const OCR_OUT_DIR = path.join(ROOT_DIR, "data", "ocr");
const PROGRESS_PATH = path.join(ROOT_DIR, "ocr-progress.json");
const WORKER_SCRIPT = path.join(ROOT_DIR, "scripts", "pdf_page_worker.py");

const PRIMARY_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODEL = "gemini-3-flash-preview";
const DEFAULT_RPM = 15; // Free-tier default verified against GenerateRequestsPerMinutePerProjectPerModel-FreeTier
const MIN_REQUEST_INTERVAL_MS = 4400; // ~13.6 RPM pacing, safely under 15 RPM
const MAX_RETRIES = 3;

const OCR_PROMPT =
  "Transcribe ALL text visible on this scanned Urdu/Arabic Islamic history book page exactly as written, " +
  "in proper logical right-to-left reading order. " +
  "For two-column table-of-contents or index pages, read the entire right column top-to-bottom first, " +
  "then the entire left column top-to-bottom, and keep each entry name together with its corresponding page number on the same line " +
  "(never separate or group page numbers into blocks away from their names). " +
  "Preserve exact Urdu and Arabic spelling, punctuation, honorifics (ﷺ, علیہ السلام, رضی اللہ عنہ, رحمۃ اللہ علیہ, etc.), " +
  "headings, and numbers. Do NOT translate, explain, summarize, or wrap in markdown code fences. " +
  "Output ONLY the raw transcribed page text.";

function loadGeminiKey() {
  const envPath = path.join(ROOT_DIR, ".env");
  let key = String(process.env.GEMINI_API_KEY || "").trim();
  if (!key && fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq === -1) continue;
      const k = line.slice(0, eq).trim();
      if (k === "GEMINI_API_KEY") {
        key = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
        break;
      }
    }
  }
  return key;
}

function sanitize(text, secret) {
  const str = String(text || "");
  return secret ? str.split(secret).join("***") : str;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function atomicWriteJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + "\n", "utf8");
  fs.renameSync(tmpPath, filePath);
}

function readExistingProgress() {
  if (!fs.existsSync(PROGRESS_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(PROGRESS_PATH, "utf8"));
  } catch (_err) {
    return {};
  }
}

class PdfPythonWorker {
  constructor() {
    this.proc = null;
    this.buffer = "";
    this.pending = [];
  }

  start() {
    if (this.proc) return;
    this.proc = spawn("python", ["-u", WORKER_SCRIPT], {
      cwd: ROOT_DIR,
      stdio: ["pipe", "pipe", "pipe"]
    });
    this.proc.stdout.setEncoding("utf8");
    this.proc.stdout.on("data", (chunk) => {
      this.buffer += chunk;
      let nl;
      while ((nl = this.buffer.indexOf("\n")) !== -1) {
        const line = this.buffer.slice(0, nl).trim();
        this.buffer = this.buffer.slice(nl + 1);
        if (!line) continue;
        const job = this.pending.shift();
        if (job) {
          try {
            job.resolve(JSON.parse(line));
          } catch (err) {
            job.reject(new Error(`Worker JSON parse error: ${err.message}`));
          }
        }
      }
    });
    this.proc.stderr.on("data", () => {
      // Ignore noisy non-fatal PDF parser warnings from pypdf
    });
    this.proc.on("exit", (code) => {
      while (this.pending.length > 0) {
        const job = this.pending.shift();
        job.reject(new Error(`Python worker exited with code ${code}`));
      }
      this.proc = null;
    });
  }

  request(payload) {
    this.start();
    return new Promise((resolve, reject) => {
      this.pending.push({ resolve, reject });
      this.proc.stdin.write(JSON.stringify(payload) + "\n");
    });
  }

  close() {
    if (this.proc) {
      try {
        this.proc.stdin.end();
      } catch (_ignore) {}
      this.proc = null;
    }
  }
}

function parseArgs(argv) {
  const opts = { maxPages: Infinity, probeLimits: false, singleImage: null, targetPages: null };
  for (const arg of argv) {
    if (arg === "--probe-limits") opts.probeLimits = true;
    if (arg.startsWith("--max-pages=")) {
      const n = Number(arg.slice("--max-pages=".length));
      if (Number.isFinite(n) && n > 0) opts.maxPages = Math.floor(n);
    }
    if (arg.startsWith("--single-image=")) {
      opts.singleImage = arg.slice("--single-image=".length).trim();
    }
    if (arg.startsWith("--pages=")) {
      const nums = arg
        .slice("--pages=".length)
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      if (nums.length > 0) opts.targetPages = new Set(nums);
    }
  }
  return opts;
}

const VALID_SINGLE_AR_TOKENS = new Set(["و", "ع", "ص", "ج", "م", "س", "ر", "ز", "ف", "ب"]);

function assessOcrQuality(text) {
  const txt = String(text || "").trim();
  if (!txt) {
    return { quality: "low", lowQuality: true, reasons: ["empty output"], metrics: { arTokens: 0, oneCharRatio: 1, garbageCount: 0 } };
  }

  const tokens = txt.match(/\S+/g) || [];
  const arTokens = tokens.filter((t) => /[\u0600-\u06FF]/.test(t));
  const oneCharBroken = arTokens.filter((t) => {
    const core = t.replace(/[^\u0621-\u064A\u0671-\u06D3]/g, "");
    return core.length === 1 && !VALID_SINGLE_AR_TOKENS.has(core);
  });

  const garbageMatches =
    txt.match(/[\uFFFD\uE000-\uF8FF]|[~^*|_<>\\{}\[\]]|[\u0600-\u06FF][A-Za-z]+|[A-Za-z]+[\u0600-\u06FF]/g) || [];
  const lines = txt
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const detachedNumLines = lines.filter((l) => /^[0-9۰-۹]+$/.test(l)).length;
  const oneCharRatio = arTokens.length > 0 ? oneCharBroken.length / arTokens.length : 0;

  const reasons = [];
  if (garbageMatches.length >= 2) reasons.push(`garbage symbols (${garbageMatches.length})`);
  if (arTokens.length >= 25 && oneCharRatio >= 0.08) {
    reasons.push(`broken 1-letter fragments (${oneCharBroken.length}/${arTokens.length} = ${(oneCharRatio * 100).toFixed(1)}%)`);
  }
  if (detachedNumLines >= 8 && lines.length >= 15) {
    reasons.push(`detached index page numbers (${detachedNumLines} numeric-only lines)`);
  }

  const lowQuality = reasons.length > 0;
  return {
    quality: lowQuality ? "low" : "good",
    lowQuality,
    reasons,
    metrics: {
      tokens: tokens.length,
      arTokens: arTokens.length,
      oneCharBroken: oneCharBroken.length,
      oneCharRatio: Number(oneCharRatio.toFixed(3)),
      garbageCount: garbageMatches.length,
      detachedNumLines
    }
  };
}

function parseGemini429(errJson) {
  const details = (errJson && errJson.error && Array.isArray(errJson.error.details)) ? errJson.error.details : [];
  let kind = "unknown";
  let quotaValue = null;
  let quotaId = "";
  let retryDelayMs = 60000;

  for (const d of details) {
    if (Array.isArray(d.violations)) {
      for (const v of d.violations) {
        quotaId = String(v.quotaId || "");
        const desc = String(v.description || "");
        if (v.quotaValue !== undefined) {
          const parsed = Number(v.quotaValue);
          if (Number.isFinite(parsed) && parsed > 0) quotaValue = parsed;
        }
        if (/PerDay|Daily/i.test(quotaId) || /per day/i.test(desc)) {
          kind = "daily";
        } else if (/PerMinute/i.test(quotaId) || /per minute/i.test(desc)) {
          if (kind !== "daily") kind = "minute";
        }
      }
    }
    if (d.retryDelay) {
      const sec = parseFloat(String(d.retryDelay).replace(/s$/i, ""));
      if (Number.isFinite(sec) && sec > 0) {
        retryDelayMs = Math.ceil((sec + 2) * 1000);
      }
    }
  }

  const msg = String((errJson && errJson.error && errJson.error.message) || "");
  if (kind === "unknown") {
    if (/per day|daily/i.test(msg)) kind = "daily";
    else if (/per minute/i.test(msg)) kind = "minute";
  }

  return { kind, quotaValue, quotaId, retryDelayMs, message: msg };
}

async function callGeminiVision({ apiKey, model, pngBase64 }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: OCR_PROMPT },
              { inline_data: { mime_type: "image/png", data: pngBase64 } }
            ]
          }
        ],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 16384
        }
      }),
      signal: controller.signal
    });

    const rawText = await res.text();
    let json = null;
    try {
      json = JSON.parse(rawText);
    } catch (_ignore) {}

    return { ok: res.ok, status: res.status, json, rawText: sanitize(rawText, apiKey) };
  } finally {
    clearTimeout(timer);
  }
}

function loadOrderedVolumes(worker) {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(`Missing manifest: ${MANIFEST_PATH}`);
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const books = manifest.books || {};

  // Strictly process Usad ul Ghabah first, then Tarikh Ibn Kaseer volumes 1..N in natural numerical order
  const orderedSlugs = ["usad-ul-ghabah", "tarikh-ibn-kaseer"];
  const queue = [];

  for (const slug of orderedSlugs) {
    const vols = Array.isArray(books[slug]) ? [...books[slug]] : [];
    vols.sort((a, b) => Number(a.volumeNumber) - Number(b.volumeNumber));
    for (const v of vols) {
      const pdfAbs = path.join(ROOT_DIR, "public", "books", slug, v.fileName);
      if (!fs.existsSync(pdfAbs)) continue;
      queue.push({
        bookSlug: slug,
        volumeNumber: Number(v.volumeNumber),
        fileName: v.fileName,
        pdfAbs,
        outPath: path.join(OCR_OUT_DIR, slug, `${v.volumeNumber}.json`)
      });
    }
  }
  return Promise.all(
    queue.map(async (item) => {
      const info = await worker.request({ cmd: "info", path: item.pdfAbs });
      if (!info.ok) throw new Error(`Failed reading PDF info for ${item.fileName}: ${info.error}`);
      return { ...item, totalPages: Number(info.numPages) };
    })
  );
}

function readVolumePages(outPath) {
  if (!fs.existsSync(outPath)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(outPath, "utf8"));
    if (!Array.isArray(data)) return [];
    return data.filter((row) => row && Number.isInteger(row.page) && typeof row.text === "string");
  } catch (_err) {
    return [];
  }
}

function computeAndSaveProgress({ volumes, limits, sessionStats, lastCursor, failedPages, lowQualityPages, status }) {
  let totalPages = 0;
  let pagesDone = 0;
  let volumesFinished = 0;

  const volSummaries = volumes.map((v) => {
    const rows = readVolumePages(v.outPath);
    const doneSet = new Set(rows.map((r) => r.page));
    const doneCount = doneSet.size;
    totalPages += v.totalPages;
    pagesDone += doneCount;
    const volDone = doneCount >= v.totalPages;
    if (volDone) volumesFinished += 1;
    return {
      bookSlug: v.bookSlug,
      volumeNumber: v.volumeNumber,
      fileName: v.fileName,
      totalPages: v.totalPages,
      pagesDone: doneCount,
      status: volDone ? "done" : doneCount > 0 ? "in_progress" : "pending"
    };
  });

  const pagesLeft = Math.max(0, totalPages - pagesDone);
  const avgMs =
    sessionStats.completedCount > 0
      ? Math.round(sessionStats.totalApiMs / sessionStats.completedCount)
      : sessionStats.prevAvgMs || null;

  const effectiveRpd = Number.isFinite(limits.rpd) && limits.rpd > 0 ? limits.rpd : null;
  const estimatedDaysLeft =
    pagesLeft === 0
      ? 0
      : effectiveRpd
        ? Math.ceil(pagesLeft / effectiveRpd)
        : null;

  const payload = {
    updatedAt: new Date().toISOString(),
    status,
    primaryModel: PRIMARY_MODEL,
    fallbackModel: FALLBACK_MODEL,
    limits: {
      rpm: limits.rpm || DEFAULT_RPM,
      rpmSource: limits.rpmSource || "Gemini Free Tier QuotaFailure (15 RPM)",
      rpd: effectiveRpd,
      rpdNote: effectiveRpd
        ? `Observed daily limit: ${effectiveRpd} requests/day`
        : "Exact RPD is reported by Gemini API only when a PerDay 429 limit is triggered"
    },
    totals: {
      totalVolumes: volumes.length,
      volumesFinished,
      totalPages,
      pagesDone,
      pagesLeft,
      percentComplete: totalPages > 0 ? Number(((pagesDone / totalPages) * 100).toFixed(2)) : 0
    },
    estimates: {
      avgSecondsPerPage: avgMs !== null ? Number((avgMs / 1000).toFixed(2)) : null,
      estimatedDaysLeft,
      note: effectiveRpd
        ? `Computed as ceil(${pagesLeft} / ${effectiveRpd} observed RPD)`
        : "Pending first PerDay 429 observation to compute exact free-tier days left"
    },
    current: lastCursor,
    lastSession: {
      pagesProcessedThisRun: sessionStats.completedCount,
      requestsSentThisRun: sessionStats.requestsSent,
      stoppedReason: status
    },
    volumes: volSummaries,
    failedPages,
    lowQualityPages: lowQualityPages || []
  };

  atomicWriteJson(PROGRESS_PATH, payload);
  return payload;
}

async function probeFreeTierLimits(apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${PRIMARY_MODEL}:generateContent`;
  let okCount = 0;
  let rpm = null;
  let rpd = null;
  let note = "";

  for (let i = 0; i < 20; i++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: "1" }] }],
        generationConfig: { maxOutputTokens: 2, temperature: 0 }
      })
    });
    if (res.ok) {
      okCount += 1;
      continue;
    }
    const raw = await res.text();
    let json = null;
    try {
      json = JSON.parse(raw);
    } catch (_ignore) {}
    if (res.status === 429 && json) {
      const info = parseGemini429(json);
      if (info.kind === "minute") rpm = info.quotaValue;
      if (info.kind === "daily") rpd = info.quotaValue;
      note = sanitize(info.message, apiKey);
      break;
    } else {
      note = `HTTP ${res.status}: ${sanitize(raw, apiKey).slice(0, 200)}`;
      break;
    }
  }
  return { okBeforeLimit: okCount, rpm, rpd, note };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const apiKey = loadGeminiKey();
  if (!apiKey) {
    console.error("ERROR: GEMINI_API_KEY is missing in .env");
    process.exit(1);
  }

  if (opts.probeLimits) {
    const probe = await probeFreeTierLimits(apiKey);
    console.log("Free-tier probe result:", JSON.stringify(probe, null, 2));
    return;
  }

  if (opts.singleImage) {
    const absImg = path.isAbsolute(opts.singleImage) ? opts.singleImage : path.join(ROOT_DIR, opts.singleImage);
    const pngBase64 = fs.readFileSync(absImg).toString("base64");
    const t0 = Date.now();
    let res = await callGeminiVision({ apiKey, model: PRIMARY_MODEL, pngBase64 });
    let usedModel = PRIMARY_MODEL;
    let txt = "";
    if (res.ok && res.json) {
      const parts = (((res.json.candidates || [])[0] || {}).content || {}).parts || [];
      txt = parts.map((p) => p.text || "").join("").trim();
    }
    let quality = assessOcrQuality(txt);
    if (!txt || quality.lowQuality) {
      console.warn(`[LOW QUALITY / EMPTY on ${PRIMARY_MODEL}] Retrying with ${FALLBACK_MODEL}: ${quality.reasons.join(", ")}`);
      const retryRes = await callGeminiVision({ apiKey, model: FALLBACK_MODEL, pngBase64 });
      if (retryRes.ok && retryRes.json) {
        const retryParts = (((retryRes.json.candidates || [])[0] || {}).content || {}).parts || [];
        const retryTxt = retryParts.map((p) => p.text || "").join("").trim();
        const retryQuality = assessOcrQuality(retryTxt);
        if (retryTxt && (!retryQuality.lowQuality || !txt)) {
          txt = retryTxt;
          quality = retryQuality;
          usedModel = FALLBACK_MODEL;
        }
      }
    }
    const ms = Date.now() - t0;
    const outPath = absImg.replace(/(\.[^.]+)$/, ".single.gemini.txt").replace(`${path.sep}images${path.sep}`, path.sep);
    fs.writeFileSync(outPath, txt + "\n", "utf8");
    console.log(JSON.stringify({ file: path.basename(absImg), model: usedModel, ms, quality, outPath }, null, 2));
    return;
  }

  const prevProgress = readExistingProgress();
  const limits = {
    rpm: (prevProgress.limits && prevProgress.limits.rpm) || DEFAULT_RPM,
    rpmSource: (prevProgress.limits && prevProgress.limits.rpmSource) || "observed-from-429-QuotaFailure",
    rpd: (prevProgress.limits && prevProgress.limits.rpd) || null
  };
  const failedPages = Array.isArray(prevProgress.failedPages) ? prevProgress.failedPages : [];
  const lowQualityPages = Array.isArray(prevProgress.lowQualityPages) ? prevProgress.lowQualityPages : [];
  const sessionStats = {
    completedCount: 0,
    requestsSent: 0,
    totalApiMs: 0,
    prevAvgMs:
      prevProgress.estimates && prevProgress.estimates.avgSecondsPerPage
        ? Math.round(prevProgress.estimates.avgSecondsPerPage * 1000)
        : null
  };

  const worker = new PdfPythonWorker();
  let lastRequestTs = 0;

  try {
    const volumes = await loadOrderedVolumes(worker);
    let stopReason = "completed";
    let lastCursor = prevProgress.current || null;

    computeAndSaveProgress({
      volumes,
      limits,
      sessionStats,
      lastCursor,
      failedPages,
      lowQualityPages,
      status: "running"
    });

    outer: for (const vol of volumes) {
      const existingRows = readVolumePages(vol.outPath);
      const rowMap = new Map(existingRows.map((r) => [r.page, r.text]));

      if (!opts.targetPages && rowMap.size >= vol.totalPages) {
        continue;
      }
      if (opts.targetPages && vol.bookSlug !== "usad-ul-ghabah") {
        continue;
      }

      console.log(`\n==> Processing ${vol.bookSlug} Volume ${vol.volumeNumber} (${rowMap.size}/${vol.totalPages} already done)`);

      for (let pageNo = 1; pageNo <= vol.totalPages; pageNo++) {
        if (opts.targetPages) {
          if (!opts.targetPages.has(pageNo)) continue;
        } else if (rowMap.has(pageNo)) {
          continue;
        }
        if (sessionStats.completedCount >= opts.maxPages) {
          stopReason = `max_pages_limit (${opts.maxPages})`;
          lastCursor = { bookSlug: vol.bookSlug, volumeNumber: vol.volumeNumber, nextPage: pageNo };
          break outer;
        }

        const extracted = await worker.request({
          cmd: "page",
          path: vol.pdfAbs,
          page: pageNo,
          forceImage: true,
          maxWidth: 1600
        });
        if (!extracted.ok || !extracted.pngBase64) {
          console.error(`  [SKIP] ${vol.bookSlug} v${vol.volumeNumber} p.${pageNo}: image extraction failed (${extracted.error})`);
          failedPages.push({ bookSlug: vol.bookSlug, volumeNumber: vol.volumeNumber, page: pageNo, reason: extracted.error || "no image" });
          continue;
        }

        let pageText = null;
        let pageQuality = null;
        let lastErr = "";

        for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
          const forceStronger = pageQuality && pageQuality.lowQuality;
          const modelToUse = attempt === MAX_RETRIES || forceStronger ? FALLBACK_MODEL : PRIMARY_MODEL;
          const waitPace = Math.max(0, MIN_REQUEST_INTERVAL_MS - (Date.now() - lastRequestTs));
          if (waitPace > 0) await sleep(waitPace);

          lastRequestTs = Date.now();
          sessionStats.requestsSent += 1;
          const tStart = Date.now();

          let res;
          try {
            res = await callGeminiVision({ apiKey, model: modelToUse, pngBase64: extracted.pngBase64 });
          } catch (netErr) {
            lastErr = sanitize(netErr.message, apiKey);
            console.warn(`  [Retry ${attempt}/${MAX_RETRIES}] ${vol.bookSlug} v${vol.volumeNumber} p.${pageNo} (${modelToUse}) network/timeout: ${lastErr}`);
            if (attempt < MAX_RETRIES) await sleep(attempt * 10000);
            continue;
          }
          const callMs = Date.now() - tStart;

          if (res.ok && res.json) {
            const cand = (res.json.candidates || [])[0] || {};
            const finishReason = cand.finishReason || "UNKNOWN";
            const parts = (cand.content || {}).parts || [];
            const txt = parts.map((p) => p.text || "").join("").trim();
            if (finishReason === "MAX_TOKENS") {
              lastErr = `Truncated response (MAX_TOKENS, ${txt.length} chars) from ${modelToUse}`;
              console.warn(`  [Retry ${attempt}/${MAX_RETRIES}] ${vol.bookSlug} v${vol.volumeNumber} p.${pageNo}: ${lastErr}`);
              if (attempt < MAX_RETRIES) await sleep(attempt * 6000);
              continue;
            }
            if (txt.length > 0) {
              const qCheck = assessOcrQuality(txt);
              if (qCheck.lowQuality && modelToUse !== FALLBACK_MODEL && attempt < MAX_RETRIES) {
                console.warn(
                  `  [LOW QUALITY on ${modelToUse}] ${vol.bookSlug} v${vol.volumeNumber} p.${pageNo}: ${qCheck.reasons.join("; ")} -> retrying with ${FALLBACK_MODEL}`
                );
                pageText = txt;
                pageQuality = qCheck;
                continue;
              }
              if (!pageText || !qCheck.lowQuality || (pageQuality && qCheck.metrics.garbageCount < pageQuality.metrics.garbageCount)) {
                pageText = txt;
                pageQuality = qCheck;
              }
              sessionStats.totalApiMs += callMs;
              break;
            }
            lastErr = `Empty response (${finishReason}) from ${modelToUse}`;
            console.warn(`  [Retry ${attempt}/${MAX_RETRIES}] ${vol.bookSlug} v${vol.volumeNumber} p.${pageNo}: ${lastErr}`);
            if (attempt < MAX_RETRIES) await sleep(attempt * 8000);
            continue;
          }

          if (res.status === 429 && res.json) {
            const q = parseGemini429(res.json);
            const isDailyByDelay = q.retryDelayMs >= 300000;
            if (q.kind === "daily" || isDailyByDelay) {
              if (q.quotaValue) limits.rpd = q.quotaValue;
              limits.rpdSource = q.quotaId || "observed-from-429-QuotaFailure";
              console.log(
                `\n[STOP] Daily free-tier limit reached (${limits.rpd || "quota"} requests/day | quotaId=${q.quotaId}). ${sanitize(q.message, apiKey)}`
              );
              stopReason = "daily_limit_reached";
              lastCursor = { bookSlug: vol.bookSlug, volumeNumber: vol.volumeNumber, nextPage: pageNo };
              computeAndSaveProgress({ volumes, limits, sessionStats, lastCursor, failedPages, lowQualityPages, status: stopReason });
              break outer;
            }
            if (q.kind === "minute" && q.quotaValue) {
              limits.rpm = q.quotaValue;
              limits.rpmSource = `observed-from-429 (${q.quotaId})`;
            }
            const waitMs = Math.max(q.retryDelayMs, 15000);
            lastErr = `HTTP 429 (${q.kind} | ${q.quotaId || "rate"} | limit=${q.quotaValue ?? "?"}): waiting ${Math.round(waitMs / 1000)}s`;
            console.warn(`  [Retry ${attempt}/${MAX_RETRIES}] p.${pageNo}: ${lastErr}`);
            if (attempt < MAX_RETRIES) await sleep(waitMs);
            continue;
          }

          lastErr = `HTTP ${res.status}: ${res.rawText.slice(0, 180)}`;
          console.warn(`  [Retry ${attempt}/${MAX_RETRIES}] p.${pageNo} (${modelToUse}): ${lastErr}`);
          if (attempt < MAX_RETRIES) await sleep(attempt * 10000);
        }

        if (pageText !== null) {
          rowMap.set(pageNo, pageText);
          for (let fi = failedPages.length - 1; fi >= 0; fi--) {
            const fp = failedPages[fi];
            if (fp.bookSlug === vol.bookSlug && fp.volumeNumber === vol.volumeNumber && fp.page === pageNo) {
              failedPages.splice(fi, 1);
            }
          }
          for (let li = lowQualityPages.length - 1; li >= 0; li--) {
            const lp = lowQualityPages[li];
            if (lp.bookSlug === vol.bookSlug && lp.volumeNumber === vol.volumeNumber && lp.page === pageNo) {
              lowQualityPages.splice(li, 1);
            }
          }
          if (pageQuality && pageQuality.lowQuality) {
            lowQualityPages.push({
              bookSlug: vol.bookSlug,
              volumeNumber: vol.volumeNumber,
              page: pageNo,
              quality: "low",
              reasons: pageQuality.reasons
            });
          }
          const orderedRows = Array.from(rowMap.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([p, t]) => ({ page: p, text: t }));
          atomicWriteJson(vol.outPath, orderedRows);

          sessionStats.completedCount += 1;
          lastCursor = {
            bookSlug: vol.bookSlug,
            volumeNumber: vol.volumeNumber,
            lastCompletedPage: pageNo,
            nextPage: pageNo < vol.totalPages ? pageNo + 1 : null
          };
          const prog = computeAndSaveProgress({
            volumes,
            limits,
            sessionStats,
            lastCursor,
            failedPages,
            lowQualityPages,
            status: "running"
          });
          console.log(
            `  [OK] ${vol.bookSlug} v${vol.volumeNumber} p.${pageNo}/${vol.totalPages} (${pageText.length} chars | quality=${pageQuality ? pageQuality.quality : "good"}) | Done total: ${prog.totals.pagesDone}/${prog.totals.totalPages}`
          );
        } else {
          console.error(`  [FAIL] ${vol.bookSlug} v${vol.volumeNumber} p.${pageNo} after ${MAX_RETRIES} retries: ${lastErr}`);
          const existingIdx = failedPages.findIndex(
            (fp) => fp.bookSlug === vol.bookSlug && fp.volumeNumber === vol.volumeNumber && fp.page === pageNo
          );
          const rec = { bookSlug: vol.bookSlug, volumeNumber: vol.volumeNumber, page: pageNo, reason: lastErr };
          if (existingIdx >= 0) failedPages[existingIdx] = rec;
          else failedPages.push(rec);
        }
      }
    }

    const finalProg = computeAndSaveProgress({
      volumes,
      limits,
      sessionStats,
      lastCursor,
      failedPages,
      lowQualityPages,
      status: stopReason
    });
    console.log("\n=== OCR SESSION SUMMARY ===");
    console.log(JSON.stringify(finalProg.totals, null, 2));
    console.log("Status:", finalProg.status, "| Next cursor:", JSON.stringify(finalProg.current));
  } finally {
    worker.close();
  }
}

main().catch((err) => {
  console.error("Fatal OCR error:", err.message);
  process.exit(1);
});

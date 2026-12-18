"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT_DIR = path.resolve(__dirname, "..");

/**
 * Load key=value pairs from local .env when not already set in process.env.
 * Safe no-op on Vercel where environment variables are injected natively.
 */
function loadLocalEnv(rootDir) {
  const envPath = path.join(rootDir, ".env");
  if (!fs.existsSync(envPath)) return;
  try {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch (_ignore) {}
}

/**
 * Resolve runtime configuration from environment variables with safe local & Vercel defaults.
 * @param {object} [overrides]
 */
function createConfig(overrides = {}) {
  loadLocalEnv(ROOT_DIR);

  const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const defaultDataDir = isVercel ? path.join(os.tmpdir(), "sirah-tarikh-data") : path.join(ROOT_DIR, "data");
  const dataDir = overrides.dataDir || process.env.DATA_DIR || defaultDataDir;
  const dbPath = overrides.dbPath || process.env.DB_PATH || path.join(dataDir, "store.json");
  const rawPdfBase = overrides.pdfBaseUrl !== undefined ? overrides.pdfBaseUrl : process.env.PDF_BASE_URL;
  const pdfBaseUrl = String(rawPdfBase || "/books").trim().replace(/\/+$/, "") || "/books";

  return {
    rootDir: ROOT_DIR,
    isVercel,
    host: overrides.host || process.env.HOST || "127.0.0.1",
    port: Number(overrides.port !== undefined ? overrides.port : process.env.PORT || 3000),
    dataDir,
    dbPath,
    pdfBaseUrl,
    sessionCookieName: "st_session",
    guestCookieName: "st_guest",
    sessionSecret:
      overrides.sessionSecret ||
      process.env.SESSION_SECRET ||
      crypto.createHash("sha256").update(ROOT_DIR + "::sirah_tarikh_local_secret").digest("hex"),
    sessionTtlMs: 1000 * 60 * 60 * 24 * 14, // 14 days
    maxBodyBytes: 1024 * 1024 // 1 MB
  };
}

module.exports = { createConfig };

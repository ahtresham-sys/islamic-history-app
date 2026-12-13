"use strict";

const path = require("node:path");
const crypto = require("node:crypto");

const ROOT_DIR = path.resolve(__dirname, "..");

/**
 * Resolve runtime configuration from environment variables with safe local defaults.
 * @param {object} [overrides]
 */
function createConfig(overrides = {}) {
  const dataDir = overrides.dataDir || process.env.DATA_DIR || path.join(ROOT_DIR, "data");
  const dbPath = overrides.dbPath || process.env.DB_PATH || path.join(dataDir, "store.json");

  return {
    rootDir: ROOT_DIR,
    host: overrides.host || process.env.HOST || "127.0.0.1",
    port: Number(overrides.port !== undefined ? overrides.port : process.env.PORT || 3000),
    dataDir,
    dbPath,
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

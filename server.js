"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");

const { createConfig } = require("./src/config");
const { JsonStore } = require("./src/db/jsonStore");
const { AuthService } = require("./src/services/authService");
const { CatalogService } = require("./src/services/catalogService");
const { MIME_TYPES, applySecurityHeaders, sendError } = require("./src/middleware/httpHelpers");
const { createApiRouter } = require("./src/routes/apiRouter");

const PUBLIC_FILES = new Set(["/index.html"]);
const PUBLIC_PREFIXES = ["/css/", "/js/", "/images/"];

function isAllowedPublicPath(pathname) {
  if (PUBLIC_FILES.has(pathname)) return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function serveStaticAsset(rootDir, pathname, res) {
  let mappedPath = pathname;
  if (mappedPath === "/") mappedPath = "/index.html";
  else if (mappedPath === "/favicon.ico") mappedPath = "/images/favicon.svg";

  const normalized = path.posix.normalize(mappedPath);
  if (normalized.includes("..") || !isAllowedPublicPath(normalized)) {
    return sendError(res, 404, "Resource not found.");
  }

  const relativePath = normalized.slice(1);
  const fullPath = path.resolve(rootDir, relativePath);
  if (!fullPath.startsWith(rootDir + path.sep)) {
    return sendError(res, 403, "Access denied.");
  }

  fs.stat(fullPath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      return sendError(res, 404, "File not found.");
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stats.size,
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600"
    });

    const stream = fs.createReadStream(fullPath);
    stream.on("error", () => {
      if (!res.headersSent) sendError(res, 500, "Failed to read static asset.");
      else res.destroy();
    });
    stream.pipe(res);
  });
}

/**
 * Create request handler function (req, res) compatible with both http.createServer and Vercel serverless.
 */
function createAppContext(overrides = {}) {
  const config = createConfig(overrides);
  const store = new JsonStore(config.dbPath);
  const auth = new AuthService(store, config);
  const catalog = new CatalogService(config.rootDir, config.sessionSecret);
  const handleApi = createApiRouter({ config, store, auth, catalog });

  async function requestHandler(req, res) {
    applySecurityHeaders(res);

    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    } catch (_err) {
      return sendError(res, 400, "Invalid request URL.");
    }

    if (parsedUrl.pathname.startsWith("/api/")) {
      return handleApi(req, res, parsedUrl);
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      return sendError(res, 405, "Method not allowed.");
    }

    return serveStaticAsset(config.rootDir, parsedUrl.pathname, res);
  }

  return { requestHandler, config, store, auth, catalog };
}

/**
 * Create configured HTTP server and backing full-stack services for local Node runs.
 */
function createAppServer(overrides = {}) {
  const ctx = createAppContext(overrides);
  const server = http.createServer(ctx.requestHandler);
  return { server, app: ctx.requestHandler, ...ctx };
}

let cachedHandler = null;
/**
 * Serverless / Express-style callable request handler exported for Vercel & tooling.
 */
function app(req, res) {
  if (!cachedHandler) {
    cachedHandler = createAppContext().requestHandler;
  }
  return cachedHandler(req, res);
}

app.createAppServer = createAppServer;
app.createAppContext = createAppContext;

if (require.main === module) {
  const { server, config, catalog } = createAppServer();
  const summary = catalog.getSummary();

  server.listen(config.port, config.host, () => {
    console.log("");
    console.log("  ==============================================================");
    console.log("   Sirah & Tarikh — Full-Stack Node.js Encyclopedia Server");
    console.log("  ==============================================================");
    console.log(`   URL:      http://${config.host}:${config.port}`);
    console.log(`   API:      http://${config.host}:${config.port}/api/health`);
    console.log(
      `   Catalog:  ${summary.totalSeerahChapters} Seerah | ${summary.totalWars} Wars | ${summary.totalFigures} Figures | ${summary.totalEras} Eras`
    );
    console.log(`   Database: ${config.dbPath}`);
    console.log("  ==============================================================");
    console.log("");
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

module.exports = app;

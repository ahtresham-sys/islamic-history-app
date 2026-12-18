"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");

const { createConfig } = require("./src/config");
const { JsonStore } = require("./src/db/jsonStore");
const { AuthService } = require("./src/services/authService");
const { CatalogService } = require("./src/services/catalogService");
const { BooksService } = require("./src/services/booksService");
const { SearchIndexService } = require("./src/services/searchIndexService");
const { MIME_TYPES, applySecurityHeaders, sendError } = require("./src/middleware/httpHelpers");
const { createApiRouter } = require("./src/routes/apiRouter");

const PUBLIC_FILES = new Set(["/index.html"]);
const PUBLIC_PREFIXES = ["/css/", "/js/", "/images/", "/books/"];

function isAllowedPublicPath(pathname) {
  if (PUBLIC_FILES.has(pathname)) return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function serveStaticAsset(rootDir, parsedUrl, req, res) {
  let mappedPath = parsedUrl.pathname || "/";
  if (mappedPath === "/") mappedPath = "/index.html";
  else if (mappedPath === "/favicon.ico") mappedPath = "/images/favicon.svg";

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(mappedPath);
  } catch (_err) {
    return sendError(res, 400, "Malformed asset path.");
  }

  const normalized = path.posix.normalize(decodedPath);
  if (normalized.includes("..") || !isAllowedPublicPath(normalized)) {
    return sendError(res, 404, "Resource not found.");
  }

  const relativePath = normalized.startsWith("/books/")
    ? path.join("public", normalized.slice(1))
    : normalized.slice(1);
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
    const isPdf = ext === ".pdf";
    const forceDownload = parsedUrl.searchParams && parsedUrl.searchParams.get("download") === "1";

    const baseHeaders = {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600"
    };
    if (isPdf) {
      const rawName = path.basename(fullPath).replace(/"/g, "");
      const asciiName = rawName.replace(/[^\x20-\x7E]/g, "_");
      const encodedName = encodeURIComponent(rawName);
      baseHeaders["Content-Disposition"] =
        `${forceDownload ? "attachment" : "inline"}; filename="${asciiName}"; filename*=UTF-8''${encodedName}`;
    }

    if (req.method === "HEAD") {
      res.writeHead(200, { ...baseHeaders, "Content-Length": stats.size });
      return res.end();
    }

    const rangeHeader = req.headers.range;
    if (rangeHeader && stats.size > 0) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (!match) {
        res.writeHead(416, { "Content-Range": `bytes */${stats.size}` });
        return res.end();
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), stats.size - 1) : stats.size - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= stats.size) {
        res.writeHead(416, { "Content-Range": `bytes */${stats.size}` });
        return res.end();
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        ...baseHeaders,
        "Content-Range": `bytes ${start}-${end}/${stats.size}`,
        "Content-Length": chunkSize
      });
      const stream = fs.createReadStream(fullPath, { start, end });
      stream.on("error", () => {
        if (!res.headersSent) sendError(res, 500, "Failed to read asset range.");
        else res.destroy();
      });
      return stream.pipe(res);
    }

    res.writeHead(200, {
      ...baseHeaders,
      "Content-Length": stats.size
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
  const books = new BooksService(config.rootDir, { pdfBaseUrl: config.pdfBaseUrl });
  const searchIndex = new SearchIndexService(config.rootDir, books);
  const handleApi = createApiRouter({ config, store, auth, catalog, books, searchIndex });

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

    return serveStaticAsset(config.rootDir, parsedUrl, req, res);
  }

  return { requestHandler, config, store, auth, catalog, books };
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

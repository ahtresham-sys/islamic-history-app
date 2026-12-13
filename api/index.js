"use strict";

const { URL } = require("node:url");
const app = require("../server");

/**
 * Vercel Serverless Function entrypoint wrapping the Node.js application handler.
 * Restores original path if forwarded via rewrite query parameter.
 */
module.exports = (req, res) => {
  try {
    const parsed = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const rewrittenPath = parsed.searchParams.get("__path");
    if (rewrittenPath) {
      parsed.searchParams.delete("__path");
      const qs = parsed.searchParams.toString();
      req.url = qs ? `${rewrittenPath}?${qs}` : rewrittenPath;
    }
  } catch (_ignore) {}

  return app(req, res);
};

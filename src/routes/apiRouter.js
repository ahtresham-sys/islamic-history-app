"use strict";

const { sendJson, sendError, parseCookies, serializeCookie, parseJsonBody } = require("../middleware/httpHelpers");

/**
 * Create REST API request handler for /api/* routes.
 */
function createApiRouter({ config, store, auth, catalog, books, searchIndex }) {
  function resolveSession(req) {
    const cookies = parseCookies(req);
    const sessionToken = cookies[config.sessionCookieName];
    const user = sessionToken ? auth.getUserFromSessionToken(sessionToken) : null;

    if (user) {
      return { user, ownerKey: `user:${user.id}`, newGuestCookie: null };
    }

    let guestId = cookies[config.guestCookieName];
    let newGuestCookie = null;
    if (!guestId || !/^[a-zA-Z0-9_-]{8,48}$/.test(guestId)) {
      guestId = auth.createGuestId();
      newGuestCookie = serializeCookie(config.guestCookieName, guestId, {
        maxAgeSeconds: 60 * 60 * 24 * 90,
        httpOnly: true
      });
    }

    return { user: null, ownerKey: `guest:${guestId}`, newGuestCookie };
  }

  function withGuestCookie(session, extraHeaders = {}) {
    if (!session.newGuestCookie) return extraHeaders;
    const existing = extraHeaders["Set-Cookie"];
    if (!existing) return { ...extraHeaders, "Set-Cookie": session.newGuestCookie };
    return {
      ...extraHeaders,
      "Set-Cookie": Array.isArray(existing) ? [...existing, session.newGuestCookie] : [existing, session.newGuestCookie]
    };
  }

  return async function handleApiRequest(req, res, parsedUrl) {
    const pathname = parsedUrl.pathname;
    const method = req.method.toUpperCase();
    const session = resolveSession(req);
    const lang = parsedUrl.searchParams.get("lang") === "ur" ? "ur" : "en";

    try {
      // 1. Health & Telemetry
      if (method === "GET" && pathname === "/api/health") {
        return sendJson(res, 200, {
          ok: true,
          service: "sirah-tarikh-fullstack",
          uptimeSeconds: Math.round(process.uptime()),
          catalog: catalog.getSummary(),
          authenticated: Boolean(session.user),
          timestamp: new Date().toISOString()
        });
      }

      // 2. Catalog Summary & Collections
      if (method === "GET" && pathname === "/api/catalog/summary") {
        return sendJson(res, 200, { ok: true, summary: catalog.getSummary() });
      }

      if (method === "GET" && pathname.startsWith("/api/catalog/")) {
        const segments = pathname.replace("/api/catalog/", "").split("/").filter(Boolean);
        if (segments.length === 1) {
          const items = catalog.listItems(segments[0], {
            period: parsedUrl.searchParams.get("period"),
            category: parsedUrl.searchParams.get("category"),
            warPeriod: parsedUrl.searchParams.get("warPeriod"),
            lineage: parsedUrl.searchParams.get("lineage"),
            lang
          });
          if (!items) return sendError(res, 404, `Unknown catalog collection: ${segments[0]}`);
          return sendJson(res, 200, { ok: true, count: items.length, items });
        }
        if (segments.length === 2) {
          const item = catalog.getItemDetail(segments[0], decodeURIComponent(segments[1]), lang);
          if (!item) return sendError(res, 404, "Requested item was not found.");
          return sendJson(res, 200, { ok: true, item });
        }
      }

      // 3. Full-Text Bilingual Search + Analytics
      if (method === "GET" && pathname === "/api/search") {
        const q = parsedUrl.searchParams.get("q") || "";
        const limit = parsedUrl.searchParams.get("limit") || "15";
        const results = catalog.searchCatalog(q, lang, limit);
        if (q.trim().length >= 2) {
          await store.recordSearchTerm(q);
        }
        return sendJson(res, 200, { ok: true, query: q, count: results.length, results });
      }

      if (method === "GET" && pathname === "/api/analytics/popular") {
        return sendJson(res, 200, {
          ok: true,
          trending: store.getTrendingSearches(8)
        });
      }

      // 3B. Islamic History Books PDF Library & Live Volume Verification
      if (books && method === "GET" && pathname === "/api/books") {
        const list = books.listBooks();
        return sendJson(res, 200, { ok: true, pdfBaseUrl: books.pdfBaseUrl, books: list });
      }

      if (books && method === "GET" && pathname === "/api/books/search") {
        const q = parsedUrl.searchParams.get("q") || "";
        const results = books.searchBooks(q, lang);
        return sendJson(res, 200, { ok: true, query: q, count: results.length, results });
      }

      if (searchIndex && method === "GET" && pathname === "/api/book-search/status") {
        return sendJson(res, 200, { ok: true, stats: searchIndex.getPublicStats() });
      }

      if (searchIndex && method === "POST" && pathname === "/api/book-search/reload") {
        const stats = searchIndex.reload();
        return sendJson(res, 200, { ok: true, stats });
      }

      if (searchIndex && method === "GET" && pathname === "/api/book-search") {
        const q = parsedUrl.searchParams.get("q") || "";
        const bookId = parsedUrl.searchParams.get("bookId") || "all";
        const volume = parsedUrl.searchParams.get("volume") ? Number(parsedUrl.searchParams.get("volume")) : null;
        const limit = parsedUrl.searchParams.get("limit") || "30";
        if (q.trim().length >= 2) {
          await store.recordSearchTerm(q);
        }
        const searchPayload = searchIndex.search(q, { bookId, volumeNumber: volume, limit });
        return sendJson(res, 200, { ok: true, ...searchPayload });
      }

      if (books && method === "GET" && pathname.startsWith("/api/books/")) {
        const bookId = decodeURIComponent(pathname.replace("/api/books/", "")).replace(/\/$/, "");
        const book = books.getBook(bookId);
        if (!book) return sendError(res, 404, "Requested book was not found.");
        return sendJson(res, 200, { ok: true, book });
      }

      // 4. Authentication Routes
      if (method === "GET" && pathname === "/api/auth/me") {
        return sendJson(
          res,
          200,
          { ok: true, user: session.user, mode: session.user ? "account" : "guest" },
          withGuestCookie(session)
        );
      }

      if (method === "POST" && pathname === "/api/auth/register") {
        const body = await parseJsonBody(req, config.maxBodyBytes);
        const result = await auth.register({
          name: body.name,
          email: body.email,
          password: body.password,
          guestOwnerKey: session.ownerKey
        });
        if (result.error) return sendError(res, result.status, result.error);

        const cookie = serializeCookie(config.sessionCookieName, result.token, {
          maxAgeSeconds: config.sessionTtlMs / 1000,
          httpOnly: true
        });
        return sendJson(
          res,
          201,
          { ok: true, user: result.user },
          { "Set-Cookie": cookie }
        );
      }

      if (method === "POST" && pathname === "/api/auth/login") {
        const body = await parseJsonBody(req, config.maxBodyBytes);
        const result = auth.login({ email: body.email, password: body.password });
        if (result.error) return sendError(res, result.status, result.error);

        const cookie = serializeCookie(config.sessionCookieName, result.token, {
          maxAgeSeconds: config.sessionTtlMs / 1000,
          httpOnly: true
        });
        return sendJson(
          res,
          200,
          { ok: true, user: result.user },
          { "Set-Cookie": cookie }
        );
      }

      if (method === "POST" && pathname === "/api/auth/logout") {
        const expired = serializeCookie(config.sessionCookieName, "", {
          maxAgeSeconds: 0,
          httpOnly: true
        });
        return sendJson(res, 200, { ok: true }, { "Set-Cookie": expired });
      }

      // 5. Study State (Synced Bookmarks, Read Progress, UI Preferences)
      if (method === "GET" && pathname === "/api/study/state") {
        const state = store.getWorkspace(session.ownerKey);
        return sendJson(res, 200, { ok: true, state }, withGuestCookie(session));
      }

      if (method === "PUT" && pathname === "/api/study/state") {
        const body = await parseJsonBody(req, config.maxBodyBytes);
        const updated = await store.updateWorkspace(session.ownerKey, body);
        return sendJson(res, 200, { ok: true, state: updated }, withGuestCookie(session));
      }

      // 6. Personal Study Notes (CRUD)
      if (method === "GET" && pathname === "/api/notes") {
        const kind = parsedUrl.searchParams.get("kind") || undefined;
        const itemId = parsedUrl.searchParams.get("id") || undefined;
        const notes = store.getNotes(session.ownerKey, { kind, itemId });
        return sendJson(res, 200, { ok: true, notes }, withGuestCookie(session));
      }

      if (method === "POST" && pathname === "/api/notes") {
        const body = await parseJsonBody(req, config.maxBodyBytes);
        const cleanBody = String(body.body || "").trim();
        if (!body.kind || !body.itemId || cleanBody.length < 2) {
          return sendError(res, 400, "Note requires kind, itemId, and non-empty reflection text.");
        }
        const note = await store.addNote(session.ownerKey, {
          kind: String(body.kind),
          itemId: String(body.itemId),
          itemTitle: body.itemTitle,
          body: cleanBody
        });
        return sendJson(res, 201, { ok: true, note }, withGuestCookie(session));
      }

      if (method === "DELETE" && pathname.startsWith("/api/notes/")) {
        const noteId = decodeURIComponent(pathname.replace("/api/notes/", ""));
        const removed = await store.deleteNote(session.ownerKey, noteId);
        if (!removed) return sendError(res, 404, "Note not found.");
        return sendJson(res, 200, { ok: true, deletedId: noteId });
      }

      // 7. Dynamic Interactive Quiz API
      if (method === "GET" && pathname === "/api/quiz/questions") {
        const topic = parsedUrl.searchParams.get("topic") || "all";
        const count = parsedUrl.searchParams.get("count") || "5";
        const quiz = catalog.generateQuiz({ topic, lang, count });
        return sendJson(res, 200, { ok: true, quiz }, withGuestCookie(session));
      }

      if (method === "POST" && pathname === "/api/quiz/submit") {
        const body = await parseJsonBody(req, config.maxBodyBytes);
        const graded = catalog.gradeQuiz(body.challengeToken, body.answers || {});
        if (graded.error) return sendError(res, graded.status || 400, graded.error);

        const attempt = await store.addQuizAttempt(session.ownerKey, graded);
        return sendJson(
          res,
          200,
          { ok: true, attempt, results: graded.results },
          withGuestCookie(session)
        );
      }

      if (method === "GET" && pathname === "/api/quiz/history") {
        const history = store.getQuizHistory(session.ownerKey, 15);
        return sendJson(res, 200, { ok: true, history }, withGuestCookie(session));
      }

      return sendError(res, 404, `API endpoint not found: ${method} ${pathname}`);
    } catch (err) {
      return sendError(res, err.status || 500, err.message || "Internal server error.");
    }
  };
}

module.exports = { createApiRouter };

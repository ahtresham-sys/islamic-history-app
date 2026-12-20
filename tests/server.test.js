"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { createAppServer } = require("../server");

function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sirah-tarikh-test-"));
  const { server } = createAppServer({
    port: 0,
    host: "127.0.0.1",
    dataDir: tmpDir,
    dbPath: path.join(tmpDir, "store.json"),
    sessionSecret: "test_secret_key_for_integration_suite"
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${address.port}`,
        close: () =>
          new Promise((done) => {
            server.close(() => {
              fs.rmSync(tmpDir, { recursive: true, force: true });
              done();
            });
          })
      });
    });
  });
}

test("Full-stack Node.js server API, Auth, Study Sync, Notes, Search & Quiz", async (t) => {
  const srv = await startTestServer();
  t.after(() => srv.close());

  let cookieJar = "";
  const request = async (pathname, options = {}) => {
    const headers = { ...(options.headers || {}) };
    if (cookieJar) headers.Cookie = cookieJar;
    if (options.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(`${srv.baseUrl}${pathname}`, { ...options, headers });
    const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    if (setCookie.length > 0) {
      const merged = new Map();
      if (cookieJar) {
        for (const pair of cookieJar.split("; ")) {
          const [k, ...v] = pair.split("=");
          if (k) merged.set(k, v.join("="));
        }
      }
      for (const raw of setCookie) {
        const first = raw.split(";")[0];
        const eq = first.indexOf("=");
        if (eq > 0) {
          const k = first.slice(0, eq);
          const v = first.slice(eq + 1);
          if (!v) merged.delete(k);
          else merged.set(k, v);
        }
      }
      cookieJar = Array.from(merged.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch (_e) {}
    return { status: res.status, text, json };
  };

  await t.test("GET /api/health returns complete catalog counts", async () => {
    const res = await request("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.json.ok, true);
    assert.equal(res.json.catalog.totalSeerahChapters, 15);
    assert.equal(res.json.catalog.totalWars, 18);
    assert.equal(res.json.catalog.totalFigures, 70);
    assert.equal(res.json.catalog.totalEras, 8);
    assert.equal(res.json.catalog.totalHadith, 24);
  });

  await t.test("Static security check blocks server.js and data/ files", async () => {
    const blockedServer = await request("/server.js");
    assert.equal(blockedServer.status, 404);
    const blockedPkg = await request("/package.json");
    assert.equal(blockedPkg.status, 404);
    const allowedHtml = await request("/");
    assert.equal(allowedHtml.status, 200);
    assert.match(allowedHtml.text, /Sirah &amp; Tarikh/);
  });

  await t.test("Bilingual search finds Badr in English and Urdu", async () => {
    const enRes = await request("/api/search?q=Badr&lang=en");
    assert.equal(enRes.status, 200);
    assert.ok(enRes.json.count >= 1);
    assert.ok(enRes.json.results.some((r) => r.id === "war-01-badr"));

    const urRes = await request("/api/search?q=" + encodeURIComponent("بدر") + "&lang=ur");
    assert.equal(urRes.status, 200);
    assert.ok(urRes.json.count >= 1);
  });

  await t.test("Auth registration, synced progress, and notes CRUD", async () => {
    const reg = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Tariq Student",
        email: "tariq@example.com",
        password: "password123"
      })
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.json.user.email, "tariq@example.com");

    const me = await request("/api/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.json.mode, "account");

    const sync = await request("/api/study/state", {
      method: "PUT",
      body: JSON.stringify({
        bookmarks: ["war:war-01-badr", "figure:abu-bakr-al-siddiq"],
        readItems: ["seerah:seerah-01-birth"],
        lang: "ur"
      })
    });
    assert.equal(sync.status, 200);
    assert.equal(sync.json.state.bookmarks.length, 2);
    assert.equal(sync.json.state.lang, "ur");

    const createdNote = await request("/api/notes", {
      method: "POST",
      body: JSON.stringify({
        kind: "war",
        itemId: "war-01-badr",
        itemTitle: "Battle of Badr",
        body: "Important lesson on consultation (Shura) before the wells of Badr."
      })
    });
    assert.equal(createdNote.status, 201);
    const noteId = createdNote.json.note.noteId;

    const listNotes = await request("/api/notes?kind=war&id=war-01-badr");
    assert.equal(listNotes.status, 200);
    assert.equal(listNotes.json.notes.length, 1);

    const delNote = await request(`/api/notes/${noteId}`, { method: "DELETE" });
    assert.equal(delNote.status, 200);
  });

  await t.test("Interactive Quiz generation and server-side grading", async () => {
    const qRes = await request("/api/quiz/questions?topic=wars&lang=en&count=4");
    assert.equal(qRes.status, 200);
    assert.equal(qRes.json.quiz.questions.length, 4);

    const answers = {};
    for (const q of qRes.json.quiz.questions) {
      answers[q.qid] = q.options[0].id;
    }

    const submit = await request("/api/quiz/submit", {
      method: "POST",
      body: JSON.stringify({
        challengeToken: qRes.json.quiz.challengeToken,
        answers
      })
    });
    assert.equal(submit.status, 200);
    assert.equal(submit.json.attempt.total, 4);

    const hist = await request("/api/quiz/history");
    assert.equal(hist.status, 200);
    assert.ok(hist.json.history.length >= 1);
  });

  await t.test("Vercel serverless handler exports & /tmp data dir configuration", () => {
    const appHandler = require("../server");
    const vercelEntry = require("../api/index");
    const { createConfig } = require("../src/config");
    assert.equal(typeof appHandler, "function");
    assert.equal(typeof appHandler.createAppServer, "function");
    assert.equal(typeof vercelEntry, "function");

    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = "1";
    try {
      const cfg = createConfig();
      assert.equal(cfg.isVercel, true);
      assert.ok(cfg.dataDir.startsWith(os.tmpdir()));
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
    }
  });

  await t.test("Islamic History Books API reports real folder availability without fake PDFs", async () => {
    const res = await request("/api/books");
    assert.equal(res.status, 200);
    assert.equal(res.json.ok, true);
    assert.equal(res.json.books.length, 2);

    const tarikh = res.json.books.find((b) => b.id === "tarikh-ibn-kaseer");
    const usad = res.json.books.find((b) => b.id === "usad-ul-ghabah");
    assert.ok(tarikh);
    assert.ok(usad);
    assert.equal(tarikh.availableCount, 16);
    assert.equal(tarikh.volumes.length, 16);
    assert.equal(usad.availableCount, 2);
    assert.equal(usad.volumes.length, 2);
    assert.match(usad.volumes[0].titleUr, /حصہ 1/);
    assert.match(usad.volumes[1].titleUr, /حصہ 2/);

    const search = await request("/api/books/search?q=Tarikh&lang=en");
    assert.equal(search.status, 200);
    assert.ok(search.json.count >= 1);

    const bsStatus = await request("/api/book-search/status");
    assert.equal(bsStatus.status, 200);
    assert.equal(bsStatus.json.ok, true);
    assert.equal(bsStatus.text.includes("book-search-index.json"), false);
    assert.equal(bsStatus.text.includes("public\\books"), false);

    const bsQuery = await request("/api/book-search?q=" + encodeURIComponent("Battle of Badr"));
    assert.equal(bsQuery.status, 200);
    assert.equal(bsQuery.json.ok, true);
    assert.equal(bsQuery.text.includes("book-search-index.json"), false);
  });

  await t.test("PDF_BASE_URL rewrites volume URLs and works with manifest fallback without local PDFs", () => {
    const { BooksService } = require("../src/services/booksService");
    const { createConfig } = require("../src/config");

    const prev = process.env.PDF_BASE_URL;
    process.env.PDF_BASE_URL = "https://cdn.example.com/books/";
    try {
      const cfg = createConfig();
      assert.equal(cfg.pdfBaseUrl, "https://cdn.example.com/books");

      // Simulate Vercel directory containing js/data/books.js and public/books/manifest.json without PDF binaries
      const simDir = fs.mkdtempSync(path.join(os.tmpdir(), "vercel-books-sim-"));
      try {
        fs.mkdirSync(path.join(simDir, "js", "data"), { recursive: true });
        fs.mkdirSync(path.join(simDir, "public", "books", "tarikh-ibn-kaseer"), { recursive: true });
        fs.mkdirSync(path.join(simDir, "public", "books", "usad-ul-ghabah"), { recursive: true });
        fs.copyFileSync(path.join(process.cwd(), "js", "data", "books.js"), path.join(simDir, "js", "data", "books.js"));
        fs.copyFileSync(path.join(process.cwd(), "public", "books", "manifest.json"), path.join(simDir, "public", "books", "manifest.json"));

        const svc = new BooksService(simDir, { pdfBaseUrl: cfg.pdfBaseUrl });
        const list = svc.listBooks();
        const tarikh = list.find((b) => b.id === "tarikh-ibn-kaseer");
        const usad = list.find((b) => b.id === "usad-ul-ghabah");
        assert.equal(tarikh.availableCount, 16);
        assert.equal(
          tarikh.volumes[0].fileUrl,
          "https://cdn.example.com/books/tarikh-ibn-kaseer/Tarikh%20Ibn%20e%20Kaseer%201.pdf"
        );
        assert.equal(usad.availableCount, 2);
        assert.equal(usad.volumes.length, 2);
        assert.ok(usad.volumes[0].fileUrl.startsWith("https://cdn.example.com/books/usad-ul-ghabah/"));
      } finally {
        fs.rmSync(simDir, { recursive: true, force: true });
      }
    } finally {
      if (prev === undefined) delete process.env.PDF_BASE_URL;
      else process.env.PDF_BASE_URL = prev;
    }
  });
});

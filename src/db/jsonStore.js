"use strict";

const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_STORE = () => ({
  meta: {
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  users: [],
  workspaces: {},
  notes: [],
  quizAttempts: [],
  searchStats: {}
});

/**
 * Lightweight persistent JSON document database with serialized atomic writes.
 */
class JsonStore {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.memoryOnly = false;
    this.writeQueue = Promise.resolve();
    this.data = this._loadOrInit();
  }

  _loadOrInit() {
    try {
      const dir = path.dirname(this.dbPath);
      fs.mkdirSync(dir, { recursive: true });

      if (!fs.existsSync(this.dbPath)) {
        const initial = DEFAULT_STORE();
        this._writeSync(initial);
        return initial;
      }

      const raw = fs.readFileSync(this.dbPath, "utf8");
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_STORE(),
        ...parsed,
        workspaces: parsed.workspaces || {},
        users: Array.isArray(parsed.users) ? parsed.users : [],
        notes: Array.isArray(parsed.notes) ? parsed.notes : [],
        quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
        searchStats: parsed.searchStats || {}
      };
    } catch (_err) {
      const fresh = DEFAULT_STORE();
      try {
        if (fs.existsSync(this.dbPath)) {
          fs.copyFileSync(this.dbPath, `${this.dbPath}.corrupt.${Date.now()}.bak`);
        }
        this._writeSync(fresh);
      } catch (_fsErr) {
        this.memoryOnly = true;
      }
      return fresh;
    }
  }

  _writeSync(snapshot) {
    const tmpPath = `${this.dbPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), "utf8");
    fs.renameSync(tmpPath, this.dbPath);
  }

  /**
   * Persist current in-memory state safely via sequential queue.
   */
  flush() {
    this.data.meta.updatedAt = new Date().toISOString();
    if (this.memoryOnly) return Promise.resolve();
    const snapshot = JSON.stringify(this.data, null, 2);
    this.writeQueue = this.writeQueue.then(async () => {
      try {
        const tmpPath = `${this.dbPath}.${process.pid}.${Date.now()}.tmp`;
        await fs.promises.writeFile(tmpPath, snapshot, "utf8");
        await fs.promises.rename(tmpPath, this.dbPath);
      } catch (_err) {
        this.memoryOnly = true;
      }
    });
    return this.writeQueue;
  }

  getWorkspace(ownerKey) {
    if (!this.data.workspaces[ownerKey]) {
      this.data.workspaces[ownerKey] = {
        bookmarks: [],
        readItems: [],
        bookProgress: { lastBookId: null, lastVolumeNumber: null, lastPage: 1, volumes: {} },
        lang: "en",
        theme: "light",
        fontSize: "md",
        updatedAt: new Date().toISOString()
      };
    } else if (!this.data.workspaces[ownerKey].bookProgress) {
      this.data.workspaces[ownerKey].bookProgress = {
        lastBookId: null,
        lastVolumeNumber: null,
        lastPage: 1,
        volumes: {}
      };
    }
    return this.data.workspaces[ownerKey];
  }

  async updateWorkspace(ownerKey, patch) {
    const ws = this.getWorkspace(ownerKey);
    if (Array.isArray(patch.bookmarks)) {
      ws.bookmarks = Array.from(new Set(patch.bookmarks.map(String))).slice(0, 500);
    }
    if (Array.isArray(patch.readItems)) {
      ws.readItems = Array.from(new Set(patch.readItems.map(String))).slice(0, 500);
    }
    if (patch.bookProgress && typeof patch.bookProgress === "object") {
      const bp = patch.bookProgress;
      const current = ws.bookProgress || { lastBookId: null, lastVolumeNumber: null, lastPage: 1, volumes: {} };
      const mergedVolumes = { ...(current.volumes || {}) };
      if (bp.volumes && typeof bp.volumes === "object") {
        for (const [volKey, rec] of Object.entries(bp.volumes)) {
          if (!rec || typeof rec !== "object") continue;
          const cleanKey = String(volKey).slice(0, 80);
          mergedVolumes[cleanKey] = {
            page: Math.max(1, Number(rec.page) || 1),
            numPages: Math.max(0, Number(rec.numPages) || 0),
            updatedAt: String(rec.updatedAt || new Date().toISOString()).slice(0, 40)
          };
        }
      }
      ws.bookProgress = {
        lastBookId: bp.lastBookId ? String(bp.lastBookId).slice(0, 60) : current.lastBookId,
        lastVolumeNumber: bp.lastVolumeNumber ? Number(bp.lastVolumeNumber) : current.lastVolumeNumber,
        lastPage: bp.lastPage ? Math.max(1, Number(bp.lastPage)) : current.lastPage,
        volumes: mergedVolumes
      };
    }
    if (patch.lang === "en" || patch.lang === "ur") {
      ws.lang = patch.lang;
    }
    if (patch.theme === "light" || patch.theme === "dark") {
      ws.theme = patch.theme;
    }
    if (["sm", "md", "lg"].includes(patch.fontSize)) {
      ws.fontSize = patch.fontSize;
    }
    ws.updatedAt = new Date().toISOString();
    await this.flush();
    return ws;
  }

  getNotes(ownerKey, filter = {}) {
    return this.data.notes
      .filter((n) => {
        if (n.ownerKey !== ownerKey) return false;
        if (filter.kind && n.kind !== filter.kind) return false;
        if (filter.itemId && n.itemId !== filter.itemId) return false;
        return true;
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  async addNote(ownerKey, { kind, itemId, itemTitle, body }) {
    const note = {
      noteId: `note_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      ownerKey,
      kind,
      itemId,
      itemTitle: String(itemTitle || itemId).slice(0, 160),
      body: String(body || "").trim().slice(0, 3000),
      createdAt: new Date().toISOString()
    };
    this.data.notes.push(note);
    await this.flush();
    return note;
  }

  async deleteNote(ownerKey, noteId) {
    const idx = this.data.notes.findIndex((n) => n.noteId === noteId && n.ownerKey === ownerKey);
    if (idx === -1) return false;
    this.data.notes.splice(idx, 1);
    await this.flush();
    return true;
  }

  async recordSearchTerm(query) {
    const clean = String(query || "").trim().toLowerCase().slice(0, 80);
    if (clean.length < 2) return;
    const entry = this.data.searchStats[clean] || { term: clean, count: 0, lastSearchedAt: null };
    entry.count += 1;
    entry.lastSearchedAt = new Date().toISOString();
    this.data.searchStats[clean] = entry;
    await this.flush();
  }

  getTrendingSearches(limit = 8) {
    return Object.values(this.data.searchStats)
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  async addQuizAttempt(ownerKey, attempt) {
    const record = {
      attemptId: `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      ownerKey,
      topic: attempt.topic,
      lang: attempt.lang,
      score: attempt.score,
      total: attempt.total,
      percentage: attempt.percentage,
      completedAt: new Date().toISOString()
    };
    this.data.quizAttempts.push(record);
    if (this.data.quizAttempts.length > 500) {
      this.data.quizAttempts = this.data.quizAttempts.slice(-500);
    }
    await this.flush();
    return record;
  }

  getQuizHistory(ownerKey, limit = 15) {
    return this.data.quizAttempts
      .filter((a) => a.ownerKey === ownerKey)
      .sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1))
      .slice(0, limit);
  }
}

module.exports = { JsonStore };

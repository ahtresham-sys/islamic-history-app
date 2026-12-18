(function (root) {
  "use strict";

  const STORAGE_BOOK_NOTES = "sirah_tarikh_book_notes_v1";

  /**
   * Storage adapter backed by localStorage.
   * To switch to a database later (e.g. Postgres / Neon via REST API),
   * replace or pass an adapter implementing list(), saveAll(), add(), update(), remove().
   */
  const localStorageAdapter = {
    list() {
      try {
        const raw = localStorage.getItem(STORAGE_BOOK_NOTES);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch (_ignore) {
        return [];
      }
    },

    saveAll(notes) {
      try {
        localStorage.setItem(STORAGE_BOOK_NOTES, JSON.stringify(notes));
      } catch (_ignore) {}
      return notes;
    },

    add(note) {
      const list = this.list();
      list.unshift(note);
      this.saveAll(list);
      return note;
    },

    update(id, patch) {
      const list = this.list();
      const idx = list.findIndex((n) => n.id === id);
      if (idx === -1) return null;
      list[idx] = { ...list[idx], ...patch, updatedAt: new Date().toISOString() };
      this.saveAll(list);
      return list[idx];
    },

    remove(id) {
      const list = this.list();
      const next = list.filter((n) => n.id !== id);
      if (next.length === list.length) return false;
      this.saveAll(next);
      return true;
    }
  };

  let activeAdapter = localStorageAdapter;

  function setAdapter(customAdapter) {
    if (customAdapter && typeof customAdapter.list === "function") {
      activeAdapter = customAdapter;
    }
  }

  function listNotes(filter = {}) {
    const { bookId = "all", volumeNumber = null, query = "" } = filter;
    const q = String(query || "").trim().toLowerCase();

    return activeAdapter
      .list()
      .filter((n) => {
        if (bookId && bookId !== "all" && n.bookId !== bookId) return false;
        if (volumeNumber && Number(n.volumeNumber) !== Number(volumeNumber)) return false;
        if (q) {
          const hay = `${n.text || ""} ${n.bookTitle || ""} ${n.bookId || ""} volume ${n.volumeNumber} جلد ${n.volumeNumber} page ${n.pageNumber} صفحہ ${n.pageNumber}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  function addNote({ bookId, bookTitle, volumeNumber, pageNumber, text }) {
    const cleanText = String(text || "").trim();
    if (!bookId || !cleanText) return null;
    const now = new Date().toISOString();
    const note = {
      id: `bnote_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      bookId: String(bookId),
      bookTitle: String(bookTitle || bookId),
      volumeNumber: Math.max(1, Number(volumeNumber) || 1),
      pageNumber: Math.max(1, Number(pageNumber) || 1),
      text: cleanText,
      createdAt: now,
      updatedAt: now
    };
    return activeAdapter.add(note);
  }

  function updateNote(id, { pageNumber, text }) {
    const patch = {};
    if (text !== undefined) {
      const cleanText = String(text || "").trim();
      if (!cleanText) return null;
      patch.text = cleanText;
    }
    if (pageNumber !== undefined) {
      patch.pageNumber = Math.max(1, Number(pageNumber) || 1);
    }
    return activeAdapter.update(id, patch);
  }

  function removeNote(id) {
    return activeAdapter.remove(id);
  }

  function formatDate(iso, lang = "en") {
    try {
      return new Date(iso).toLocaleString(lang === "ur" ? "ur-PK" : undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (_ignore) {
      return String(iso || "");
    }
  }

  function exportAsJson(notes) {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        totalNotes: notes.length,
        notes
      },
      null,
      2
    );
  }

  function exportAsTxt(notes, booksMap, lang = "en") {
    const lines = [
      "History Explorer — Islamic History Books Study Notes",
      `Exported: ${new Date().toISOString()}`,
      `Total Notes: ${notes.length}`,
      "============================================================",
      ""
    ];
    for (const n of notes) {
      const b = booksMap && booksMap.get(n.bookId);
      const title = b ? (lang === "ur" ? b.titleUr : `${b.titleEn} (${b.titleUr})`) : n.bookTitle || n.bookId;
      lines.push(`Book: ${title}`);
      lines.push(`Volume: ${n.volumeNumber} | Page: ${n.pageNumber}`);
      lines.push(`Created: ${n.createdAt}`);
      lines.push(n.text);
      lines.push("------------------------------------------------------------");
    }
    // UTF-8 BOM preserves Urdu & Arabic text cleanly across text editors
    return "\uFEFF" + lines.join("\n");
  }

  root.IslamicHistoryBookNotes = {
    STORAGE_BOOK_NOTES,
    setAdapter,
    list: listNotes,
    add: addNote,
    update: updateNote,
    remove: removeNote,
    formatDate,
    exportAsJson,
    exportAsTxt
  };
})(window);

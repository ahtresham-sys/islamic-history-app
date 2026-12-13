"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

const DATA_FILES = [
  "seerah.js",
  "sahaba.js",
  "sons.js",
  "eras.js",
  "wars.js",
  "hadith.js",
  "urdu-core.js",
  "urdu-sahaba.js",
  "urdu-sons.js",
  "urdu-wars.js"
];

/**
 * Loads the bilingual Islamic History dataset into Node memory from js/data/*.js
 * and provides indexed queries, bilingual search, and verifiable quiz generation.
 */
class CatalogService {
  constructor(rootDir, sessionSecret) {
    this.rootDir = rootDir;
    this.sessionSecret = sessionSecret;
    this.db = this._loadDataset();
    this._buildIndexes();
  }

  _loadDataset() {
    const sandbox = {
      window: {
        IslamicHistoryDB: {
          figures: [],
          seerahChapters: [],
          eras: [],
          wars: [],
          hadithData: { collections: [], categories: [], narrators: [], items: [] },
          ur: { ui: {}, seerah: {}, eras: {}, figures: {}, wars: {} }
        }
      }
    };
    sandbox.globalThis = sandbox;
    const context = vm.createContext(sandbox);

    for (const fileName of DATA_FILES) {
      const fullPath = path.join(this.rootDir, "js", "data", fileName);
      if (fs.existsSync(fullPath)) {
        const code = fs.readFileSync(fullPath, "utf8");
        vm.runInContext(code, context, { filename: fullPath });
      }
    }

    return sandbox.window.IslamicHistoryDB;
  }

  _buildIndexes() {
    this.figuresById = new Map(this.db.figures.map((item) => [item.id, item]));
    this.seerahById = new Map(this.db.seerahChapters.map((item) => [item.id, item]));
    this.erasById = new Map(this.db.eras.map((item) => [item.id, item]));
    this.warsById = new Map(this.db.wars.map((item) => [item.id, item]));
    this.hadithList = (this.db.hadithData && this.db.hadithData.items) || [];
    this.hadithById = new Map(this.hadithList.map((item) => [item.id, item]));

    this.sahabaCount = this.db.figures.filter((f) => f.type === "sahabi").length;
    this.sonsCount = this.db.figures.filter((f) => f.type === "son" || f.type === "prophet-family").length;
  }

  getSummary() {
    return {
      totalSeerahChapters: this.db.seerahChapters.length,
      totalWars: this.db.wars.length,
      totalFigures: this.db.figures.length,
      totalSahaba: this.sahabaCount,
      totalSonsAndLineage: this.sonsCount,
      totalEras: this.db.eras.length,
      totalHadith: this.hadithList.length,
      languages: ["en", "ur"]
    };
  }

  _localizeSeerah(item, lang) {
    if (lang !== "ur") return item;
    const tr = (this.db.ur.seerah && this.db.ur.seerah[item.id]) || {};
    return { ...item, ...tr, id: item.id, arabicTitle: item.arabicTitle };
  }

  _localizeWar(item, lang) {
    if (lang !== "ur") return item;
    const tr = (this.db.ur.wars && this.db.ur.wars[item.id]) || {};
    return { ...item, ...tr, id: item.id, arabicName: item.arabicName };
  }

  _localizeEra(item, lang) {
    if (lang !== "ur") return item;
    const tr = (this.db.ur.eras && this.db.ur.eras[item.id]) || {};
    return { ...item, ...tr, id: item.id, arabicTitle: item.arabicTitle };
  }

  _localizeFigure(item, lang) {
    if (lang !== "ur") return item;
    const tr = (this.db.ur.figures && this.db.ur.figures[item.id]) || {};
    return { ...item, ...tr, id: item.id, arabicName: item.arabicName };
  }

  listItems(kind, { period, category, warPeriod, lineage, lang = "en" } = {}) {
    if (kind === "seerah") {
      return this.db.seerahChapters
        .filter((c) => !period || period === "all" || c.period === period)
        .map((c) => this._localizeSeerah(c, lang));
    }
    if (kind === "wars") {
      return this.db.wars
        .filter((w) => !warPeriod || warPeriod === "all" || w.periodCategory === warPeriod)
        .map((w) => this._localizeWar(w, lang));
    }
    if (kind === "eras") {
      return this.db.eras.map((e) => this._localizeEra(e, lang));
    }
    if (kind === "sahaba") {
      return this.db.figures
        .filter((f) => f.type === "sahabi")
        .filter((f) => !category || category === "all" || (f.categories || []).includes(category))
        .map((f) => this._localizeFigure(f, lang));
    }
    if (kind === "sons") {
      return this.db.figures
        .filter((f) => f.type === "son" || f.type === "prophet-family")
        .filter((f) => !lineage || lineage === "all" || f.lineageGroup === lineage)
        .map((f) => this._localizeFigure(f, lang));
    }
    if (kind === "figures") {
      return this.db.figures.map((f) => this._localizeFigure(f, lang));
    }
    if (kind === "hadith") {
      return this.hadithList;
    }
    if (kind === "hadith-narrators") {
      return (this.db.hadithData && this.db.hadithData.narrators) || [];
    }
    return null;
  }

  getItemDetail(kind, id, lang = "en") {
    if (kind === "hadith") {
      return this.hadithById.get(id) || null;
    }
    if (kind === "seerah") {
      const item = this.seerahById.get(id);
      return item ? this._localizeSeerah(item, lang) : null;
    }
    if (kind === "war" || kind === "wars") {
      const item = this.warsById.get(id);
      return item ? this._localizeWar(item, lang) : null;
    }
    if (kind === "era" || kind === "eras") {
      const item = this.erasById.get(id);
      return item ? this._localizeEra(item, lang) : null;
    }
    if (kind === "figure" || kind === "figures" || kind === "sahaba" || kind === "sons") {
      const item = this.figuresById.get(id);
      return item ? this._localizeFigure(item, lang) : null;
    }
    return null;
  }

  _scoreMatch(fields, qLower) {
    let score = 0;
    for (let i = 0; i < fields.length; i++) {
      const val = String(fields[i] || "").toLowerCase();
      if (!val) continue;
      if (val === qLower) score += i === 0 ? 120 : 80;
      else if (val.startsWith(qLower)) score += i === 0 ? 75 : 45;
      else if (val.includes(qLower)) score += i === 0 ? 40 : 12;
    }
    return score;
  }

  searchCatalog(query, lang = "en", limit = 15) {
    const q = String(query || "").trim();
    if (!q) return [];
    const qLower = q.toLowerCase();
    const results = [];

    for (const c of this.db.seerahChapters) {
      const ur = (this.db.ur.seerah && this.db.ur.seerah[c.id]) || {};
      const score = this._scoreMatch(
        [c.title, ur.title, c.arabicTitle, c.date, c.location, c.summary, ur.summary, (c.story || []).join(" "), (ur.story || []).join(" ")],
        qLower
      );
      if (score > 0) {
        const loc = this._localizeSeerah(c, lang);
        results.push({
          kind: "seerah",
          id: c.id,
          title: loc.title,
          subtitle: loc.date || c.period,
          badge: lang === "ur" ? "سیرت النبی ﷺ" : "Seerah Chapter",
          score
        });
      }
    }

    for (const w of this.db.wars) {
      const ur = (this.db.ur.wars && this.db.ur.wars[w.id]) || {};
      const score = this._scoreMatch(
        [w.name, ur.name, w.arabicName, w.date, w.location, w.commanders, ur.commanders, w.summary, ur.summary, (w.waqiya || []).join(" "), (ur.waqiya || []).join(" ")],
        qLower
      );
      if (score > 0) {
        const loc = this._localizeWar(w, lang);
        results.push({
          kind: "war",
          id: w.id,
          title: loc.name,
          subtitle: loc.date,
          badge: lang === "ur" ? "غزوہ / معرکہ" : "Battle & War",
          score: score + 5
        });
      }
    }

    for (const f of this.db.figures) {
      const ur = (this.db.ur.figures && this.db.ur.figures[f.id]) || {};
      const score = this._scoreMatch(
        [f.name, ur.name, f.arabicName, f.title, ur.title, f.era, f.summary, ur.summary, (f.story || []).join(" "), (ur.story || []).join(" ")],
        qLower
      );
      if (score > 0) {
        const loc = this._localizeFigure(f, lang);
        results.push({
          kind: "figure",
          id: f.id,
          title: loc.name,
          subtitle: loc.title,
          badge: lang === "ur" ? (f.type === "son" ? "فرزند" : "صحابیؓ") : f.type === "son" ? "Son / Lineage" : "Companion",
          score
        });
      }
    }

    for (const e of this.db.eras) {
      const ur = (this.db.ur.eras && this.db.ur.eras[e.id]) || {};
      const score = this._scoreMatch(
        [e.title, ur.title, e.shortLabel, ur.shortLabel, e.period, e.summary, ur.summary, (e.story || []).join(" ")],
        qLower
      );
      if (score > 0) {
        const loc = this._localizeEra(e, lang);
        results.push({
          kind: "era",
          id: e.id,
          title: loc.title,
          subtitle: loc.period,
          badge: lang === "ur" ? "تاریخی دور" : "Historical Era",
          score
        });
      }
    }

    for (const h of this.hadithList) {
      const score = this._scoreMatch(
        [h.titleEn, h.titleUr, h.referenceNumber, h.narratorNameEn, h.narratorNameUr, h.arabic, h.english, h.urdu],
        qLower
      );
      if (score > 0) {
        results.push({
          kind: "hadith",
          id: h.id,
          title: lang === "ur" ? h.titleUr : h.titleEn,
          subtitle: `${h.referenceNumber} • ${lang === "ur" ? h.narratorNameUr : h.narratorNameEn}`,
          badge: lang === "ur" ? "حدیثِ نبوی ﷺ" : h.collection,
          score
        });
      }
    }

    return results.sort((a, b) => b.score - a.score).slice(0, Math.min(Math.max(Number(limit) || 15, 1), 40));
  }

  _shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  generateQuiz({ topic = "all", lang = "en", count = 5 } = {}) {
    const isUr = lang === "ur";
    const pool = [];

    if (topic === "all" || topic === "wars") {
      for (const w of this.db.wars) {
        const loc = this._localizeWar(w, lang);
        const distractors = this._shuffle(this.db.wars.filter((other) => other.id !== w.id)).slice(0, 3);
        const options = this._shuffle([loc, ...distractors.map((d) => this._localizeWar(d, lang))]);
        pool.push({
          qid: `q_war_loc_${w.id}`,
          topic: "wars",
          relatedKind: "war",
          relatedId: w.id,
          prompt: isUr
            ? `"${loc.name}" کس مقام پر واقع ہوا؟`
            : `Where did the "${loc.name}" take place?`,
          options: options.map((o) => ({ id: o.id, label: o.location })),
          correctOptionId: w.id,
          explanation: isUr
            ? `${loc.name} (${loc.date}) — ${loc.outcome}`
            : `${loc.name} (${loc.date}) — ${loc.outcome}`
        });

        const dateDistractors = this._shuffle(this.db.wars.filter((other) => other.id !== w.id)).slice(0, 3);
        const dateOptions = this._shuffle([loc, ...dateDistractors.map((d) => this._localizeWar(d, lang))]);
        pool.push({
          qid: `q_war_date_${w.id}`,
          topic: "wars",
          relatedKind: "war",
          relatedId: w.id,
          prompt: isUr
            ? `"${loc.name}" کی تاریخی تاریخ کیا تھی؟`
            : `When did "${loc.name}" take place?`,
          options: dateOptions.map((o) => ({ id: o.id, label: o.date })),
          correctOptionId: w.id,
          explanation: `${loc.name}: ${loc.forces}`
        });
      }
    }

    if (topic === "all" || topic === "seerah") {
      for (const c of this.db.seerahChapters) {
        const loc = this._localizeSeerah(c, lang);
        const distractors = this._shuffle(this.db.seerahChapters.filter((other) => other.id !== c.id)).slice(0, 3);
        const options = this._shuffle([loc, ...distractors.map((d) => this._localizeSeerah(d, lang))]);
        pool.push({
          qid: `q_seerah_date_${c.id}`,
          topic: "seerah",
          relatedKind: "seerah",
          relatedId: c.id,
          prompt: isUr
            ? `سیرتِ طیبہ کے باب "${loc.title}" کا زمانہ کون سا ہے؟`
            : `Which date/timeframe corresponds to the Seerah chapter "${loc.title}"?`,
          options: options.map((o) => ({ id: o.id, label: o.date })),
          correctOptionId: c.id,
          explanation: loc.summary
        });
      }
    }

    if (topic === "all" || topic === "sahaba" || topic === "figures") {
      const richFigures = this.db.figures.filter((f) => f.title && f.era);
      for (const f of richFigures) {
        const loc = this._localizeFigure(f, lang);
        const distractors = this._shuffle(richFigures.filter((other) => other.id !== f.id && other.title !== f.title)).slice(0, 3);
        if (distractors.length < 3) continue;
        const options = this._shuffle([loc, ...distractors.map((d) => this._localizeFigure(d, lang))]);
        pool.push({
          qid: `q_fig_title_${f.id}`,
          topic: "sahaba",
          relatedKind: "figure",
          relatedId: f.id,
          prompt: isUr
            ? `درج ذیل میں سے کون سا لقب یا تعارف "${loc.name}" سے متعلق ہے؟`
            : `Which title or historical role describes "${loc.name}"?`,
          options: options.map((o) => ({ id: o.id, label: o.title })),
          correctOptionId: f.id,
          explanation: loc.summary
        });
      }
    }

    if (topic === "all" || topic === "eras") {
      for (const e of this.db.eras) {
        const loc = this._localizeEra(e, lang);
        const distractors = this._shuffle(this.db.eras.filter((other) => other.id !== e.id)).slice(0, 3);
        const options = this._shuffle([loc, ...distractors.map((d) => this._localizeEra(d, lang))]);
        pool.push({
          qid: `q_era_period_${e.id}`,
          topic: "eras",
          relatedKind: "era",
          relatedId: e.id,
          prompt: isUr
            ? `تاریخی دور "${loc.title}" کس صدی یا زمانے پر مشتمل ہے؟`
            : `Which time period spans "${loc.title}"?`,
          options: options.map((o) => ({ id: o.id, label: o.period })),
          correctOptionId: e.id,
          explanation: loc.turningPoint || loc.summary
        });
      }
    }

    const safeCount = Math.min(Math.max(Number(count) || 5, 3), 12);
    const chosen = this._shuffle(pool).slice(0, safeCount);

    const answerSheet = chosen.map((q) => ({
      qid: q.qid,
      correctOptionId: q.correctOptionId,
      explanation: q.explanation,
      relatedKind: q.relatedKind,
      relatedId: q.relatedId
    }));

    const payload = Buffer.from(
      JSON.stringify({ topic, lang, answerSheet, exp: Date.now() + 1000 * 60 * 60 }),
      "utf8"
    ).toString("base64url");
    const sig = crypto.createHmac("sha256", this.sessionSecret).update(payload).digest("base64url");

    return {
      topic,
      lang,
      challengeToken: `${payload}.${sig}`,
      questions: chosen.map(({ qid, topic: qTopic, prompt, options }) => ({
        qid,
        topic: qTopic,
        prompt,
        options
      }))
    };
  }

  gradeQuiz(challengeToken, submittedAnswers = {}) {
    if (!challengeToken || typeof challengeToken !== "string") {
      return { error: "Missing quiz challenge token.", status: 400 };
    }
    const [payload, sig] = challengeToken.split(".");
    if (!payload || !sig) return { error: "Invalid challenge token.", status: 400 };

    const expectedSig = crypto.createHmac("sha256", this.sessionSecret).update(payload).digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return { error: "Tampered or invalid challenge token.", status: 400 };
    }

    let decoded;
    try {
      decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    } catch (_err) {
      return { error: "Corrupted quiz token.", status: 400 };
    }

    if (decoded.exp && Date.now() > decoded.exp) {
      return { error: "Quiz session expired. Please start a new quiz.", status: 400 };
    }

    const results = decoded.answerSheet.map((entry) => {
      const selected = submittedAnswers[entry.qid] || null;
      const isCorrect = selected === entry.correctOptionId;
      return {
        qid: entry.qid,
        selectedOptionId: selected,
        correctOptionId: entry.correctOptionId,
        isCorrect,
        explanation: entry.explanation,
        relatedKind: entry.relatedKind,
        relatedId: entry.relatedId
      };
    });

    const score = results.filter((r) => r.isCorrect).length;
    const total = results.length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

    return {
      topic: decoded.topic,
      lang: decoded.lang,
      score,
      total,
      percentage,
      results
    };
  }
}

module.exports = { CatalogService };

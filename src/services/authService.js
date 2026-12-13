"use strict";

const crypto = require("node:crypto");

/**
 * Authentication & signed session token service using Node built-in crypto.
 */
class AuthService {
  constructor(store, config) {
    this.store = store;
    this.config = config;
  }

  _hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${derived}`;
  }

  _verifyPassword(password, storedHash) {
    const [salt, originalHex] = String(storedHash || "").split(":");
    if (!salt || !originalHex) return false;
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const originalBuf = Buffer.from(originalHex, "hex");
    if (derivedBuf.length !== originalBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, originalBuf);
  }

  signToken(payload) {
    const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    const sig = crypto
      .createHmac("sha256", this.config.sessionSecret)
      .update(body)
      .digest("base64url");
    return `${body}.${sig}`;
  }

  verifyToken(token) {
    if (!token || typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expectedSig = crypto
      .createHmac("sha256", this.config.sessionSecret)
      .update(body)
      .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    try {
      const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
      if (payload.exp && Date.now() > payload.exp) return null;
      return payload;
    } catch (_err) {
      return null;
    }
  }

  sanitizeUser(user) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt
    };
  }

  async register({ name, email, password, guestOwnerKey }) {
    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const rawPassword = String(password || "");

    if (cleanName.length < 2 || cleanName.length > 60) {
      return { error: "Name must be between 2 and 60 characters.", status: 400 };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: "Please provide a valid email address.", status: 400 };
    }
    if (rawPassword.length < 6) {
      return { error: "Password must be at least 6 characters long.", status: 400 };
    }

    const exists = this.store.data.users.find((u) => u.email === cleanEmail);
    if (exists) {
      return { error: "An account with this email already exists.", status: 409 };
    }

    const user = {
      id: `usr_${crypto.randomUUID()}`,
      name: cleanName,
      email: cleanEmail,
      passwordHash: this._hashPassword(rawPassword),
      createdAt: new Date().toISOString()
    };

    this.store.data.users.push(user);

    // Carry over guest progress/notes into the newly registered user workspace
    const userOwnerKey = `user:${user.id}`;
    if (guestOwnerKey && guestOwnerKey.startsWith("guest:")) {
      const guestWs = this.store.data.workspaces[guestOwnerKey];
      if (guestWs) {
        this.store.data.workspaces[userOwnerKey] = {
          ...guestWs,
          updatedAt: new Date().toISOString()
        };
      }
      this.store.data.notes.forEach((n) => {
        if (n.ownerKey === guestOwnerKey) n.ownerKey = userOwnerKey;
      });
      this.store.data.quizAttempts.forEach((q) => {
        if (q.ownerKey === guestOwnerKey) q.ownerKey = userOwnerKey;
      });
    }

    await this.store.flush();
    const token = this.signToken({ uid: user.id, exp: Date.now() + this.config.sessionTtlMs });
    return { user: this.sanitizeUser(user), token };
  }

  login({ email, password }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const rawPassword = String(password || "");

    const user = this.store.data.users.find((u) => u.email === cleanEmail);
    if (!user || !this._verifyPassword(rawPassword, user.passwordHash)) {
      return { error: "Invalid email or password.", status: 401 };
    }

    const token = this.signToken({ uid: user.id, exp: Date.now() + this.config.sessionTtlMs });
    return { user: this.sanitizeUser(user), token };
  }

  getUserFromSessionToken(token) {
    const payload = this.verifyToken(token);
    if (!payload || !payload.uid) return null;
    const user = this.store.data.users.find((u) => u.id === payload.uid);
    return user ? this.sanitizeUser(user) : null;
  }

  createGuestId() {
    return `g_${crypto.randomBytes(12).toString("hex")}`;
  }
}

module.exports = { AuthService };

# Sirah & Tarikh — Full-Stack Node.js Encyclopedia

Bilingual (**English & اردو**) full-stack Node.js interactive Islamic History Encyclopedia covering Prophet Muhammad ﷺ (15 Seerah chapters), 18 Battles & Wars (*Ghazwat* & classical campaigns), 68 Companions & Sons/Lineages, 8 Historical Eras spanning 1,400+ years, animated tactical maps, landmark illustrations, synced study accounts, personal study reflections, and a dynamic history quiz.

## Architecture

- **`server.js`** — Zero-dependency HTTP server (`node:http`) serving the REST API (`/api/*`) and allowlisted static frontend assets (`index.html`, `css/`, `js/`, `images/`).
- **`src/config.js`** — Environment & session configuration (`PORT`, `HOST`, `DATA_DIR`, `SESSION_SECRET`).
- **`src/db/jsonStore.js`** — Atomic JSON persistence (`data/store.json`) storing user accounts, workspaces, bookmarks, read progress, study notes, quiz history, and search trends.
- **`src/services/catalogService.js`** — Safely loads `js/data/*.js` at startup, builds fast indexed lookup maps, powers ranked bilingual search (`/api/search`), and generates/grades HMAC-signed History Quizzes.
- **`src/services/authService.js`** — Salted `crypto.scryptSync` password hashing and HTTP-only HMAC-SHA256 signed session cookies with seamless guest workspace migration.
- **`src/routes/apiRouter.js`** — REST API endpoints under `/api/*`.
- **`tests/server.test.js`** — Built-in `node:test` integration tests.

## Quick Start

Requires **Node.js 18+** (`node -v`). No external `npm install` packages are needed.

```bash
# Start the full-stack server
npm start

# Development auto-reload (Node 18.11+)
npm run dev

# Run integration tests
npm test
```

Open **http://127.0.0.1:3000** in your browser.

## Key API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server status, uptime & catalog counts |
| `GET` | `/api/catalog/:kind` | Filterable Seerah, Wars, Sahaba, Sons, Eras (`?lang=en\|ur`) |
| `GET` | `/api/catalog/:kind/:id` | Detailed bilingual entry |
| `GET` | `/api/search?q=...&lang=...` | Ranked bilingual full-text search |
| `POST` | `/api/auth/register` | Create personal study account (migrates guest data) |
| `POST` | `/api/auth/login` | Sign in with salted scrypt verification |
| `POST` | `/api/auth/logout` | Clear session cookie |
| `GET/PUT` | `/api/study/state` | Sync bookmarks, read chapters, language & theme |
| `GET/POST/DELETE` | `/api/notes` | Personal study reflections per entry |
| `GET` | `/api/quiz/questions` | Generate bilingual quiz (`?topic=all\|seerah\|wars\|sahaba\|eras`) |
| `POST` | `/api/quiz/submit` | Grade quiz server-side & save attempt |
| `GET` | `/api/quiz/history` | View saved quiz scores |

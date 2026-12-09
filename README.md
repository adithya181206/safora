# ScamSathi AI 🛡️
### *"Pause. Check. Stay Safe."*

> An AI-powered digital scam protection & awareness platform for elderly users — built with explainability, accessibility, and privacy at its core.

---

## Problem

Elderly and first-time smartphone users cannot reliably tell whether a call, SMS, WhatsApp message, or link is genuine or a scam. ScamSathi AI acts as a **digital safety companion** that analyses suspicious content, explains detected warning signs in plain language, and guides users toward safer actions.

**The system assists — it never makes financial or legal decisions on anyone's behalf.**

---

## Features (MVP)

| Feature | Status |
|---|---|
| Hybrid AI + Rule Message & Call Scanner (Gemini 2.5 Flash + Rule Engine) | ✅ |
| Screenshot Scam Scanner (client-side Tesseract.js OCR) | ✅ |
| URL Scanner (heuristics, no paid API) | ✅ |
| Live Call Guardian & Interactive Android In-Call Dialer | ✅ |
| 1-Tap "Ask Family" Redacted WhatsApp Share | ✅ |
| Voice-First Result Readout (Web Speech API `en-IN`/`te-IN`) | ✅ |
| My Checks history (per-user, deletable + automated retention cleanup) | ✅ |
| Emergency Guide (step-by-step crisis guide) | ✅ |
| Trusted Contacts (call intent — never auto-dials) | ✅ |
| Learning Center (6 bilingual lessons + TTS + searchable scam patterns) | ✅ |
| Scam Simulation Trainer (10 fictional scenarios) | ✅ |
| Verified Helpline Directory | ✅ |
| English + Telugu UI | ✅ |
| Font-size slider (persisted) | ✅ |
| Slow-down interstitial before HIGH results | ✅ |
| Admin Dashboard (aggregate metrics + paginated redacted reports) | ✅ |
| Auth (email/password + JWT refresh) | ✅ |
| Feedback loop (per analysis) | ✅ |

---

## Architecture

```
frontend (React + Vite + Tailwind v4)  :5173
          │
          │ Vite proxy /api/*
          ▼
backend (Node.js + Express + TypeScript) :3001
          │
          ├── Redaction Service (strips OTPs/PINs/UPI/Cards before DB or AI)
          ├── Hybrid Detection Engine (Rule Engine + Gemini 2.5 Flash)
          ├── Retention Cleanup Job (node-cron daily user-retention purge)
          │
          ▼
SQLite via Prisma ORM (`backend/prisma/dev.db`)
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4 |
| UI library | lucide-react, recharts |
| Backend | Node.js, Express, TypeScript |
| Database | SQLite (`file:./dev.db`) + Prisma ORM (zero-config local setup) |
| Auth | JWT (15-min access + 7-day refresh in httpOnly cookie) |
| Detection engine | Hybrid AI (`@google/genai` Gemini 2.5 Flash) + Pure TypeScript Rule Engine (automatic rule fallback) |
| OCR | Tesseract.js (client-side browser OCR, image never leaves device) |
| Voice | Browser Web Speech API (TTS + live call speech recognition) |
| Retention job | `node-cron` daily cleanup per user `retentionDays` |

---

## Quick Start (Local)

### Prerequisites
- Node.js 20+

### 1. Clone & install

```bash
git clone <repo>

# Backend
cd backend
npm install
cp .env.example .env
# Edit .env with your JWT secrets and optional GEMINI_API_KEY

# Frontend
cd ../frontend
npm install
```

### 2. Database (Zero-Config SQLite)

```bash
cd backend

# Sync schema to SQLite (prisma/dev.db)
npx prisma db push

# Seed scam patterns + admin user
npm run prisma:seed
```

Admin credentials (change immediately!):
- Email: `admin@scamsathi.in`
- Password: `Admin@ScamSathi2026!`

### 3. Run

```bash
# Terminal 1 — Backend
cd backend
npm run dev    # http://localhost:3001

# Terminal 2 — Frontend
cd frontend
npm run dev    # http://localhost:5173
```

### 4. Run with Docker Compose

```bash
# Copy .env
cp backend/.env.example backend/.env
# Edit DATABASE_URL if needed (docker compose uses postgres:postgres@postgres:5432/scamsathi)

docker compose up --build
```

---

## Environment Variables

Create `backend/.env` (copy from `.env.example`):

```env
DATABASE_URL="file:./dev.db"
JWT_SECRET=<64-char random string>
JWT_REFRESH_SECRET=<64-char random string>
PORT=3001
FRONTEND_URL=http://localhost:5173
NODE_ENV=development
GEMINI_API_KEY=<optional Google Gemini API key for Hybrid AI mode>
```

> **Never commit `.env`**. The `.env.example` file is safe to commit.

---

## API Reference

### Auth
| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/refresh` | Refresh access token |
| POST | `/api/auth/logout` | Sign out |
| GET  | `/api/auth/me` | Get current user |
| PATCH | `/api/auth/settings` | Update language/font/retention |

### Analysis
| Method | Path | Description |
|---|---|---|
| POST | `/api/analyze/message` | Scan a text message |
| POST | `/api/analyze/url` | Scan a URL |

### History
| Method | Path | Description |
|---|---|---|
| GET | `/api/analyses` | Get paginated history |
| DELETE | `/api/analyses/:id` | Delete one analysis |
| DELETE | `/api/analyses` | Delete all analyses |

### Trusted Contacts
| Method | Path | Description |
|---|---|---|
| GET | `/api/trusted-contacts` | List contacts |
| POST | `/api/trusted-contacts` | Add contact |
| DELETE | `/api/trusted-contacts/:id` | Remove contact |

### Feedback
| Method | Path | Description |
|---|---|---|
| POST | `/api/feedback` | Submit accuracy feedback |

### Admin (role-gated)
| Method | Path | Description |
|---|---|---|
| GET | `/api/admin/stats` | Aggregate metrics |
| GET | `/api/admin/reports` | Paginated reports |

---

## Risk Engine

The detection engine uses weighted signal scoring (capped at 100):

| Signal | Weight |
|---|---|
| OTP Request | +25 |
| PIN/Password Request | +25 |
| Remote Access Request | +25 |
| Suspicious URL | +25 |
| Financial/Payment Request | +20 |
| Urgency/Threat | +15 |
| Impersonation | +15 |
| Prize/Lottery | +15 |
| KYC Request | +15 |

**Hard floor rule:** Any single OTP, PIN, or remote-access signal forces minimum 🟠 Caution.

**Score bands:**
- **Messages & Calls:**
  - `0–30` → 🟢 Low Concern
  - `31–60` → 🟠 Caution
  - `61–100` → 🔴 High-Risk Indicators
- **URLs:**
  - `0–24` → 🟢 Low Concern
  - `25–59` → 🟠 Caution
  - `60–100` → 🔴 High-Risk Indicators

---

## Privacy & Security

- **No raw messages stored** — only redacted evidence (OTPs/PINs/card numbers stripped)
- **Explicit user control** — configurable history retention (30/90/180 days), delete anytime
- **httpOnly cookies** for refresh tokens (XSS-resistant)
- **bcrypt cost 12** for password hashing
- **Rate limiting** on auth (20/15min) and analysis (15/min) endpoints
- **Zod validation** on all request bodies
- **CORS allowlist** — only your frontend origin
- **Helmet** for security headers (CSP, HSTS, X-Frame-Options)
- Parameterised queries via Prisma (SQL injection safe by default)

---

## Limitations

- **MVP only uses rule-based detection** — no ML classifier yet (Phase 2)
- **No OCR** — screenshot analysis is Phase 2 (Tesseract.js, client-side)
- **No voice** — speech input/output is Phase 2 (Browser Web Speech API)
- **Community reporting** — Phase 2
- **LLM explanation layer** — Phase 2 (Anthropic Claude, requires API key)
- Call interception is **not implemented** and will never be implemented silently — any future call feature requires explicit user consent every time

---

## Phase 2 Roadmap

- [ ] Screenshot OCR (Tesseract.js, client-side, no server upload)
- [ ] Voice input/output (Web Speech API)
- [ ] Community scam reporting with pattern clustering
- [ ] ML classifier (TF-IDF + Logistic Regression via Python/FastAPI)
- [ ] LLM explanation layer (Anthropic Claude, with anti-hallucination guardrails)
- [ ] Second regional language (Hindi)
- [ ] SMS-based fallback

---

## Contributing

See the implementation plan for architecture decisions. All safety-critical translations must be human-reviewed — never machine-translated without review.

---

*ScamSathi AI is a decision-support tool, not a fraud-determination authority.*
*It assists users to pause, understand, verify, and decide — it never acts on their behalf.*

# ScamSathi AI 🛡️
### *"Pause. Check. Stay Safe."*

> An AI-powered digital scam protection & awareness platform for elderly users — built with explainability, accessibility, and privacy at its core.

---

## Problem

Elderly and first-time smartphone users cannot reliably tell whether a call, SMS, WhatsApp message, or link is genuine or a scam. ScamSathi AI acts as a **digital safety companion** that analyses suspicious content, explains detected warning signs in plain language, and guides users toward safer actions.

**The system assists — it never makes financial or legal decisions on anyone's behalf.**

---

## Features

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
| Auth (Firebase Authentication Email/Password + ID token verification) | ✅ |
| Feedback loop (per analysis) | ✅ |

---

## Architecture

```
frontend (React 19 + Vite 8 + Tailwind v4 + Firebase Auth SDK) :5173
          │
          │ Vite proxy / Nginx proxy /api/*
          ▼
backend (Node.js + Express + TypeScript) :3001
          │
          ├── Firebase Admin Auth (verifies Firebase ID tokens + RBAC claims)
          ├── Redaction Service (strips OTPs/PINs/UPI/Cards before DB or AI)
          ├── Hybrid Detection Engine (Rule Engine + Gemini 2.5 Flash)
          ├── Retention Cleanup Job (node-cron daily user-retention purge)
          │
          ▼
Firebase Cloud Firestore (`users`, `analyses`, `trustedContacts`, `scamReports`, `scamPatterns`, `feedback`)
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4, Firebase Auth Web SDK |
| UI library | lucide-react, recharts |
| Backend | Node.js, Express, TypeScript, Firebase Admin SDK |
| Database | Firebase Cloud Firestore |
| Auth | Firebase Authentication (`Bearer <idToken>` verified by `firebase-admin`) |
| Detection engine | Hybrid AI (`@google/genai` Gemini 2.5 Flash) + Pure TypeScript Rule Engine (automatic rule fallback) |
| OCR | Tesseract.js (client-side browser OCR, image never leaves device) |
| Voice | Browser Web Speech API (TTS + live call speech recognition) |
| Retention job | `node-cron` daily cleanup per user `retentionDays` |

---

## Quick Start (Local)

### Prerequisites
- Node.js 20+
- A Firebase project with **Authentication (Email/Password)** and **Cloud Firestore** enabled

### 1. Install & Configure

```bash
# Backend
cd backend
npm install
cp .env.example .env
# Add your Firebase Admin service account JSON at backend/firebase-service-account.json
# (or set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY in backend/.env)

# Frontend
cd ../frontend
npm install
cp .env.example .env
# Add your VITE_FIREBASE_* Web config keys in frontend/.env
```

### 2. Seed Firebase (Admin + Scam Patterns)

```bash
npm --prefix backend run seed
```

Default seeded admin credentials (change immediately after first login):
- Email: `admin@scamsathi.in`
- Password: `Admin@ScamSathi2026!`

### 3. Run

```bash
# Terminal 1 — Backend
npm --prefix backend run dev    # http://localhost:3001

# Terminal 2 — Frontend
npm --prefix frontend run dev   # http://localhost:5173
```

### 4. Run with Docker Compose

```bash
# Ensure backend/.env and frontend/.env (or build args) are configured
docker compose up --build
```

---

## Testing & Verification

```bash
# Backend unit + Supertest API integration tests
npm --prefix backend test

# Backend TypeScript build
npm --prefix backend run build

# Frontend lint & production build
npm --prefix frontend run lint
npm --prefix frontend run build
```

---

## API Reference

### Auth
| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/sync` | Sync/create Firestore user profile after Firebase Auth sign-up |
| GET  | `/api/auth/me` | Get current authenticated user profile |
| PATCH | `/api/auth/settings` | Update language, font size, or retention days |

### Analysis
| Method | Path | Description |
|---|---|---|
| POST | `/api/analyze/message` | Scan a text message |
| POST | `/api/analyze/call` | Scan a call transcript snippet |
| POST | `/api/analyze/url` | Scan a URL |
| POST | `/api/analyze/caller-check` | Classify incoming phone number |

### History
| Method | Path | Description |
|---|---|---|
| GET | `/api/analyses` | Get paginated history |
| DELETE | `/api/analyses/:id` | Delete one analysis |
| DELETE | `/api/analyses` | Delete all analyses |

### Trusted Contacts & Reports
| Method | Path | Description |
|---|---|---|
| GET | `/api/trusted-contacts` | List contacts |
| POST | `/api/trusted-contacts` | Add contact (max 5) |
| DELETE | `/api/trusted-contacts/:id` | Remove contact |
| POST | `/api/reports` | Register redacted fraud report |
| GET | `/api/reports/my` | List user's registered reports |
| GET | `/api/reports/:id` | Get single report details |
| GET | `/api/patterns` | List educational scam patterns (public) |
| POST | `/api/feedback` | Submit accuracy feedback |

### Admin (role-gated)
| Method | Path | Description |
|---|---|---|
| GET | `/api/admin/stats` | Aggregate metrics |
| GET | `/api/admin/reports` | Paginated reports |

---

*ScamSathi AI is a decision-support tool, not a fraud-determination authority.*
*It assists users to pause, understand, verify, and decide — it never acts on their behalf.*

# StagePass — Event Ticket Booking System

Full-stack, concurrency-safe Event Ticket Booking System built with **FastAPI**, **PostgreSQL**, **SQLAlchemy**, and **React 19 + Vite + Tailwind CSS v4**, following **Test-Driven Development (Red → Green → Refactor)**.

## Features & Architecture

- **Clean Service Layer & Modular Frontend:** Thin FastAPI routers (`backend/app/routers/`) delegating to `event_service.py` and `booking_service.py`; React SPA organized into `hooks/` (`useAuth`, `useStagePassData`), `lib/`, `components/ui/`, and feature pages (`AdminDashboard`, `EventDetailPage`, `HostAndPromoPage`, `SettingsPage`).
- **Concurrency Safety & 5-Min Seat Holds:** PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) on event, tier, and promo rows, plus `SeatHold` 5-minute soft checkout reservations (`POST/DELETE /api/events/{id}/hold`) with a live `MM:SS` countdown.
- **Interactive Ticket Tiers:** Optional per-event `VIP` / `Gold` / `General` tiers (`EventTier` model) with per-tier pricing and seat inventory synchronization.
- **Sold-Out Waitlist & Auto-Promotion:** Users join waitlists on sold-out events (`POST /api/events/{id}/waitlist`), and cancellations automatically promote earliest `WAITING` entries to `NOTIFIED`.
- **Signed QR Gate-Pass & Check-In Scanner:** HMAC-SHA256 signed pass tokens (`SP-<id>-<hmac>`), 3D flippable QR e-tickets (`ETicketModal`), and an Admin Gate Check-In Scanner (`POST /api/bookings/verify-pass`) preventing double-entry and forged/cancelled passes.
- **Smart Promo Rule Engine & Idempotency:** Active/paused promo toggle, `min_tickets` & `expires_at` enforcement, checkout unlock nudges, and `Idempotency-Key` header with `IntegrityError` replay recovery.
- **Live Concurrency Telemetry & 3D UI:** Admin Control Center with live DB `/health`, revenue/discount/refund/AOV metrics, registered users directory, live holds/check-ins/idempotency audit feed, Light/Dark theme modes, and 60fps 3D animations (`Tilt3DCard`, `HeroBackdrop3D`) with `prefers-reduced-motion` support.
- **DevOps Ready:** `docker-compose.yml` (PostgreSQL 16 + FastAPI + Nginx React SPA), Alembic migrations, and GitHub Actions CI (`.github/workflows/ci.yml`).

## API Endpoints

| Group | Method & Path | Access | Notes |
|---|---|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login` | Public (Rate Limited) | JWT bearer token (`HS256`) + `bcrypt` |
| Auth | `PUT /api/auth/me`, `GET /api/auth/users` | Authenticated / Admin | Update profile name (refreshes JWT) / list registered users |
| Events | `GET /api/events`, `GET /api/events/search`, `GET /api/events/{id}/seats` | Public | Upcoming events, multi-filter search & category-adaptive 3D seat/table layout |
| Events | `POST /api/events`, `PUT /api/events/{id}`, `DELETE /api/events/{id}` | Admin | Event CRUD (optional `tiers`, active-booking delete guard) |
| Events | `POST /api/events/{id}/add-seats`, `GET /api/events/analytics` | Admin | Row-locked seat addition / full revenue, occupancy & live telemetry |
| Holds & Waitlist | `POST/DELETE /api/events/{id}/hold`, `POST/DELETE /api/events/{id}/waitlist`, `GET /api/waitlist/me` | Authenticated | 5-min soft seat holds & sold-out waitlist with auto-promotion |
| Bookings | `POST /api/events/{id}/book` | Authenticated | Supports `tickets`, `promo_code`, `tier_name`, and `Idempotency-Key` |
| Bookings | `GET /api/bookings/me`, `GET /api/bookings` | Owner / Admin | User's bookings with event summary / global admin bookings feed |
| Bookings | `POST /api/bookings/{id}/cancel`, `POST /api/bookings/verify-pass` | Owner / Admin | Cancel & restore seats/promos/waitlist; HMAC gate check-in scanner |
| Promos | `GET /api/promos/active`, `GET /api/promos`, `POST /api/promos`, `PATCH/DELETE /api/promos/{id}` | Public / Admin | Active offers & smart promo rules (`min_tickets`, `expires_at`, `is_active`) |

## Setup & Run Locally

### Option A: One-Command Docker Setup (Recommended)
```bash
docker compose up --build
```
- **Frontend:** `http://localhost:5173`
- **Backend API / Swagger Docs:** `http://localhost:8000/docs`
- **Healthcheck:** `http://localhost:8000/health`

### Option B: Run Locally Without Docker

#### Prerequisites
- Python 3.12+
- Node.js 20+
- PostgreSQL running locally with two databases: `event_booking_db` and `event_booking_test_db`

### 1. Environment Variables
```bash
cp .env.example .env
```

### 2. Backend Setup
```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Seed default admin (admin@example.com / Admin123!), sample events, and WELCOME20 promo
python seed.py

# Start API server on http://localhost:8000
uvicorn app.main:app --reload
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.
- **Default Admin:** `admin@example.com` / `Admin123!` (auto-fill button available on the Sign In screen)
- **Sample Promo Code:** `WELCOME20` (20% discount)

## Live Deployment

- **Frontend (Vercel):** https://stagepass-ashen.vercel.app
- **Backend API (Render):** https://stagepass-api-05iw.onrender.com
- **Demo Attendee Credentials:** `demo@stagepass.dev` / `DemoPass123!`
- **Demo Organizer Credentials:** `host@stagepass.dev` / `HostPass123!`
- **Demo Admin Credentials:** `admin@example.com` / `Admin123!`
- **Sample Promo Codes:** `WELCOME20` (20% off), `STAGE10` (10% off), `VIP20` (20% off)

## System Architecture & RS256 Security

```
┌───────────────────────────┐      HTTPS + Bearer RS256 JWT       ┌────────────────────────────────┐
│   React 19 SPA (Vercel)   │ ──────────────────────────────────▶ │   FastAPI Backend (Render)     │
│  Tailwind CSS v4 + Vite   │                                     │  RSA-2048 JWT + AES-256-GCM    │
└───────────────────────────┘                                     └───────────────┬────────────────┘
                                                                                  │ SELECT ... FOR UPDATE
                                                                                  ▼
                                                                  ┌────────────────────────────────┐
                                                                  │   PostgreSQL (Row-Level Locks) │
                                                                  │  Events · Tiers · SeatHolds    │
                                                                  │  Bookings · RS256 Check-In     │
                                                                  └────────────────────────────────┘
```

### Seat-Locking State Lifecycle

```
  [ AVAILABLE ] ──(POST /seats/lock)──▶ [ LOCKED (5-min TTL) ] ──(POST /book)──▶ [ BOOKED ]
        ▲                                        │                                    │
        │                                  (TTL expired /                             │
        │                                  DELETE /seats/lock)               (POST /cancel)
        └────────────────────────────────────────┴────────────────────────────────────┘
```

- **Row-Level Concurrency:** `SELECT ... FOR UPDATE` on `Event` and `EventTier` rows ensures competing requests for the same seat receive `409 Conflict` while only one succeeds.
- **RS256 Gate Pass & Check-In:** Confirmed bookings issue an RSA-2048 (`RS256`) signed QR pass (`GET /api/bookings/{id}/pass`) with a printable boarding-pass view (`Print / Save Pass`). Staff/organizers verify passes at the gate (`POST /api/tickets/verify`) to prevent duplicate entry or tampered signatures.

## Design & Security Decisions

- **Browse-First Public Discovery vs. Protected Transactions:** `GET /api/events` and `GET /api/events/search` (along with `GET /api/events/{id}/seats` and `GET /api/promos/active`) are intentionally public so visitors can browse upcoming shows, venues, and live seat availability before signing in. All mutating, user-specific, and privileged endpoints—including booking, seat locking, cancellation, profile/bookings access, e-ticket pass retrieval, venue check-in verification, and organizer/admin management—are strictly protected with `RS256` (RSA-2048) JWT authentication and RBAC (`401 Unauthorized` / `403 Forbidden`).

## Live Deployment Guide (Render + Vercel)

### 1. Backend on Render (FastAPI + PostgreSQL)
- Connect this repository on Render (uses [render.yaml](render.yaml) with `rootDir: backend`).
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Healthcheck Path:** `/api/health`
- **Environment Variables:**
  - `DATABASE_URL` — PostgreSQL connection string (`postgres://` is automatically normalized to `postgresql+psycopg2://`)
  - `SECRET_KEY` — Strong random JWT signing key
  - `ALLOWED_ORIGINS` — Comma-separated frontend URLs (e.g. `https://your-app.vercel.app`)
  - `AUTO_SEED` — `true` (idempotently seeds multi-category events, `WELCOME20`, and demo admin on startup)

### 2. Frontend on Vercel (React 19 + Vite)
- Import the repository in Vercel with **Root Directory** set to `frontend` ([vercel.json](frontend/vercel.json) handles SPA rewrites).
- **Environment Variable:**
  - `VITE_API_BASE_URL` — Your live Render backend URL (e.g. `https://stagepass-api.onrender.com`)

## Test Report

### Backend (`pytest`)
```bash
cd backend
source venv/bin/activate
python -m pytest -q
```
- **Result:** `79 passed` across backend test modules (auth, RSA-2048 `RS256` + AES-256-GCM cryptography, RBAC & ownership, profile, admin users/bookings/telemetry, events, tiers, universal 3D seat map & mixed-seat pricing, real-time seat locks & `409` concurrency, atomic cancellation & seat release, waitlist, smart promos, promo management, RS256 QR e-ticket pass & `/api/tickets/verify` check-in, organizer/admin dashboard CRUD, idempotent demo seeding, concurrency, idempotency, healthcheck, rate limiting, and spec contract).

### Frontend (`npm test` & `npm run build`)
```bash
cd frontend
npm test
npm run build
```
- **Result:** `48 passed` across `17` test files (`api.test.js`, `authHardening.test.js`, `AuthPage.test.jsx`, `events.test.js`, `TicketQrSvg.test.jsx`, `ETicketPrint.test.jsx`, `EventCard.test.jsx`, `BookingCard.test.jsx`, `SettingsAndWelcome.test.jsx`, `Tilt3DCard.test.jsx`, `BookMyShowDiscovery.test.jsx`, `SeatMap3D.test.jsx`, `seatLockingMilestone1.test.jsx`, `cancellationMilestone2.test.jsx`, `eticketMilestone3.test.jsx`, `organizerDashboardMilestone4.test.jsx`, `GateCheckIn.test.jsx`).
- **Production Build:** `vite build` succeeds cleanly (61 modules).

## Screenshots
*(Add screenshots of the Discover, Auth Portal, My Bookings / 3D QR E-Ticket, and Admin Control Center views here before final submission.)*

## My AI Usage

- **AI Tools Used:** Gemini / Antigravity coding assistant.
- **How AI Was Used:**
  - Designing the REST API structure, PostgreSQL row-locking (`SELECT ... FOR UPDATE`), HMAC-signed pass verification, 5-minute seat holds, waitlist auto-promotion, and idempotency key recovery.
  - Following TDD Red → Green → Refactor cycles across backend `pytest` suites and frontend Vitest + React Testing Library tests.
  - Architecting the modular React 19 + Tailwind CSS v4 frontend with Light/Dark themes, 3D animations (`Tilt3DCard`, `HeroBackdrop3D`, `ETicketModal`), and Admin Control Center.
- **Reflection:** Using AI accelerated feature delivery, edge-case test coverage, and UI modularization while keeping every requirement verified through automated backend (`pytest` against real PostgreSQL) and frontend (`vitest`) test suites. All AI-assisted commits include `Co-authored-by:` trailers, and raw session exports belong in `prompts/`.

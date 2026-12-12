# StagePass — Event Ticket Booking System

Full-stack, concurrency-safe Event Ticket Booking System built with **FastAPI**, **PostgreSQL**, **SQLAlchemy**, and **React 19 + Vite + Tailwind CSS v4**, following **Test-Driven Development (Red → Green → Refactor)**.

## Features & Architecture

- **Clean Service Layer:** Thin FastAPI routers (`backend/app/routers/`) delegating business logic to `event_service.py` and `booking_service.py`.
- **Centralized Config & Observability:** `pydantic-settings` configuration (`app/config.py`), `X-Request-ID` + structured timing logs, DB-verified `/health` readiness check (`SELECT 1`), and sliding-window auth rate limiting.
- **Database Migrations & Precision:** PostgreSQL with **Alembic** migrations (`backend/alembic/`), `Numeric(10, 2)` monetary columns, and query indexes on event dates and booking keys.
- **Concurrency Safety:** PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) on event seat decrements and promo redemptions, verified with a multi-threaded `ThreadPoolExecutor` test.
- **Idempotency Keys:** `Idempotency-Key` header (`bookings.py` + unique `(user_id, idempotency_key)` constraint with `IntegrityError` recovery) prevents duplicate reservations on retries.
- **DevOps Ready:** Full-stack `docker-compose.yml` (PostgreSQL + FastAPI + Nginx React SPA) and GitHub Actions CI (`.github/workflows/ci.yml`).
- **Promo Codes & Business Rules:** Unique `event_code` enforcement, past-event booking/cancellation blocks, whole-number ticket validation (`>= 1` and `<= seats_available`), active-booking delete guard, and seat restoration on cancellation.
- **Admin Analytics & Modular UI:** Revenue/occupancy breakdown, promo code management, scannable QR digital e-tickets (`TicketQrSvg`), and a dark glassmorphic Tailwind CSS v4 frontend.

## API Endpoints

| Group | Method & Path | Access | Notes |
|---|---|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login` | Public | Returns user profile / JWT bearer token |
| Events | `GET /api/events` | Authenticated | Lists upcoming events (`date_time > now`) |
| Events | `GET /api/events/search` | Authenticated | Filter by `name`, `venue`, `category`, `start_date`, `end_date`, `min_price`, `max_price` |
| Events | `POST /api/events`, `PUT /api/events/{id}`, `DELETE /api/events/{id}` | Admin | Event CRUD (blocks delete if active bookings exist) |
| Events | `POST /api/events/{id}/add-seats`, `GET /api/events/analytics` | Admin | Add inventory seats / view revenue & occupancy |
| Bookings | `POST /api/events/{id}/book` | Authenticated | Body `{ "tickets": 2, "promo_code"?: "WELCOME20" }`, optional `Idempotency-Key` header |
| Bookings | `GET /api/bookings/me` | Authenticated | Lists logged-in user's bookings with embedded event summary |
| Bookings | `POST /api/bookings/{id}/cancel` | Owner | Cancels confirmed upcoming booking and restores seats |
| Promos | `GET /api/promos`, `POST /api/promos` | Admin | List & create percentage discount promo codes |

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
Copy `.env.example` to `.env` (or export variables in your shell) and update PostgreSQL credentials:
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

## Test Report

### Backend (`pytest --cov=app`)
```bash
cd backend
source venv/bin/activate
python -m pytest --cov=app --cov-fail-under=90 -q
```
- **Result:** `49 passed` across 10 test modules (auth, events, bookings, concurrency, idempotency, promo restoration, pagination, healthcheck, rate limiting, and spec contract)
- **Coverage:** **95%+** enforced via CI (`--cov-fail-under=90`)

### Frontend (`npm test` & `npm run build`)
```bash
cd frontend
npm test
npm run build
```
- **Result:** `12 passed` across 5 test files (`api.test.js`, `events.test.js`, `TicketQrSvg.test.jsx`, `EventCard.test.jsx`, `BookingCard.test.jsx`)
- **Production Build:** `vite build` succeeds cleanly

## Screenshots
*(Add screenshots of the Discover, Auth Portal, My Bookings / QR E-Ticket, and Admin Analytics views here before final submission.)*

## My AI Usage

- **AI Tools Used:** Gemini / Antigravity coding assistant.
- **How AI Was Used:**
  - Brainstorming the REST API structure, PostgreSQL row-locking (`SELECT ... FOR UPDATE`), and idempotency key design.
  - Following TDD Red → Green → Refactor cycles: generating initial failing test suites for auth, events, bookings, concurrency, and spec contract alignment before implementing service logic.
  - Refactoring the React frontend into modular Tailwind CSS v4 components (`Navbar`, `AuthPage`, `EventCard`, `EventFilters`, `BookingCard`, `ETicketModal`, `EventFormFields`) and adding Vitest + React Testing Library unit/component tests.
  - Auditing the codebase against the kata specification to catch and fix route mismatches (`POST /api/events/{id}/book`, `POST /api/bookings/{id}/cancel`), auth protection on events, and UI edge cases (`Event Started` / `Sold Out` states).
- **Reflection:** Using AI accelerated boilerplate, test-case enumeration, and UI modularization, while keeping all business rules verified through automated backend (`pytest` against real PostgreSQL) and frontend (`vitest`) test suites. All AI-assisted commits include `Co-authored-by:` trailers, and raw session exports are stored in `prompts/`.

# StagePass — Production-Grade Event Ticket Booking System

Full-stack, concurrency-safe event ticketing platform built with **FastAPI**, **PostgreSQL**, **SQLAlchemy**, and **React (Vite)** following **TDD (Red -> Green -> Refactor)**.

## Key Features
- **Clean Service Architecture:** `app/services/event_service.py` & `app/services/booking_service.py` with thin routers.
- **Concurrency Safety:** PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) verified with an 8-thread `ThreadPoolExecutor` test.
- **Idempotency Keys:** `Idempotency-Key` header prevents duplicate charges/reservations on retries.
- **Promo Code Engine & Anti-Scalping:** Row-locked coupon redemption (`WELCOME20`), max 6 tickets per booking, past-event blocks, and active-booking delete guard.
- **Test Coverage:** `pytest --cov=backend/app` -> **40 passed (96% coverage)**.

## Run Locally
- Backend: `cd backend && source venv/bin/activate && uvicorn app.main:app --reload`
- Frontend: `cd frontend && npm run dev`
- Default Admin: `admin@example.com` / `Admin123!`

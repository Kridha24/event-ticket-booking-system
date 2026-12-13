# StagePass — TDD Workflow & Prompt Log

StagePass was engineered using strict **Test-Driven Development (Red → Green → Refactor)** across both the FastAPI/PostgreSQL backend (`pytest`) and React/Vite frontend (`Vitest`).

## TDD Process Gate

Every major feature milestone followed a three-step discipline:

1. **RED Phase (`test(tdd): ...`):** Write failing backend integration tests (`backend/tests/`) and frontend component/client tests (`frontend/src/__tests__/`) first, run `pytest` and `vitest run` to confirm expected failures, and commit the failing test suite.
2. **GREEN Phase (`feat(...): ...`):** Implement the minimal, clean production code required for all new and existing tests to pass (`pytest -q`, `npm test`, and `npm run build`).
3. **REFACTOR Phase:** Clean up shared helpers, role guards, and UI state while keeping 100% of backend and frontend tests passing.

---

## Key Engineering Prompts by Milestone

### 1. Authentication & RBAC Hardening
> Audit the current authentication and authorization setup in StagePass (`backend/app` and `frontend/src`), and implement real authentication + RBAC using strict TDD (Red -> Green -> Refactor):
> - Password hashing & registration/login (`200` with token vs `401` on invalid credentials)
> - Token verification & expiry/tamper rejection (`401`)
> - RBAC (`user` vs `organizer`/`admin` returning `403` on privileged routes)
> - Resource ownership (preventing IDOR when accessing another user's bookings/events)
> - Frontend auth state, `Authorization` header attachment, and `401` session handling.

### 2. Google OAuth & `cryptography` (RSA-2048 RS256 + AES-256-GCM)
> Implement real Google authentication and RBAC authorization for StagePass using Python `cryptography` (RSA-2048 + AES-256-GCM), following strict Red -> Green -> Refactor TDD:
> - `POST /api/auth/google`: Verify Google ID token (`GOOGLE_CLIENT_ID` audience, valid issuer, expiry, `email_verified`), map/create user with default `user` role, and issue StagePass `RS256` tokens.
> - Use RSA-2048 (`RS256`) for signing and verifying StagePass tokens and AES-256-GCM (`AESGCM`) with random nonces for encrypting sensitive token/session values at rest.
> - Wire Google Sign-In button/handler in `frontend/src/` using `VITE_GOOGLE_CLIENT_ID`.

### 3. Milestone 1 — Real-Time Seat Locking & Concurrency Safety
> Implement Real-Time Seat Locking & Concurrency Safety following strict Red -> Green -> Refactor TDD:
> - Support temporary seat locking (`POST /api/events/{event_id}/seats/lock` and `DELETE /api/events/{event_id}/seats/lock`) with a configurable TTL (`locked_until` UTC timestamp) bound to `current_user.id`.
> - Enforce DB/transaction concurrency safety: active lock by User A returns `409 Conflict` to User B; expired locks automatically release seats; booking consumes the owner's active lock atomically.
> - Frontend: display locked vs booked vs selected seats, show live countdown timer, and handle `409 Conflict` with clear feedback and seat map refresh.

### 4. Milestone 2 — Atomic Booking Cancellation & Seat Release
> Implement Booking Cancellation & Automatic Seat Release following strict Red -> Green -> Refactor TDD:
> - Enforce ownership/RBAC on `POST /api/bookings/{booking_id}/cancel` (`401` unauthenticated, `403` non-owner, `409`/conflict on already-cancelled).
> - Atomically mark booking cancelled (`cancelled_at`), release `seat_labels` and restore event/tier inventory inside `SELECT ... FOR UPDATE`.
> - Frontend: wire `api.cancelBooking(...)` in `Your Bookings`, update booking status/timestamp immediately, and refresh event seat availability.

### 5. Milestone 3 — RS256-Signed QR E-Ticket Pass & Venue Check-In Verification
> Implement RS256-Signed QR E-Ticket Pass & Venue Check-In Verification following strict Red -> Green -> Refactor TDD:
> - Issue tamper-evident RSA-2048 (`RS256`) signed QR pass tokens via `GET /api/bookings/{booking_id}/pass` (owner/admin only).
> - Add `POST /api/tickets/verify` (`organizer`/`admin` only -> `403` for regular `user`) to verify RS256 signature, reject cancelled/tampered passes, and atomically record `checked_in_at` to prevent duplicate entry.
> - Frontend: render scannable QR pass on confirmed bookings in `BookingCard` / `ETicketModal` and check-in verifier UI in `AdminDashboard`.

### 6. Milestone 4 — Organizer / Admin Dashboard & `ListYourShow` Management
> Implement Organizer / Admin Dashboard & `ListYourShow` Management following strict Red -> Green -> Refactor TDD:
> - Enforce `require_role("admin", "organizer")` on event CRUD, `/add-seats`, `/analytics`, and promo management routes while blocking regular `user` accounts with `403`.
> - Enable `organizer` and `admin` roles in `ListYourShow` / `HostAndPromoPage` and add a **Manage Listed Shows** section with `Edit` and `Delete` actions inside `AdminDashboard`.

### 7. Google OAuth Removal & Idempotent Demo Seeding / Autofill (Red -> Green -> Refactor)
> - **RED:** Added [test_demo_seed_and_auth_cleanup.py](file:///Users/kridha/Desktop/event-ticket-booking-system/backend/tests/test_demo_seed_and_auth_cleanup.py) (idempotent seeding of `demo@stagepass.dev`, `host@stagepass.dev`, tiered events, and `STAGE10`/`VIP20`/`WELCOME20` promos; `/api/auth/google` returning `404`/`405`) and [AuthPage.test.jsx](file:///Users/kridha/Desktop/event-ticket-booking-system/frontend/src/__tests__/AuthPage.test.jsx) (no Google Sign-In UI; `Fill Demo Attendee` & `Fill Demo Organizer` buttons). Confirmed expected RED failures before editing implementation.
> - **GREEN:** Removed remaining Google OAuth code (`AuthPage.jsx`, `useAuth.js`, `api.js`, `auth.py`, `schemas.py`, `config.py`), updated `seed_data(db=None)` in [seed.py](file:///Users/kridha/Desktop/event-ticket-booking-system/backend/seed.py), and added one-click demo autofill buttons on [AuthPage.jsx](file:///Users/kridha/Desktop/event-ticket-booking-system/frontend/src/components/AuthPage.jsx).
> - **REFACTOR & VERIFY:** Verified `77 passed` (`pytest -q`), `46 passed` across `15` test files (`npm test`), and clean `vite build`.

### 8. Concurrent Seat Locking (`409 Conflict`) & Gate Check-In Verifier (Red -> Green -> Refactor)
> - **RED:** Added [test_concurrency_and_gate_tdd.py](file:///Users/kridha/Desktop/event-ticket-booking-system/backend/tests/test_concurrency_and_gate_tdd.py) (`ThreadPoolExecutor` concurrent lock/book contention returning `[201, 409]`, plus expired lock automatic release) and [GateCheckIn.test.jsx](file:///Users/kridha/Desktop/event-ticket-booking-system/frontend/src/__tests__/GateCheckIn.test.jsx) (`Use My Ticket` helper + green Valid Entry, amber Already Checked In, and red Invalid/Tampered Signature UI states). Confirmed `GateCheckIn.test.jsx` failed in RED before implementation.
> - **GREEN:** Added `handleUseMyTicket`, the `Use My Ticket` button, and accessible `role="status"` + `data-testid="gate-scan-result"` result banner to [AdminDashboard.jsx](file:///Users/kridha/Desktop/event-ticket-booking-system/frontend/src/components/AdminDashboard.jsx).
> - **REFACTOR & VERIFY:** Verified `79 passed` (`pytest -q`), `47 passed` across `16` test files (`npm test`), and clean `vite build` (`61 modules`).

### 9. Printable Boarding-Pass E-Ticket & Final Submission Polish (Red -> Green -> Refactor)
> - **RED:** Added [ETicketPrint.test.jsx](file:///Users/kridha/Desktop/event-ticket-booking-system/frontend/src/__tests__/ETicketPrint.test.jsx) asserting a printable boarding-pass view (`data-testid="boarding-pass-printable"`) and `"Print / Save Pass"` button invoking `window.print()`. Confirmed RED failure before implementation.
> - **GREEN:** Added `.boarding-pass-print`, `.no-print`, and the `"Print / Save Pass"` button in [ETicketModal.jsx](file:///Users/kridha/Desktop/event-ticket-booking-system/frontend/src/components/ETicketModal.jsx), plus `@media print` styling in [index.css](file:///Users/kridha/Desktop/event-ticket-booking-system/frontend/src/index.css).
> - **REFACTOR & DOCS:** Updated [README.md](file:///Users/kridha/Desktop/event-ticket-booking-system/README.md) with live URLs, demo Attendee/Organizer/Admin credentials, System Architecture & RS256 diagram, Seat-Locking state lifecycle, and verified full `pytest`, `npm test`, and `npm run build` suites.

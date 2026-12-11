# StagePass — Event Ticket Booking System

Full-stack Event Ticket Booking System built with **FastAPI**, **PostgreSQL**, **SQLAlchemy**, and **React (Vite)** using **Test-Driven Development (TDD)**.

## Features
- JWT Authentication & Role-Based Access Control (`admin` / `user`)
- Public Event Discovery with Search & Category Filters
- Admin Event Creation & Deletion
- Atomic Ticket Booking with Row-Level Locking (`with_for_update()`) & Seat Restoration on Cancel
- 12 Automated `pytest` Integration Tests on an Isolated PostgreSQL Test DB

## Setup & Run

### Backend
```bash
cd backend && python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
createdb event_booking_db && createdb event_booking_test_db
pytest
python seed.py
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend && npm install && npm run dev
```

- App URL: `http://localhost:5173`
- Demo Admin: `admin@example.com` / `Admin123!`

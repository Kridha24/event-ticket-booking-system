from contextlib import asynccontextmanager
import logging
import os
import time
import uuid
from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session
from app import models  # noqa: F401
from app.config import settings
from app.database import Base, engine, get_db
from app.routers import auth, bookings, events, promos, waitlist

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("stagepass.api")

if not settings.skip_create_all:
    Base.metadata.create_all(bind=engine)
    inspector = inspect(engine)
    for table_name, col_name, col_ddl in (
        ("bookings", "seat_labels", "JSON DEFAULT '[]'"),
        ("bookings", "cancelled_at", "TIMESTAMPTZ"),
        ("seat_holds", "seat_labels", "JSON DEFAULT '[]'"),
        ("users", "google_sub_encrypted", "VARCHAR"),
    ):
        if table_name in inspector.get_table_names():
            cols = {c["name"] for c in inspector.get_columns(table_name)}
            if col_name not in cols:
                with engine.begin() as conn:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_ddl}"))

@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.auto_seed and not settings.skip_create_all and "PYTEST_CURRENT_TEST" not in os.environ:
        try:
            from seed import seed_data

            seed_data()
        except Exception as exc:
            logger.warning("Auto-seed skipped on startup: %s", exc)
    yield


app = FastAPI(title="Event Ticket Booking System", lifespan=lifespan)


@app.middleware("http")
async def request_context_middleware(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
    response.headers["X-Request-ID"] = request_id
    logger.info(
        "request_id=%s method=%s path=%s status=%s duration_ms=%s",
        request_id,
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
    )
    return response


# Register CORSMiddleware last so it is the outermost middleware and handles OPTIONS preflight first
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"https://.*\.vercel\.app" if settings.allow_vercel_previews else None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    max_age=600,
)


app.include_router(auth.router)
app.include_router(events.router)
app.include_router(bookings.router)
app.include_router(bookings.tickets_router)
app.include_router(promos.router)
app.include_router(waitlist.router)


@app.get("/health")
@app.get("/api/health")
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ok", "database": "connected"}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable",
        ) from exc

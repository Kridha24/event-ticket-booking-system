from datetime import date, datetime, time, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Booking, Event, User
from app.schemas import AddSeatsRequest, EventCreate, EventResponse, EventUpdate
from app.security import require_admin

router = APIRouter(prefix="/api/events", tags=["Events"])


@router.get("", response_model=list[EventResponse])
def list_events(db: Session = Depends(get_db)):
    return db.query(Event).order_by(Event.date_time.asc()).all()


@router.get("/search", response_model=list[EventResponse])
def search_events(
    name: str | None = Query(default=None),
    venue: str | None = Query(default=None),
    category: str | None = Query(default=None),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    db: Session = Depends(get_db),
):
    query = db.query(Event)
    if name:
        query = query.filter(Event.name.ilike(f"%{name.strip()}%"))
    if venue:
        query = query.filter(Event.venue.ilike(f"%{venue.strip()}%"))
    if category:
        query = query.filter(Event.category.ilike(category.strip()))
    if start_date:
        start_dt = datetime.combine(start_date, time.min, tzinfo=timezone.utc)
        query = query.filter(Event.date_time >= start_dt)
    if end_date:
        end_dt = datetime.combine(end_date, time.max, tzinfo=timezone.utc)
        query = query.filter(Event.date_time <= end_dt)
    if min_price is not None:
        query = query.filter(Event.ticket_price >= min_price)
    if max_price is not None:
        query = query.filter(Event.ticket_price <= max_price)
    return query.order_by(Event.date_time.asc()).all()


@router.get("/analytics")
def events_analytics(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    events = db.query(Event).order_by(Event.date_time.asc()).all()
    breakdown = []
    total_revenue = 0.0
    total_tickets_sold = 0

    for ev in events:
        sold, rev = (
            db.query(
                func.coalesce(func.sum(Booking.tickets), 0),
                func.coalesce(func.sum(Booking.total_price), 0.0),
            )
            .filter(Booking.event_id == ev.id, Booking.status == "confirmed")
            .one()
        )
        sold = int(sold)
        rev = float(rev)
        total_capacity = sold + ev.seats_available
        occupancy_pct = round((sold / total_capacity) * 100, 1) if total_capacity > 0 else 0.0

        total_revenue += rev
        total_tickets_sold += sold
        breakdown.append(
            {
                "event_id": ev.id,
                "event_code": ev.event_code,
                "name": ev.name,
                "category": ev.category,
                "tickets_sold": sold,
                "seats_available": ev.seats_available,
                "occupancy_pct": occupancy_pct,
                "revenue": rev,
            }
        )

    return {
        "total_events": len(events),
        "total_tickets_sold": total_tickets_sold,
        "total_revenue": total_revenue,
        "events": breakdown,
    }


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    existing = db.query(Event).filter(Event.event_code == payload.event_code).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Event code already exists",
        )
    event = Event(**payload.model_dump())
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: int,
    payload: EventUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    duplicate = (
        db.query(Event)
        .filter(Event.event_code == payload.event_code, Event.id != event_id)
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Event code already exists",
        )

    for field, value in payload.model_dump().items():
        setattr(event, field, value)

    db.commit()
    db.refresh(event)
    return event


@router.post("/{event_id}/add-seats", response_model=EventResponse)
def add_seats(
    event_id: int,
    payload: AddSeatsRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    event = db.query(Event).filter(Event.id == event_id).with_for_update().first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    event.seats_available += payload.seats
    db.commit()
    db.refresh(event)
    return event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    active_bookings = (
        db.query(Booking)
        .filter(Booking.event_id == event_id, Booking.status == "confirmed")
        .count()
    )
    if active_bookings > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete event with active confirmed bookings",
        )

    db.query(Booking).filter(Booking.event_id == event_id).delete()
    db.delete(event)
    db.commit()
    return None

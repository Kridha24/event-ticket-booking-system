from datetime import date, datetime, time, timezone
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models import Booking, Event, EventTier, SeatHold, User, WaitlistEntry
from app.schemas import EventCreate, EventUpdate
from app.telemetry import telemetry_store


def list_all_events(db: Session, limit: int | None = None, offset: int = 0) -> list[Event]:
    now = datetime.now(timezone.utc)
    query = db.query(Event).filter(Event.date_time > now).order_by(Event.date_time.asc()).offset(offset)
    if limit is not None:
        query = query.limit(limit)
    return query.all()


def search_filtered_events(
    db: Session,
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    limit: int | None = None,
    offset: int = 0,
) -> list[Event]:
    query = db.query(Event).filter(Event.date_time > datetime.now(timezone.utc))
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
    query = query.order_by(Event.date_time.asc()).offset(offset)
    if limit is not None:
        query = query.limit(limit)
    return query.all()


def create_new_event(db: Session, payload: EventCreate) -> Event:
    existing = db.query(Event).filter(Event.event_code == payload.event_code).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Event code already exists",
        )
    data = payload.model_dump(exclude={"tiers"})
    if payload.tiers:
        data["seats_available"] = sum(t.seats_total for t in payload.tiers)
        data["ticket_price"] = min(t.price for t in payload.tiers)
    event = Event(**data)
    db.add(event)
    db.flush()
    if payload.tiers:
        for tier in payload.tiers:
            db.add(
                EventTier(
                    event_id=event.id,
                    name=tier.name.strip(),
                    price=tier.price,
                    seats_total=tier.seats_total,
                    seats_available=tier.seats_total,
                )
            )
    db.commit()
    db.refresh(event)
    return event


def update_existing_event(db: Session, event_id: int, payload: EventUpdate) -> Event:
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


def add_event_seats(db: Session, event_id: int, seats: int) -> Event:
    event = db.query(Event).filter(Event.id == event_id).with_for_update().first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    event.seats_available += seats
    db.commit()
    db.refresh(event)
    return event


def delete_existing_event(db: Session, event_id: int) -> None:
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


def get_events_analytics(db: Session) -> dict:
    events = db.query(Event).order_by(Event.date_time.asc()).all()
    breakdown = []
    total_revenue = 0.0
    total_tickets_sold = 0
    total_capacity_all = 0
    total_discount_given = 0.0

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
        gross_list_price = round(sold * float(ev.ticket_price), 2)
        total_discount_given += max(0.0, round(gross_list_price - rev, 2))

        total_capacity = sold + ev.seats_available
        occupancy_pct = round((sold / total_capacity) * 100, 1) if total_capacity > 0 else 0.0

        total_revenue += rev
        total_tickets_sold += sold
        total_capacity_all += total_capacity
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

    total_users = db.query(User).count()
    total_admins = db.query(User).filter(User.role == "admin").count()
    confirmed_bookings_count = (
        db.query(Booking).filter(Booking.status == "confirmed").count()
    )
    cancelled_bookings_count = (
        db.query(Booking).filter(Booking.status == "cancelled").count()
    )
    cancelled_revenue = float(
        db.query(func.coalesce(func.sum(Booking.total_price), 0.0))
        .filter(Booking.status == "cancelled")
        .scalar()
        or 0.0
    )
    avg_order_value = (
        round(total_revenue / confirmed_bookings_count, 2)
        if confirmed_bookings_count > 0
        else 0.0
    )
    overall_occupancy_pct = (
        round((total_tickets_sold / total_capacity_all) * 100, 1)
        if total_capacity_all > 0
        else 0.0
    )
    now = datetime.now(timezone.utc)
    active_seat_holds = (
        db.query(SeatHold)
        .filter(SeatHold.released.is_(False), SeatHold.expires_at > now)
        .count()
    )
    waitlist_waiting_count = (
        db.query(WaitlistEntry).filter(WaitlistEntry.status == "WAITING").count()
    )
    waitlist_notified_count = (
        db.query(WaitlistEntry).filter(WaitlistEntry.status == "NOTIFIED").count()
    )
    checked_in_count = (
        db.query(Booking).filter(Booking.checked_in_at.isnot(None)).count()
    )

    return {
        "total_events": len(events),
        "total_tickets_sold": total_tickets_sold,
        "total_revenue": round(total_revenue, 2),
        "total_discount_given": round(total_discount_given, 2),
        "cancelled_revenue": round(cancelled_revenue, 2),
        "avg_order_value": avg_order_value,
        "confirmed_bookings_count": confirmed_bookings_count,
        "cancelled_bookings_count": cancelled_bookings_count,
        "total_users": total_users,
        "total_admins": total_admins,
        "total_capacity": total_capacity_all,
        "overall_occupancy_pct": overall_occupancy_pct,
        "active_seat_holds": active_seat_holds,
        "waitlist_waiting_count": waitlist_waiting_count,
        "waitlist_notified_count": waitlist_notified_count,
        "checked_in_count": checked_in_count,
        "telemetry": telemetry_store.snapshot(),
        "events": breakdown,
    }

from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.models import Booking, Event, User
from app.schemas import BookingCreate


def _ensure_future_event(event: Event) -> None:
    now = datetime.now(timezone.utc)
    ev_dt = event.date_time
    if ev_dt.tzinfo is None:
        ev_dt = ev_dt.replace(tzinfo=timezone.utc)
    if ev_dt <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Event has already started or passed",
        )


def create_booking(db: Session, current_user: User, payload: BookingCreate) -> Booking:
    event = db.query(Event).filter(Event.id == payload.event_id).with_for_update().first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    _ensure_future_event(event)

    if event.seats_available < payload.tickets:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Not enough seats available",
        )

    event.seats_available -= payload.tickets
    booking = Booking(
        user_id=current_user.id,
        event_id=event.id,
        tickets=payload.tickets,
        total_price=event.ticket_price * payload.tickets,
        status="confirmed",
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking


def list_user_bookings(db: Session, current_user: User) -> list[Booking]:
    return (
        db.query(Booking)
        .filter(Booking.user_id == current_user.id)
        .order_by(Booking.booked_at.desc())
        .all()
    )


def cancel_user_booking(db: Session, current_user: User, booking_id: int) -> Booking:
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")

    if booking.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    if booking.status == "cancelled":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Booking already cancelled",
        )

    event = db.query(Event).filter(Event.id == booking.event_id).with_for_update().first()
    if event:
        _ensure_future_event(event)
        event.seats_available += booking.tickets

    booking.status = "cancelled"
    db.commit()
    db.refresh(booking)
    return booking

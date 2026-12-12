from datetime import date
from fastapi import APIRouter, Depends, Header, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.schemas import (
    AddSeatsRequest,
    BookingCreate,
    BookingResponse,
    EventBookRequest,
    EventCreate,
    EventResponse,
    EventSeatsResponse,
    EventUpdate,
    SeatHoldRequest,
    SeatHoldResponse,
    WaitlistEntryResponse,
    WaitlistJoinRequest,
)
from app.security import get_current_user, require_role
from app.services import booking_service, event_service

router = APIRouter(prefix="/api/events", tags=["Events"])


@router.get("", response_model=list[EventResponse])
def list_events(
    limit: int | None = Query(default=None, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    return event_service.list_all_events(db, limit=limit, offset=offset)


@router.get("/search", response_model=list[EventResponse])
def search_events(
    name: str | None = Query(default=None),
    venue: str | None = Query(default=None),
    category: str | None = Query(default=None),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    limit: int | None = Query(default=None, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    return event_service.search_filtered_events(
        db=db,
        name=name,
        venue=venue,
        category=category,
        start_date=start_date,
        end_date=end_date,
        min_price=min_price,
        max_price=max_price,
        limit=limit,
        offset=offset,
    )


@router.get("/analytics")
def events_analytics(db: Session = Depends(get_db), _: User = Depends(require_role("admin", "organizer"))):
    return event_service.get_events_analytics(db)


@router.get("/{event_id}/seats", response_model=EventSeatsResponse)
def get_event_seats(event_id: int, db: Session = Depends(get_db)):
    return booking_service.get_event_seats_layout(db, event_id)


@router.post("/{event_id}/seats/lock", response_model=SeatHoldResponse, status_code=status.HTTP_201_CREATED)
def lock_event_seats(
    event_id: int,
    payload: SeatHoldRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.create_or_refresh_seat_hold(db, current_user, event_id, payload)


@router.delete("/{event_id}/seats/lock", status_code=status.HTTP_204_NO_CONTENT)
def unlock_event_seats(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking_service.release_seat_hold(db, current_user, event_id)
    return None


@router.post("/{event_id}/hold", response_model=SeatHoldResponse, status_code=status.HTTP_201_CREATED)
def hold_event_seats(
    event_id: int,
    payload: SeatHoldRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.create_or_refresh_seat_hold(db, current_user, event_id, payload)


@router.delete("/{event_id}/hold", status_code=status.HTTP_204_NO_CONTENT)
def release_event_hold(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking_service.release_seat_hold(db, current_user, event_id)
    return None


@router.post("/{event_id}/waitlist", response_model=WaitlistEntryResponse, status_code=status.HTTP_201_CREATED)
def join_event_waitlist(
    event_id: int,
    payload: WaitlistJoinRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.join_waitlist(db, current_user, event_id, payload.tickets)


@router.delete("/{event_id}/waitlist", status_code=status.HTTP_204_NO_CONTENT)
def leave_event_waitlist(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking_service.leave_waitlist(db, current_user, event_id)
    return None


@router.post("/{event_id}/book", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def book_event_tickets(
    event_id: int,
    payload: EventBookRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking_payload = BookingCreate(
        event_id=event_id,
        tickets=payload.tickets,
        promo_code=payload.promo_code,
        tier_name=payload.tier_name,
        seat_labels=payload.seat_labels,
    )
    return booking_service.create_booking(db, current_user, booking_payload, idempotency_key)


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(payload: EventCreate, db: Session = Depends(get_db), _: User = Depends(require_role("admin", "organizer"))):
    return event_service.create_new_event(db, payload)


@router.put("/{event_id}", response_model=EventResponse)
def update_event(event_id: int, payload: EventUpdate, db: Session = Depends(get_db), _: User = Depends(require_role("admin", "organizer"))):
    return event_service.update_existing_event(db, event_id, payload)


@router.post("/{event_id}/add-seats", response_model=EventResponse)
def add_seats(event_id: int, payload: AddSeatsRequest, db: Session = Depends(get_db), _: User = Depends(require_role("admin", "organizer"))):
    return event_service.add_event_seats(db, event_id, payload.seats)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(event_id: int, db: Session = Depends(get_db), _: User = Depends(require_role("admin", "organizer"))):
    event_service.delete_existing_event(db, event_id)
    return None

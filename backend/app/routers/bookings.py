from fastapi import APIRouter, Depends, Header, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.schemas import BookingCreate, BookingResponse, ETicketPassResponse, VerifyPassRequest, VerifyPassResponse
from app.security import get_current_user, require_admin, require_role
from app.services import booking_service

router = APIRouter(prefix="/api/bookings", tags=["Bookings"])
tickets_router = APIRouter(prefix="/api/tickets", tags=["Tickets"])


@router.get("", response_model=list[BookingResponse])
def list_all_bookings(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    return booking_service.list_all_bookings(db, limit=limit, offset=offset)


@router.post("", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def book_tickets(
    payload: BookingCreate,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.create_booking(db, current_user, payload, idempotency_key)


@router.get("/me", response_model=list[BookingResponse])
def get_my_bookings(
    limit: int | None = Query(default=None, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.list_user_bookings(db, current_user, limit=limit, offset=offset)


@router.get("/{booking_id}/pass", response_model=ETicketPassResponse)
def get_booking_eticket_pass(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.get_booking_pass(db, current_user, booking_id)


@router.post("/verify-pass", response_model=VerifyPassResponse)
def verify_pass(
    payload: VerifyPassRequest,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    return booking_service.verify_and_checkin_pass(db, admin_user, payload.token)


@tickets_router.post("/verify", response_model=VerifyPassResponse)
def verify_rs256_ticket(
    payload: VerifyPassRequest,
    db: Session = Depends(get_db),
    staff_user: User = Depends(require_role("admin", "organizer")),
):
    return booking_service.verify_and_checkin_rs256_ticket(db, staff_user, payload.token)


@router.post("/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking_post(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.cancel_user_booking(db, current_user, booking_id)


@router.delete("/{booking_id}", response_model=BookingResponse)
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.cancel_user_booking(db, current_user, booking_id)

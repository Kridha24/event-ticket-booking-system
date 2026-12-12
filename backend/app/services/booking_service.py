import hmac
import math
import re
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.models import Booking, Event, EventTier, PromoCode, SeatHold, User, WaitlistEntry
from app.schemas import (
    BookingCreate,
    EventSeatsResponse,
    SeatHoldRequest,
    SeatZoneSchema,
    VerifyPassResponse,
)
from app.security import compute_pass_hmac, format_signed_pass_token, parse_signed_pass_token
from app.telemetry import telemetry_store


def _build_venue_layout(event: Event) -> tuple[str, str, list[SeatZoneSchema]]:
    cat = (event.category or "").strip().lower()
    if cat in {"dining", "cafes", "cafe", "restaurant", "restaurants"}:
        layout_type = "dining"
        screen_label = "PANORAMIC WINDOW & CHEF'S COUNTER"
        default_per_row = 4
    elif cat in {"concert", "sports"}:
        layout_type = "stadium"
        screen_label = "STADIUM PITCH & ARENA" if cat == "sports" else "MAIN STAGE & SOUND RIG"
        default_per_row = 10
    else:
        layout_type = "cinema"
        screen_label = (
            "ALL EYES THIS WAY — IMAX SCREEN"
            if cat == "cinema"
            else "ALL EYES THIS WAY — MAIN STAGE"
        )
        default_per_row = 8

    tiers = list(event.tiers or [])
    if not tiers:
        total = max(1, int(event.seats_available or 24))
        per_row = min(default_per_row, total)
        num_rows = max(1, min(6, math.ceil(total / per_row)))
        rows = [chr(65 + i) for i in range(num_rows)]
        return (
            layout_type,
            screen_label,
            [
                SeatZoneSchema(
                    tier_name="Standard",
                    price=float(event.ticket_price),
                    seats_total=total,
                    seats_available=int(event.seats_available),
                    rows=rows,
                    seats_per_row=per_row,
                    seat_prefix="STD",
                )
            ],
        )

    zones: list[SeatZoneSchema] = []
    used_prefixes: set[str] = set()
    for t in tiers:
        raw_prefix = re.sub(r"[^A-Z0-9]+", "", t.name.upper())[:8] or "TIER"
        prefix = raw_prefix
        suffix = 1
        while prefix in used_prefixes:
            prefix = f"{raw_prefix[:6]}{suffix}"
            suffix += 1
        used_prefixes.add(prefix)
        total = max(1, int(t.seats_total))
        per_row = min(default_per_row, total)
        num_rows = max(1, min(5, math.ceil(total / per_row)))
        rows = [chr(65 + i) for i in range(num_rows)]
        zones.append(
            SeatZoneSchema(
                tier_name=t.name,
                price=float(t.price),
                seats_total=total,
                seats_available=int(t.seats_available),
                rows=rows,
                seats_per_row=per_row,
                seat_prefix=prefix,
            )
        )
    return layout_type, screen_label, zones


def _valid_labels_for_zones(
    zones: list[SeatZoneSchema], tier_name: str | None = None
) -> set[str]:
    valid: set[str] = set()
    for z in zones:
        if tier_name and z.tier_name != tier_name and z.tier_name != "Standard":
            continue
        for r in z.rows:
            for c in range(1, z.seats_per_row + 1):
                valid.add(f"{z.seat_prefix}-{r}{c}")
    return valid


def _get_taken_seat_labels(
    db: Session, event_id: int, exclude_user_id: int | None = None
) -> tuple[set[str], set[str]]:
    now = datetime.now(timezone.utc)
    booked: set[str] = set()
    for (labels,) in (
        db.query(Booking.seat_labels)
        .filter(Booking.event_id == event_id, Booking.status == "confirmed")
        .all()
    ):
        for lbl in labels or []:
            booked.add(str(lbl).upper())

    held: set[str] = set()
    hq = db.query(SeatHold.seat_labels).filter(
        SeatHold.event_id == event_id,
        SeatHold.released.is_(False),
        SeatHold.expires_at > now,
    )
    if exclude_user_id is not None:
        hq = hq.filter(SeatHold.user_id != exclude_user_id)
    for (labels,) in hq.all():
        for lbl in labels or []:
            held.add(str(lbl).upper())

    return booked, held


def _validate_and_normalize_seats(
    db: Session,
    event: Event,
    seat_labels: list[str] | None,
    tickets: int,
    exclude_user_id: int,
    tier_name: str | None = None,
) -> list[str]:
    if not seat_labels:
        return []
    normalized: list[str] = []
    seen: set[str] = set()
    for raw in seat_labels:
        lbl = str(raw).strip().upper()
        if lbl and lbl not in seen:
            seen.add(lbl)
            normalized.append(lbl)
    if len(normalized) != tickets:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected seat count must match ticket quantity",
        )
    _, _, zones = _build_venue_layout(event)
    valid = _valid_labels_for_zones(zones, tier_name=tier_name)
    if not all(lbl in valid for lbl in normalized):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more selected seats are invalid for this venue tier",
        )
    booked, held = _get_taken_seat_labels(db, event.id, exclude_user_id=exclude_user_id)
    taken = booked | held
    if any(lbl in taken for lbl in normalized):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="One or more selected seats were just reserved by another user",
        )
    return normalized


def get_event_seats_layout(db: Session, event_id: int) -> EventSeatsResponse:
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    layout_type, screen_label, zones = _build_venue_layout(event)
    booked, held = _get_taken_seat_labels(db, event.id)
    return EventSeatsResponse(
        event_id=event.id,
        category=event.category,
        layout_type=layout_type,
        screen_label=screen_label,
        zones=zones,
        booked_seats=sorted(booked),
        held_seats=sorted(held - booked),
    )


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


def _active_held_seats(
    db: Session,
    event_id: int,
    exclude_user_id: int | None = None,
    tier_name: str | None = None,
) -> int:
    now = datetime.now(timezone.utc)
    q = db.query(func.coalesce(func.sum(SeatHold.quantity), 0)).filter(
        SeatHold.event_id == event_id,
        SeatHold.released.is_(False),
        SeatHold.expires_at > now,
    )
    if exclude_user_id is not None:
        q = q.filter(SeatHold.user_id != exclude_user_id)
    if tier_name is not None:
        q = q.filter(SeatHold.tier_name == tier_name)
    return int(q.scalar() or 0)


def create_or_refresh_seat_hold(
    db: Session,
    current_user: User,
    event_id: int,
    payload: SeatHoldRequest,
) -> SeatHold:
    event = db.query(Event).filter(Event.id == event_id).with_for_update().first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    _ensure_future_event(event)

    other_held = _active_held_seats(db, event.id, exclude_user_id=current_user.id)
    if event.seats_available - other_held < payload.tickets:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Not enough unheld seats available",
        )

    resolved_tier: str | None = None
    if payload.tier_name and payload.tier_name.strip():
        tier = (
            db.query(EventTier)
            .filter(EventTier.event_id == event.id, EventTier.name == payload.tier_name.strip())
            .with_for_update()
            .first()
        )
        if not tier:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Tier '{payload.tier_name}' not found",
            )
        tier_other_held = _active_held_seats(
            db, event.id, exclude_user_id=current_user.id, tier_name=tier.name
        )
        if tier.seats_available - tier_other_held < payload.tickets:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Not enough unheld seats in {tier.name} tier",
            )
        resolved_tier = tier.name

    # Release any prior active hold for this user on this event before creating a fresh 5-min lock
    normalized_seats = _validate_and_normalize_seats(
        db,
        event,
        payload.seat_labels,
        payload.tickets,
        exclude_user_id=current_user.id,
        tier_name=resolved_tier,
    )
    db.query(SeatHold).filter(
        SeatHold.event_id == event.id,
        SeatHold.user_id == current_user.id,
        SeatHold.released.is_(False),
    ).update({"released": True})

    hold = SeatHold(
        event_id=event.id,
        user_id=current_user.id,
        tier_name=resolved_tier,
        quantity=payload.tickets,
        seat_labels=normalized_seats,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=5),
        released=False,
    )
    db.add(hold)
    db.commit()
    db.refresh(hold)
    return hold


def release_seat_hold(db: Session, current_user: User, event_id: int) -> None:
    db.query(SeatHold).filter(
        SeatHold.event_id == event_id,
        SeatHold.user_id == current_user.id,
        SeatHold.released.is_(False),
    ).update({"released": True})
    db.commit()


def create_booking(
    db: Session,
    current_user: User,
    payload: BookingCreate,
    idempotency_key: str | None = None,
) -> Booking:
    clean_key = idempotency_key.strip() if idempotency_key and idempotency_key.strip() else None
    if clean_key:
        existing_booking = (
            db.query(Booking)
            .filter(
                Booking.user_id == current_user.id,
                Booking.idempotency_key == clean_key,
            )
            .first()
        )
        if existing_booking:
            telemetry_store.record(
                "IDEMPOTENT_REPLAY",
                f"Deduplicated retry for booking #{existing_booking.id}",
                counter="idempotent_replays",
            )
            return existing_booking

    event = db.query(Event).filter(Event.id == payload.event_id).with_for_update().first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    _ensure_future_event(event)

    other_held = _active_held_seats(db, event.id, exclude_user_id=current_user.id)
    if event.seats_available - other_held < payload.tickets:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Not enough seats available",
        )

    unit_price = float(event.ticket_price)
    selected_tier_name: str | None = None
    event_tiers = (
        db.query(EventTier)
        .filter(EventTier.event_id == event.id)
        .with_for_update()
        .all()
    )
    if event_tiers:
        if payload.tier_name and payload.tier_name.strip():
            target = payload.tier_name.strip().lower()
            tier = next((t for t in event_tiers if t.name.lower() == target), None)
            if not tier:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Tier '{payload.tier_name}' not found for this event",
                )
        else:
            tier = next(
                (t for t in event_tiers if t.seats_available >= payload.tickets),
                event_tiers[0],
            )
        if tier.seats_available < payload.tickets:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Not enough seats available in {tier.name} tier",
            )
        tier.seats_available -= payload.tickets
        unit_price = float(tier.price)
        selected_tier_name = tier.name

    gross_total = unit_price * payload.tickets
    applied_code: str | None = None

    if payload.promo_code and payload.promo_code.strip():
        normalized_code = payload.promo_code.strip().upper()
        promo = (
            db.query(PromoCode)
            .filter(PromoCode.code == normalized_code)
            .with_for_update()
            .first()
        )
        if not promo:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid promo code",
            )
        if not promo.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Promo code is inactive",
            )
        if promo.expires_at:
            exp = (
                promo.expires_at
                if promo.expires_at.tzinfo
                else promo.expires_at.replace(tzinfo=timezone.utc)
            )
            if exp <= datetime.now(timezone.utc):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Promo code has expired",
                )
        if payload.tickets < promo.min_tickets:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Promo code requires at least {promo.min_tickets} ticket(s)",
            )
        if promo.used_count >= promo.max_uses:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Promo code usage limit reached",
            )
        discount = round((gross_total * promo.discount_pct) / 100.0, 2)
        gross_total = max(0.0, round(gross_total - discount, 2))
        promo.used_count += 1
        applied_code = promo.code

    normalized_seats = _validate_and_normalize_seats(
        db,
        event,
        payload.seat_labels,
        payload.tickets,
        exclude_user_id=current_user.id,
        tier_name=selected_tier_name,
    )
    event.seats_available -= payload.tickets
    # Consume any active seat hold held by this user
    db.query(SeatHold).filter(
        SeatHold.event_id == event.id,
        SeatHold.user_id == current_user.id,
        SeatHold.released.is_(False),
    ).update({"released": True})
    db.query(WaitlistEntry).filter(
        WaitlistEntry.event_id == event.id,
        WaitlistEntry.user_id == current_user.id,
        WaitlistEntry.status.in_(["WAITING", "NOTIFIED"]),
    ).update({"status": "CONVERTED"})
    booking = Booking(
        user_id=current_user.id,
        event_id=event.id,
        tickets=payload.tickets,
        total_price=gross_total,
        promo_code=applied_code,
        tier_name=selected_tier_name,
        seat_labels=normalized_seats,
        idempotency_key=clean_key,
        status="confirmed",
    )
    db.add(booking)
    try:
        db.flush()
        booking.pass_signature = format_signed_pass_token(
            booking.id, current_user.id, event.id
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        if clean_key:
            existing = (
                db.query(Booking)
                .filter(
                    Booking.user_id == current_user.id,
                    Booking.idempotency_key == clean_key,
                )
                .first()
            )
            if existing:
                return existing
        raise
    db.refresh(booking)
    return booking


def list_user_bookings(
    db: Session,
    current_user: User,
    limit: int | None = None,
    offset: int = 0,
) -> list[Booking]:
    query = (
        db.query(Booking)
        .filter(Booking.user_id == current_user.id)
        .order_by(Booking.booked_at.desc())
        .offset(offset)
    )
    if limit is not None:
        query = query.limit(limit)
    return query.all()


def list_all_bookings(
    db: Session,
    limit: int = 50,
    offset: int = 0,
) -> list[Booking]:
    return (
        db.query(Booking)
        .order_by(Booking.booked_at.desc())
        .offset(offset)
        .limit(limit)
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
        was_sold_out = event.seats_available == 0
        event.seats_available += booking.tickets
        if booking.tier_name:
            tier = (
                db.query(EventTier)
                .filter(
                    EventTier.event_id == event.id,
                    EventTier.name == booking.tier_name,
                )
                .with_for_update()
                .first()
            )
            if tier:
                tier.seats_available += booking.tickets
        if was_sold_out and event.seats_available > 0:
            budget = event.seats_available
            waiting = (
                db.query(WaitlistEntry)
                .filter(
                    WaitlistEntry.event_id == event.id,
                    WaitlistEntry.status == "WAITING",
                )
                .order_by(WaitlistEntry.created_at.asc())
                .all()
            )
            for entry in waiting:
                if entry.quantity <= budget:
                    entry.status = "NOTIFIED"
                    budget -= entry.quantity
                    telemetry_store.record(
                        "WAITLIST_PROMOTED",
                        f"User #{entry.user_id} promoted for event #{event.id}",
                        counter="waitlist_promotions",
                    )
                if budget <= 0:
                    break

    if booking.promo_code:
        promo = db.query(PromoCode).filter(PromoCode.code == booking.promo_code).with_for_update().first()
        if promo and promo.used_count > 0:
            promo.used_count -= 1

    booking.status = "cancelled"
    db.commit()
    db.refresh(booking)
    return booking


def verify_and_checkin_pass(
    db: Session,
    admin_user: User,
    raw_token: str,
) -> VerifyPassResponse:
    parsed = parse_signed_pass_token(raw_token)
    if not parsed:
        return VerifyPassResponse(
            status="INVALID",
            message="Malformed pass token. Expected format SP-<id>-<signature>.",
        )

    booking_id, provided_sig = parsed
    booking = db.query(Booking).filter(Booking.id == booking_id).with_for_update().first()
    if not booking:
        return VerifyPassResponse(
            status="INVALID",
            message=f"Booking #{booking_id} does not exist.",
        )

    expected_sig = compute_pass_hmac(booking.id, booking.user_id, booking.event_id)
    if not hmac.compare_digest(provided_sig, expected_sig):
        return VerifyPassResponse(
            status="INVALID",
            message="Invalid pass signature. Potential forgery detected.",
            booking_id=booking.id,
        )

    attendee = db.query(User).filter(User.id == booking.user_id).first()
    event = db.query(Event).filter(Event.id == booking.event_id).first()

    if booking.status == "cancelled":
        return VerifyPassResponse(
            status="CANCELLED",
            message="This booking was cancelled and is no longer valid for entry.",
            booking_id=booking.id,
            attendee_name=attendee.name if attendee else None,
            attendee_email=attendee.email if attendee else None,
            event_name=event.name if event else None,
            tickets=booking.tickets,
        )

    if booking.checked_in_at is not None:
        return VerifyPassResponse(
            status="ALREADY_CHECKED_IN",
            message="Pass already scanned and checked in.",
            booking_id=booking.id,
            attendee_name=attendee.name if attendee else None,
            attendee_email=attendee.email if attendee else None,
            event_name=event.name if event else None,
            tickets=booking.tickets,
            seat_labels=list(booking.seat_labels or []),
            checked_in_at=booking.checked_in_at,
        )

    booking.checked_in_at = datetime.now(timezone.utc)
    booking.checked_in_by = admin_user.id
    db.commit()
    db.refresh(booking)
    telemetry_store.record(
        "GATE_CHECKIN",
        f"Checked in booking #{booking.id} ({booking.tickets} ticket(s))",
        counter="checkins_completed",
    )

    return VerifyPassResponse(
        status="VALID_CHECKED_IN",
        message="Valid pass! Attendee checked in successfully.",
        booking_id=booking.id,
        attendee_name=attendee.name if attendee else None,
        attendee_email=attendee.email if attendee else None,
        event_name=event.name if event else None,
        tickets=booking.tickets,
        seat_labels=list(booking.seat_labels or []),
        checked_in_at=booking.checked_in_at,
    )


def join_waitlist(
    db: Session,
    current_user: User,
    event_id: int,
    tickets: int = 1,
) -> WaitlistEntry:
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    _ensure_future_event(event)
    if event.seats_available > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Seats are still available; book directly",
        )
    existing = (
        db.query(WaitlistEntry)
        .filter(WaitlistEntry.event_id == event_id, WaitlistEntry.user_id == current_user.id)
        .first()
    )
    if existing:
        existing.quantity = tickets
        if existing.status == "CONVERTED":
            existing.status = "WAITING"
        db.commit()
        db.refresh(existing)
        return existing

    entry = WaitlistEntry(
        event_id=event_id,
        user_id=current_user.id,
        quantity=tickets,
        status="WAITING",
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def leave_waitlist(db: Session, current_user: User, event_id: int) -> None:
    db.query(WaitlistEntry).filter(
        WaitlistEntry.event_id == event_id,
        WaitlistEntry.user_id == current_user.id,
    ).delete()
    db.commit()


def list_my_waitlist(db: Session, current_user: User) -> list[WaitlistEntry]:
    return (
        db.query(WaitlistEntry)
        .filter(WaitlistEntry.user_id == current_user.id)
        .order_by(WaitlistEntry.created_at.desc())
        .all()
    )

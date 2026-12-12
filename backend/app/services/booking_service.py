import hmac
import math
import re
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.models import Booking, Event, EventTier, PromoCode, SeatHold, User, WaitlistEntry
from app.schemas import (
    BookingCreate,
    ETicketPassResponse,
    EventSeatsResponse,
    SeatHoldRequest,
    SeatZoneSchema,
    VerifyPassResponse,
)
from app.security import (
    compute_pass_hmac,
    create_ticket_token,
    decode_ticket_token,
    format_signed_pass_token,
    parse_signed_pass_token,
)
from app.telemetry import telemetry_store


def _category_defaults(cat: str, base_price: float) -> tuple[str, str, str, int, list[tuple[str, float, float]]]:
    if cat in {"dining", "cafes", "cafe", "restaurant", "restaurants", "workshops"}:
        if cat in {"cafes", "cafe", "workshops"}:
            return (
                "dining",
                "ARTISAN BREW BAR & ACOUSTIC LOUNGE",
                "Spot",
                4,
                [("Lounge Sofa Pod", 699.0, 0.30), ("Brew Bar Counter", 499.0, 0.35), ("Cafe Table", 299.0, 0.35)],
            )
        return (
            "dining",
            "PANORAMIC WINDOW & CHEF'S COUNTER",
            "Table",
            4,
            [("Private Cabana", 1999.0, 0.25), ("Window Table", 999.0, 0.35), ("Main Dining Table", 599.0, 0.40)],
        )
    if cat == "sports":
        return (
            "stadium",
            "STADIUM PITCH & ARENA",
            "Seat",
            10,
            [("Hospitality Box", 3500.0, 0.20), ("Pavilion Stand", 1499.0, 0.35), ("East Stand", 599.0, 0.45)],
        )
    if cat in {"concert", "concerts", "festival", "festivals"}:
        return (
            "stadium",
            "MAIN STAGE & SOUND RIG",
            "Pass",
            10,
            [("VIP Front-Row Pit", 2999.0, 0.20), ("Gold Arena", 1499.0, 0.35), ("General Lawn", 699.0, 0.45)],
        )
    if cat == "cinema":
        return (
            "cinema",
            "ALL EYES THIS WAY — IMAX SCREEN",
            "Seat",
            8,
            [("Recliner VIP", 650.0, 0.25), ("Prime Circle", 380.0, 0.35), ("Classic", 220.0, 0.40)],
        )
    if cat in {"comedy", "theatre"}:
        return (
            "cinema",
            "ALL EYES THIS WAY — MAIN STAGE",
            "Seat",
            8,
            [("Front Row Lounge", 1299.0, 0.25), ("Orchestra Center", 799.0, 0.40), ("Balcony", 499.0, 0.35)],
        )
    return (
        "cinema",
        "ALL EYES THIS WAY — MAIN STAGE",
        "Pass",
        8,
        [("VIP Access", round(base_price * 1.5, 2), 0.30), ("Standard", float(base_price), 0.70)],
    )


def _unique_prefix(name: str, used: set[str]) -> str:
    raw = re.sub(r"[^A-Z0-9]+", "", name.upper())[:8] or "TIER"
    prefix = raw
    suffix = 1
    while prefix in used:
        prefix = f"{raw[:6]}{suffix}"
        suffix += 1
    used.add(prefix)
    return prefix


def _build_venue_layout(event: Event) -> tuple[str, str, str, list[SeatZoneSchema]]:
    cat = (event.category or "").strip().lower()
    layout_type, screen_label, seat_unit, default_per_row, default_sections = _category_defaults(
        cat, float(event.ticket_price)
    )

    tiers = list(event.tiers or [])
    zones: list[SeatZoneSchema] = []
    used_prefixes: set[str] = set()

    if not tiers:
        total_avail = max(1, int(event.seats_available or 24))
        remaining = total_avail
        for idx, (sec_name, sec_price, ratio) in enumerate(default_sections):
            is_last = idx == len(default_sections) - 1
            sec_seats = max(1, remaining if is_last else round(total_avail * ratio))
            if not is_last:
                remaining = max(1, remaining - sec_seats)
            per_row = min(default_per_row, sec_seats)
            num_rows = max(1, min(4, math.ceil(sec_seats / per_row)))
            zones.append(
                SeatZoneSchema(
                    tier_name=sec_name,
                    price=float(sec_price),
                    seats_total=sec_seats,
                    seats_available=sec_seats,
                    rows=[chr(65 + i) for i in range(num_rows)],
                    seats_per_row=per_row,
                    seat_prefix=_unique_prefix(sec_name, used_prefixes),
                )
            )
        return layout_type, screen_label, seat_unit, zones

    for t in tiers:
        total = max(1, int(t.seats_total))
        per_row = min(default_per_row, total)
        num_rows = max(1, min(5, math.ceil(total / per_row)))
        zones.append(
            SeatZoneSchema(
                tier_name=t.name,
                price=float(t.price),
                seats_total=total,
                seats_available=int(t.seats_available),
                rows=[chr(65 + i) for i in range(num_rows)],
                seats_per_row=per_row,
                seat_prefix=_unique_prefix(t.name, used_prefixes),
            )
        )
    return layout_type, screen_label, seat_unit, zones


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
    _, _, _, zones = _build_venue_layout(event)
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
    layout_type, screen_label, seat_unit, zones = _build_venue_layout(event)
    booked, held = _get_taken_seat_labels(db, event.id)
    return EventSeatsResponse(
        event_id=event.id,
        category=event.category,
        layout_type=layout_type,
        screen_label=screen_label,
        seat_unit=seat_unit,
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
        expires_at=datetime.now(timezone.utc) + timedelta(seconds=payload.ttl_seconds),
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

    normalized_seats = _validate_and_normalize_seats(
        db,
        event,
        payload.seat_labels,
        payload.tickets,
        exclude_user_id=current_user.id,
        tier_name=payload.tier_name.strip() if payload.tier_name and payload.tier_name.strip() else None,
    )

    unit_price = float(event.ticket_price)
    selected_tier_name: str | None = None
    event_tiers = (
        db.query(EventTier)
        .filter(EventTier.event_id == event.id)
        .with_for_update()
        .all()
    )

    if normalized_seats:
        _, _, _, zones = _build_venue_layout(event)
        label_zone = {
            f"{z.seat_prefix}-{r}{c}": z
            for z in zones
            for r in z.rows
            for c in range(1, z.seats_per_row + 1)
        }
        gross_decimal = sum((Decimal(str(label_zone[lbl].price)) for lbl in normalized_seats), Decimal("0"))
        gross_total = float(gross_decimal)
        chosen_tiers = [label_zone[lbl].tier_name for lbl in normalized_seats]
        if len(set(chosen_tiers)) == 1:
            selected_tier_name = chosen_tiers[0]
        if event_tiers:
            tier_map = {t.name: t for t in event_tiers}
            for t_name in set(chosen_tiers):
                count = chosen_tiers.count(t_name)
                if t_name in tier_map:
                    if tier_map[t_name].seats_available < count:
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail=f"Not enough seats available in {t_name} tier",
                        )
                    tier_map[t_name].seats_available -= count
    else:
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
        gross_total = float(Decimal(str(unit_price)) * payload.tickets)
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

    if booking.user_id != current_user.id and current_user.role != "admin":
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
        elif booking.seat_labels:
            _, _, _, zones = _build_venue_layout(event)
            label_to_tier = {
                f"{z.seat_prefix}-{r}{c}": z.tier_name
                for z in zones
                for r in z.rows
                for c in range(1, z.seats_per_row + 1)
            }
            tier_counts: dict[str, int] = {}
            for lbl in booking.seat_labels:
                t_name = label_to_tier.get(str(lbl).upper())
                if t_name:
                    tier_counts[t_name] = tier_counts.get(t_name, 0) + 1
            if tier_counts:
                tiers = (
                    db.query(EventTier)
                    .filter(EventTier.event_id == event.id, EventTier.name.in_(list(tier_counts.keys())))
                    .with_for_update()
                    .all()
                )
                for tier in tiers:
                    tier.seats_available += tier_counts.get(tier.name, 0)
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
    booking.cancelled_at = datetime.now(timezone.utc)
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


def get_booking_pass(db: Session, current_user: User, booking_id: int) -> ETicketPassResponse:
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")
    if booking.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    holder = db.query(User).filter(User.id == booking.user_id).first()
    event = db.query(Event).filter(Event.id == booking.event_id).first()
    holder_email = holder.email if holder else current_user.email
    seat_labels = list(booking.seat_labels or [])
    ticket_token = create_ticket_token(
        booking_id=booking.id,
        event_id=booking.event_id,
        user_id=booking.user_id,
        holder_email=holder_email,
        seat_labels=seat_labels,
    )
    return ETicketPassResponse(
        booking_id=booking.id,
        event_id=booking.event_id,
        event_name=event.name if event else None,
        venue=event.venue if event else None,
        holder_email=holder_email,
        seat_labels=seat_labels,
        status=booking.status,
        checked_in_at=booking.checked_in_at,
        ticket_token=ticket_token,
    )


def verify_and_checkin_rs256_ticket(
    db: Session,
    staff_user: User,
    raw_token: str,
) -> VerifyPassResponse:
    clean = raw_token.strip()
    if clean.upper().startswith("SP-"):
        res = verify_and_checkin_pass(db, staff_user, clean)
        if res.status == "ALREADY_CHECKED_IN":
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=res.message)
        if res.status in {"INVALID", "CANCELLED"}:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=res.message)
        return res

    payload = decode_ticket_token(clean)
    if not payload or not payload.get("booking_id"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or tampered RS256 ticket token")

    booking = (
        db.query(Booking)
        .filter(Booking.id == int(payload["booking_id"]))
        .with_for_update()
        .first()
    )
    if not booking or booking.event_id != int(payload.get("event_id", -1)):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Ticket does not match booking record")

    if booking.status == "cancelled":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Booking was cancelled")

    if booking.checked_in_at is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ticket already checked in")

    booking.checked_in_at = datetime.now(timezone.utc)
    booking.checked_in_by = staff_user.id
    db.commit()
    db.refresh(booking)

    attendee = db.query(User).filter(User.id == booking.user_id).first()
    event = db.query(Event).filter(Event.id == booking.event_id).first()
    telemetry_store.record(
        "GATE_CHECKIN",
        f"RS256 check-in for booking #{booking.id}",
        counter="checkins_completed",
    )
    return VerifyPassResponse(
        status="VALID_CHECKED_IN",
        message="Valid RS256 pass! Attendee checked in successfully.",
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

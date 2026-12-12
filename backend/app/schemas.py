from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, StrictInt


class UserRegister(BaseModel):
    name: str = Field(..., min_length=1)
    email: EmailStr
    password: str = Field(..., min_length=6)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class GoogleAuthRequest(BaseModel):
    credential: str = Field(..., min_length=1)


class UserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: str

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserProfileUpdate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)


class ProfileUpdateResponse(BaseModel):
    user: UserResponse
    access_token: str
    token_type: str = "bearer"


class EventTierCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=40)
    price: float = Field(..., ge=0)
    seats_total: StrictInt = Field(..., gt=0)


class EventTierResponse(BaseModel):
    id: int
    name: str
    price: float
    seats_total: int
    seats_available: int

    model_config = ConfigDict(from_attributes=True)


class EventCreate(BaseModel):
    event_code: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1)
    venue: str = Field(..., min_length=1)
    category: str = Field(..., min_length=1)
    date_time: datetime
    ticket_price: float = Field(..., ge=0)
    seats_available: StrictInt = Field(..., ge=0)
    tiers: list[EventTierCreate] | None = None


class EventUpdate(BaseModel):
    event_code: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1)
    venue: str = Field(..., min_length=1)
    category: str = Field(..., min_length=1)
    date_time: datetime
    ticket_price: float = Field(..., ge=0)
    seats_available: StrictInt = Field(..., ge=0)


class AddSeatsRequest(BaseModel):
    seats: StrictInt = Field(..., gt=0)


class EventResponse(BaseModel):
    id: int
    event_code: str
    name: str
    venue: str
    category: str
    date_time: datetime
    ticket_price: float
    seats_available: int
    tiers: list[EventTierResponse] = []

    model_config = ConfigDict(from_attributes=True)


class PromoCreate(BaseModel):
    code: str = Field(..., min_length=2, max_length=32)
    discount_pct: float = Field(..., gt=0, le=100)
    max_uses: StrictInt = Field(..., gt=0)
    min_tickets: StrictInt = Field(default=1, ge=1)
    expires_at: datetime | None = None


class PromoResponse(BaseModel):
    id: int
    code: str
    discount_pct: float
    max_uses: int
    used_count: int
    is_active: bool = True
    min_tickets: int = 1
    expires_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class PromoToggleRequest(BaseModel):
    is_active: bool


class EventBookRequest(BaseModel):
    tickets: StrictInt = Field(..., gt=0)
    promo_code: str | None = None
    tier_name: str | None = None
    seat_labels: list[str] = Field(default_factory=list)


class BookingCreate(BaseModel):
    event_id: int
    tickets: StrictInt = Field(..., gt=0)
    promo_code: str | None = None
    tier_name: str | None = None
    seat_labels: list[str] = Field(default_factory=list)


class BookingEventSummary(BaseModel):
    """Minimal event details embedded in a booking for display purposes."""

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    date_time: datetime

    model_config = ConfigDict(from_attributes=True)


class BookingResponse(BaseModel):
    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: float
    promo_code: str | None = None
    tier_name: str | None = None
    seat_labels: list[str] = Field(default_factory=list)
    booked_at: datetime
    status: str
    cancelled_at: datetime | None = None
    pass_signature: str | None = None
    checked_in_at: datetime | None = None
    checked_in_by: int | None = None
    event: BookingEventSummary | None = None

    model_config = ConfigDict(from_attributes=True)


class VerifyPassRequest(BaseModel):
    token: str = Field(..., min_length=3)


class ETicketPassResponse(BaseModel):
    booking_id: int
    event_id: int
    event_name: str | None = None
    venue: str | None = None
    holder_email: str | None = None
    seat_labels: list[str] = Field(default_factory=list)
    status: str
    checked_in_at: datetime | None = None
    ticket_token: str


class VerifyPassResponse(BaseModel):
    status: str  # VALID_CHECKED_IN | ALREADY_CHECKED_IN | CANCELLED | INVALID
    message: str
    booking_id: int | None = None
    attendee_name: str | None = None
    attendee_email: str | None = None
    event_name: str | None = None
    tickets: int | None = None
    seat_labels: list[str] = Field(default_factory=list)
    checked_in_at: datetime | None = None


class SeatHoldRequest(BaseModel):
    tickets: StrictInt = Field(..., gt=0)
    tier_name: str | None = None
    seat_labels: list[str] = Field(default_factory=list)
    ttl_seconds: StrictInt = Field(default=300, ge=30, le=900)


class SeatHoldResponse(BaseModel):
    id: int
    event_id: int
    user_id: int
    tier_name: str | None = None
    quantity: int
    seat_labels: list[str] = Field(default_factory=list)
    expires_at: datetime
    locked_until: datetime | None = None
    released: bool

    model_config = ConfigDict(from_attributes=True)


class SeatZoneSchema(BaseModel):
    tier_name: str
    price: float
    seats_total: int
    seats_available: int
    rows: list[str]
    seats_per_row: int
    seat_prefix: str


class EventSeatsResponse(BaseModel):
    event_id: int
    category: str
    layout_type: str
    screen_label: str
    seat_unit: str = "Seat"
    zones: list[SeatZoneSchema]
    booked_seats: list[str]
    held_seats: list[str]


class WaitlistJoinRequest(BaseModel):
    tickets: StrictInt = Field(default=1, gt=0)


class WaitlistEntryResponse(BaseModel):
    id: int
    event_id: int
    user_id: int
    quantity: int
    status: str
    created_at: datetime
    event: BookingEventSummary | None = None

    model_config = ConfigDict(from_attributes=True)

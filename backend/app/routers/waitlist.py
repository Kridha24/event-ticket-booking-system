from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.schemas import WaitlistEntryResponse
from app.security import get_current_user
from app.services import booking_service

router = APIRouter(prefix="/api/waitlist", tags=["Waitlist"])


@router.get("/me", response_model=list[WaitlistEntryResponse])
def get_my_waitlist(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.list_my_waitlist(db, current_user)

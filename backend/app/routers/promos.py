from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import PromoCode, User
from app.schemas import PromoCreate, PromoResponse
from app.security import require_admin

router = APIRouter(prefix="/api/promos", tags=["Promos"])


@router.get("", response_model=list[PromoResponse])
def list_promos(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    return db.query(PromoCode).order_by(PromoCode.id.desc()).all()


@router.post("", response_model=PromoResponse, status_code=status.HTTP_201_CREATED)
def create_promo(
    payload: PromoCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    normalized = payload.code.strip().upper()
    existing = db.query(PromoCode).filter(PromoCode.code == normalized).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Promo code already exists",
        )
    promo = PromoCode(
        code=normalized,
        discount_pct=payload.discount_pct,
        max_uses=payload.max_uses,
    )
    db.add(promo)
    db.commit()
    db.refresh(promo)
    return promo

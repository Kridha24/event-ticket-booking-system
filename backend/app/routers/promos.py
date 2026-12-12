from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import PromoCode, User
from app.schemas import PromoCreate, PromoResponse, PromoToggleRequest
from app.security import get_current_user, require_role

router = APIRouter(prefix="/api/promos", tags=["Promos"])


@router.get("/active", response_model=list[PromoResponse])
def list_active_promos(
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    promos = (
        db.query(PromoCode)
        .filter(PromoCode.is_active.is_(True), PromoCode.used_count < PromoCode.max_uses)
        .order_by(PromoCode.discount_pct.desc())
        .all()
    )
    result = []
    for p in promos:
        if p.expires_at:
            exp = p.expires_at if p.expires_at.tzinfo else p.expires_at.replace(tzinfo=timezone.utc)
            if exp <= now:
                continue
        result.append(p)
    return result


@router.get("", response_model=list[PromoResponse])
def list_promos(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin", "organizer")),
):
    return db.query(PromoCode).order_by(PromoCode.id.desc()).all()


@router.post("", response_model=PromoResponse, status_code=status.HTTP_201_CREATED)
def create_promo(
    payload: PromoCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin", "organizer")),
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
        min_tickets=payload.min_tickets,
        expires_at=payload.expires_at,
    )
    db.add(promo)
    db.commit()
    db.refresh(promo)
    return promo


@router.patch("/{promo_id}", response_model=PromoResponse)
def toggle_promo(
    promo_id: int,
    payload: PromoToggleRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin", "organizer")),
):
    promo = db.query(PromoCode).filter(PromoCode.id == promo_id).first()
    if not promo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Promo code not found")
    promo.is_active = payload.is_active
    db.commit()
    db.refresh(promo)
    return promo


@router.delete("/{promo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_promo(
    promo_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin", "organizer")),
):
    promo = db.query(PromoCode).filter(PromoCode.id == promo_id).first()
    if not promo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Promo code not found")
    db.delete(promo)
    db.commit()
    return None

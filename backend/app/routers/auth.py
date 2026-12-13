from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import RevokedToken, User
from app.rate_limit import enforce_auth_rate_limit
from app.schemas import (
    ProfileUpdateResponse,
    TokenResponse,
    UserLogin,
    UserProfileUpdate,
    UserRegister,
    UserResponse,
)
from app.security import (
    bearer_scheme,
    create_access_token,
    decode_token_payload,
    get_current_user,
    hash_password,
    require_admin,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def register_user(payload: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    user = User(
        name=payload.name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role="user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def login_user(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = create_access_token(
        {"sub": user.email, "name": user.name, "role": user.role, "user_id": user.id}
    )
    return TokenResponse(access_token=token)


@router.get("/me", response_model=UserResponse)
def get_my_profile(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/refresh", response_model=TokenResponse)
def refresh_access_token(current_user: User = Depends(get_current_user)):
    token = create_access_token(
        {
            "sub": current_user.email,
            "name": current_user.name,
            "role": current_user.role,
            "user_id": current_user.id,
        }
    )
    return TokenResponse(access_token=token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if credentials and credentials.credentials:
        payload = decode_token_payload(credentials.credentials)
        jti = payload.get("jti")
        exp = payload.get("exp")
        if jti and not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
            exp_dt = datetime.fromtimestamp(exp, tz=timezone.utc) if isinstance(exp, (int, float)) else None
            db.add(RevokedToken(jti=jti, expires_at=exp_dt))
            db.commit()
    return None


@router.put("/me", response_model=ProfileUpdateResponse)
def update_my_profile(
    payload: UserProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    current_user.name = payload.name.strip()
    db.commit()
    db.refresh(current_user)
    token = create_access_token(
        {
            "sub": current_user.email,
            "name": current_user.name,
            "role": current_user.role,
            "user_id": current_user.id,
        }
    )
    return ProfileUpdateResponse(user=current_user, access_token=token)


@router.get("/users", response_model=list[UserResponse])
def list_registered_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    return db.query(User).order_by(User.id.asc()).all()

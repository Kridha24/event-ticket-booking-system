import base64
import hashlib
import hmac
import os
import uuid
from datetime import datetime, timedelta, timezone
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session
from app.config import settings
from app.database import get_db
from app.models import RevokedToken, User

SECRET_KEY = settings.secret_key
ALGORITHM = "RS256"
ACCESS_TOKEN_EXPIRE_MINUTES = settings.access_token_expire_minutes


def _load_or_generate_rsa_keys() -> tuple[str, str]:
    priv = settings.rsa_private_key_pem.replace("\\n", "\n").strip()
    pub = settings.rsa_public_key_pem.replace("\\n", "\n").strip()
    if priv and pub:
        return priv, pub
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    priv_pem = key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode("utf-8")
    pub_pem = (
        key.public_key()
        .public_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PublicFormat.SubjectPublicKeyInfo,
        )
        .decode("utf-8")
    )
    return priv_pem, pub_pem


RSA_PRIVATE_KEY_PEM, RSA_PUBLIC_KEY_PEM = _load_or_generate_rsa_keys()


def _aes_key() -> bytes:
    seed = (settings.aes_master_key or settings.secret_key).encode("utf-8")
    return hashlib.sha256(seed).digest()


def encrypt_at_rest(plaintext: str) -> str:
    nonce = os.urandom(12)
    ct = AESGCM(_aes_key()).encrypt(nonce, plaintext.encode("utf-8"), None)
    return base64.urlsafe_b64encode(nonce + ct).decode("ascii")


def decrypt_at_rest(token: str) -> str:
    try:
        raw = base64.urlsafe_b64decode(token.encode("ascii"))
        if len(raw) < 13:
            raise ValueError("Ciphertext too short")
        nonce, ct = raw[:12], raw[12:]
        return AESGCM(_aes_key()).decrypt(nonce, ct, None).decode("utf-8")
    except Exception as exc:
        raise ValueError("Invalid or tampered encrypted payload") from exc


pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.setdefault("jti", str(uuid.uuid4()))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, RSA_PRIVATE_KEY_PEM, algorithm=ALGORITHM)


def decode_token_payload(token: str) -> dict:
    try:
        return jwt.decode(token, RSA_PUBLIC_KEY_PEM, algorithms=[ALGORITHM])
    except JWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token") from exc


def create_ticket_token(
    booking_id: int,
    event_id: int,
    user_id: int,
    holder_email: str,
    seat_labels: list[str] | None = None,
) -> str:
    payload = {
        "type": "eticket",
        "booking_id": booking_id,
        "event_id": event_id,
        "user_id": user_id,
        "sub": holder_email,
        "seat_labels": list(seat_labels or []),
        "jti": str(uuid.uuid4()),
        "iat": int(datetime.now(timezone.utc).timestamp()),
        "exp": datetime.now(timezone.utc) + timedelta(days=365),
    }
    return jwt.encode(payload, RSA_PRIVATE_KEY_PEM, algorithm=ALGORITHM)


def decode_ticket_token(token: str) -> dict | None:
    try:
        payload = jwt.decode(token, RSA_PUBLIC_KEY_PEM, algorithms=[ALGORITHM])
        if payload.get("type") != "eticket":
            return None
        return payload
    except JWTError:
        return None


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    payload = decode_token_payload(credentials.credentials)
    email: str | None = payload.get("sub")
    if email is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

    jti = payload.get("jti")
    if jti and db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token has been revoked")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


def require_role(*allowed_roles: str):
    def _role_guard(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return current_user

    return _role_guard


require_admin = require_role("admin")


def compute_pass_hmac(booking_id: int, user_id: int, event_id: int) -> str:
    msg = f"{booking_id}:{user_id}:{event_id}".encode("utf-8")
    digest = hmac.new(SECRET_KEY.encode("utf-8"), msg, hashlib.sha256).hexdigest()
    return digest[:16].upper()


def format_signed_pass_token(booking_id: int, user_id: int, event_id: int) -> str:
    sig = compute_pass_hmac(booking_id, user_id, event_id)
    return f"SP-{booking_id}-{sig}"


def parse_signed_pass_token(raw_token: str) -> tuple[int, str] | None:
    clean = raw_token.strip().upper()
    parts = clean.split("-")
    if len(parts) != 3 or parts[0] != "SP":
        return None
    try:
        booking_id = int(parts[1])
    except ValueError:
        return None
    if len(parts[2]) != 16:
        return None
    return booking_id, parts[2]


import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password, verify_password
from app.models.user import User
from app.models.email_verification_token import EmailVerificationToken
from app.services.email_service import send_verification_email

from app.models.auth_identity import AuthIdentity

VERIFICATION_TOKEN_EXPIRY_MINUTES = 30


def register_user(
    db: Session,
    email: str,
    password: str,
    full_name: str,
) -> None:
    normalized_email = email.strip().lower()

    existing_user = db.scalar(
        select(User).where(User.email == normalized_email)
    )

    # Avoid revealing whether an account already exists.
    if existing_user:
        return

    verification_required = settings.email_verification_required
    now = datetime.now(timezone.utc)

    user = User(
        email=normalized_email,
        hashed_password=hash_password(password),
        full_name=full_name.strip(),
        # With verification bypassed the account is usable immediately; otherwise it stays
        # inactive until the emailed link is used.
        is_active=not verification_required,
        email_verified_at=None if verification_required else now,
    )

    raw_token = None

    if verification_required:
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(
            raw_token.encode("utf-8")
        ).hexdigest()

        expires_at = now + timedelta(
            minutes=VERIFICATION_TOKEN_EXPIRY_MINUTES
        )

        verification_token = EmailVerificationToken(
            token_hash=token_hash,
            expires_at=expires_at,
        )

        user.email_verification_tokens.append(verification_token)

    try:
        db.add(user)
        db.commit()

    except IntegrityError:
        db.rollback()
        # Handles concurrent registration attempts for the same email.
        return

    # Send only after the database transaction succeeds, and only when verification is required.
    if raw_token is not None:
        send_verification_email(normalized_email, raw_token)


def authenticate_user(
    db: Session,
    email: str,
    password: str,
) -> User | None:
    normalized_email = email.strip().lower()

    user = db.scalar(
        select(User).where(User.email == normalized_email)
    )

    if user is None or user.hashed_password is None:
        return None

    if not verify_password(password, user.hashed_password):
        return None

    if settings.email_verification_required:
        if not user.is_active or user.email_verified_at is None:
            return None

        return user

    # Verification is bypassed.
    if user.email_verified_at is None:
        # The account registered while verification was required and never completed it. The
        # password has just been proven, so activate it now. Access and refresh tokens are only
        # honoured for active users, so merely skipping the check would issue tokens that fail.
        # The caller commits this change together with the new refresh token.
        user.is_active = True
        user.email_verified_at = datetime.now(timezone.utc)
        return user

    if not user.is_active:
        # A verified account that is inactive has been deactivated; bypassing verification
        # must never re-enable it.
        return None

    return user


def verify_email(db: Session, raw_token: str) -> bool:
    token_hash = hashlib.sha256(
        raw_token.encode("utf-8")
    ).hexdigest()

    try:
        verification = db.scalar(
            select(EmailVerificationToken)
            .where(
                EmailVerificationToken.token_hash == token_hash
            )
            .with_for_update()
        )

        if verification is None:
            return False

        now = datetime.now(timezone.utc)

        if verification.used_at is not None:
            return False

        if verification.expires_at <= now:
            return False

        user = db.scalar(
            select(User)
            .where(User.id == verification.user_id)
            .with_for_update()
        )

        if user is None or user.is_active:
            return False

        user.is_active = True
        user.email_verified_at = now
        verification.used_at = now

        db.commit()
        return True

    except Exception:
        db.rollback()
        raise


def authenticate_google_user(
    db: Session,
    google_info: dict,
) -> User:
    google_sub = google_info["sub"]
    email = google_info["email"].strip().lower()
    full_name = google_info.get("name") or email.split("@")[0]

    # 1. Check whether this Google identity already exists.
    identity = db.scalar(
        select(AuthIdentity).where(
            AuthIdentity.provider == "google",
            AuthIdentity.provider_subject == google_sub,
        )
    )

    if identity:
        return identity.user

    # 2. Check whether a ManPath account already uses this email.
    user = db.scalar(
        select(User).where(User.email == email)
    )

    now = datetime.now(timezone.utc)

    if user:
        # Google has verified ownership of this email.
        user.is_active = True

        if user.email_verified_at is None:
            user.email_verified_at = now

    else:
        # 3. Create a new Google-authenticated user.
        user = User(
            email=email,
            full_name=full_name,
            hashed_password=None,
            is_active=True,
            email_verified_at=now,
        )
        db.add(user)
        db.flush()

    # 4. Link the Google identity to the ManPath account.
    identity = AuthIdentity(
        user_id=user.id,
        provider="google",
        provider_subject=google_sub,
        provider_email=email,
    )

    db.add(identity)
    db.flush()

    return user

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.schemas.auth import (
    AuthConfigResponse,
    RegisterRequest,
    RegisterResponse,
    VerifyEmailRequest,
    VerifyEmailResponse,
    LoginRequest, 
    LoginResponse,
    RefreshRequest,
    LogoutRequest,
)
from app.services.token_service import (
    create_refresh_token,
    rotate_refresh_token,
    revoke_refresh_token,
)
from app.core.security import create_access_token
from app.services.auth_service import register_user, verify_email, authenticate_user

from app.schemas.auth import GoogleLoginRequest
from app.services.google_auth_service import verify_google_id_token
from app.services.auth_service import authenticate_google_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.get("/config", response_model=AuthConfigResponse)
def auth_config():
    """Lets clients match the server's email-verification mode instead of guessing it."""
    return AuthConfigResponse(
        email_verification_required=settings.email_verification_required,
    )


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=202,
)
def register(
    request: RegisterRequest,
    db: Session = Depends(get_db),
):
    register_user(
        db=db,
        email=request.email,
        password=request.password,
        full_name=request.full_name,
    )

    if settings.email_verification_required:
        message = (
            "If registration can be completed, "
            "a verification email will be sent."
        )
    else:
        # Still generic, so the response never reveals whether an account already existed.
        message = "If registration can be completed, you can sign in now."

    return RegisterResponse(message=message)


@router.post("/login", response_model=LoginResponse)
def login(
    request: LoginRequest,
    db: Session = Depends(get_db),
):
    user = authenticate_user(
        db=db,
        email=request.email,
        password=request.password,
    )

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
        )

    try:
        access_token = create_access_token(str(user.id))

        refresh_token = create_refresh_token(
            db=db,
            user_id=user.id,
        )

        db.commit()

    except Exception:
        db.rollback()
        raise

    return LoginResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
    )

@router.post("/google", response_model=LoginResponse)
def google_login(
    request: GoogleLoginRequest,
    db: Session = Depends(get_db),
):
    # Step 1: Verify Google's ID token.
    google_info = verify_google_id_token(request.id_token)

    if google_info is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid Google ID token",
        )

    try:
        # Step 2: Find or create the ManPath user.
        user = authenticate_google_user(
            db=db,
            google_info=google_info,
        )

        # Step 3: Generate ManPath's own tokens.
        access_token = create_access_token(str(user.id))

        refresh_token = create_refresh_token(
            db=db,
            user_id=user.id,
        )

        db.commit()

    except Exception:
        db.rollback()
        raise

    return LoginResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
    )


@router.post("/refresh", response_model=LoginResponse)
def refresh(
    request: RefreshRequest,
    db: Session = Depends(get_db),
):
    tokens = rotate_refresh_token(
        db=db,
        raw_token=request.refresh_token,
    )

    if tokens is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid, expired, or revoked refresh token",
        )

    access_token, refresh_token = tokens

    return LoginResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
    )


@router.post(
    "/verify-email",
    response_model=VerifyEmailResponse,
)
def verify_email_endpoint(
    request: VerifyEmailRequest,
    db: Session = Depends(get_db),
):
    verified = verify_email(
        db=db,
        raw_token=request.token,
    )

    if not verified:
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired verification token",
        )

    return VerifyEmailResponse(
        message="Email verified successfully",
    )


@router.post("/logout")
def logout(
    request: LogoutRequest,
    db: Session = Depends(get_db),
):
    revoked = revoke_refresh_token(
        db=db,
        raw_token=request.refresh_token,
    )

    if not revoked:
        raise HTTPException(
            status_code=401,
            detail="Invalid refresh token",
        )

    return {
        "message": "Logged out successfully"
    }
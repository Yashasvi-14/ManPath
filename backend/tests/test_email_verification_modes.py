"""
EMAIL_VERIFICATION_REQUIRED: behaviour with verification enabled (the default) and bypassed.

Part 1 needs no database and always runs.

Part 2 drives the real HTTP app against a real PostgreSQL database and is skipped unless
TEST_DATABASE_URL is set. It creates tables and TRUNCATES them, so it only runs against a database whose
name ends in "_test":

    createdb manpath_test
    TEST_DATABASE_URL=postgresql+psycopg://user:pass@localhost:5432/manpath_test pytest tests/test_email_verification_modes.py
"""

import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import Settings, settings
from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models.email_verification_token import EmailVerificationToken
from app.models.user import User
from app.services.auth_service import authenticate_user, register_user

PASSWORD = "CorrectPassword123!"
MODES = [True, False]
ids = {True: "verification-required", False: "verification-bypassed"}


@pytest.fixture
def mode(request, monkeypatch):
    """Run a test in the given mode without touching the environment."""
    monkeypatch.setattr(settings, "email_verification_required", request.param)
    return request.param


def set_mode(monkeypatch, required: bool) -> None:
    monkeypatch.setattr(settings, "email_verification_required", required)


# ───────────────────────── Part 1: no database ─────────────────────────


class TestConfiguration:
    base = {"database_url": "postgresql://x", "jwt_secret_key": "k" * 32}

    def test_default_is_secure(self, monkeypatch):
        monkeypatch.delenv("EMAIL_VERIFICATION_REQUIRED", raising=False)
        assert Settings(_env_file=None, **self.base).email_verification_required is True

    @pytest.mark.parametrize("raw,expected", [("false", False), ("False", False), ("0", False), ("true", True), ("1", True)])
    def test_environment_variable_is_parsed(self, monkeypatch, raw, expected):
        monkeypatch.setenv("EMAIL_VERIFICATION_REQUIRED", raw)
        assert Settings(_env_file=None, **self.base).email_verification_required is expected

    @pytest.mark.parametrize("raw", ["maybe", "", "disabled"])
    def test_garbage_fails_at_startup_instead_of_silently_disabling_verification(self, monkeypatch, raw):
        monkeypatch.setenv("EMAIL_VERIFICATION_REQUIRED", raw)
        with pytest.raises(ValidationError):
            Settings(_env_file=None, **self.base)


def make_user(*, active: bool, verified: bool, password: str = PASSWORD) -> User:
    return User(
        email="person@example.com",
        hashed_password=hash_password(password),
        full_name="Test Person",
        is_active=active,
        email_verified_at=datetime.now(timezone.utc) if verified else None,
    )


def db_returning(user):
    db = MagicMock()
    db.scalar.return_value = user
    return db


class TestRegisterUser:
    def register(self):
        db = MagicMock()
        db.scalar.return_value = None  # no existing account
        with patch("app.services.auth_service.send_verification_email") as send:
            register_user(db=db, email=" New@Example.com ", password=PASSWORD, full_name=" Ada Lovelace ")
        return db, send

    def test_required_creates_an_inactive_account_with_a_token_and_sends_the_email(self, monkeypatch):
        set_mode(monkeypatch, True)
        db, send = self.register()
        user = db.add.call_args.args[0]

        assert (user.is_active, user.email_verified_at) == (False, None)
        assert len(user.email_verification_tokens) == 1
        expires = user.email_verification_tokens[0].expires_at
        assert timedelta(minutes=29) < expires - datetime.now(timezone.utc) <= timedelta(minutes=30)
        send.assert_called_once()
        assert send.call_args.args[0] == "new@example.com"
        db.commit.assert_called_once()

    def test_bypassed_creates_an_active_verified_account_with_no_token_and_no_email(self, monkeypatch):
        set_mode(monkeypatch, False)
        db, send = self.register()
        user = db.add.call_args.args[0]

        assert user.is_active is True
        assert user.email_verified_at is not None
        assert user.email_verification_tokens == []
        send.assert_not_called()
        db.commit.assert_called_once()

    @pytest.mark.parametrize("required", MODES, ids=ids.get)
    def test_password_is_always_hashed(self, monkeypatch, required):
        set_mode(monkeypatch, required)
        db, _ = self.register()
        stored = db.add.call_args.args[0].hashed_password
        assert stored != PASSWORD and stored.startswith("$argon2")

    @pytest.mark.parametrize("required", MODES, ids=ids.get)
    def test_existing_email_changes_nothing(self, monkeypatch, required):
        set_mode(monkeypatch, required)
        db = MagicMock()
        db.scalar.return_value = make_user(active=True, verified=True)
        with patch("app.services.auth_service.send_verification_email") as send:
            register_user(db=db, email="person@example.com", password=PASSWORD, full_name="Someone")
        db.add.assert_not_called()
        send.assert_not_called()


class TestAuthenticateUser:
    """(mode, account state) -> can sign in?  The password is always checked first."""

    @pytest.mark.parametrize(
        "required,active,verified,allowed",
        [
            (True, True, True, True),
            (True, False, False, False),  # pending verification
            (True, True, False, False),
            (True, False, True, False),  # deactivated
            (False, True, True, True),
            (False, False, False, True),  # pending verification: activated because verification is bypassed
            (False, True, False, True),
            (False, False, True, False),  # deactivated stays blocked
        ],
    )
    def test_matrix(self, monkeypatch, required, active, verified, allowed):
        set_mode(monkeypatch, required)
        user = make_user(active=active, verified=verified)
        result = authenticate_user(db_returning(user), "person@example.com", PASSWORD)
        assert (result is user) is allowed

    @pytest.mark.parametrize("required", MODES, ids=ids.get)
    def test_wrong_password_is_rejected_and_activates_nothing(self, monkeypatch, required):
        set_mode(monkeypatch, required)
        user = make_user(active=False, verified=False)
        assert authenticate_user(db_returning(user), "person@example.com", "WrongPassword123!") is None
        assert (user.is_active, user.email_verified_at) == (False, None)

    @pytest.mark.parametrize("required", MODES, ids=ids.get)
    def test_unknown_email_and_passwordless_accounts_are_rejected(self, monkeypatch, required):
        set_mode(monkeypatch, required)
        assert authenticate_user(db_returning(None), "nobody@example.com", PASSWORD) is None
        google_only = make_user(active=True, verified=True)
        google_only.hashed_password = None
        assert authenticate_user(db_returning(google_only), "person@example.com", PASSWORD) is None

    def test_bypass_activates_a_pending_account_in_the_session_without_committing(self, monkeypatch):
        set_mode(monkeypatch, False)
        user = make_user(active=False, verified=False)
        db = db_returning(user)
        authenticate_user(db, "person@example.com", PASSWORD)
        assert user.is_active is True and user.email_verified_at is not None
        db.commit.assert_not_called()  # the login route commits it together with the refresh token

    def test_required_mode_never_modifies_the_account(self, monkeypatch):
        set_mode(monkeypatch, True)
        user = make_user(active=False, verified=False)
        authenticate_user(db_returning(user), "person@example.com", PASSWORD)
        assert (user.is_active, user.email_verified_at) == (False, None)


class TestEndpointsWithoutDatabase:
    @pytest.fixture(autouse=True)
    def mock_db(self):
        app.dependency_overrides[get_db] = lambda: iter([MagicMock()])
        yield
        app.dependency_overrides.clear()

    @pytest.mark.parametrize("required", MODES, ids=ids.get)
    def test_config_endpoint_reports_the_mode_without_authentication(self, monkeypatch, required):
        set_mode(monkeypatch, required)
        response = TestClient(app).get("/auth/config")
        assert response.status_code == 200
        assert response.json() == {"email_verification_required": required}

    def test_register_message_matches_the_mode_and_stays_generic(self, monkeypatch):
        body = {"email": "a@example.com", "password": PASSWORD, "full_name": "Ada Lovelace"}
        with patch("app.api.auth.register_user"):
            set_mode(monkeypatch, True)
            required = TestClient(app).post("/auth/register", json=body)
            set_mode(monkeypatch, False)
            bypassed = TestClient(app).post("/auth/register", json=body)

        assert required.status_code == bypassed.status_code == 202
        assert "verification email" in required.json()["message"]
        assert "verification" not in bypassed.json()["message"]
        assert bypassed.json()["message"].startswith("If registration can be completed")

    def test_verification_endpoint_still_exists_in_both_modes(self, monkeypatch):
        for required in MODES:
            set_mode(monkeypatch, required)
            with patch("app.api.auth.verify_email", return_value=False):
                response = TestClient(app).post("/auth/verify-email", json={"token": "t" * 30})
            assert response.status_code == 400


# ───────────────────────── Part 2: real PostgreSQL ─────────────────────────

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")


@pytest.fixture(scope="module")
def engine():
    if not TEST_DATABASE_URL:
        pytest.skip("Set TEST_DATABASE_URL to run the database-backed verification tests.")
    if not (make_url(TEST_DATABASE_URL).database or "").endswith("_test"):
        pytest.skip("TEST_DATABASE_URL must point at a database whose name ends in '_test' (it is truncated).")
    eng = create_engine(TEST_DATABASE_URL)
    Base.metadata.create_all(eng)
    yield eng
    eng.dispose()


@pytest.fixture
def world(engine, monkeypatch):
    """A clean database, the real app wired to it, and a capture of every 'sent' email."""
    with engine.begin() as connection:
        connection.execute(text("TRUNCATE users CASCADE"))
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override
    with patch("app.services.auth_service.send_verification_email") as sent:
        yield type("World", (), {"client": TestClient(app), "Session": Session, "sent": sent, "monkeypatch": monkeypatch})
    app.dependency_overrides.clear()


def register(world, email="person@example.com", password=PASSWORD):
    return world.client.post("/auth/register", json={"email": email, "password": password, "full_name": "Test Person"})


def login(world, email="person@example.com", password=PASSWORD):
    return world.client.post("/auth/login", json={"email": email, "password": password})


def account(world, email="person@example.com") -> User | None:
    with world.Session() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user:
            db.refresh(user)
            db.expunge(user)
        return user


def token_rows(world, email="person@example.com") -> int:
    with world.Session() as db:
        user = db.scalar(select(User).where(User.email == email))
        return len(db.scalars(select(EmailVerificationToken).where(EmailVerificationToken.user_id == user.id)).all()) if user else 0


def bearer(tokens):
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def emailed_token(world) -> str:
    return world.sent.call_args.args[1]


class TestVerificationRequired:
    """The existing workflow, end to end, must be untouched."""

    @pytest.fixture(autouse=True)
    def required(self, world):
        set_mode(world.monkeypatch, True)

    def test_full_lifecycle(self, world):
        assert register(world).status_code == 202
        world.sent.assert_called_once()
        user = account(world)
        assert (user.is_active, user.email_verified_at) == (False, None)
        assert token_rows(world) == 1

        assert login(world).status_code == 401  # not verified yet

        token = emailed_token(world)
        assert world.client.post("/auth/verify-email", json={"token": token}).status_code == 200
        assert world.client.post("/auth/verify-email", json={"token": token}).status_code == 400  # one-time
        user = account(world)
        assert user.is_active and user.email_verified_at is not None

        tokens = login(world)
        assert tokens.status_code == 200
        tokens = tokens.json()
        assert world.client.get("/assessments/", headers=bearer(tokens)).status_code == 200

        refreshed = world.client.post("/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
        assert refreshed.status_code == 200
        assert refreshed.json()["refresh_token"] != tokens["refresh_token"]
        assert world.client.post("/auth/logout", json={"refresh_token": refreshed.json()["refresh_token"]}).status_code == 200
        assert world.client.post("/auth/refresh", json={"refresh_token": refreshed.json()["refresh_token"]}).status_code == 401

    def test_expired_token_is_rejected_and_login_stays_blocked(self, world):
        register(world)
        with world.Session() as db:
            db.execute(text("UPDATE email_verification_tokens SET expires_at = :t"), {"t": datetime.now(timezone.utc) - timedelta(minutes=1)})
            db.commit()
        assert world.client.post("/auth/verify-email", json={"token": emailed_token(world)}).status_code == 400
        assert login(world).status_code == 401

    def test_unknown_token_is_rejected(self, world):
        assert world.client.post("/auth/verify-email", json={"token": "x" * 43}).status_code == 400

    def test_registering_an_existing_email_is_a_silent_no_op(self, world):
        register(world)
        assert register(world, password="AnotherPassword123!").status_code == 202
        assert world.sent.call_count == 1
        assert token_rows(world) == 1


class TestVerificationBypassed:
    @pytest.fixture(autouse=True)
    def bypassed(self, world):
        set_mode(world.monkeypatch, False)

    def test_registration_creates_a_usable_account_and_sends_nothing(self, world):
        response = register(world)
        assert response.status_code == 202
        assert "verification" not in response.json()["message"]
        world.sent.assert_not_called()
        user = account(world)
        assert user.is_active and user.email_verified_at is not None
        assert token_rows(world) == 0

    def test_full_lifecycle_without_verification(self, world):
        register(world)
        tokens = login(world)
        assert tokens.status_code == 200
        tokens = tokens.json()
        assert world.client.get("/assessments/", headers=bearer(tokens)).status_code == 200

        refreshed = world.client.post("/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
        assert refreshed.status_code == 200
        assert world.client.get("/assessments/", headers=bearer(refreshed.json())).status_code == 200

        assert world.client.post("/auth/logout", json={"refresh_token": refreshed.json()["refresh_token"]}).status_code == 200
        assert world.client.post("/auth/refresh", json={"refresh_token": refreshed.json()["refresh_token"]}).status_code == 401

    def test_refresh_token_reuse_still_revokes_the_whole_session(self, world):
        register(world)
        first = login(world).json()
        second = world.client.post("/auth/refresh", json={"refresh_token": first["refresh_token"]}).json()
        # Replaying the spent token is rejected and burns the family, including the newest token.
        assert world.client.post("/auth/refresh", json={"refresh_token": first["refresh_token"]}).status_code == 401
        assert world.client.post("/auth/refresh", json={"refresh_token": second["refresh_token"]}).status_code == 401

    def test_passwords_are_still_checked(self, world):
        register(world)
        assert login(world, password="WrongPassword123!").status_code == 401
        assert login(world, email="nobody@example.com").status_code == 401

    def test_registering_an_existing_email_is_a_silent_no_op(self, world):
        register(world)
        before = account(world).hashed_password
        assert register(world, password="AnotherPassword123!").status_code == 202
        assert account(world).hashed_password == before
        assert login(world, password="AnotherPassword123!").status_code == 401

    def test_verification_endpoint_still_works_for_a_pending_token(self, world):
        set_mode(world.monkeypatch, True)
        register(world, email="pending@example.com")
        token = emailed_token(world)
        set_mode(world.monkeypatch, False)
        assert world.client.post("/auth/verify-email", json={"token": token}).status_code == 200
        assert login(world, email="pending@example.com").status_code == 200


class TestExistingAccounts:
    def legacy_pending_account(self, world, email="legacy@example.com"):
        set_mode(world.monkeypatch, True)
        register(world, email=email)

    def test_pending_account_is_activated_by_a_correct_password_when_verification_is_bypassed(self, world):
        self.legacy_pending_account(world)
        assert login(world, email="legacy@example.com").status_code == 401  # blocked while required

        set_mode(world.monkeypatch, False)
        assert login(world, email="legacy@example.com", password="WrongPassword123!").status_code == 401
        pending = account(world, "legacy@example.com")
        assert (pending.is_active, pending.email_verified_at) == (False, None)  # a wrong password activates nothing

        tokens = login(world, email="legacy@example.com")
        assert tokens.status_code == 200
        user = account(world, "legacy@example.com")
        assert user.is_active and user.email_verified_at is not None
        assert world.client.get("/assessments/", headers=bearer(tokens.json())).status_code == 200  # tokens really work
        assert world.client.post("/auth/refresh", json={"refresh_token": tokens.json()["refresh_token"]}).status_code == 200

    def test_a_deactivated_verified_account_never_signs_in_in_either_mode(self, world):
        set_mode(world.monkeypatch, True)
        register(world, email="gone@example.com")
        with world.Session() as db:
            db.execute(text("UPDATE users SET is_active = false, email_verified_at = now() WHERE email = 'gone@example.com'"))
            db.commit()
        for required in MODES:
            set_mode(world.monkeypatch, required)
            assert login(world, email="gone@example.com").status_code == 401

    def test_switching_back_to_required_keeps_bypass_accounts_working_and_blocks_new_pending_ones(self, world):
        self.legacy_pending_account(world, "untouched@example.com")  # never logs in while bypassed

        set_mode(world.monkeypatch, False)
        register(world, email="bypass@example.com")
        assert login(world, email="bypass@example.com").status_code == 200

        set_mode(world.monkeypatch, True)
        assert login(world, email="bypass@example.com").status_code == 200  # created under bypass: stays usable
        assert login(world, email="untouched@example.com").status_code == 401  # still pending: blocked again
        register(world, email="fresh@example.com")
        assert login(world, email="fresh@example.com").status_code == 401  # new accounts need verification again
        world.sent.assert_called()


class TestConfigEndpoint:
    @pytest.mark.parametrize("required", MODES, ids=ids.get)
    def test_reports_the_current_mode(self, world, required):
        set_mode(world.monkeypatch, required)
        assert world.client.get("/auth/config").json() == {"email_verification_required": required}

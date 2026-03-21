import logging
import httpx
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import User
from app.schemas.auth import UserRegister, UserLogin
from app.core.security import hash_password, verify_password, create_access_token, create_refresh_token, decode_token
from app.config import get_settings

logger = logging.getLogger(__name__)


class AuthService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.settings = get_settings()

    async def register(self, data: UserRegister):
        existing = await self.db.execute(select(User).where(User.email == data.email))
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
        user = User(
            email=data.email,
            hashed_password=hash_password(data.password),
            full_name=data.full_name,
        )
        self.db.add(user)
        await self.db.flush()
        return self._create_tokens(user)

    async def login(self, data: UserLogin):
        result = await self.db.execute(select(User).where(User.email == data.email))
        user = result.scalar_one_or_none()
        if not user or not verify_password(data.password, user.hashed_password):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
        return self._create_tokens(user)

    async def refresh_token(self, refresh_token: str):
        payload = decode_token(refresh_token)
        if not payload or payload.get("type") != "refresh":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
        result = await self.db.execute(select(User).where(User.id == payload["sub"]))
        user = result.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
        return self._create_tokens(user)

    async def google_login(self, id_token: str):
        """Verify Firebase ID token via Google's public endpoint and create/login user."""
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    f"https://identitytoolkit.googleapis.com/v1/accounts:lookup?key={self.settings.FIREBASE_API_KEY}",
                    json={"idToken": id_token},
                )
                resp.raise_for_status()
                data = resp.json()
                users = data.get("users", [])
                if not users:
                    raise ValueError("No user found in Firebase response")
                firebase_user = users[0]
        except Exception as e:
            logger.error(f"Firebase token verification failed: {e}")
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication failed. Please try again.")

        email = firebase_user.get("email")
        name = firebase_user.get("displayName", "")
        if not email:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email not found in Google token")

        try:
            result = await self.db.execute(select(User).where(User.email == email))
            user = result.scalar_one_or_none()

            if not user:
                import secrets
                user = User(
                    email=email,
                    hashed_password=hash_password(secrets.token_hex(32)),
                    full_name=name or email.split("@")[0],
                )
                self.db.add(user)
                try:
                    await self.db.flush()
                except IntegrityError:
                    await self.db.rollback()
                    result = await self.db.execute(select(User).where(User.email == email))
                    user = result.scalar_one_or_none()
                    if not user:
                        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Login failed. Please try again.")

            return self._create_tokens(user)
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Google login DB error for {email}: {e}")
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Login failed. Please try again.")

    def _create_tokens(self, user: User):
        return {
            "access_token": create_access_token({"sub": str(user.id)}),
            "refresh_token": create_refresh_token({"sub": str(user.id)}),
            "token_type": "bearer",
        }

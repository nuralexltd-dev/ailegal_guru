from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.dependencies import get_current_user, get_optional_user, get_user_query_count_today, FREE_DAILY_LIMIT
from app.models.user import User
from app.models.device_token import DeviceToken
from app.schemas.auth import UserRegister, UserLogin, TokenResponse, TokenRefresh, UserOut, GoogleAuth, AppleAuth
from app.schemas.device_token import DeviceTokenRegister, DeviceTokenOut
from app.services.auth import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(body: UserRegister, db: AsyncSession = Depends(get_db)):
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Self-service registration is disabled.",
    )


@router.post("/login", response_model=TokenResponse)
async def login(body: UserLogin, db: AsyncSession = Depends(get_db)):
    return await AuthService(db).login(body)


@router.post("/google", response_model=TokenResponse)
async def google_login(body: GoogleAuth, db: AsyncSession = Depends(get_db)):
    return await AuthService(db).google_login(body.id_token)


@router.post("/apple", response_model=TokenResponse)
async def apple_login(body: AppleAuth, db: AsyncSession = Depends(get_db)):
    """Sign in with Apple — verify the Apple identity token (JWT) and create/login user."""
    return await AuthService(db).apple_login(body.id_token, body.full_name)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(body: TokenRefresh, db: AsyncSession = Depends(get_db)):
    return await AuthService(db).refresh_token(body.refresh_token)


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(get_current_user)):
    return user


@router.get("/usage")
async def usage(
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    """Return the current user's daily AI query usage and limits."""
    is_premium = bool(user and user.subscription_tier == "pro")

    if not user:
        return {"used": 0, "limit": FREE_DAILY_LIMIT, "remaining": FREE_DAILY_LIMIT, "is_premium": False}

    if is_premium:
        return {"used": 0, "limit": None, "remaining": None, "is_premium": True}

    count = await get_user_query_count_today(db, user)
    return {
        "used": count,
        "limit": FREE_DAILY_LIMIT,
        "remaining": max(0, FREE_DAILY_LIMIT - count),
        "is_premium": False,
    }


@router.post("/device-token", response_model=DeviceTokenOut, status_code=status.HTTP_200_OK)
async def register_device_token(
    body: DeviceTokenRegister,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Register or re-activate an FCM device token (upsert)."""
    result = await db.execute(select(DeviceToken).where(DeviceToken.token == body.token))
    existing = result.scalar_one_or_none()

    if existing:
        existing.user_id = user.id
        existing.platform = body.platform
        existing.is_active = True
        await db.flush()
        return existing

    device_token = DeviceToken(
        user_id=user.id,
        token=body.token,
        platform=body.platform,
    )
    db.add(device_token)
    await db.flush()
    return device_token


@router.post("/device-token/guest", status_code=status.HTTP_200_OK)
async def register_guest_device_token(
    body: DeviceTokenRegister,
    db: AsyncSession = Depends(get_db),
):
    """Register an FCM device token for a guest user (no auth required)."""
    result = await db.execute(select(DeviceToken).where(DeviceToken.token == body.token))
    existing = result.scalar_one_or_none()

    if existing:
        existing.platform = body.platform
        existing.is_active = True
        await db.flush()
        return {"status": "updated"}

    device_token = DeviceToken(
        user_id=None,
        token=body.token,
        platform=body.platform,
    )
    db.add(device_token)
    await db.flush()
    return {"status": "registered"}


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Permanently delete the authenticated user's account and all associated data.
    This cascades to chat sessions, messages, and device tokens."""
    await db.delete(user)
    await db.commit()


@router.delete("/device-token", status_code=status.HTTP_204_NO_CONTENT)
async def deactivate_device_token(
    body: DeviceTokenRegister,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Deactivate an FCM device token (e.g. on logout)."""
    result = await db.execute(
        select(DeviceToken).where(
            DeviceToken.token == body.token,
            DeviceToken.user_id == user.id,
        )
    )
    device_token = result.scalar_one_or_none()
    if not device_token:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device token not found")
    device_token.is_active = False
    await db.flush()


@router.post("/test-push", status_code=status.HTTP_200_OK)
async def test_push_notification(
    db: AsyncSession = Depends(get_db),
):
    """Send a test push notification to all active device tokens (no auth required for testing)."""
    from app.core.firebase import send_push_notification

    result = await db.execute(
        select(DeviceToken).where(DeviceToken.is_active == True)
    )
    tokens = result.scalars().all()
    if not tokens:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active device tokens found. Make sure the app has registered its FCM token.",
        )

    token_strings = [t.token for t in tokens]
    failed = send_push_notification(
        token_strings,
        "AI Legal Guru",
        "Test push notification - it works!",
        {"type": "test"},
    )
    return {
        "message": f"Test notification sent to {len(tokens)} device(s), {len(failed)} failed",
        "platforms": [t.platform for t in tokens],
    }

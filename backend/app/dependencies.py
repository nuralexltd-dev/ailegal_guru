from datetime import date

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.security import decode_token
from app.models.user import User

security = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    payload = decode_token(credentials.credentials)
    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


async def get_admin_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    user = await get_current_user(credentials, db)
    if not user.is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return user


async def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    if not credentials:
        return None
    payload = decode_token(credentials.credentials)
    if not payload or payload.get("type") != "access":
        return None
    user_id = payload.get("sub")
    if not user_id:
        return None
    result = await db.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()


FREE_DAILY_LIMIT = 5


async def get_user_query_count_today(db: AsyncSession, user: User) -> int:
    """Return the number of user messages sent today for the given user."""
    from app.models.chat import ChatMessage, ChatSession

    today = date.today()
    query = (
        select(func.count())
        .select_from(ChatMessage)
        .join(ChatSession)
        .where(
            ChatSession.user_id == user.id,
            ChatMessage.role == "user",
            func.date(ChatMessage.created_at) == today,
        )
    )
    result = await db.execute(query)
    return result.scalar() or 0


async def check_query_limit(
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> None:
    """Check if user has remaining AI queries for today. Free: 5/day, Pro: unlimited."""
    if user and user.subscription_tier == "pro":
        return  # unlimited

    if not user:
        return  # can't track anonymous reliably, allow for now

    count = await get_user_query_count_today(db, user)

    if count >= FREE_DAILY_LIMIT:
        raise HTTPException(
            status_code=429,
            detail={
                "message": "Daily query limit reached",
                "used": count,
                "limit": FREE_DAILY_LIMIT,
                "is_premium": False,
            },
        )

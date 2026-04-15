import logging
from uuid import UUID
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.device_token import DeviceToken
from app.core.firebase import send_push_notification

logger = logging.getLogger(__name__)


class NotificationService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def send_to_user(
        self,
        user_id: UUID,
        title: str,
        body: str,
        data: dict[str, str] | None = None,
    ) -> int:
        """Send push notification to all active devices of a user.

        Returns number of successful deliveries.
        """
        result = await self.db.execute(
            select(DeviceToken).where(
                DeviceToken.user_id == user_id,
                DeviceToken.is_active == True,  # noqa: E712
            )
        )
        device_tokens = result.scalars().all()
        if not device_tokens:
            return 0

        tokens = [dt.token for dt in device_tokens]
        failed_tokens = send_push_notification(tokens, title, body, data)

        if failed_tokens:
            await self._deactivate_tokens(failed_tokens)

        return len(tokens) - len(failed_tokens)

    async def send_to_all(
        self,
        title: str,
        body: str,
        data: dict[str, str] | None = None,
    ) -> int:
        """Send push notification to all active device tokens.

        Returns number of successful deliveries.
        """
        result = await self.db.execute(
            select(DeviceToken).where(DeviceToken.is_active == True)  # noqa: E712
        )
        device_tokens = result.scalars().all()
        if not device_tokens:
            return 0

        tokens = [dt.token for dt in device_tokens]
        failed_tokens = send_push_notification(tokens, title, body, data)

        if failed_tokens:
            await self._deactivate_tokens(failed_tokens)

        return len(tokens) - len(failed_tokens)

    async def _deactivate_tokens(self, tokens: list[str]) -> None:
        """Mark invalid/expired tokens as inactive."""
        await self.db.execute(
            update(DeviceToken)
            .where(DeviceToken.token.in_(tokens))
            .values(is_active=False)
        )
        logger.info(f"Deactivated {len(tokens)} invalid FCM tokens")

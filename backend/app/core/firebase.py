import logging
from pathlib import Path
from firebase_admin import credentials, initialize_app, messaging
from app.config import get_settings

logger = logging.getLogger(__name__)

_firebase_app = None


def get_firebase_app():
    global _firebase_app
    if _firebase_app is not None:
        return _firebase_app

    settings = get_settings()
    sa_path = settings.FIREBASE_SERVICE_ACCOUNT_PATH
    if not sa_path or not Path(sa_path).exists():
        logger.warning("Firebase service account not configured — push notifications disabled")
        return None

    cred = credentials.Certificate(sa_path)
    _firebase_app = initialize_app(cred)
    return _firebase_app


def send_push_notification(
    tokens: list[str],
    title: str,
    body: str,
    data: dict[str, str] | None = None,
) -> list[str]:
    """Send push notification to multiple FCM tokens.

    Returns list of tokens that failed (invalid/expired).
    """
    if not tokens:
        return []

    app = get_firebase_app()
    if app is None:
        logger.warning("Firebase not initialized — skipping push notification")
        return []

    message = messaging.MulticastMessage(
        tokens=tokens,
        notification=messaging.Notification(title=title, body=body),
        data=data or {},
    )

    try:
        response = messaging.send_each_for_multicast(message, app=app)
    except Exception as e:
        logger.error(f"Failed to send push notification: {e}")
        return tokens  # treat all as failed

    failed_tokens = []
    for i, send_response in enumerate(response.responses):
        if not send_response.success:
            failed_tokens.append(tokens[i])
            logger.debug(f"FCM send failed for token {tokens[i][:20]}...: {send_response.exception}")

    logger.info(f"Push notification sent: {response.success_count} success, {response.failure_count} failures")
    return failed_tokens

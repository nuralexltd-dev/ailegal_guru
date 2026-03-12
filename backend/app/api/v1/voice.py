"""LiveKit voice token endpoint."""

import json
import uuid

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from livekit.api import AccessToken, VideoGrants

from app.config import get_settings

router = APIRouter(prefix="/voice", tags=["voice"])


class VoiceTokenRequest(BaseModel):
    language: str = "hi"


@router.post("/token")
async def create_voice_token(body: VoiceTokenRequest = VoiceTokenRequest()):
    settings = get_settings()
    if not settings.LIVEKIT_API_KEY or not settings.LIVEKIT_API_SECRET:
        raise HTTPException(status_code=503, detail="LiveKit not configured")

    user_id = f"user-{uuid.uuid4().hex[:8]}"
    room_name = f"voice-{uuid.uuid4().hex[:6]}"

    metadata = json.dumps({"language": body.language, "source": "website"})

    token = (
        AccessToken(settings.LIVEKIT_API_KEY, settings.LIVEKIT_API_SECRET)
        .with_identity(user_id)
        .with_metadata(metadata)
        .with_grants(VideoGrants(room_join=True, room=room_name))
        .to_jwt()
    )

    return {"token": token, "url": settings.LIVEKIT_URL}

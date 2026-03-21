from fastapi import APIRouter
from app.api.v1 import legal, chat, lawyers, documents, auth, search, voice, admin

router = APIRouter(prefix="/api/v1")
router.include_router(legal.router)
router.include_router(chat.router)
router.include_router(lawyers.router)
router.include_router(documents.router)
router.include_router(auth.router)
router.include_router(search.router)
router.include_router(voice.router)
router.include_router(admin.router)

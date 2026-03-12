from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.dependencies import get_optional_user
from app.models.user import User
from app.schemas.chat import ChatMessageCreate, ChatResponse, ChatSessionOut, ChatSessionDetail, RAGContextRequest, RAGContextResponse
from app.services.chat import ChatService
from app.services.rag import RAGService

router = APIRouter(prefix="/chat", tags=["AI Chatbot"])


@router.post("/sessions", response_model=ChatSessionOut)
async def create_session(
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    return await ChatService(db).create_session(user_id=user.id if user else None)


@router.get("/sessions", response_model=list[ChatSessionOut])
async def list_sessions(
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    return await ChatService(db).list_sessions(user_id=user.id if user else None)


@router.get("/sessions/{session_id}", response_model=ChatSessionDetail)
async def get_session(session_id: UUID, db: AsyncSession = Depends(get_db)):
    return await ChatService(db).get_session(session_id)


@router.post("/sessions/{session_id}/messages", response_model=ChatResponse)
async def send_message(
    session_id: UUID,
    body: ChatMessageCreate,
    db: AsyncSession = Depends(get_db),
):
    return await ChatService(db).send_message(session_id, body.message, body.language)


@router.post("/rag-context", response_model=RAGContextResponse)
async def get_rag_context(body: RAGContextRequest, db: AsyncSession = Depends(get_db)):
    """Return RAG-retrieved sections without an LLM call (used by voicebot)."""
    rag = RAGService(db)
    sections = await rag.retrieve_sections(body.query)
    context = rag.format_context(sections)
    return {
        "context": context,
        "sections": [
            {"law_code": s.law_code, "section_number": s.section_number, "title": s.title}
            for s in sections
        ],
    }

import os
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, File, UploadFile, Form
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.dependencies import get_optional_user, check_query_limit
from app.models.chat import ChatMessage
from app.models.user import User
from app.schemas.chat import ChatMessageCreate, ChatResponse, ChatSessionOut, ChatSessionDetail, RAGContextRequest, RAGContextResponse, MessageFeedback
from app.services.chat import ChatService
from app.services.rag import RAGService
from app.config import get_settings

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
    _limit: None = Depends(check_query_limit),
):
    import logging
    try:
        result = await ChatService(db).send_message(session_id, body.message, body.language)
        # Sanitize bail_status to only allow valid values
        if result.get("bail_status") and result["bail_status"] not in ("Bailable", "Non-Bailable"):
            result["bail_status"] = None
        return result
    except Exception as e:
        logging.getLogger(__name__).error(f"[chat] Error processing message: {type(e).__name__}: {e}", exc_info=True)
        raise


@router.post("/messages/{message_id}/feedback")
async def submit_feedback(
    message_id: UUID,
    body: MessageFeedback,
    db: AsyncSession = Depends(get_db),
):
    if body.feedback not in ("up", "down"):
        raise HTTPException(status_code=400, detail="feedback must be 'up' or 'down'")
    result = await db.execute(select(ChatMessage).where(ChatMessage.id == message_id))
    msg = result.scalar_one_or_none()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")
    msg.feedback = body.feedback
    await db.flush()
    return {"status": "ok", "feedback": body.feedback}


ALLOWED_TYPES = {
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/jpg",
}


@router.post("/sessions/{session_id}/messages/document", response_model=ChatResponse)
async def send_document_message(
    session_id: UUID,
    file: UploadFile = File(...),
    message: str = Form("Please analyze this document"),
    language: str = Form("en"),
    db: AsyncSession = Depends(get_db),
    _limit: None = Depends(check_query_limit),
):
    """Upload a legal document (PDF/image) for AI verification and analysis."""
    from app.services.document_extract import extract_text

    settings = get_settings()

    # Validate file type
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Only PDF, JPG, and PNG files are supported")

    # Validate file size
    contents = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(contents) > max_bytes:
        raise HTTPException(status_code=400, detail=f"File size exceeds {settings.MAX_UPLOAD_SIZE_MB}MB limit")

    # Save file
    upload_dir = settings.UPLOAD_DIR
    os.makedirs(upload_dir, exist_ok=True)
    ext = os.path.splitext(file.filename or "file")[1] or ".bin"
    saved_path = os.path.join(upload_dir, f"{uuid4()}{ext}")
    with open(saved_path, "wb") as f:
        f.write(contents)

    # Extract text
    try:
        extracted_text = extract_text(saved_path, file.content_type)
    except Exception as e:
        os.remove(saved_path)
        raise HTTPException(status_code=422, detail=f"Could not extract text from document: {e}")

    if not extracted_text.strip():
        os.remove(saved_path)
        raise HTTPException(status_code=422, detail="No readable text found in document. Try a clearer image or text-based PDF.")

    # Send to chat service with document context
    try:
        return await ChatService(db).send_message(
            session_id, message, language, document_context=extracted_text
        )
    finally:
        # Clean up uploaded file after processing
        if os.path.exists(saved_path):
            os.remove(saved_path)


@router.post("/sessions/{session_id}/messages/case-analysis", response_model=ChatResponse)
async def analyze_case(
    session_id: UUID,
    file: UploadFile = File(...),
    message: str = Form("Please analyze this case"),
    language: str = Form("en"),
    db: AsyncSession = Depends(get_db),
    _limit: None = Depends(check_query_limit),
):
    """Upload a case document (PDF/image) for AI strategic litigation analysis."""
    from app.services.document_extract import extract_text

    settings = get_settings()

    # Validate file type
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Only PDF, JPG, and PNG files are supported")

    # Validate file size
    contents = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(contents) > max_bytes:
        raise HTTPException(status_code=400, detail=f"File size exceeds {settings.MAX_UPLOAD_SIZE_MB}MB limit")

    # Save file
    upload_dir = settings.UPLOAD_DIR
    os.makedirs(upload_dir, exist_ok=True)
    ext = os.path.splitext(file.filename or "file")[1] or ".bin"
    saved_path = os.path.join(upload_dir, f"{uuid4()}{ext}")
    with open(saved_path, "wb") as f:
        f.write(contents)

    # Extract text (higher limit for case analysis)
    try:
        extracted_text = extract_text(saved_path, file.content_type, max_chars=8000)
    except Exception as e:
        os.remove(saved_path)
        raise HTTPException(status_code=422, detail=f"Could not extract text from document: {e}")

    if not extracted_text.strip():
        os.remove(saved_path)
        raise HTTPException(status_code=422, detail="No readable text found in document. Try a clearer image or text-based PDF.")

    # Send to chat service with case analysis mode
    import logging as _logging
    try:
        result = await ChatService(db).send_message(
            session_id, message, language,
            document_context=extracted_text,
            analysis_mode="case_analysis",
        )
        return result
    except Exception as e:
        _logging.getLogger(__name__).error(f"[case-analysis] Error: {type(e).__name__}: {e}", exc_info=True)
        raise
    finally:
        if os.path.exists(saved_path):
            os.remove(saved_path)


@router.post("/rag-context", response_model=RAGContextResponse)
async def get_rag_context(body: RAGContextRequest, db: AsyncSession = Depends(get_db)):
    """Return RAG-retrieved sections without an LLM call (used by voicebot)."""
    rag = RAGService(db)
    sections = await rag.retrieve_sections(body.query)
    # Translate context to requested language at runtime (data stays English in DB)
    context = await rag.format_context_translated(sections, body.language)
    return {
        "context": context,
        "sections": [
            {"id": str(s.id), "law_code": s.law_code, "section_number": s.section_number, "title": s.title}
            for s in sections
        ],
    }

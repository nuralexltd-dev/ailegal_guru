from uuid import UUID
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.chat import ChatSession, ChatMessage
from app.core.openai_client import get_openai_client, LEGAL_SYSTEM_PROMPT
from app.services.rag import RAGService
from app.config import get_settings


class ChatService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_session(self, user_id: UUID | None = None):
        session = ChatSession(user_id=user_id)
        self.db.add(session)
        await self.db.flush()
        return session

    async def list_sessions(self, user_id: UUID | None = None):
        query = select(ChatSession).order_by(ChatSession.updated_at.desc())
        if user_id:
            query = query.where(ChatSession.user_id == user_id)
        result = await self.db.execute(query)
        return result.scalars().all()

    async def get_session(self, session_id: UUID):
        query = (
            select(ChatSession)
            .options(selectinload(ChatSession.messages))
            .where(ChatSession.id == session_id)
        )
        result = await self.db.execute(query)
        session = result.scalar_one_or_none()
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        return session

    LANGUAGE_NAMES: dict[str, str] = {
        "en": "English",
        "hi": "Hindi (हिन्दी)",
        "bn": "Bengali (বাংলা)",
        "te": "Telugu (తెలుగు)",
        "mr": "Marathi (मराठी)",
        "ta": "Tamil (தமிழ்)",
        "gu": "Gujarati (ગુજરાતી)",
        "kn": "Kannada (ಕನ್ನಡ)",
        "ml": "Malayalam (മലയാളം)",
        "pa": "Punjabi (ਪੰਜਾਬੀ)",
        "or": "Odia (ଓଡ଼ିଆ)",
        "ur": "Urdu (اردو)",
    }

    async def send_message(self, session_id: UUID, user_message: str, language: str = "en"):
        session = await self.get_session(session_id)

        # Save user message
        user_msg = ChatMessage(session_id=session_id, role="user", content=user_message)
        self.db.add(user_msg)
        await self.db.flush()

        # Skip RAG for greetings / very short non-legal messages
        import re
        greeting_pattern = re.compile(
            r'^(hi|hello|hey|namaste|namaskar|hola|greetings|good\s*(morning|afternoon|evening|night)'
            r'|नमस्ते|नमस्कार|হ্যালো|నమస్కారం|வணக்கம்|નમસ્તે|ನಮಸ್ಕಾರ|നമസ്കാരം|ਸਤ ਸ੍ਰੀ ਅਕਾਲ|ନମସ୍କାର|السلام علیکم'
            r'|thanks?|thank\s*you|ok|okay|dhanyavad|धन्यवाद|ধন্যবাদ)\s*[!?.]*$',
            re.IGNORECASE
        )
        is_greeting = bool(greeting_pattern.match(user_message.strip()))

        sections = []
        context = ""
        if not is_greeting:
            rag_service = RAGService(self.db)
            sections = await rag_service.retrieve_sections(user_message)
            context = rag_service.format_context(sections)

        # Build system prompt with RAG context
        system_prompt = LEGAL_SYSTEM_PROMPT

        # Add language instruction
        if language and language != "en":
            lang_name = self.LANGUAGE_NAMES.get(language, language)
            system_prompt += (
                f"\n\nLANGUAGE INSTRUCTION: The user's preferred language is {lang_name}. "
                f"You MUST respond entirely in {lang_name}. Use the {lang_name} script. "
                f"Keep legal terms like section numbers, act names (IPC, BNS, CrPC etc.) in English, "
                f"but explain everything else in {lang_name}. "
                f"The disclaimer at the end should also be in {lang_name}."
            )

        # Build conversation history for OpenAI
        # Keep only recent history to avoid context confusion between topics
        history = [{"role": m.role, "content": m.content} for m in session.messages]
        # Last message in history is the current user message; keep up to 6 prior messages
        prior = history[:-1][-6:] if len(history) > 1 else []

        messages = [{"role": "system", "content": system_prompt}]
        messages += prior

        # Inject RAG context right before the current user message so the LLM
        # prioritises it over older conversation history
        if context:
            messages.append({
                "role": "system",
                "content": (
                    "IMPORTANT: The following legal sections are retrieved from the database "
                    "specifically for the user's CURRENT question. Base your answer ONLY on "
                    "these sections. Ignore any previous conversation topics.\n\n"
                    "--- RELEVANT LEGAL SECTIONS ---\n\n"
                    + context
                    + "\n\n--- END OF LEGAL SECTIONS ---"
                ),
            })

        # Add the current user message last
        messages.append({"role": "user", "content": user_message})

        # Update session title from first message
        if len(session.messages) <= 1:
            session.title = user_message[:100]

        # Call OpenAI API
        try:
            settings = get_settings()
            client = get_openai_client()
            response = await client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                max_tokens=700,
                temperature=0.3,
                messages=messages,
            )
            assistant_content = response.choices[0].message.content
        except Exception:
            assistant_content = (
                "I apologize, but I'm unable to process your request at the moment. "
                "Please try again later.\n\n"
                "⚖️ This is AI-generated legal information, not legal advice. "
                "Please consult a qualified lawyer for your specific situation."
            )

        # Save assistant message
        assistant_msg = ChatMessage(session_id=session_id, role="assistant", content=assistant_content)
        self.db.add(assistant_msg)
        await self.db.flush()

        # Build referenced sections for the response
        referenced_sections = [
            {
                "law_code": s.law_code,
                "section_number": s.section_number,
                "title": s.title,
            }
            for s in sections
        ]

        return {
            "session_id": session_id,
            "message": assistant_msg,
            "referenced_sections": referenced_sections,
        }

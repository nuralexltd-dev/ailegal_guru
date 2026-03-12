from uuid import UUID
from datetime import datetime
from pydantic import BaseModel


class ChatMessageCreate(BaseModel):
    message: str
    language: str = "en"


class ChatMessageOut(BaseModel):
    id: UUID
    role: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatSessionOut(BaseModel):
    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ChatSessionDetail(ChatSessionOut):
    messages: list[ChatMessageOut] = []


class ReferencedSection(BaseModel):
    law_code: str
    section_number: str
    title: str


class ChatResponse(BaseModel):
    session_id: UUID
    message: ChatMessageOut
    referenced_sections: list[ReferencedSection] = []


class RAGContextRequest(BaseModel):
    query: str
    language: str = "en"


class RAGContextResponse(BaseModel):
    context: str
    sections: list[ReferencedSection] = []

import uuid
from sqlalchemy import String, Text, ForeignKey, Index, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class SectionTranslation(Base):
    __tablename__ = "section_translations"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    section_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("legal_sections.id"), nullable=False)
    language: Mapped[str] = mapped_column(String(10), nullable=False)
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    simplified_text: Mapped[str | None] = mapped_column(Text)
    chapter: Mapped[str | None] = mapped_column(String(255))

    __table_args__ = (
        UniqueConstraint("section_id", "language", name="uq_section_language"),
        Index("ix_section_translations_section_language", "section_id", "language"),
    )

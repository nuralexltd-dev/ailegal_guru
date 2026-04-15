import uuid
from datetime import datetime
from sqlalchemy import String, Text, Boolean, Integer, Column, Table, ForeignKey, DateTime, func, Index
from sqlalchemy.dialects.postgresql import UUID, TSVECTOR
from pgvector.sqlalchemy import Vector
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

section_categories = Table(
    "section_categories",
    Base.metadata,
    Column("section_id", UUID(as_uuid=True), ForeignKey("legal_sections.id"), primary_key=True),
    Column("category_id", UUID(as_uuid=True), ForeignKey("categories.id"), primary_key=True),
)


class LegalSection(Base):
    __tablename__ = "legal_sections"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    law_code: Mapped[str] = mapped_column(String(50), nullable=False, index=True)  # BNS, IPC, CONSTITUTION
    section_number: Mapped[str] = mapped_column(String(50), nullable=False)
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    simplified_text: Mapped[str | None] = mapped_column(Text)
    punishment: Mapped[str | None] = mapped_column(Text)
    is_bailable: Mapped[bool | None] = mapped_column(Boolean)
    is_cognizable: Mapped[bool | None] = mapped_column(Boolean)
    bns_equivalent: Mapped[str | None] = mapped_column(String(50))
    ipc_equivalent: Mapped[str | None] = mapped_column(String(50))
    chapter: Mapped[str | None] = mapped_column(String(255))
    search_vector = mapped_column(TSVECTOR)
    embedding = mapped_column(Vector(1536), nullable=True)
    amended_on: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_repealed: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    repealed_on: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    superseded_by: Mapped[str | None] = mapped_column(String(100), nullable=True)
    amendment_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    categories = relationship("Category", secondary=section_categories, back_populates="sections")
    case_laws = relationship("CaseLaw", back_populates="section", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_legal_sections_search", "search_vector", postgresql_using="gin"),
        Index("ix_legal_sections_code_number", "law_code", "section_number", unique=True),
        Index(
            "ix_legal_sections_embedding",
            "embedding",
            postgresql_using="hnsw",
            postgresql_with={"m": 16, "ef_construction": 64},
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
    )

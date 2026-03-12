import uuid
from sqlalchemy import String, Text, Integer, Float, Column, Table, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

lawyer_specializations = Table(
    "lawyer_specializations",
    Base.metadata,
    Column("lawyer_id", UUID(as_uuid=True), ForeignKey("lawyers.id"), primary_key=True),
    Column("specialization_id", UUID(as_uuid=True), ForeignKey("specializations.id"), primary_key=True),
)


class Specialization(Base):
    __tablename__ = "specializations"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    slug: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)

    lawyers = relationship("Lawyer", secondary=lawyer_specializations, back_populates="specializations")


class Lawyer(Base):
    __tablename__ = "lawyers"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(20))
    city: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    bar_council_id: Mapped[str | None] = mapped_column(String(100))
    experience_years: Mapped[int] = mapped_column(Integer, default=0)
    bio: Mapped[str | None] = mapped_column(Text)
    fee_range: Mapped[str | None] = mapped_column(String(100))
    languages: Mapped[list[str] | None] = mapped_column(ARRAY(String))
    rating: Mapped[float | None] = mapped_column(Float)
    image_url: Mapped[str | None] = mapped_column(String(500))

    specializations = relationship("Specialization", secondary=lawyer_specializations, back_populates="lawyers")

from uuid import UUID
from pydantic import BaseModel


class SpecializationOut(BaseModel):
    id: UUID
    name: str
    slug: str

    model_config = {"from_attributes": True}


class LawyerBrief(BaseModel):
    id: UUID
    name: str
    city: str
    state: str
    experience_years: int
    fee_range: str | None = None
    rating: float | None = None
    languages: list[str] | None = None
    image_url: str | None = None
    specializations: list[SpecializationOut] = []

    model_config = {"from_attributes": True}


class LawyerDetail(LawyerBrief):
    email: str | None = None
    phone: str | None = None
    bar_council_id: str | None = None
    bio: str | None = None


class PaginatedLawyers(BaseModel):
    items: list[LawyerBrief]
    total: int
    page: int
    size: int
    pages: int

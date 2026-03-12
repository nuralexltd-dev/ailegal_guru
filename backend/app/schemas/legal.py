from uuid import UUID
from pydantic import BaseModel


class CategoryOut(BaseModel):
    id: UUID
    name: str
    slug: str
    description: str | None = None
    parent_id: UUID | None = None

    model_config = {"from_attributes": True}


class CaseLawOut(BaseModel):
    id: UUID
    case_name: str
    citation: str | None = None
    year: int | None = None
    court: str | None = None
    summary: str

    model_config = {"from_attributes": True}


class LegalSectionBrief(BaseModel):
    id: UUID
    law_code: str
    section_number: str
    title: str
    simplified_text: str | None = None
    is_bailable: bool | None = None
    chapter: str | None = None

    model_config = {"from_attributes": True}


class LegalSectionDetail(LegalSectionBrief):
    description: str
    punishment: str | None = None
    is_cognizable: bool | None = None
    bns_equivalent: str | None = None
    ipc_equivalent: str | None = None
    categories: list[CategoryOut] = []
    case_laws: list[CaseLawOut] = []


class PaginatedSections(BaseModel):
    items: list[LegalSectionBrief]
    total: int
    page: int
    size: int
    pages: int

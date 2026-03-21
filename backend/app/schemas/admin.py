from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class SectionCreate(BaseModel):
    law_code: str = Field(max_length=50)
    section_number: str = Field(max_length=50)
    title: str = Field(max_length=500)
    description: str
    simplified_text: Optional[str] = None
    punishment: Optional[str] = None
    is_bailable: Optional[bool] = None
    is_cognizable: Optional[bool] = None
    bns_equivalent: Optional[str] = None
    ipc_equivalent: Optional[str] = None
    chapter: Optional[str] = None
    categories: list[str] = []
    amendment_notes: Optional[str] = None


class SectionUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    simplified_text: Optional[str] = None
    punishment: Optional[str] = None
    is_bailable: Optional[bool] = None
    is_cognizable: Optional[bool] = None
    bns_equivalent: Optional[str] = None
    ipc_equivalent: Optional[str] = None
    chapter: Optional[str] = None
    categories: Optional[list[str]] = None
    amendment_notes: Optional[str] = None
    reason: Optional[str] = None


class SectionRepeal(BaseModel):
    superseded_by: Optional[str] = None
    reason: str


class BulkImport(BaseModel):
    law_code: str
    sections: list[SectionCreate]
    auto_translate: bool = True
    auto_embed: bool = True


class TrackerRunRequest(BaseModel):
    sources: list[str] = ["gazette", "prs", "indian_kanoon"]


class TrackerStatusResponse(BaseModel):
    last_run: Optional[str]
    updates_today: int
    total_sections: int
    total_law_codes: int


class ChangelogEntry(BaseModel):
    id: str
    section_id: Optional[str]
    law_code: str
    section_number: str
    action: str
    changes: Optional[dict]
    reason: Optional[str]
    changed_by: str
    created_at: datetime
    model_config = {"from_attributes": True}


class AdminDashboardStats(BaseModel):
    total_sections: int
    total_law_codes: int
    total_translations: int
    total_categories: int
    total_changelogs: int
    sections_by_law_code: dict[str, int]
    recent_changes: list[ChangelogEntry]

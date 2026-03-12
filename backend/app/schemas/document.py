from uuid import UUID
from pydantic import BaseModel


class PlaceholderDef(BaseModel):
    key: str
    label: str
    type: str = "text"
    required: bool = True


class DocumentTemplateOut(BaseModel):
    id: UUID
    title: str
    description: str | None = None
    category: str
    placeholders: list[dict] = []

    model_config = {"from_attributes": True}


class DocumentTemplateDetail(DocumentTemplateOut):
    template_body: str


class DocumentFillRequest(BaseModel):
    values: dict[str, str]


class DocumentFillResponse(BaseModel):
    filled_document: str

from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.schemas.document import DocumentTemplateOut, DocumentTemplateDetail, DocumentFillRequest, DocumentFillResponse
from app.services.document import DocumentService

router = APIRouter(prefix="/documents", tags=["Document Templates"])


@router.get("/templates", response_model=list[DocumentTemplateOut])
async def list_templates(
    category: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    return await DocumentService(db).list_templates(category=category)


@router.get("/templates/{template_id}", response_model=DocumentTemplateDetail)
async def get_template(template_id: UUID, db: AsyncSession = Depends(get_db)):
    return await DocumentService(db).get_template(template_id)


@router.post("/templates/{template_id}/fill", response_model=DocumentFillResponse)
async def fill_template(
    template_id: UUID,
    body: DocumentFillRequest,
    db: AsyncSession = Depends(get_db),
):
    return await DocumentService(db).fill_template(template_id, body.values)

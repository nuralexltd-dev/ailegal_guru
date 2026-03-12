from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.schemas.legal import LegalSectionBrief, LegalSectionDetail, PaginatedSections, CategoryOut
from app.services.legal import LegalService
from app.services.translation import translate_sections_batch

router = APIRouter(prefix="/legal", tags=["Legal Knowledge Base"])


@router.get("/sections", response_model=PaginatedSections)
async def list_sections(
    law_code: str | None = None,
    category_slug: str | None = None,
    search: str | None = None,
    chapter: str | None = None,
    is_bailable: bool | None = None,
    language: str = "en",
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    data = await LegalService(db).list_sections(
        law_code=law_code, category_slug=category_slug, search=search,
        chapter=chapter, is_bailable=is_bailable, page=page, size=size,
    )

    # Translate section content if non-English language requested
    if language and language != "en":
        items_dicts = [LegalSectionBrief.model_validate(s).model_dump() for s in data["items"]]
        items_dicts = await translate_sections_batch(items_dicts, language, db)
        data["items"] = items_dicts

    return data


@router.get("/sections/{section_id}", response_model=LegalSectionDetail)
async def get_section(
    section_id: UUID,
    language: str = "en",
    db: AsyncSession = Depends(get_db),
):
    section = await LegalService(db).get_section(section_id)

    if language and language != "en":
        section_dict = LegalSectionDetail.model_validate(section).model_dump()
        translated = await translate_sections_batch([section_dict], language, db)
        return translated[0]

    return section


@router.get("/categories", response_model=list[CategoryOut])
async def list_categories(db: AsyncSession = Depends(get_db)):
    return await LegalService(db).list_categories()


@router.get("/bns-ipc-map")
async def bns_ipc_map(db: AsyncSession = Depends(get_db)):
    return await LegalService(db).get_bns_ipc_map()

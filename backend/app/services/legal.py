import math
from uuid import UUID
from fastapi import HTTPException
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.legal_section import LegalSection, section_categories
from app.models.category import Category


class LegalService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_sections(
        self, law_code: str | None = None, category_slug: str | None = None,
        search: str | None = None, chapter: str | None = None,
        is_bailable: bool | None = None, page: int = 1, size: int = 20,
    ):
        query = select(LegalSection)
        count_query = select(func.count(LegalSection.id))

        if law_code:
            query = query.where(LegalSection.law_code == law_code.upper())
            count_query = count_query.where(LegalSection.law_code == law_code.upper())
        if chapter:
            query = query.where(LegalSection.chapter == chapter)
            count_query = count_query.where(LegalSection.chapter == chapter)
        if is_bailable is not None:
            query = query.where(LegalSection.is_bailable == is_bailable)
            count_query = count_query.where(LegalSection.is_bailable == is_bailable)
        if category_slug:
            query = query.join(section_categories).join(Category).where(Category.slug == category_slug)
            count_query = count_query.join(section_categories).join(Category).where(Category.slug == category_slug)
        if search:
            search_filter = or_(
                LegalSection.search_vector.match(search),
                LegalSection.title.ilike(f"%{search}%"),
                LegalSection.section_number.ilike(f"%{search}%"),
            )
            query = query.where(search_filter)
            count_query = count_query.where(search_filter)

        total = (await self.db.execute(count_query)).scalar() or 0
        query = query.order_by(LegalSection.law_code, LegalSection.section_number)
        query = query.offset((page - 1) * size).limit(size)
        result = await self.db.execute(query)
        items = result.scalars().all()

        return {
            "items": items,
            "total": total,
            "page": page,
            "size": size,
            "pages": math.ceil(total / size) if total > 0 else 0,
        }

    async def get_section(self, section_id: UUID):
        query = (
            select(LegalSection)
            .options(selectinload(LegalSection.categories), selectinload(LegalSection.case_laws))
            .where(LegalSection.id == section_id)
        )
        result = await self.db.execute(query)
        section = result.scalar_one_or_none()
        if not section:
            raise HTTPException(status_code=404, detail="Section not found")
        return section

    async def list_categories(self):
        result = await self.db.execute(select(Category).order_by(Category.name))
        return result.scalars().all()

    async def get_bns_ipc_map(self):
        query = select(LegalSection).where(
            LegalSection.law_code == "BNS",
            LegalSection.ipc_equivalent.isnot(None),
        ).order_by(LegalSection.section_number)
        result = await self.db.execute(query)
        sections = result.scalars().all()
        return [
            {
                "bns_section": s.section_number,
                "bns_title": s.title,
                "ipc_equivalent": s.ipc_equivalent,
            }
            for s in sections
        ]

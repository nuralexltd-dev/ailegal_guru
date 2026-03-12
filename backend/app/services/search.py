from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.legal_section import LegalSection
from app.models.lawyer import Lawyer
from app.models.document_template import DocumentTemplate


class SearchService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def search(self, query: str):
        # Search legal sections
        sections_q = select(LegalSection).where(
            or_(
                LegalSection.search_vector.match(query),
                LegalSection.title.ilike(f"%{query}%"),
                LegalSection.section_number.ilike(f"%{query}%"),
            )
        ).limit(10)
        sections_result = await self.db.execute(sections_q)
        sections = sections_result.scalars().all()

        # Search lawyers
        lawyers_q = select(Lawyer).where(
            or_(
                Lawyer.name.ilike(f"%{query}%"),
                Lawyer.city.ilike(f"%{query}%"),
            )
        ).limit(10)
        lawyers_result = await self.db.execute(lawyers_q)
        lawyers = lawyers_result.scalars().all()

        # Search templates
        templates_q = select(DocumentTemplate).where(
            or_(
                DocumentTemplate.title.ilike(f"%{query}%"),
                DocumentTemplate.description.ilike(f"%{query}%"),
            )
        ).limit(10)
        templates_result = await self.db.execute(templates_q)
        templates = templates_result.scalars().all()

        return {
            "sections": [
                {"id": str(s.id), "type": "section", "title": f"{s.law_code} Section {s.section_number} - {s.title}"}
                for s in sections
            ],
            "lawyers": [
                {"id": str(l.id), "type": "lawyer", "title": f"{l.name} - {l.city}"}
                for l in lawyers
            ],
            "templates": [
                {"id": str(t.id), "type": "template", "title": t.title}
                for t in templates
            ],
        }

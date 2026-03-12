import re
from uuid import UUID
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.document_template import DocumentTemplate


class DocumentService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_templates(self, category: str | None = None):
        query = select(DocumentTemplate).order_by(DocumentTemplate.category, DocumentTemplate.title)
        if category:
            query = query.where(DocumentTemplate.category == category)
        result = await self.db.execute(query)
        return result.scalars().all()

    async def get_template(self, template_id: UUID):
        result = await self.db.execute(
            select(DocumentTemplate).where(DocumentTemplate.id == template_id)
        )
        template = result.scalar_one_or_none()
        if not template:
            raise HTTPException(status_code=404, detail="Template not found")
        return template

    async def fill_template(self, template_id: UUID, values: dict[str, str]):
        template = await self.get_template(template_id)
        filled = template.template_body
        for key, value in values.items():
            filled = filled.replace(f"{{{{{key}}}}}", value)
        # Replace any remaining unfilled placeholders with blanks
        filled = re.sub(r"\{\{[^}]+\}\}", "___________", filled)
        return {"filled_document": filled}

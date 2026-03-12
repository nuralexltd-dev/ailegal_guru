import math
from uuid import UUID
from fastapi import HTTPException
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.lawyer import Lawyer, Specialization, lawyer_specializations


class LawyerService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_lawyers(
        self, city: str | None = None, specialization: str | None = None,
        min_experience: int | None = None, language: str | None = None,
        page: int = 1, size: int = 20,
    ):
        query = select(Lawyer).options(selectinload(Lawyer.specializations))
        count_query = select(func.count(Lawyer.id))

        if city:
            query = query.where(Lawyer.city.ilike(f"%{city}%"))
            count_query = count_query.where(Lawyer.city.ilike(f"%{city}%"))
        if specialization:
            query = query.join(lawyer_specializations).join(Specialization).where(Specialization.slug == specialization)
            count_query = count_query.join(lawyer_specializations).join(Specialization).where(Specialization.slug == specialization)
        if min_experience:
            query = query.where(Lawyer.experience_years >= min_experience)
            count_query = count_query.where(Lawyer.experience_years >= min_experience)
        if language:
            query = query.where(Lawyer.languages.any(language))
            count_query = count_query.where(Lawyer.languages.any(language))

        total = (await self.db.execute(count_query)).scalar() or 0
        query = query.order_by(Lawyer.rating.desc().nullslast(), Lawyer.name)
        query = query.offset((page - 1) * size).limit(size)
        result = await self.db.execute(query)
        items = result.unique().scalars().all()

        return {
            "items": items,
            "total": total,
            "page": page,
            "size": size,
            "pages": math.ceil(total / size) if total > 0 else 0,
        }

    async def get_lawyer(self, lawyer_id: UUID):
        query = (
            select(Lawyer)
            .options(selectinload(Lawyer.specializations))
            .where(Lawyer.id == lawyer_id)
        )
        result = await self.db.execute(query)
        lawyer = result.scalar_one_or_none()
        if not lawyer:
            raise HTTPException(status_code=404, detail="Lawyer not found")
        return lawyer

    async def list_specializations(self):
        result = await self.db.execute(select(Specialization).order_by(Specialization.name))
        return result.scalars().all()

    async def list_cities(self):
        result = await self.db.execute(
            select(Lawyer.city).distinct().order_by(Lawyer.city)
        )
        return [row[0] for row in result.all()]

from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.schemas.lawyer import LawyerDetail, PaginatedLawyers, SpecializationOut
from app.services.lawyer import LawyerService

router = APIRouter(prefix="/lawyers", tags=["Lawyer Directory"])


@router.get("", response_model=PaginatedLawyers)
async def list_lawyers(
    city: str | None = None,
    specialization: str | None = None,
    min_experience: int | None = None,
    language: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await LawyerService(db).list_lawyers(
        city=city, specialization=specialization,
        min_experience=min_experience, language=language,
        page=page, size=size,
    )


@router.get("/specializations", response_model=list[SpecializationOut])
async def list_specializations(db: AsyncSession = Depends(get_db)):
    return await LawyerService(db).list_specializations()


@router.get("/cities", response_model=list[str])
async def list_cities(db: AsyncSession = Depends(get_db)):
    return await LawyerService(db).list_cities()


@router.get("/{lawyer_id}", response_model=LawyerDetail)
async def get_lawyer(lawyer_id: UUID, db: AsyncSession = Depends(get_db)):
    return await LawyerService(db).get_lawyer(lawyer_id)

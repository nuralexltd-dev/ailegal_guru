from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.services.search import SearchService

router = APIRouter(prefix="/search", tags=["Search"])


@router.get("")
async def unified_search(
    q: str = Query(..., min_length=2),
    db: AsyncSession = Depends(get_db),
):
    return await SearchService(db).search(q)

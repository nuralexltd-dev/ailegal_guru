import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import async_session, get_db
from app.dependencies import get_admin_user
from app.models.category import Category
from app.models.changelog import SectionChangelog
from app.models.device_token import DeviceToken
from app.models.legal_section import LegalSection, section_categories
from app.models.section_translation import SectionTranslation
from app.models.user import User
from app.schemas.admin import (
    AdminDashboardStats,
    BulkImport,
    ChangelogEntry,
    SectionCreate,
    SectionRepeal,
    SectionUpdate,
    TrackerRunRequest,
    TrackerStatusResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin", tags=["admin"])

TEMPLATES_DIR = Path(__file__).resolve().parent.parent.parent / "templates"


# ── Push Notification Panel ──────────────────────────────────────────


class PushSendRequest(BaseModel):
    title: str = "AI Legal Guru"
    body: str
    data: dict[str, str] = {}
    platform: Optional[str] = None  # "ios" | "android" | None (all)
    tokens: Optional[list[str]] = None  # specific tokens (selected mode)
    user_ids: Optional[list[str]] = None  # specific user IDs
    guests_only: bool = False  # only guest devices


@router.get("/push", response_class=HTMLResponse)
async def push_panel():
    """Serve the push notification admin panel."""
    html_path = TEMPLATES_DIR / "push_panel.html"
    return HTMLResponse(html_path.read_text())


@router.get("/push/devices")
async def list_push_devices(db: AsyncSession = Depends(get_db)):
    """List all registered device tokens + user list with stats."""
    # Devices
    result = await db.execute(
        select(
            DeviceToken.id,
            DeviceToken.token,
            DeviceToken.platform,
            DeviceToken.is_active,
            DeviceToken.user_id,
            User.email,
        )
        .outerjoin(User, DeviceToken.user_id == User.id)
        .order_by(DeviceToken.is_active.desc(), DeviceToken.created_at.desc())
    )
    rows = result.all()

    devices = []
    ios_count = android_count = guest_count = 0
    user_id_set = set()
    for row in rows:
        devices.append({
            "id": str(row.id),
            "token": row.token,
            "platform": row.platform,
            "is_active": row.is_active,
            "user_id": str(row.user_id) if row.user_id else None,
            "user_email": row.email,
        })
        if row.platform == "ios":
            ios_count += 1
        elif row.platform == "android":
            android_count += 1
        if not row.user_id:
            guest_count += 1
        elif row.user_id:
            user_id_set.add(row.user_id)

    # Users with device tokens (for user targeting)
    users_result = await db.execute(
        select(
            User.id,
            User.email,
            User.full_name,
            func.count(DeviceToken.id).label("device_count"),
        )
        .join(DeviceToken, DeviceToken.user_id == User.id)
        .where(DeviceToken.is_active == True)
        .group_by(User.id, User.email, User.full_name)
        .order_by(User.email)
    )
    users_list = [
        {
            "id": str(row.id),
            "email": row.email,
            "name": row.full_name or "",
            "device_count": row.device_count,
        }
        for row in users_result.all()
    ]

    return {
        "total": len(devices),
        "registered_users": len(user_id_set),
        "ios": ios_count,
        "android": android_count,
        "guest": guest_count,
        "devices": devices,
        "users": users_list,
    }


@router.post("/push/send")
async def send_push(
    req: PushSendRequest,
    db: AsyncSession = Depends(get_db),
):
    """Send push notification to devices."""
    from app.core.firebase import send_push_notification

    # Build token list based on target
    if req.tokens:
        # Selected specific tokens
        token_strings = req.tokens
    elif req.user_ids:
        # Target specific users
        from sqlalchemy.dialects.postgresql import UUID as PG_UUID
        user_uuids = [UUID(uid) for uid in req.user_ids]
        query = (
            select(DeviceToken.token)
            .where(DeviceToken.is_active == True, DeviceToken.user_id.in_(user_uuids))
        )
        if req.platform:
            query = query.where(DeviceToken.platform == req.platform)
        result = await db.execute(query)
        token_strings = [row[0] for row in result.all()]
    elif req.guests_only:
        # Only guest devices (no user_id)
        query = (
            select(DeviceToken.token)
            .where(DeviceToken.is_active == True, DeviceToken.user_id.is_(None))
        )
        if req.platform:
            query = query.where(DeviceToken.platform == req.platform)
        result = await db.execute(query)
        token_strings = [row[0] for row in result.all()]
    else:
        # All active devices (optionally filtered by platform)
        query = select(DeviceToken.token).where(DeviceToken.is_active == True)
        if req.platform:
            query = query.where(DeviceToken.platform == req.platform)
        result = await db.execute(query)
        token_strings = [row[0] for row in result.all()]

    if not token_strings:
        raise HTTPException(status_code=404, detail="No matching device tokens found")

    failed = send_push_notification(token_strings, req.title, req.body, req.data or {})

    # Deactivate failed tokens
    if failed:
        from sqlalchemy import update
        await db.execute(
            update(DeviceToken).where(DeviceToken.token.in_(failed)).values(is_active=False)
        )
        await db.commit()

    return {
        "sent": len(token_strings) - len(failed),
        "failed": len(failed),
        "total_targeted": len(token_strings),
    }


async def auto_translate_section(section_id: UUID):
    from app.models.legal_section import LegalSection
    from app.services.translation import LANGUAGE_NAMES, _llm_translate

    try:
        async with async_session() as db:
            result = await db.execute(select(LegalSection).where(LegalSection.id == section_id))
            section = result.scalar_one_or_none()
            if not section:
                return

            section_dict = {
                "id": str(section.id),
                "title": section.title,
                "simplified_text": section.simplified_text,
                "chapter": section.chapter,
            }

            for lang_code in LANGUAGE_NAMES:
                existing = await db.execute(
                    select(SectionTranslation.id).where(
                        SectionTranslation.section_id == section_id,
                        SectionTranslation.language == lang_code,
                    )
                )
                if existing.scalar_one_or_none():
                    continue

                translated = await _llm_translate([section_dict.copy()], lang_code)
                if translated:
                    t = translated[0]
                    translation = SectionTranslation(
                        section_id=section_id,
                        language=lang_code,
                        title=t.get("title", ""),
                        simplified_text=t.get("simplified_text"),
                        chapter=t.get("chapter"),
                    )
                    db.add(translation)
                    await db.flush()

            await db.commit()
            logger.info(f"Auto-translated section {section_id}")
    except Exception as e:
        logger.error(f"Auto-translate failed for {section_id}: {e}")


async def auto_embed_section(section_id: UUID):
    from app.services.embedding import _build_embedding_text, generate_embedding

    try:
        async with async_session() as db:
            result = await db.execute(select(LegalSection).where(LegalSection.id == section_id))
            section = result.scalar_one_or_none()
            if not section:
                return

            text = _build_embedding_text(section)
            section.embedding = await generate_embedding(text)
            await db.commit()
            logger.info(f"Auto-embedded section {section_id}")
    except Exception as e:
        logger.error(f"Auto-embed failed for {section_id}: {e}")


async def _link_categories(db: AsyncSession, section_id: UUID, category_slugs: list[str]):
    await db.execute(delete(section_categories).where(section_categories.c.section_id == section_id))
    if not category_slugs:
        return
    result = await db.execute(select(Category).where(Category.slug.in_(category_slugs)))
    categories = result.scalars().all()
    for cat in categories:
        await db.execute(section_categories.insert().values(section_id=section_id, category_id=cat.id))


async def _log_change(
    db: AsyncSession,
    section_id: UUID | None,
    law_code: str,
    section_number: str,
    action: str,
    changes: dict | None,
    reason: str | None,
    changed_by: str,
):
    changelog = SectionChangelog(
        section_id=section_id,
        law_code=law_code,
        section_number=section_number,
        action=action,
        changes=changes,
        reason=reason,
        changed_by=changed_by,
    )
    db.add(changelog)


@router.get("/dashboard", response_model=AdminDashboardStats)
async def get_dashboard(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    total_sections = (await db.execute(select(func.count()).select_from(LegalSection))).scalar() or 0
    law_codes_result = await db.execute(
        select(LegalSection.law_code, func.count()).group_by(LegalSection.law_code)
    )
    sections_by_law_code = {row[0]: row[1] for row in law_codes_result.all()}
    total_translations = (await db.execute(select(func.count()).select_from(SectionTranslation))).scalar() or 0
    total_categories = (await db.execute(select(func.count()).select_from(Category))).scalar() or 0
    total_changelogs = (await db.execute(select(func.count()).select_from(SectionChangelog))).scalar() or 0

    recent = await db.execute(
        select(SectionChangelog).order_by(SectionChangelog.created_at.desc()).limit(10)
    )
    recent_changes = [
        ChangelogEntry(
            id=str(c.id),
            section_id=str(c.section_id) if c.section_id else None,
            law_code=c.law_code,
            section_number=c.section_number,
            action=c.action,
            changes=c.changes,
            reason=c.reason,
            changed_by=c.changed_by,
            created_at=c.created_at,
        )
        for c in recent.scalars().all()
    ]

    return AdminDashboardStats(
        total_sections=total_sections,
        total_law_codes=len(sections_by_law_code),
        total_translations=total_translations,
        total_categories=total_categories,
        total_changelogs=total_changelogs,
        sections_by_law_code=sections_by_law_code,
        recent_changes=recent_changes,
    )


@router.get("/sections")
async def list_sections(
    law_code: str | None = Query(None),
    search: str | None = Query(None),
    is_repealed: bool | None = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    query = select(LegalSection)
    count_query = select(func.count()).select_from(LegalSection)

    if law_code:
        query = query.where(LegalSection.law_code == law_code)
        count_query = count_query.where(LegalSection.law_code == law_code)
    if is_repealed is not None:
        query = query.where(LegalSection.is_repealed == is_repealed)
        count_query = count_query.where(LegalSection.is_repealed == is_repealed)
    if search:
        pattern = f"%{search}%"
        filter_cond = LegalSection.title.ilike(pattern) | LegalSection.section_number.ilike(pattern)
        query = query.where(filter_cond)
        count_query = count_query.where(filter_cond)

    total = (await db.execute(count_query)).scalar() or 0
    offset = (page - 1) * size
    query = query.order_by(LegalSection.law_code, LegalSection.section_number).offset(offset).limit(size)
    result = await db.execute(query)
    sections = result.scalars().all()

    return {
        "total": total,
        "page": page,
        "size": size,
        "items": [
            {
                "id": str(s.id),
                "law_code": s.law_code,
                "section_number": s.section_number,
                "title": s.title,
                "description": s.description[:200] if s.description else None,
                "is_bailable": s.is_bailable,
                "is_cognizable": s.is_cognizable,
                "is_repealed": s.is_repealed,
                "superseded_by": s.superseded_by,
                "amended_on": s.amended_on.isoformat() if s.amended_on else None,
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s in sections
        ],
    }


@router.post("/sections", status_code=status.HTTP_201_CREATED)
async def create_section(
    data: SectionCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_admin_user),
):
    existing = await db.execute(
        select(LegalSection).where(
            LegalSection.law_code == data.law_code,
            LegalSection.section_number == data.section_number,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Section already exists")

    section = LegalSection(
        law_code=data.law_code,
        section_number=data.section_number,
        title=data.title,
        description=data.description,
        simplified_text=data.simplified_text,
        punishment=data.punishment,
        is_bailable=data.is_bailable,
        is_cognizable=data.is_cognizable,
        bns_equivalent=data.bns_equivalent,
        ipc_equivalent=data.ipc_equivalent,
        chapter=data.chapter,
        amendment_notes=data.amendment_notes,
    )
    db.add(section)
    await db.flush()

    await _link_categories(db, section.id, data.categories)
    await _log_change(db, section.id, data.law_code, data.section_number, "created", None, None, "admin")

    background_tasks.add_task(auto_translate_section, section.id)
    background_tasks.add_task(auto_embed_section, section.id)

    return {"id": str(section.id), "law_code": section.law_code, "section_number": section.section_number}


@router.put("/sections/{section_id}")
async def update_section(
    section_id: UUID,
    data: SectionUpdate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    result = await db.execute(select(LegalSection).where(LegalSection.id == section_id))
    section = result.scalar_one_or_none()
    if not section:
        raise HTTPException(status_code=404, detail="Section not found")

    changes = {}
    update_data = data.model_dump(exclude_unset=True, exclude={"reason", "categories"})
    for field, new_value in update_data.items():
        old_value = getattr(section, field)
        if old_value != new_value:
            changes[field] = {"old": str(old_value) if old_value is not None else None, "new": str(new_value) if new_value is not None else None}
            setattr(section, field, new_value)

    if changes:
        section.amended_on = datetime.now(timezone.utc)
        await _log_change(db, section.id, section.law_code, section.section_number, "updated", changes, data.reason, "admin")
        background_tasks.add_task(auto_embed_section, section.id)

    if data.categories is not None:
        await _link_categories(db, section.id, data.categories)

    return {"id": str(section.id), "updated_fields": list(changes.keys())}


@router.delete("/sections/{section_id}")
async def delete_section(
    section_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    result = await db.execute(select(LegalSection).where(LegalSection.id == section_id))
    section = result.scalar_one_or_none()
    if not section:
        raise HTTPException(status_code=404, detail="Section not found")

    await _log_change(
        db, None, section.law_code, section.section_number, "deleted",
        {"title": section.title, "description": section.description[:200]},
        None, "admin",
    )
    await db.delete(section)
    return {"detail": "Section deleted"}


@router.post("/sections/{section_id}/repeal")
async def repeal_section(
    section_id: UUID,
    data: SectionRepeal,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    result = await db.execute(select(LegalSection).where(LegalSection.id == section_id))
    section = result.scalar_one_or_none()
    if not section:
        raise HTTPException(status_code=404, detail="Section not found")

    section.is_repealed = True
    section.repealed_on = datetime.now(timezone.utc)
    section.superseded_by = data.superseded_by

    await _log_change(
        db, section.id, section.law_code, section.section_number, "repealed",
        {"superseded_by": data.superseded_by},
        data.reason, "admin",
    )

    return {"id": str(section.id), "is_repealed": True, "superseded_by": data.superseded_by}


@router.post("/sections/bulk-import")
async def bulk_import(
    data: BulkImport,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    created_ids = []
    skipped = 0

    for item in data.sections:
        existing = await db.execute(
            select(LegalSection.id).where(
                LegalSection.law_code == data.law_code,
                LegalSection.section_number == item.section_number,
            )
        )
        if existing.scalar_one_or_none():
            skipped += 1
            continue

        section = LegalSection(
            law_code=data.law_code,
            section_number=item.section_number,
            title=item.title,
            description=item.description,
            simplified_text=item.simplified_text,
            punishment=item.punishment,
            is_bailable=item.is_bailable,
            is_cognizable=item.is_cognizable,
            bns_equivalent=item.bns_equivalent,
            ipc_equivalent=item.ipc_equivalent,
            chapter=item.chapter,
            amendment_notes=item.amendment_notes,
        )
        db.add(section)
        await db.flush()
        created_ids.append(section.id)

        await _link_categories(db, section.id, item.categories)
        await _log_change(db, section.id, data.law_code, item.section_number, "created", None, "bulk import", "admin")

    for sid in created_ids:
        if data.auto_translate:
            background_tasks.add_task(auto_translate_section, sid)
        if data.auto_embed:
            background_tasks.add_task(auto_embed_section, sid)

    return {"created": len(created_ids), "skipped": skipped}


@router.get("/changelog")
async def list_changelog(
    law_code: str | None = Query(None),
    action: str | None = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    query = select(SectionChangelog)
    count_query = select(func.count()).select_from(SectionChangelog)

    if law_code:
        query = query.where(SectionChangelog.law_code == law_code)
        count_query = count_query.where(SectionChangelog.law_code == law_code)
    if action:
        query = query.where(SectionChangelog.action == action)
        count_query = count_query.where(SectionChangelog.action == action)

    total = (await db.execute(count_query)).scalar() or 0
    offset = (page - 1) * size
    query = query.order_by(SectionChangelog.created_at.desc()).offset(offset).limit(size)
    result = await db.execute(query)
    entries = result.scalars().all()

    return {
        "total": total,
        "page": page,
        "size": size,
        "items": [
            ChangelogEntry(
                id=str(e.id),
                section_id=str(e.section_id) if e.section_id else None,
                law_code=e.law_code,
                section_number=e.section_number,
                action=e.action,
                changes=e.changes,
                reason=e.reason,
                changed_by=e.changed_by,
                created_at=e.created_at,
            )
            for e in entries
        ],
    }


@router.get("/law-codes")
async def list_law_codes(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    result = await db.execute(
        select(LegalSection.law_code, func.count()).group_by(LegalSection.law_code).order_by(LegalSection.law_code)
    )
    return [{"law_code": row[0], "count": row[1]} for row in result.all()]


@router.post("/tracker/run")
async def trigger_tracker(
    data: TrackerRunRequest,
    background_tasks: BackgroundTasks,
    _: User = Depends(get_admin_user),
):
    from app.services.law_tracker import LawUpdateTracker

    async def _run_tracker():
        try:
            tracker = LawUpdateTracker()
            await tracker.run()
        except Exception as e:
            logger.error(f"Tracker run failed: {e}")

    background_tasks.add_task(_run_tracker)
    return {"detail": "Tracker run started", "sources": data.sources}


@router.get("/tracker/status", response_model=TrackerStatusResponse)
async def get_tracker_status(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    from app.services.law_tracker import UPDATES_DIR as TRACKER_UPDATES_DIR

    state_file = TRACKER_UPDATES_DIR / "tracker_state.json"
    last_run = None
    if state_file.exists():
        with open(state_file) as f:
            state = json.load(f)
            last_run = state.get("last_gazette_check")

    updates_today = 0
    today_file = TRACKER_UPDATES_DIR / f"updates_{datetime.now(timezone.utc).strftime('%Y-%m-%d')}.json"
    if today_file.exists():
        with open(today_file) as f:
            updates_today = len(json.load(f))

    total_sections = (await db.execute(select(func.count()).select_from(LegalSection))).scalar() or 0
    law_codes_count = (await db.execute(select(func.count(func.distinct(LegalSection.law_code))))).scalar() or 0

    return TrackerStatusResponse(
        last_run=last_run,
        updates_today=updates_today,
        total_sections=total_sections,
        total_law_codes=law_codes_count,
    )


@router.get("/tracker/updates")
async def get_tracker_updates(
    _: User = Depends(get_admin_user),
):
    from app.services.law_tracker import UPDATES_DIR as TRACKER_UPDATES_DIR

    update_files = sorted(TRACKER_UPDATES_DIR.glob("updates_*.json"), reverse=True)[:10]
    results = []
    for f in update_files:
        with open(f) as fh:
            data = json.load(fh)
            results.append({"date": f.stem.replace("updates_", ""), "count": len(data), "updates": data[:20]})
    return results

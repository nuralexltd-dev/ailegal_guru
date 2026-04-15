"""Batch translation of legal content — reads from DB, falls back to LLM API."""
import json
from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import get_settings
from app.models.section_translation import SectionTranslation

LANGUAGE_NAMES: dict[str, str] = {
    "hi": "Hindi",
    "bn": "Bengali",
    "te": "Telugu",
    "mr": "Marathi",
    "ta": "Tamil",
    "gu": "Gujarati",
    "kn": "Kannada",
    "ml": "Malayalam",
    "pa": "Punjabi",
    "or": "Odia",
    "ur": "Urdu",
}


async def translate_sections_batch(
    sections: list[dict],
    language: str,
    db: AsyncSession | None = None,
) -> list[dict]:
    """Translate title, simplified_text, and chapter of sections.

    Reads pre-computed translations from DB first. Falls back to LLM API for
    any misses and persists the results.
    """
    if language == "en" or language not in LANGUAGE_NAMES:
        return sections
    if not sections:
        return sections

    # --- Phase 1: Try DB lookup ---
    section_ids = [s.get("id") for s in sections if s.get("id")]
    cached: dict[str, SectionTranslation] = {}

    if db and section_ids:
        uuids = [UUID(str(sid)) if not isinstance(sid, UUID) else sid for sid in section_ids]
        result = await db.execute(
            select(SectionTranslation).where(
                SectionTranslation.section_id.in_(uuids),
                SectionTranslation.language == language,
            )
        )
        for row in result.scalars().all():
            cached[str(row.section_id)] = row

    # Apply cached translations and find misses
    misses: list[int] = []
    for i, s in enumerate(sections):
        sid = str(s.get("id", ""))
        if sid in cached:
            t = cached[sid]
            s["title"] = t.title
            if t.simplified_text is not None:
                s["simplified_text"] = t.simplified_text
            if t.chapter is not None:
                s["chapter"] = t.chapter
        else:
            misses.append(i)

    if not misses:
        return sections

    # --- Phase 2: LLM fallback for misses ---
    miss_sections = [sections[i] for i in misses]
    translated_misses = await _llm_translate(miss_sections, language)

    # Apply translations and persist to DB
    for idx, translated in zip(misses, translated_misses):
        sections[idx] = translated

        sid = translated.get("id")
        if db and sid:
            try:
                translation = SectionTranslation(
                    section_id=UUID(str(sid)),
                    language=language,
                    title=translated.get("title", ""),
                    simplified_text=translated.get("simplified_text"),
                    chapter=translated.get("chapter"),
                )
                db.add(translation)
                await db.flush()
            except Exception:
                await db.rollback()

    return sections


def _build_system_prompt(lang_name: str) -> str:
    return (
        f"Translate the following JSON array FULLY to {lang_name} using {lang_name} script. "
        f"Each object has: 't' (title), optionally 's' (simplified text), optionally 'c' (chapter name). "
        f"You MUST translate ALL 't', 's', and 'c' values completely to {lang_name}. "
        f"ONLY keep these exact abbreviations in English: IPC, BNS, CrPC, BNSS, IEA, BSA, MVA, RERA, TPA. "
        f"Everything else MUST be in {lang_name} script — including words like Murder, Theft, Punishment, etc. "
        f"Do NOT leave any English words except the abbreviations listed above. "
        f"Return ONLY a valid JSON array with the same structure. No extra text."
    )


def _parse_json_response(raw: str) -> list[dict]:
    """Extract JSON array from LLM response, stripping markdown fences."""
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[1] if "\n" in raw else raw[3:]
        raw = raw.rsplit("```", 1)[0]
    return json.loads(raw)


async def _llm_translate(sections: list[dict], language: str) -> list[dict]:
    """Translate via Anthropic Claude (preferred) or OpenAI (fallback)."""
    settings = get_settings()

    # Try Anthropic first
    if settings.ANTHROPIC_API_KEY:
        try:
            return await _claude_translate(sections, language)
        except Exception:
            pass

    # Fall back to OpenAI
    if settings.OPENAI_API_KEY:
        try:
            return await _openai_translate(sections, language)
        except Exception:
            pass

    return sections


async def _claude_translate(sections: list[dict], language: str) -> list[dict]:
    """Translate sections via Claude API (Haiku)."""
    from anthropic import AsyncAnthropic

    lang_name = LANGUAGE_NAMES[language]
    to_translate = _build_translate_payload(sections)

    settings = get_settings()
    client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)
    response = await client.messages.create(
        model=settings.ANTHROPIC_TRANSLATION_MODEL,
        max_tokens=4000,
        temperature=0,
        system=_build_system_prompt(lang_name),
        messages=[{"role": "user", "content": json.dumps(to_translate, ensure_ascii=False)}],
    )

    translated = _parse_json_response(response.content[0].text)
    _apply_translations(sections, translated)
    return sections


async def _openai_translate(sections: list[dict], language: str) -> list[dict]:
    """Translate sections via OpenAI."""
    from app.core.openai_client import get_openai_client, get_llm_model

    lang_name = LANGUAGE_NAMES[language]
    to_translate = _build_translate_payload(sections)

    settings = get_settings()
    client = get_openai_client()
    response = await client.chat.completions.create(
        model=get_llm_model(),
        max_tokens=4000,
        temperature=0,
        messages=[
            {"role": "system", "content": _build_system_prompt(lang_name)},
            {"role": "user", "content": json.dumps(to_translate, ensure_ascii=False)},
        ],
    )

    raw = response.choices[0].message.content.strip()
    translated = _parse_json_response(raw)
    _apply_translations(sections, translated)
    return sections


def _build_translate_payload(sections: list[dict]) -> list[dict]:
    to_translate = []
    for i, s in enumerate(sections):
        entry: dict = {"i": i, "t": s.get("title", "")}
        if s.get("simplified_text"):
            entry["s"] = s["simplified_text"]
        if s.get("chapter"):
            entry["c"] = s["chapter"]
        to_translate.append(entry)
    return to_translate


def _apply_translations(sections: list[dict], translated: list[dict]) -> None:
    for item in translated:
        idx = item.get("i")
        if idx is None or idx >= len(sections):
            continue
        if "t" in item:
            sections[idx]["title"] = item["t"]
        if "s" in item and sections[idx].get("simplified_text"):
            sections[idx]["simplified_text"] = item["s"]
        if "c" in item and sections[idx].get("chapter"):
            sections[idx]["chapter"] = item["c"]

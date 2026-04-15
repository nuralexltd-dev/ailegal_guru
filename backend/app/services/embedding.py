"""OpenAI embedding generation for semantic search."""
import re
from openai import AsyncOpenAI
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.openai_client import get_openai_client, get_llm_model, get_embedding_model
from app.config import get_settings
from app.models.legal_section import LegalSection

BATCH_SIZE = 100


def _build_embedding_text(section: LegalSection) -> str:
    """Combine section fields into a single text for embedding."""
    parts = [
        f"{section.law_code} Section {section.section_number}: {section.title}",
        section.description,
    ]
    if section.simplified_text:
        parts.append(section.simplified_text)
    if section.punishment:
        parts.append(f"Punishment: {section.punishment}")
    return "\n".join(parts)


# Common Hinglish (Roman-script Hindi) words that signal non-English input
HINGLISH_MARKERS = {
    "mera", "meri", "mere", "tera", "teri", "uska", "uski", "unka", "unki",
    "kya", "kaise", "kaun", "kahan", "kab", "kyun", "kyu", "hai", "hain",
    "tha", "thi", "ho", "hoga", "hogi", "kar", "karo", "karu", "karna",
    "kare", "nahi", "nahin", "mat", "aur", "ya", "par", "pe", "mein",
    "yeh", "woh", "agar", "jab", "tab", "toh", "bhi", "sirf", "abhi",
    "sab", "kuch", "koi", "zameen", "kanun", "paisa", "ghar", "log",
    "diya", "liya", "kiya", "gaya", "gayi", "sakta", "sakti", "chahiye",
    "wala", "wali", "wale", "bahut", "bohot", "accha", "pehle", "baad",
    "sath", "saath", "liye", "dena", "lena", "jana", "aana", "haq",
    "hadap", "maar", "peet", "chori", "dhoka", "maarna", "cheating",
    "joota", "peeta", "marta", "darti", "darta", "bachao", "madad",
    "saza", "jail", "jurm", "gunah", "rishwat", "talaq", "shaadi",
    "jaayad", "jayedad", "sampatti", "kabza", "zamin",
}


def _is_non_english(text: str) -> bool:
    """Check if text is non-English (Unicode Hindi/regional) or Hinglish (Roman Hindi)."""
    # Check for significant non-ASCII characters (Hindi, Tamil, etc.)
    non_ascii = sum(1 for c in text if ord(c) > 127)
    if non_ascii > len(text) * 0.3:
        return True
    # Check for Hinglish: Roman-script Hindi words
    words = set(re.findall(r"[a-zA-Z]+", text.lower()))
    hinglish_count = len(words & HINGLISH_MARKERS)
    return hinglish_count >= 2


async def translate_to_english(text: str) -> str:
    """Translate non-English query to English for better embedding match."""
    if not _is_non_english(text):
        return text
    try:
        import asyncio
        import logging
        logger = logging.getLogger(__name__)
        settings = get_settings()
        client = get_openai_client()
        logger.info(f"[translate_to_english] Translating: {text[:80]}...")
        response = await asyncio.wait_for(
            client.chat.completions.create(
                model=get_llm_model(),
                max_tokens=150,
                temperature=0,
                messages=[
                    {"role": "system", "content": "Translate the following text to English. It may be in Hindi, Hinglish (Hindi in Roman script), or another Indian language. Return ONLY the English translation, nothing else. Use proper legal terminology where applicable. Keep section numbers and act names (IPC, BNS, CrPC) as-is."},
                    {"role": "user", "content": text},
                ],
            ),
            timeout=30.0,
        )
        translated = response.choices[0].message.content.strip()
        logger.info(f"[translate_to_english] Result: {translated[:80]}")
        return translated
    except Exception as e:
        import logging
        logging.getLogger(__name__).warning(f"[translate_to_english] Failed ({type(e).__name__}): {e}, falling back to original")
        return text


LANGUAGE_NAMES = {
    "hi": "Hindi", "bn": "Bengali", "te": "Telugu", "mr": "Marathi",
    "ta": "Tamil", "gu": "Gujarati", "kn": "Kannada", "ml": "Malayalam",
    "pa": "Punjabi", "or": "Odia", "ur": "Urdu",
}


async def translate_to_language(text: str, language: str) -> str:
    """Translate English text to target language at runtime."""
    if not text or language == "en":
        return text
    lang_name = LANGUAGE_NAMES.get(language)
    if not lang_name:
        return text
    try:
        import asyncio
        settings = get_settings()
        client = get_openai_client()
        response = await asyncio.wait_for(
            client.chat.completions.create(
                model=get_llm_model(),
                max_tokens=2000,
                temperature=0.1,
                messages=[
                    {"role": "system", "content": f"Translate the following legal text to {lang_name}. Keep section numbers, law code names (IPC, BNS, CrPC, BNSS, MVA, RERA, TPA, Constitution), and technical legal terms in English. Translate everything else naturally to {lang_name}. Return ONLY the translation."},
                    {"role": "user", "content": text},
                ],
            ),
            timeout=30.0,
        )
        return response.choices[0].message.content.strip()
    except Exception:
        return text


def _get_embedding_client() -> AsyncOpenAI:
    """Get an OpenAI-compatible client for embeddings (uses EMBEDDING_PROVIDER, independent of LLM_PROVIDER)."""
    settings = get_settings()
    if settings.EMBEDDING_PROVIDER == "openai":
        return AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    return AsyncOpenAI(
        api_key=settings.OLLAMA_API_KEY,
        base_url=settings.OLLAMA_BASE_URL,
    )


async def generate_embedding(text: str) -> list[float]:
    """Generate embedding for a single text."""
    settings = get_settings()
    client = _get_embedding_client()
    response = await client.embeddings.create(
        model=get_embedding_model(),
        input=text,
    )
    return response.data[0].embedding


async def generate_section_embeddings(db: AsyncSession) -> None:
    """Generate embeddings for all sections that don't have one yet."""
    settings = get_settings()
    if not settings.OPENAI_API_KEY:
        print("  Skipping embeddings: OPENAI_API_KEY not set")
        return

    result = await db.execute(
        select(LegalSection).where(LegalSection.embedding.is_(None))
    )
    sections = list(result.scalars().all())

    if not sections:
        print("  All sections already have embeddings")
        return

    print(f"  Generating embeddings for {len(sections)} sections...")
    client = _get_embedding_client()

    for i in range(0, len(sections), BATCH_SIZE):
        batch = sections[i : i + BATCH_SIZE]
        texts = [_build_embedding_text(s) for s in batch]

        # Ollama doesn't support batch embeddings well, send one at a time
        for j, (section, text) in enumerate(zip(batch, texts)):
            response = await client.embeddings.create(
                model=get_embedding_model(),
                input=text,
            )
            section.embedding = response.data[0].embedding

        await db.flush()
        print(f"    Embedded {min(i + BATCH_SIZE, len(sections))}/{len(sections)}")

    print("  Embeddings complete")

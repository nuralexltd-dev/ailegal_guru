import logging
from pathlib import Path

logger = logging.getLogger(__name__)

MAX_CHARS = 3000


def extract_text(file_path: str, content_type: str, max_chars: int | None = None) -> str:
    """Extract text from a PDF or image file."""
    limit = max_chars or MAX_CHARS
    path = Path(file_path)
    if content_type == "application/pdf":
        return _extract_from_pdf(path, limit)
    if content_type.startswith("image/"):
        return _extract_from_image(path, limit)
    raise ValueError(f"Unsupported content type: {content_type}")


def _extract_from_pdf(path: Path, limit: int = MAX_CHARS) -> str:
    import pdfplumber

    pages_text: list[str] = []
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            if text:
                pages_text.append(text)
    combined = "\n\n".join(pages_text)
    return combined[:limit]


def _extract_from_image(path: Path, limit: int = MAX_CHARS) -> str:
    import pytesseract
    from PIL import Image

    img = Image.open(path)
    text = pytesseract.image_to_string(img, lang="eng+hin")
    return text[:limit]

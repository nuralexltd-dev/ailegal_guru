from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/ai_legal_guru"
    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_TRANSLATION_MODEL: str = "claude-haiku-4-5-20251001"
    LLM_PROVIDER: str = "ollama"  # "openai" or "ollama"
    EMBEDDING_PROVIDER: str = "ollama"  # "openai" or "ollama" — keep same as what generated your DB embeddings
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"
    OPENAI_BASE_URL: str = ""  # Set to "http://localhost:11434/v1" for Ollama
    OPENAI_EMBEDDING_MODEL: str = "text-embedding-3-small"
    OLLAMA_API_KEY: str = "ollama"
    OLLAMA_BASE_URL: str = "http://localhost:11434/v1"
    OLLAMA_MODEL: str = "llama3.1:8b"
    OLLAMA_EMBEDDING_MODEL: str = "nomic-embed-text"
    JWT_SECRET_KEY: str = "dev-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    LIVEKIT_API_KEY: str = ""
    LIVEKIT_API_SECRET: str = ""
    LIVEKIT_URL: str = "ws://localhost:7880"
    FIREBASE_API_KEY: str = ""
    APPLE_BUNDLE_ID: str = "com.mibirizer.legalguru"
    FIREBASE_SERVICE_ACCOUNT_PATH: str = ""
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_SIZE_MB: int = 10
    APP_ENV: str = "development"
    APP_DEBUG: bool = True
    FRONTEND_URL: str = "http://localhost:5173"

    model_config = {"env_file": ".env", "extra": "ignore"}


@lru_cache
def get_settings() -> Settings:
    return Settings()

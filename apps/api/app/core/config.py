from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str
    redis_url: str
    jwt_secret: str
    jwt_expire_minutes: int = 30
    cors_origins: str = "http://localhost:5173"
    garment_storage_dir: str = "/data/garments"


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]

from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

MIN_TOKEN_LENGTH = 24


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    redis_url: str
    jwt_secret: str
    jwt_expire_minutes: int = 30
    cors_origins: str = "http://localhost:5173"
    garment_storage_dir: str = "/data/garments"
    log_level: str = "INFO"

    # Interim service tokens until real user auth (JWT + RBAC) lands. Unset = endpoint disabled.
    admin_api_token: str | None = None
    worker_api_token: str | None = None

    # Upload limits (per photo)
    photo_max_bytes: int = Field(default=10 * 1024 * 1024, gt=0)
    photo_min_side_px: int = Field(default=512, gt=0)
    photo_max_pixels: int = Field(default=40_000_000, gt=0)

    @field_validator("admin_api_token", "worker_api_token", mode="before")
    @classmethod
    def _token_is_strong(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None  # `ADMIN_API_TOKEN=` in .env means "endpoint disabled"
        if len(value) < MIN_TOKEN_LENGTH:
            msg = f"API tokens must be at least {MIN_TOKEN_LENGTH} characters"
            raise ValueError(msg)
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()

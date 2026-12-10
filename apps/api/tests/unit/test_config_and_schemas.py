import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.schemas.garment import GarmentResult


def _settings(**extra: object) -> Settings:
    return Settings(
        database_url="sqlite://",
        redis_url="redis://x",
        jwt_secret="s",
        **extra,  # type: ignore[arg-type]
    )


def test_short_service_tokens_are_rejected() -> None:
    with pytest.raises(ValidationError):
        _settings(admin_api_token="too-short")


def test_empty_token_means_disabled() -> None:
    assert _settings(admin_api_token="").admin_api_token is None


def test_cors_origins_are_split() -> None:
    assert _settings(cors_origins="http://a.com, http://b.com").cors_origin_list == [
        "http://a.com",
        "http://b.com",
    ]


def _result(**overrides: object) -> dict[str, object]:
    base: dict[str, object] = {
        "measurements_cm": {"chest": 52.0},
        "confidence": {"chest": 0.9, "hem": 0.4},
        "overall_confidence": 0.7,
        "lowest_confidence_region": "hem",
    }
    return {**base, **overrides}


def test_valid_result() -> None:
    assert GarmentResult.model_validate(_result()).lowest_confidence_region == "hem"


@pytest.mark.parametrize(
    "bad",
    [
        {"overall_confidence": 1.5},
        {"confidence": {"chest": -0.1}},
        {"measurements_cm": {"chest": 0}},
        {"lowest_confidence_region": "sleeve"},
    ],
)
def test_invalid_results_are_rejected(bad: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        GarmentResult.model_validate(_result(**bad))

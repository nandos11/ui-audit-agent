import os

from .base_provider import BaseModelProvider
from .forgie_provider import ForgieProvider
from .huggingface_provider import HuggingFaceProvider
from .local_transformers_provider import LocalTransformersProvider


def get_model_provider() -> BaseModelProvider:
    provider_name = os.getenv("MODEL_PROVIDER", "huggingface").strip().lower()

    if provider_name == "huggingface":
        return HuggingFaceProvider()
    if provider_name in {"local_transformers", "transformers", "local"}:
        return LocalTransformersProvider()
    if provider_name == "forgie":
        return ForgieProvider()

    raise ValueError(
        f"Unknown MODEL_PROVIDER '{provider_name}'. Expected 'huggingface', "
        "'local_transformers', or 'forgie'."
    )

from abc import ABC, abstractmethod
from typing import Any, Dict


class ProviderRequestError(RuntimeError):
    """An actionable provider failure that should be shown to the UI."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.status_code = status_code


class ProviderAuthenticationError(ProviderRequestError):
    def __init__(self, message: str) -> None:
        super().__init__(message, status_code=401)


class BaseModelProvider(ABC):
    """Contract used by UIAuditAgent for current and future model providers."""

    @abstractmethod
    def analyze_ui_screenshot(self, image_path: str, prompt: str) -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    def analyze_ui_metadata(self, metadata: Dict[str, Any], prompt: str) -> Dict[str, Any]:
        raise NotImplementedError

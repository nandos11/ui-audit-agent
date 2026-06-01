from abc import ABC, abstractmethod
from typing import Any, Dict


class BaseModelProvider(ABC):
    """Contract used by UIAuditAgent for current and future model providers."""

    @abstractmethod
    def analyze_ui_screenshot(self, image_path: str, prompt: str) -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    def analyze_ui_metadata(self, metadata: Dict[str, Any], prompt: str) -> Dict[str, Any]:
        raise NotImplementedError

import base64
import os
from pathlib import Path
from typing import Any, Dict

import requests

from .base_provider import BaseModelProvider


class MissingProviderCredentials(RuntimeError):
    pass


class HuggingFaceProvider(BaseModelProvider):
    """
    Temporary standalone model provider.

    Hugging Face exists only so UI Audit Agent can run before Forgie integration
    is available. The audit agent depends on BaseModelProvider, so this class can
    later be removed or disabled when ForgieProvider becomes the active provider.
    """

    def __init__(self) -> None:
        self.api_key = os.getenv("HUGGINGFACE_API_KEY", "").strip()
        self.model = os.getenv("HUGGINGFACE_MODEL", "Qwen/Qwen2.5-VL-7B-Instruct").strip()
        self.timeout_seconds = int(os.getenv("HUGGINGFACE_TIMEOUT_SECONDS", "60"))

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    def analyze_ui_screenshot(self, image_path: str, prompt: str) -> Dict[str, Any]:
        if not self.is_configured:
            raise MissingProviderCredentials("HUGGINGFACE_API_KEY is not configured.")

        image_b64 = base64.b64encode(Path(image_path).read_bytes()).decode("utf-8")
        payload = {
            "inputs": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/png;base64,{image_b64}"},
                        },
                    ],
                }
            ],
            "parameters": {"max_new_tokens": 1800, "temperature": 0.2},
        }
        return self._post_to_inference_api(payload)

    def analyze_ui_metadata(self, metadata: Dict[str, Any], prompt: str) -> Dict[str, Any]:
        if not self.is_configured:
            raise MissingProviderCredentials("HUGGINGFACE_API_KEY is not configured.")

        payload = {
            "inputs": (
                f"{prompt}\n\nFigma metadata summary:\n"
                f"{metadata}"
            ),
            "parameters": {"max_new_tokens": 1800, "temperature": 0.2},
        }
        return self._post_to_inference_api(payload)

    def _post_to_inference_api(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        url = f"https://api-inference.huggingface.co/models/{self.model}"
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

        try:
            response = requests.post(
                url,
                headers=headers,
                json=payload,
                timeout=self.timeout_seconds,
            )
            response.raise_for_status()
        except requests.Timeout as exc:
            raise RuntimeError("Hugging Face request timed out.") from exc
        except requests.RequestException as exc:
            raise RuntimeError(f"Hugging Face request failed: {exc}") from exc

        try:
            data = response.json()
        except ValueError as exc:
            raise RuntimeError("Hugging Face returned a non-JSON response.") from exc

        return {
            "raw_response": data,
            "provider": "huggingface",
            "model": self.model,
        }

import base64
import json
import mimetypes
import os
from pathlib import Path
from typing import Any, Dict

import requests

from backend.services.forgie_session import clear_forgie_token, get_forgie_token

from .base_provider import (
    BaseModelProvider,
    ProviderAuthenticationError,
    ProviderRequestError,
)


DEFAULT_PROXY_URL = "https://dev.packagepreparationprocess.mer.pwc.com/forgie-dev/proxy"
DEFAULT_MODEL = "azure.gpt-5.5"


class ForgieProvider(BaseModelProvider):
    """OpenAI-compatible client for the PwC Forgie chat proxy."""

    def __init__(self) -> None:
        self.proxy_url = os.getenv("FORGIE_PROXY_URL", DEFAULT_PROXY_URL).rstrip("/")
        self.model = os.getenv("FORGIE_MODEL", DEFAULT_MODEL).strip() or DEFAULT_MODEL
        self.timeout = float(os.getenv("FORGIE_TIMEOUT_SECONDS", "120"))

    def analyze_ui_screenshot(self, image_path: str, prompt: str) -> Dict[str, Any]:
        image = Path(image_path)
        mime_type = mimetypes.guess_type(image.name)[0] or "image/png"
        encoded = base64.b64encode(image.read_bytes()).decode("ascii")
        content = [
            {"type": "text", "text": prompt},
            {
                "type": "image_url",
                "image_url": {"url": f"data:{mime_type};base64,{encoded}"},
            },
        ]
        return self.send_request_to_forgie_core(
            self.format_payload_for_forgie(content),
            includes_image=True,
        )

    def analyze_ui_metadata(self, metadata: Dict[str, Any], prompt: str) -> Dict[str, Any]:
        content = (
            f"{prompt}\n\n"
            "FIGMA SCREEN METADATA\n"
            f"{json.dumps(metadata, ensure_ascii=True, separators=(',', ':'))}"
        )
        return self.send_request_to_forgie_core(self.format_payload_for_forgie(content))

    def send_request_to_forgie_core(
        self,
        payload: Dict[str, Any],
        includes_image: bool = False,
    ) -> Dict[str, Any]:
        token = get_forgie_token()
        if not token:
            raise ProviderAuthenticationError(
                "Connect to PwC SSO before running an audit with Forgie."
            )

        endpoint = (
            self.proxy_url
            if self.proxy_url.endswith("/chat/completions")
            else f"{self.proxy_url}/chat/completions"
        )
        try:
            response = requests.post(
                endpoint,
                headers={
                    "Authorization": f"Bearer {token}",
                    "Content-Type": "application/json",
                },
                json=payload,
                timeout=self.timeout,
            )
        except requests.RequestException as exc:
            raise ProviderRequestError(
                f"Could not reach the Forgie chat proxy: {exc}"
            ) from exc

        if response.status_code == 401:
            clear_forgie_token()
            raise ProviderAuthenticationError(
                "Your PwC SSO session was rejected or expired. Connect again and retry."
            )
        if not response.ok:
            detail = self._response_error_detail(response)
            if includes_image and response.status_code == 400:
                raise ProviderRequestError(
                    "Forgie rejected the screenshot vision request. The app sent the "
                    "standard OpenAI image_url format; confirm that this proxy/model "
                    f"supports image input. Proxy detail: {detail}",
                    status_code=400,
                )
            raise ProviderRequestError(
                f"Forgie request failed with status {response.status_code}: {detail}",
                status_code=response.status_code,
            )

        try:
            data = response.json()
            content = self.parse_forgie_response(data)
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise ProviderRequestError(
                "Forgie returned a response that did not match the expected chat completion format."
            ) from exc

        return {
            "raw_response": content,
            "raw_provider_response": data,
            "provider": "forgie",
            "model": self.model,
        }

    def format_payload_for_forgie(self, content: Any) -> Dict[str, Any]:
        return {
            "model": self.model,
            "messages": [{"role": "user", "content": content}],
        }

    def parse_forgie_response(self, response: Dict[str, Any]) -> Any:
        choices = response.get("choices")
        if choices:
            return choices[0]["message"]["content"]
        if "output_text" in response:
            return response["output_text"]
        if "content" in response:
            return response["content"]
        raise KeyError("No completion content was present.")

    def _response_error_detail(self, response: requests.Response) -> str:
        try:
            payload = response.json()
            if isinstance(payload, dict):
                return str(payload.get("detail") or payload.get("error") or payload)
            return str(payload)
        except ValueError:
            return response.text[:1000] or "No error detail was returned."

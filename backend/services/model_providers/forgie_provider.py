from typing import Any, Dict

from .base_provider import BaseModelProvider


class ForgieProvider(BaseModelProvider):
    """
    Future Forgie integration point.

    ForgieProvider will later replace HuggingFaceProvider. When integration is
    ready, this provider should send audit prompts and input payloads to Forgie
    Core and allow Forgie Core/Forgie Backend to handle prompt engineering,
    context handling, governance, observability, model routing, and shared LLM
    services. It must return the same response shape expected by UIAuditAgent.
    """

    def analyze_ui_screenshot(self, image_path: str, prompt: str) -> Dict[str, Any]:
        raise NotImplementedError(
            "Forgie integration is not implemented yet. Use MODEL_PROVIDER=huggingface for the current demo."
        )

    def analyze_ui_metadata(self, metadata: Dict[str, Any], prompt: str) -> Dict[str, Any]:
        raise NotImplementedError(
            "Forgie integration is not implemented yet. Use MODEL_PROVIDER=huggingface for the current demo."
        )

    def send_request_to_forgie_core(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        # TODO: Send requests to Forgie Core/Forgie Backend when available.
        raise NotImplementedError("Forgie Core request transport is not implemented yet.")

    def format_payload_for_forgie(
        self, input_payload: Dict[str, Any], audit_prompt: str
    ) -> Dict[str, Any]:
        return {
            "agent_name": "UI Audit Agent",
            "agent_type": "ui_audit",
            "task": "audit_ui_screen",
            "input": input_payload,
            "prompt": audit_prompt,
        }

    def parse_forgie_response(self, response: Dict[str, Any]) -> Dict[str, Any]:
        return response

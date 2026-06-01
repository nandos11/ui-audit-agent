import json
import os
import re
from typing import Any, Dict

from pydantic import ValidationError

from backend.models.audit_schema import AgentMetadata, AuditResult, ProviderMetadata
from backend.services.model_providers.provider_factory import get_model_provider


AUDIT_PROMPT = """
You are a senior UI/UX audit agent.

Analyze the provided UI screen carefully. Evaluate the design based on:
- Usability
- Accessibility
- Visual hierarchy
- Spacing
- Alignment
- Typography
- CTA clarity
- Navigation clarity
- Consistency
- Overall user experience

Return only valid JSON using this schema:

{
  "overall_score": number,
  "summary": "short summary of the UI quality",
  "strengths": ["strength 1", "strength 2"],
  "weaknesses": ["weakness 1", "weakness 2"],
  "issues": [
    {
      "category": "Accessibility | Layout | Typography | Visual Hierarchy | UX Clarity | Consistency | Navigation",
      "issue": "specific issue found",
      "severity": "Low | Medium | High",
      "explanation": "why this is a problem",
      "recommendation": "how to fix it"
    }
  ],
  "final_recommendations": ["recommendation 1", "recommendation 2"]
}

Be specific.
Avoid generic UI advice.
Refer to visible UI elements when possible.
Prioritize actionable improvements that a UI/UX designer can directly apply in Figma.
If the screen is unclear, mention what is unclear and suggest what extra input is needed.
""".strip()


class UIAuditAgent:
    def __init__(self) -> None:
        self.prompt = AUDIT_PROMPT

    def audit_screenshot(self, image_path: str) -> Dict[str, Any]:
        return self._audit(input_type="screenshot", image_path=image_path)

    def audit_metadata(self, metadata: Dict[str, Any]) -> Dict[str, Any]:
        return self._audit(input_type="figma_json", metadata=metadata)

    def _audit(
        self,
        input_type: str,
        image_path: str | None = None,
        metadata: Dict[str, Any] | None = None,
    ) -> Dict[str, Any]:
        provider = get_model_provider()

        try:
            if input_type == "screenshot" and image_path:
                provider_response = provider.analyze_ui_screenshot(image_path, self.prompt)
            elif metadata is not None:
                provider_response = provider.analyze_ui_metadata(metadata, self.prompt)
            else:
                raise ValueError("No valid UI input was provided for audit.")

            parsed = self._parse_provider_response(provider_response)
            result = self._normalize_result(parsed, input_type, provider_response, mock_mode=False)
            return result.model_dump()
        except Exception as exc:
            return self._mock_result(input_type=input_type, reason=str(exc)).model_dump()

    def _parse_provider_response(self, response: Dict[str, Any]) -> Dict[str, Any]:
        raw = response.get("raw_response", response)

        if isinstance(raw, dict) and "overall_score" in raw:
            return raw

        if isinstance(raw, list):
            raw_text = self._extract_text_from_list(raw)
        elif isinstance(raw, dict):
            raw_text = (
                raw.get("generated_text")
                or raw.get("text")
                or raw.get("content")
                or json.dumps(raw)
            )
        else:
            raw_text = str(raw)

        return self._extract_json_object(raw_text)

    def _extract_text_from_list(self, raw: list[Any]) -> str:
        pieces = []
        for item in raw:
            if isinstance(item, dict):
                pieces.append(
                    str(
                        item.get("generated_text")
                        or item.get("summary_text")
                        or item.get("text")
                        or item.get("content")
                        or item
                    )
                )
            else:
                pieces.append(str(item))
        return "\n".join(pieces)

    def _extract_json_object(self, raw_text: str) -> Dict[str, Any]:
        cleaned = raw_text.strip()
        cleaned = re.sub(r"^```(?:json)?", "", cleaned, flags=re.IGNORECASE).strip()
        cleaned = re.sub(r"```$", "", cleaned).strip()

        try:
            return json.loads(cleaned)
        except json.JSONDecodeError:
            match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
            if not match:
                raise ValueError("Model response did not contain valid JSON.")
            return json.loads(match.group(0))

    def _normalize_result(
        self,
        parsed: Dict[str, Any],
        input_type: str,
        provider_response: Dict[str, Any],
        mock_mode: bool,
    ) -> AuditResult:
        model = provider_response.get(
            "model", os.getenv("HUGGINGFACE_MODEL", "Qwen/Qwen2.5-VL-7B-Instruct")
        )
        provider_name = provider_response.get(
            "provider", os.getenv("MODEL_PROVIDER", "huggingface")
        )

        payload = {
            "overall_score": parsed.get("overall_score", 0),
            "summary": parsed.get("summary", ""),
            "strengths": parsed.get("strengths", []),
            "weaknesses": parsed.get("weaknesses", []),
            "issues": parsed.get("issues", []),
            "final_recommendations": parsed.get("final_recommendations", []),
            "provider_metadata": {
                "current_provider": provider_name,
                "temporary_provider": provider_name in {"huggingface", "local_transformers"},
                "future_provider": "forgie",
                "model": model,
            },
            "agent_metadata": {
                "agent_name": "UI Audit Agent",
                "agent_type": "ui_audit",
                "input_type": input_type,
                "version": "1.0.0",
                "future_forgie_ready": True,
            },
            "mock_mode": mock_mode,
        }

        try:
            return AuditResult(**payload)
        except ValidationError:
            return self._mock_result(
                input_type=input_type,
                reason="Provider response did not match the audit schema.",
            )

    def _mock_result(self, input_type: str, reason: str = "") -> AuditResult:
        model = os.getenv(
            "LOCAL_TRANSFORMERS_MODEL",
            os.getenv("HUGGINGFACE_MODEL", "Qwen/Qwen2.5-VL-7B-Instruct"),
        )
        summary = (
            "Mock audit generated for local development. The uploaded UI has a solid "
            "foundation, but the hierarchy, spacing, and accessibility details should "
            "be tightened before handoff."
        )
        if reason:
            summary += f" Provider fallback reason: {reason}"

        return AuditResult(
            overall_score=76,
            summary=summary,
            strengths=[
                "The screen appears to have a clear primary task and a recognizable content structure.",
                "The layout can support a strong visual hierarchy once spacing and emphasis are refined.",
                "The design is suitable for componentized Figma cleanup and design-system alignment.",
            ],
            weaknesses=[
                "Some hierarchy decisions may make secondary information compete with primary actions.",
                "Spacing and alignment should be reviewed for consistent rhythm across sections.",
                "Accessibility states and contrast should be verified before implementation.",
            ],
            issues=[
                {
                    "category": "Visual Hierarchy",
                    "issue": "Primary and secondary content may not be clearly separated.",
                    "severity": "Medium",
                    "explanation": "When emphasis is too even, users need more effort to identify the next action.",
                    "recommendation": "Increase contrast between headings, body copy, and CTA areas using size, weight, and spacing tokens.",
                },
                {
                    "category": "Accessibility",
                    "issue": "Color contrast and focus states need explicit validation.",
                    "severity": "High",
                    "explanation": "Insufficient contrast or missing focus states can block keyboard and low-vision users.",
                    "recommendation": "Check all text and controls against WCAG contrast targets and add visible focus indicators in Figma specs.",
                },
                {
                    "category": "Layout",
                    "issue": "Section spacing may be inconsistent across the screen.",
                    "severity": "Medium",
                    "explanation": "Uneven spacing weakens scanability and makes related elements feel disconnected.",
                    "recommendation": "Apply a consistent spacing scale, especially between section headers, content groups, and actions.",
                },
                {
                    "category": "Typography",
                    "issue": "Text roles need clearer type hierarchy.",
                    "severity": "Low",
                    "explanation": "A tighter type system improves comprehension and makes handoff easier.",
                    "recommendation": "Map text to named styles such as page title, section title, body, caption, and button label.",
                },
                {
                    "category": "UX Clarity",
                    "issue": "The main CTA should be visually and contextually unmistakable.",
                    "severity": "Medium",
                    "explanation": "Users should be able to identify the preferred action in a quick scan.",
                    "recommendation": "Use one dominant primary action per major workflow and keep secondary actions visually quieter.",
                },
            ],
            final_recommendations=[
                "Run a contrast pass on every text and interactive state.",
                "Standardize spacing, type styles, and component variants before developer handoff.",
                "Add annotations for primary actions, empty states, and validation states in Figma.",
            ],
            provider_metadata=ProviderMetadata(
                current_provider="mock",
                temporary_provider=True,
                future_provider="forgie",
                model=model,
            ),
            agent_metadata=AgentMetadata(input_type=input_type),
            mock_mode=True,
        )

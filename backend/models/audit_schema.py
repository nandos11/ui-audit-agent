from typing import List, Literal

from pydantic import BaseModel, Field


AuditCategory = Literal[
    "Accessibility",
    "Layout",
    "Typography",
    "Visual Hierarchy",
    "UX Clarity",
    "Consistency",
    "Navigation",
]

Severity = Literal["Low", "Medium", "High"]


class AuditIssue(BaseModel):
    category: AuditCategory
    issue: str
    severity: Severity
    explanation: str
    recommendation: str


class ProviderMetadata(BaseModel):
    current_provider: str
    temporary_provider: bool = True
    future_provider: str = "forgie"
    model: str = "Qwen/Qwen2.5-VL-7B-Instruct"


class AgentMetadata(BaseModel):
    agent_name: str = "UI Audit Agent"
    agent_type: str = "ui_audit"
    input_type: str = "screenshot_or_figma"
    version: str = "1.0.0"
    future_forgie_ready: bool = True
    custom_rules_applied: bool = False
    structured_output_valid: bool = True


class AuditResult(BaseModel):
    overall_score: int = Field(ge=0, le=100)
    summary: str
    strengths: List[str]
    weaknesses: List[str]
    issues: List[AuditIssue]
    final_recommendations: List[str]
    provider_metadata: ProviderMetadata
    agent_metadata: AgentMetadata
    mock_mode: bool = False

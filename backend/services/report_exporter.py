from typing import Any, Dict


def audit_to_markdown(result: Dict[str, Any]) -> str:
    lines = [
        "# UI Audit Agent Report",
        "",
        f"## Overall score: {result.get('overall_score', 0)}/100",
        "",
        "## Summary",
        result.get("summary", ""),
        "",
        "## Strengths",
    ]
    lines.extend([f"- {item}" for item in result.get("strengths", [])])
    lines.extend(["", "## Weaknesses"])
    lines.extend([f"- {item}" for item in result.get("weaknesses", [])])
    lines.extend(
        [
            "",
            "## Issues",
            "| Category | Severity | Issue | Recommendation |",
            "| --- | --- | --- | --- |",
        ]
    )
    for issue in result.get("issues", []):
        lines.append(
            f"| {issue.get('category', '')} | {issue.get('severity', '')} | "
            f"{issue.get('issue', '')} | {issue.get('recommendation', '')} |"
        )

    lines.extend(["", "## Final Recommendations"])
    lines.extend([f"- {item}" for item in result.get("final_recommendations", [])])
    return "\n".join(lines)
